import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  AdminAccessRequest,
  AdminRequestStatus,
  AppPortalView,
  BLUEPRINT_LIMITS,
  CivicNotification,
  Complaint,
  ComplaintPriority,
  ComplaintStatus,
  ComplaintUpdateEntry,
  IssueCategory,
  LanguageCode,
  MAIN_ADMIN_EMAIL,
  MunicipalDepartment,
  StaffAvailability,
  StaffMember,
  UserProfile,
  UserRole,
} from '../types/civic';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  createSampleAdminRequests,
  createSampleComplaints,
  createSampleNotifications,
  SAMPLE_STAFF,
  SAMPLE_USERS,
} from '../lib/sampleData';
import { TRANSLATIONS, TranslationBundle } from '../i18n/translations';
import {
  findNearbyDuplicate,
  hasValidResolutionProof,
  resolveCategoryRouting,
  sanitizeImageUrl,
  validateComplaintDraft,
} from '../lib/civicLogic';

export interface CreateComplaintInput {
  title: string;
  category: IssueCategory;
  description: string;
  location: string;
  area: string;
  latitude: number;
  longitude: number;
  photoDataUrls: string[];
}

export interface StaffUpdateInput {
  complaintId: string;
  status: ComplaintStatus;
  priority: ComplaintPriority;
  assignedDepartment: string;
  assignedWorker: string;
  assignedStaffId: string;
  note: string;
  resolutionDescription?: string;
  resolutionPhotoDataUrls?: string[];
  duplicateFlag?: boolean;
}

export interface EmailSignUpInput {
  name: string;
  email: string;
  password: string;
  requestAdminAccess?: boolean;
  department?: string;
  reason?: string;
  targetPortal?: AppPortalView;
}

interface CivicContextValue {
  // Language
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
  t: TranslationBundle;

  // Navigation & Mode
  portalView: AppPortalView;
  setPortalView: (view: AppPortalView) => void;
  isSandboxMode: boolean;
  sandboxRole: UserRole;
  enterSandboxMode: (role: UserRole) => void;
  exitSandboxMode: () => void;

  // Auth & Profile
  authReady: boolean;
  firebaseUser: FirebaseUser | null;
  profile: UserProfile | null;
  effectiveRole: UserRole;
  isMainAdmin: boolean;
  emailNeedsVerification: boolean;
  isSignedIn: boolean;
  authError: string | null;
  clearAuthError: () => void;
  signInWithGoogle: (targetPortal?: AppPortalView) => Promise<boolean>;
  signInWithEmail: (email: string, password: string, targetPortal?: AppPortalView) => Promise<boolean>;
  signUpWithEmail: (input: EmailSignUpInput) => Promise<boolean>;
  resendVerificationEmail: () => Promise<void>;
  refreshAuthUser: () => Promise<void>;
  logOut: () => Promise<void>;
  updateOwnProfile: (updates: { name?: string; phone?: string; preferredLanguage?: LanguageCode }) => Promise<void>;

  // Data
  complaints: Complaint[];
  staffList: StaffMember[];
  notifications: CivicNotification[];
  allUsers: UserProfile[];
  adminRequests: AdminAccessRequest[];
  myAdminRequest: AdminAccessRequest | null;
  loadingData: boolean;
  canSeedLive: boolean;
  isSeeding: boolean;
  seedSampleDataToFirestore: () => Promise<void>;

  // Actions
  submitComplaint: (input: CreateComplaintInput) => Promise<Complaint>;
  updateComplaintByStaff: (input: StaffUpdateInput) => Promise<void>;
  verifyComplaintClosure: (complaintId: string, feedback: string, rating: number) => Promise<void>;
  reopenComplaint: (complaintId: string, reason: string) => Promise<void>;
  fetchComplaintUpdates: (complaintId: string) => Promise<ComplaintUpdateEntry[]>;
  resolveMediaUrl: (refUrl: string) => Promise<string>;
  markNotificationRead: (notificationId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  updateUserRoleByAdmin: (userId: string, role: UserRole, department?: string) => Promise<void>;
  addStaffMember: (member: Omit<StaffMember, 'staffId' | 'updatedAtMs' | 'isActive'>) => Promise<void>;
  updateStaffAvailability: (staffId: string, availability: StaffAvailability) => Promise<void>;
  submitAdminAccessRequest: (department: string, reason: string) => Promise<void>;
  reviewAdminAccessRequest: (
    requestId: string,
    decision: 'approved' | 'rejected',
    reviewNote?: string
  ) => Promise<void>;

  // Tracking helper
  trackedComplaintId: string;
  setTrackedComplaintId: (id: string) => void;
  toastMessage: string | null;
  showToast: (msg: string) => void;
}

const CivicContext = createContext<CivicContextValue | null>(null);

function tsToMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  if (val && typeof val === 'object' && 'seconds' in val) {
    return Number((val as { seconds: number }).seconds) * 1000;
  }
  return Date.now();
}

function clampText(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

function generateComplaintId(): string {
  const year = new Date().getFullYear();
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return `CC-${year}-${suffix}`;
}

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function formatAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  if (code === 'auth/operation-not-allowed') {
    return 'Email/Password sign-in is not yet enabled in Firebase Console. Enable it under Firebase Console → Authentication → Sign-in method → Email/Password, or use "Continue with Google" right now.';
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Invalid email or password. If this is your first time using Email/Password, switch to Sign Up to create your password, or use Continue with Google.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'An account with this email already exists. Switch to Sign In with your password or Continue with Google.';
  }
  if (code === 'auth/weak-password') {
    return 'Please choose a stronger password (at least 6 characters).';
  }
  if (code === 'auth/invalid-email') {
    return 'Please enter a valid email address.';
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'Google sign-in window was closed before completing authentication.';
  }
  return err instanceof Error ? err.message : 'Authentication failed. Please try again.';
}

function mapAdminRequestDoc(d: Record<string, unknown>): AdminAccessRequest {
  return {
    requestId: String(d.requestId || ''),
    userId: String(d.userId || ''),
    name: String(d.name || ''),
    email: String(d.email || ''),
    department: String(d.department || 'General Civic Works'),
    reason: String(d.reason || ''),
    status: (d.status as AdminRequestStatus) || 'pending',
    reviewedBy: String(d.reviewedBy || ''),
    reviewNote: String(d.reviewNote || ''),
    createdAtMs: tsToMs(d.createdAt),
    updatedAtMs: tsToMs(d.updatedAt),
  };
}

export function CivicProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<LanguageCode>(() => {
    const saved = localStorage.getItem('civic_care_lang') as LanguageCode | null;
    return saved && saved in TRANSLATIONS ? saved : 'en';
  });
  const [portalView, setPortalView] = useState<AppPortalView>('landing');
  const [isSandboxMode, setIsSandboxMode] = useState<boolean>(false);
  const [sandboxRole, setSandboxRole] = useState<UserRole>('citizen');

  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const [liveComplaints, setLiveComplaints] = useState<Complaint[]>([]);
  const [liveStaff, setLiveStaff] = useState<StaffMember[]>([]);
  const [liveNotifications, setLiveNotifications] = useState<CivicNotification[]>([]);
  const [liveUsers, setLiveUsers] = useState<UserProfile[]>([]);
  const [liveAdminRequests, setLiveAdminRequests] = useState<AdminAccessRequest[]>([]);
  const [liveMyAdminRequest, setLiveMyAdminRequest] = useState<AdminAccessRequest | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [canSeedLive, setCanSeedLive] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);

  // Sandbox local state
  const [sandboxComplaints, setSandboxComplaints] = useState<Complaint[]>(() => createSampleComplaints());
  const [sandboxStaff, setSandboxStaff] = useState<StaffMember[]>(() => SAMPLE_STAFF);
  const [sandboxNotifications, setSandboxNotifications] = useState<CivicNotification[]>(() =>
    createSampleNotifications()
  );
  const [sandboxUsers, setSandboxUsers] = useState<UserProfile[]>(() => SAMPLE_USERS);
  const [sandboxAdminRequests, setSandboxAdminRequests] = useState<AdminAccessRequest[]>(() =>
    createSampleAdminRequests()
  );

  // Media cache (mediaId -> dataUrl)
  const mediaCacheRef = useRef<Record<string, string>>({});

  const [trackedComplaintId, setTrackedComplaintId] = useState('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => setToastMessage(null), 4500);
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  // Keep HTML document lang attribute synchronized for assistive technologies
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const setLanguage = useCallback(
    (lang: LanguageCode) => {
      setLanguageState(lang);
      localStorage.setItem('civic_care_lang', lang);
      if (firebaseUser?.emailVerified && !isSandboxMode && profile) {
        const ref = doc(db, 'users', firebaseUser.uid);
        void updateDoc(ref, {
          preferredLanguage: lang,
          updatedAt: serverTimestamp(),
        }).catch(() => {
          // Silent preference sync fallback
        });
      }
    },
    [firebaseUser, isSandboxMode, profile]
  );

  // Listen to Firebase Auth state & sync user profile
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setProfile(null);
        setLiveComplaints([]);
        setLiveNotifications([]);
        setLiveStaff([]);
        setLiveUsers([]);
        setLiveAdminRequests([]);
        setLiveMyAdminRequest(null);
        setCanSeedLive(false);
        setAuthReady(true);
        return;
      }

      setIsSandboxMode(false);
      const isMain =
        user.emailVerified && user.email?.toLowerCase() === MAIN_ADMIN_EMAIL.toLowerCase();

      // If email/password user hasn't verified email yet, keep a lightweight local profile
      // until email verification completes (Firestore write rules require email_verified == true).
      if (!user.emailVerified) {
        setProfile({
          userId: user.uid,
          name: clampText(user.displayName || user.email?.split('@')[0] || 'User', BLUEPRINT_LIMITS.NAME_MAX),
          email: clampText(user.email || 'user@civiccare.local', BLUEPRINT_LIMITS.EMAIL_MAX),
          phone: clampText(user.phoneNumber || '', BLUEPRINT_LIMITS.PHONE_MAX),
          role: 'citizen',
          preferredLanguage: language,
          department: '',
          createdAtMs: Date.now(),
          updatedAtMs: Date.now(),
        });
        setAuthReady(true);
        return;
      }

      const userRef = doc(db, 'users', user.uid);
      try {
        const snap = await getDoc(userRef);

        if (snap.exists()) {
          const d = snap.data();
          const loadedRole: UserRole = isMain ? 'admin' : (d.role as UserRole);
          const loadedProfile: UserProfile = {
            userId: d.userId,
            name: d.name,
            email: d.email,
            phone: d.phone || '',
            role: loadedRole,
            preferredLanguage: (d.preferredLanguage as LanguageCode) || 'en',
            department: d.department || (isMain ? 'General Civic Works' : ''),
            createdAtMs: tsToMs(d.createdAt),
            updatedAtMs: tsToMs(d.updatedAt),
          };
          setProfile(loadedProfile);
          if (loadedProfile.preferredLanguage in TRANSLATIONS) {
            setLanguageState(loadedProfile.preferredLanguage);
          }
          // Ensure Main Admin's stored role document is always synchronized to 'admin'
          if (isMain && d.role !== 'admin') {
            await updateDoc(userRef, {
              role: 'admin',
              department: d.department || 'General Civic Works',
              updatedAt: serverTimestamp(),
            }).catch(() => {});
          }
        } else {
          const initialRole: UserRole = isMain ? 'admin' : 'citizen';
          const newProfilePayload = {
            userId: user.uid,
            name: clampText(user.displayName || user.email?.split('@')[0] || 'Citizen User', BLUEPRINT_LIMITS.NAME_MAX),
            email: clampText(user.email || 'user@civiccare.local', BLUEPRINT_LIMITS.EMAIL_MAX),
            phone: clampText(user.phoneNumber || '', BLUEPRINT_LIMITS.PHONE_MAX),
            role: initialRole,
            preferredLanguage: language,
            department: initialRole === 'admin' ? 'General Civic Works' : '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(userRef, newProfilePayload);
          setProfile({
            ...newProfilePayload,
            createdAtMs: Date.now(),
            updatedAtMs: Date.now(),
          });
        }
      } catch (err) {
        console.error('Failed to sync user profile:', err);
        setAuthError(err instanceof Error ? err.message : 'Unable to load user profile.');
      } finally {
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, [language]);

  const isMainAdmin = useMemo(() => {
    if (isSandboxMode) return sandboxRole === 'admin';
    return Boolean(
      firebaseUser?.emailVerified &&
        firebaseUser.email?.toLowerCase() === MAIN_ADMIN_EMAIL.toLowerCase()
    );
  }, [isSandboxMode, sandboxRole, firebaseUser]);

  const emailNeedsVerification = Boolean(firebaseUser && !firebaseUser.emailVerified && !isSandboxMode);

  const effectiveRole: UserRole = useMemo(() => {
    if (isSandboxMode) return sandboxRole;
    if (isMainAdmin) return 'admin';
    return profile?.role || 'citizen';
  }, [isSandboxMode, sandboxRole, isMainAdmin, profile]);

  const isSignedIn = Boolean(firebaseUser) || isSandboxMode;

  // Live Firestore subscriptions (strictly gated on authReady && firebaseUser && !isSandboxMode)
  const uid = firebaseUser?.uid || null;
  const isVerifiedLive = Boolean(firebaseUser?.emailVerified);

  useEffect(() => {
    if (!authReady || !uid || isSandboxMode) return;
    setLoadingData(true);

    // 0. Live listener on own user profile so Main Admin approval/revocation unlocks/locks Admin Portal instantly
    const unsubOwnProfile = onSnapshot(
      doc(db, 'users', uid),
      (docSnap) => {
        if (!docSnap.exists()) return;
        const d = docSnap.data();
        const nextRole: UserRole =
          firebaseUser?.emailVerified &&
          firebaseUser.email?.toLowerCase() === MAIN_ADMIN_EMAIL.toLowerCase()
            ? 'admin'
            : (d.role as UserRole);
        setProfile({
          userId: d.userId,
          name: d.name,
          email: d.email,
          phone: d.phone || '',
          role: nextRole,
          preferredLanguage: (d.preferredLanguage as LanguageCode) || 'en',
          department: d.department || '',
          createdAtMs: tsToMs(d.createdAt),
          updatedAtMs: tsToMs(d.updatedAt),
        });
      },
      () => {
        // Ignore transient profile snapshot errors before initial doc write
      }
    );

    // 0b. Live listener on own admin access request status (pending / approved / rejected)
    const unsubMyRequest = onSnapshot(
      doc(db, 'admin_requests', uid),
      (docSnap) => {
        if (!docSnap.exists()) {
          setLiveMyAdminRequest(null);
          return;
        }
        setLiveMyAdminRequest(mapAdminRequestDoc(docSnap.data() as Record<string, unknown>));
      },
      () => {
        setLiveMyAdminRequest(null);
      }
    );

    // 1. Public/all civic complaints (explicit where('isPublic', '==', true) enforces rule compliance)
    const complaintsQuery = query(
      collection(db, 'complaints'),
      where('isPublic', '==', true),
      orderBy('createdAt', 'desc'),
      limit(60)
    );
    const unsubComplaints = onSnapshot(
      complaintsQuery,
      (snap) => {
        const list: Complaint[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            complaintId: d.complaintId,
            userId: d.userId,
            reporterName: d.reporterName,
            category: d.category as IssueCategory,
            title: d.title,
            description: d.description,
            imageUrls: Array.isArray(d.imageUrls) ? d.imageUrls : [],
            location: d.location,
            area: d.area,
            latitude: Number(d.latitude),
            longitude: Number(d.longitude),
            priority: d.priority as ComplaintPriority,
            status: d.status as ComplaintStatus,
            assignedDepartment: d.assignedDepartment || '',
            assignedWorker: d.assignedWorker || '',
            assignedStaffId: d.assignedStaffId || '',
            resolutionImages: Array.isArray(d.resolutionImages) ? d.resolutionImages : [],
            resolutionDescription: d.resolutionDescription || '',
            resolvedBy: d.resolvedBy || '',
            verificationStatus: d.verificationStatus,
            citizenFeedback: d.citizenFeedback || '',
            citizenRating: Number(d.citizenRating || 0),
            duplicateFlag: Boolean(d.duplicateFlag),
            isPublic: Boolean(d.isPublic),
            dueAtMs: Number(d.dueAtMs || 0),
            resolvedAtMs: Number(d.resolvedAtMs || 0),
            createdAtMs: tsToMs(d.createdAt),
            updatedAtMs: tsToMs(d.updatedAt),
          };
        });
        setLiveComplaints(list);
        setLoadingData(false);
      },
      (error) => {
        setLoadingData(false);
        handleFirestoreError(error, OperationType.LIST, 'complaints');
      }
    );

    // 2. Staff Directory (where isActive == true satisfies list rule)
    const staffQuery = query(collection(db, 'staff'), where('isActive', '==', true), limit(50));
    const unsubStaff = onSnapshot(
      staffQuery,
      (snap) => {
        const list: StaffMember[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            staffId: d.staffId,
            name: d.name,
            department: d.department as MunicipalDepartment,
            zone: d.zone,
            availability: d.availability as StaffAvailability,
            activeCount: Number(d.activeCount || 0),
            resolvedCount: Number(d.resolvedCount || 0),
            isActive: Boolean(d.isActive),
            updatedAtMs: tsToMs(d.updatedAt),
          };
        });
        setLiveStaff(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'staff');
      }
    );

    // 3. Notifications strictly scoped to current user
    const notifQuery = query(
      collection(db, 'notifications'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(30)
    );
    const unsubNotifs = onSnapshot(
      notifQuery,
      (snap) => {
        const list: CivicNotification[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            notificationId: d.notificationId,
            userId: d.userId,
            complaintId: d.complaintId,
            type: d.type,
            message: d.message,
            isRead: Boolean(d.isRead),
            createdAtMs: tsToMs(d.createdAt),
          };
        });
        setLiveNotifications(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'notifications');
      }
    );

    return () => {
      unsubOwnProfile();
      unsubMyRequest();
      unsubComplaints();
      unsubStaff();
      unsubNotifs();
    };
  }, [authReady, uid, isSandboxMode, firebaseUser?.email, firebaseUser?.emailVerified]);

  // Admin-only loads (users directory + seed sentinel check)
  useEffect(() => {
    if (!authReady || !uid || isSandboxMode || effectiveRole !== 'admin' || !isVerifiedLive) return;

    let cancelled = false;
    async function loadAdminExtras() {
      try {
        const [usersSnap, seedSnap] = await Promise.all([
          getDocs(query(collection(db, 'users'), limit(50))),
          getDoc(doc(db, 'meta', 'seed_status')),
        ]);
        if (cancelled) return;
        const users: UserProfile[] = usersSnap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            userId: d.userId,
            name: d.name,
            email: d.email,
            phone: d.phone || '',
            role: d.role as UserRole,
            preferredLanguage: (d.preferredLanguage as LanguageCode) || 'en',
            department: d.department || '',
            createdAtMs: tsToMs(d.createdAt),
            updatedAtMs: tsToMs(d.updatedAt),
          };
        });
        setLiveUsers(users);
        setCanSeedLive(!seedSnap.exists());
      } catch (error) {
        console.error('Admin metadata load error:', error);
      }
    }

    void loadAdminExtras();
    return () => {
      cancelled = true;
    };
  }, [authReady, uid, isSandboxMode, effectiveRole, isVerifiedLive]);

  // Main Admin live subscription to all admin signup approval requests
  useEffect(() => {
    if (!authReady || !uid || isSandboxMode || !isMainAdmin) {
      setLiveAdminRequests([]);
      return;
    }
    const reqQuery = query(
      collection(db, 'admin_requests'),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const unsub = onSnapshot(
      reqQuery,
      (snap) => {
        const list = snap.docs.map((docSnap) =>
          mapAdminRequestDoc(docSnap.data() as Record<string, unknown>)
        );
        setLiveAdminRequests(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'admin_requests');
      }
    );
    return unsub;
  }, [authReady, uid, isSandboxMode, isMainAdmin]);

  const signInWithGoogle = useCallback(
    async (targetPortal?: AppPortalView): Promise<boolean> => {
      setAuthError(null);
      try {
        await signInWithPopup(auth, googleProvider);
        setIsSandboxMode(false);
        if (targetPortal) {
          setPortalView(targetPortal);
        } else {
          setPortalView('citizen');
        }
        showToast('Signed in successfully with Google.');
        return true;
      } catch (err) {
        setAuthError(formatAuthError(err));
        return false;
      }
    },
    [showToast]
  );

  const signInWithEmail = useCallback(
    async (email: string, password: string, targetPortal?: AppPortalView): Promise<boolean> => {
      setAuthError(null);
      try {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        setIsSandboxMode(false);
        if (targetPortal) {
          setPortalView(targetPortal);
        } else {
          setPortalView('citizen');
        }
        if (!cred.user.emailVerified) {
          showToast('Signed in. Please verify your email address to activate full Cloud Firestore access.');
        } else {
          showToast('Signed in successfully.');
        }
        return true;
      } catch (err) {
        setAuthError(formatAuthError(err));
        return false;
      }
    },
    [showToast]
  );

  const signUpWithEmail = useCallback(
    async (input: EmailSignUpInput): Promise<boolean> => {
      setAuthError(null);
      const cleanName = clampText(input.name || input.email.split('@')[0], BLUEPRINT_LIMITS.NAME_MAX);
      const cleanEmail = input.email.trim();
      try {
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, input.password);
        if (cleanName) {
          await updateProfile(cred.user, { displayName: cleanName }).catch(() => {});
        }
        await sendEmailVerification(cred.user).catch(() => {});

        // Persist pending admin request draft locally until email is verified
        if (
          input.requestAdminAccess &&
          cleanEmail.toLowerCase() !== MAIN_ADMIN_EMAIL.toLowerCase()
        ) {
          localStorage.setItem(
            `civic_pending_admin_req_${cred.user.uid}`,
            JSON.stringify({
              department: clampText(input.department || 'General Civic Works', BLUEPRINT_LIMITS.AREA_MAX),
              reason: clampText(
                input.reason || 'Requesting municipal administrator dashboard access.',
                BLUEPRINT_LIMITS.REASON_MAX
              ),
            })
          );
        }

        setIsSandboxMode(false);
        setPortalView(input.targetPortal || (input.requestAdminAccess ? 'admin' : 'citizen'));
        showToast(
          'Account created! A verification email has been sent—verify your email to activate your account.'
        );
        return true;
      } catch (err) {
        setAuthError(formatAuthError(err));
        return false;
      }
    },
    [showToast]
  );

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) return;
    try {
      await sendEmailVerification(auth.currentUser);
      showToast('Verification link sent to your email address.');
    } catch (err) {
      setAuthError(formatAuthError(err));
    }
  }, [showToast]);

  const refreshAuthUser = useCallback(async () => {
    if (!auth.currentUser) return;
    try {
      await reload(auth.currentUser);
      const refreshed = auth.currentUser;
      setFirebaseUser({ ...refreshed } as FirebaseUser);
      if (refreshed.emailVerified) {
        const isMain = refreshed.email?.toLowerCase() === MAIN_ADMIN_EMAIL.toLowerCase();
        const userRef = doc(db, 'users', refreshed.uid);
        const snap = await getDoc(userRef);
        if (!snap.exists()) {
          const initialRole: UserRole = isMain ? 'admin' : 'citizen';
          await setDoc(userRef, {
            userId: refreshed.uid,
            name: clampText(refreshed.displayName || refreshed.email?.split('@')[0] || 'User', BLUEPRINT_LIMITS.NAME_MAX),
            email: clampText(refreshed.email || 'user@civiccare.local', BLUEPRINT_LIMITS.EMAIL_MAX),
            phone: clampText(refreshed.phoneNumber || '', BLUEPRINT_LIMITS.PHONE_MAX),
            role: initialRole,
            preferredLanguage: language,
            department: initialRole === 'admin' ? 'General Civic Works' : '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        // Auto-submit queued admin request if user signed up requesting Admin access
        const pendingKey = `civic_pending_admin_req_${refreshed.uid}`;
        const rawPending = localStorage.getItem(pendingKey);
        if (rawPending && !isMain) {
          try {
            const parsed = JSON.parse(rawPending) as { department?: string; reason?: string };
            await setDoc(doc(db, 'admin_requests', refreshed.uid), {
              requestId: refreshed.uid,
              userId: refreshed.uid,
              name: clampText(refreshed.displayName || refreshed.email?.split('@')[0] || 'Admin Applicant', BLUEPRINT_LIMITS.NAME_MAX),
              email: clampText(refreshed.email || 'applicant@civiccare.local', BLUEPRINT_LIMITS.EMAIL_MAX),
              department: clampText(parsed.department || 'General Civic Works', BLUEPRINT_LIMITS.AREA_MAX),
              reason: clampText(
                parsed.reason || 'Requesting municipal administrator oversight access.',
                BLUEPRINT_LIMITS.REASON_MAX
              ),
              status: 'pending',
              reviewedBy: '',
              reviewNote: '',
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            localStorage.removeItem(pendingKey);
            showToast('Email verified and Admin Access Request sent to Main Admin for approval.');
            return;
          } catch {
            // Fall through to normal verified toast
          }
        }
        showToast('Email verified! Your account is now active.');
      } else {
        showToast('Email is not verified yet. Please click the verification link in your inbox first.');
      }
    } catch (err) {
      setAuthError(formatAuthError(err));
    }
  }, [language, showToast]);

  const logOut = useCallback(async () => {
    setIsSandboxMode(false);
    if (firebaseUser) {
      await signOut(auth);
    }
    setPortalView('landing');
    showToast('Signed out.');
  }, [firebaseUser, showToast]);

  const enterSandboxMode = useCallback(
    (role: UserRole) => {
      setIsSandboxMode(true);
      setSandboxRole(role);
      setPortalView(role === 'admin' ? 'admin' : role === 'staff' ? 'staff' : 'citizen');
      showToast(`Entered Interactive Demo Sandbox as ${role.toUpperCase()}.`);
    },
    [showToast]
  );

  const exitSandboxMode = useCallback(() => {
    setIsSandboxMode(false);
    setPortalView('landing');
  }, []);

  const updateOwnProfile = useCallback(
    async (updates: { name?: string; phone?: string; preferredLanguage?: LanguageCode }) => {
      if (isSandboxMode) {
        setSandboxUsers((prev) =>
          prev.map((u) =>
            u.userId === 'demo_citizen_1'
              ? {
                  ...u,
                  name: updates.name ? clampText(updates.name, BLUEPRINT_LIMITS.NAME_MAX) : u.name,
                  phone: updates.phone !== undefined ? clampText(updates.phone, BLUEPRINT_LIMITS.PHONE_MAX) : u.phone,
                  preferredLanguage: updates.preferredLanguage || u.preferredLanguage,
                  updatedAtMs: Date.now(),
                }
              : u
          )
        );
        if (updates.preferredLanguage) setLanguageState(updates.preferredLanguage);
        showToast('Profile updated in demo sandbox.');
        return;
      }

      if (!firebaseUser || !profile) return;
      const path = `users/${firebaseUser.uid}`;
      try {
        const nextName = updates.name ? clampText(updates.name, BLUEPRINT_LIMITS.NAME_MAX) : profile.name;
        const nextPhone =
          updates.phone !== undefined ? clampText(updates.phone, BLUEPRINT_LIMITS.PHONE_MAX) : profile.phone;
        const nextLang = updates.preferredLanguage || profile.preferredLanguage;
        await updateDoc(doc(db, 'users', firebaseUser.uid), {
          name: nextName,
          phone: nextPhone,
          preferredLanguage: nextLang,
          updatedAt: serverTimestamp(),
        });
        setProfile({
          ...profile,
          name: nextName,
          phone: nextPhone,
          preferredLanguage: nextLang,
          updatedAtMs: Date.now(),
        });
        if (updates.preferredLanguage) setLanguageState(updates.preferredLanguage);
        showToast('Profile saved to Cloud Firestore.');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [isSandboxMode, firebaseUser, profile, showToast]
  );

  // Explicit one-click sample dataset seed into live Firestore (Admin only, guarded by sentinel)
  const seedSampleDataToFirestore = useCallback(async () => {
    if (!firebaseUser || effectiveRole !== 'admin' || isSandboxMode) return;
    setIsSeeding(true);
    try {
      const batch = writeBatch(db);
      const sampleStaff = SAMPLE_STAFF;
      for (const s of sampleStaff) {
        batch.set(doc(db, 'staff', s.staffId), {
          staffId: s.staffId,
          name: s.name,
          department: s.department,
          zone: s.zone,
          availability: s.availability,
          activeCount: s.activeCount,
          resolvedCount: s.resolvedCount,
          isActive: true,
          updatedAt: serverTimestamp(),
        });
      }

      const samples = createSampleComplaints(firebaseUser.uid, profile?.name || firebaseUser.displayName || 'Citizen');
      for (const c of samples) {
        batch.set(doc(db, 'complaints', c.complaintId), {
          complaintId: c.complaintId,
          userId: c.userId,
          reporterName: c.reporterName,
          category: c.category,
          title: c.title,
          description: c.description,
          imageUrls: c.imageUrls,
          location: c.location,
          area: c.area,
          latitude: c.latitude,
          longitude: c.longitude,
          priority: c.priority,
          status: c.status,
          assignedDepartment: c.assignedDepartment,
          assignedWorker: c.assignedWorker,
          assignedStaffId: c.assignedStaffId,
          resolutionImages: c.resolutionImages,
          resolutionDescription: c.resolutionDescription,
          resolvedBy: c.resolvedBy,
          verificationStatus: c.verificationStatus,
          citizenFeedback: c.citizenFeedback,
          citizenRating: c.citizenRating,
          duplicateFlag: c.duplicateFlag,
          isPublic: true,
          dueAtMs: c.dueAtMs,
          resolvedAtMs: c.resolvedAtMs,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        const firstUpdate = c.updates?.[0];
        if (firstUpdate) {
          const updId = makeDocId('upd');
          batch.set(doc(db, 'complaints', c.complaintId, 'updates', updId), {
            updateId: updId,
            complaintId: c.complaintId,
            status: c.status,
            note: clampText(firstUpdate.note, BLUEPRINT_LIMITS.NOTE_MAX),
            actorId: firebaseUser.uid,
            actorName: clampText(profile?.name || 'Admin', BLUEPRINT_LIMITS.NAME_MAX),
            actorRole: 'admin',
            createdAt: serverTimestamp(),
          });
        }
      }

      const seedNotifId = makeDocId('notif');
      batch.set(doc(db, 'notifications', seedNotifId), {
        notificationId: seedNotifId,
        userId: firebaseUser.uid,
        complaintId: 'CC-2026-1002',
        type: 'verification_requested',
        message: 'CC-2026-1002 has been resolved with photo proof and awaits citizen verification.',
        isRead: false,
        createdAt: serverTimestamp(),
      });

      batch.set(doc(db, 'meta', 'seed_status'), {
        seeded: true,
        seededAt: serverTimestamp(),
        seededBy: firebaseUser.uid,
      });

      await batch.commit();
      setCanSeedLive(false);
      showToast('Sample municipal records and field crews loaded into Cloud Firestore.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'complaints');
    } finally {
      setIsSeeding(false);
    }
  }, [firebaseUser, effectiveRole, isSandboxMode, profile, showToast]);

  const complaints = isSandboxMode ? sandboxComplaints : liveComplaints;
  const staffList = isSandboxMode ? sandboxStaff : liveStaff;
  const notifications = isSandboxMode ? sandboxNotifications : liveNotifications;
  const allUsers = isSandboxMode ? sandboxUsers : liveUsers;
  const adminRequests = isSandboxMode ? sandboxAdminRequests : liveAdminRequests;

  const currentActorProfile: UserProfile | null = useMemo(() => {
    if (!isSandboxMode) return profile;
    const match = sandboxUsers.find((u) => u.role === sandboxRole);
    return match || sandboxUsers[0];
  }, [isSandboxMode, profile, sandboxUsers, sandboxRole]);

  const myAdminRequest = useMemo(() => {
    if (!isSandboxMode) return liveMyAdminRequest;
    const actorId = currentActorProfile?.userId;
    if (!actorId) return null;
    return sandboxAdminRequests.find((r) => r.userId === actorId) || null;
  }, [isSandboxMode, liveMyAdminRequest, currentActorProfile, sandboxAdminRequests]);

  const submitAdminAccessRequest = useCallback(
    async (department: string, reason: string) => {
      const cleanDept = clampText(department || 'General Civic Works', BLUEPRINT_LIMITS.AREA_MAX);
      const cleanReason = clampText(reason, BLUEPRINT_LIMITS.REASON_MAX);
      if (cleanReason.length < BLUEPRINT_LIMITS.REASON_MIN) {
        throw new Error(`Please explain your administrative role (at least ${BLUEPRINT_LIMITS.REASON_MIN} characters).`);
      }

      if (isSandboxMode) {
        const actor = currentActorProfile || sandboxUsers[0];
        const nowMs = Date.now();
        const nextReq: AdminAccessRequest = {
          requestId: actor.userId,
          userId: actor.userId,
          name: actor.name,
          email: actor.email,
          department: cleanDept,
          reason: cleanReason,
          status: 'pending',
          reviewedBy: '',
          reviewNote: '',
          createdAtMs: nowMs,
          updatedAtMs: nowMs,
        };
        setSandboxAdminRequests((prev) => [
          nextReq,
          ...prev.filter((r) => r.userId !== actor.userId),
        ]);
        showToast(`Admin access request sent to Main Admin (${MAIN_ADMIN_EMAIL}) for approval.`);
        return;
      }

      if (!firebaseUser || !firebaseUser.emailVerified || !profile) {
        throw new Error('Please sign in with a verified email before requesting Admin access.');
      }

      const reqRef = doc(db, 'admin_requests', firebaseUser.uid);
      const path = `admin_requests/${firebaseUser.uid}`;
      try {
        const existingSnap = await getDoc(reqRef);
        if (existingSnap.exists()) {
          const existingStatus = existingSnap.data().status as AdminRequestStatus;
          if (existingStatus === 'pending') {
            showToast('Your Admin access request is already pending Main Admin review.');
            return;
          }
          if (existingStatus === 'rejected') {
            await updateDoc(reqRef, {
              department: cleanDept,
              reason: cleanReason,
              status: 'pending',
              reviewedBy: '',
              reviewNote: '',
              updatedAt: serverTimestamp(),
            });
            showToast('Revised Admin access request sent to Main Admin for review.');
            return;
          }
          return;
        }

        await setDoc(reqRef, {
          requestId: firebaseUser.uid,
          userId: firebaseUser.uid,
          name: clampText(profile.name, BLUEPRINT_LIMITS.NAME_MAX),
          email: clampText(profile.email, BLUEPRINT_LIMITS.EMAIL_MAX),
          department: cleanDept,
          reason: cleanReason,
          status: 'pending',
          reviewedBy: '',
          reviewNote: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showToast(`Admin access request submitted. Waiting for Main Admin (${MAIN_ADMIN_EMAIL}) approval.`);
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, path);
      }
    },
    [isSandboxMode, currentActorProfile, sandboxUsers, firebaseUser, profile, showToast]
  );

  const reviewAdminAccessRequest = useCallback(
    async (requestId: string, decision: 'approved' | 'rejected', reviewNote = '') => {
      if (!isMainAdmin) {
        throw new Error('Only the Main Administrator can approve or reject admin access requests.');
      }

      const cleanNote = clampText(
        reviewNote ||
          (decision === 'approved'
            ? 'Approved by Main Administrator.'
            : 'Access request rejected by Main Administrator.'),
        BLUEPRINT_LIMITS.REVIEW_NOTE_MAX
      );
      const reviewerLabel = profile?.email || MAIN_ADMIN_EMAIL;

      if (isSandboxMode) {
        const nowMs = Date.now();
        setSandboxAdminRequests((prev) =>
          prev.map((r) =>
            r.requestId === requestId
              ? {
                  ...r,
                  status: decision,
                  reviewedBy: reviewerLabel,
                  reviewNote: cleanNote,
                  updatedAtMs: nowMs,
                }
              : r
          )
        );
        setSandboxUsers((prev) =>
          prev.map((u) =>
            u.userId === requestId
              ? {
                  ...u,
                  role: decision === 'approved' ? 'admin' : 'citizen',
                  updatedAtMs: nowMs,
                }
              : u
          )
        );
        showToast(
          decision === 'approved'
            ? 'Admin access approved. The user can now view all Admin Portal data.'
            : 'Admin access request rejected. Admin Portal data remains hidden for this account.'
        );
        return;
      }

      if (!firebaseUser) return;
      const reqPath = `admin_requests/${requestId}`;
      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'admin_requests', requestId), {
          status: decision,
          reviewedBy: clampText(reviewerLabel, BLUEPRINT_LIMITS.EMAIL_MAX),
          reviewNote: cleanNote,
          updatedAt: serverTimestamp(),
        });

        const targetUserRef = doc(db, 'users', requestId);
        const targetUserSnap = await getDoc(targetUserRef);
        if (targetUserSnap.exists()) {
          batch.update(targetUserRef, {
            role: decision === 'approved' ? 'admin' : 'citizen',
            updatedAt: serverTimestamp(),
          });
        }

        const notifId = makeDocId('notif');
        batch.set(doc(db, 'notifications', notifId), {
          notificationId: notifId,
          userId: requestId,
          complaintId: 'ADMIN-ACCESS',
          type: 'status_change',
          message: clampText(
            decision === 'approved'
              ? `Your Admin access request was approved by Main Admin (${MAIN_ADMIN_EMAIL}). You can now open the Admin Portal.`
              : `Your Admin access request was rejected by Main Admin. ${cleanNote}`,
            BLUEPRINT_LIMITS.NOTIFICATION_MSG_MAX
          ),
          isRead: false,
          createdAt: serverTimestamp(),
        });

        await batch.commit();

        setLiveUsers((prev) =>
          prev.map((u) =>
            u.userId === requestId
              ? { ...u, role: decision === 'approved' ? 'admin' : 'citizen', updatedAtMs: Date.now() }
              : u
          )
        );

        showToast(
          decision === 'approved'
            ? 'Approved! User now has full Administrator access.'
            : 'Rejected! User will not have access to Admin data.'
        );
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, reqPath);
      }
    },
    [isMainAdmin, profile, isSandboxMode, firebaseUser, showToast]
  );

  const submitComplaint = useCallback(
    async (input: CreateComplaintInput): Promise<Complaint> => {
      const validation = validateComplaintDraft(input);
      if (!validation.valid) {
        const firstError = Object.values(validation.errors)[0] || 'Invalid complaint submission.';
        throw new Error(firstError);
      }

      const complaintId = generateComplaintId();
      const { department: autoDept, priority: autoPriority, dueAtMs } = resolveCategoryRouting(input.category);

      const nearbyDuplicate = Boolean(
        findNearbyDuplicate(complaints, input.category, { lat: input.latitude, lng: input.longitude }, 250)
      );

      const cleanTitle = clampText(input.title, BLUEPRINT_LIMITS.TITLE_MAX);
      const cleanDesc = clampText(input.description, BLUEPRINT_LIMITS.DESCRIPTION_MAX);
      const cleanLocation = clampText(input.location, BLUEPRINT_LIMITS.LOCATION_MAX);
      const cleanArea = clampText(input.area, BLUEPRINT_LIMITS.AREA_MAX);
      const safePhotos = input.photoDataUrls
        .map((url) => sanitizeImageUrl(url))
        .filter((url): url is string => Boolean(url))
        .slice(0, BLUEPRINT_LIMITS.IMAGE_LIST_MAX);

      if (isSandboxMode) {
        const actorId = currentActorProfile?.userId || 'demo_citizen_1';
        const actorName = currentActorProfile?.name || 'Ananya Sharma';
        const nowMs = Date.now();
        const newComplaint: Complaint = {
          complaintId,
          userId: actorId,
          reporterName: actorName,
          category: input.category,
          title: cleanTitle,
          description: cleanDesc,
          imageUrls: safePhotos,
          location: cleanLocation,
          area: cleanArea,
          latitude: input.latitude,
          longitude: input.longitude,
          priority: autoPriority,
          status: 'submitted',
          assignedDepartment: autoDept,
          assignedWorker: '',
          assignedStaffId: '',
          resolutionImages: [],
          resolutionDescription: '',
          resolvedBy: '',
          verificationStatus: 'pending',
          citizenFeedback: '',
          citizenRating: 0,
          duplicateFlag: nearbyDuplicate,
          isPublic: true,
          dueAtMs,
          resolvedAtMs: 0,
          createdAtMs: nowMs,
          updatedAtMs: nowMs,
          updates: [
            {
              updateId: makeDocId('upd'),
              complaintId,
              status: 'submitted',
              note: nearbyDuplicate
                ? 'Report submitted. Flagged automatically for potential nearby duplicate review.'
                : `Report submitted and auto-routed to ${autoDept}.`,
              actorId,
              actorName,
              actorRole: 'citizen',
              createdAtMs: nowMs,
            },
          ],
        };
        setSandboxComplaints((prev) => [newComplaint, ...prev]);
        setSandboxNotifications((prev) => [
          {
            notificationId: makeDocId('notif'),
            userId: actorId,
            complaintId,
            type: 'submitted',
            message: `Complaint ${complaintId} submitted and routed to ${autoDept}.`,
            isRead: false,
            createdAtMs: nowMs,
          },
          ...prev,
        ]);
        showToast(`Complaint ${complaintId} submitted successfully.`);
        return newComplaint;
      }

      if (!firebaseUser || !profile) {
        throw new Error('Please sign in before submitting a civic report.');
      }

      // Upload compressed photos into complaint_media collection so complaints doc remains tiny
      const imageRefs: string[] = [];
      for (const dataUrl of input.photoDataUrls.slice(0, BLUEPRINT_LIMITS.IMAGE_LIST_MAX)) {
        if (dataUrl.startsWith('data:image/')) {
          const mediaId = makeDocId('media');
          try {
            await setDoc(doc(db, 'complaint_media', mediaId), {
              mediaId,
              ownerId: firebaseUser.uid,
              complaintId,
              kind: 'before',
              dataUrl: dataUrl.slice(0, BLUEPRINT_LIMITS.MEDIA_DATA_URL_MAX),
              isPublic: true,
              createdAt: serverTimestamp(),
            });
            mediaCacheRef.current[mediaId] = dataUrl;
            imageRefs.push(`media:${mediaId}`);
          } catch (error) {
            handleFirestoreError(error, OperationType.CREATE, `complaint_media/${mediaId}`);
          }
        } else if (dataUrl.length <= BLUEPRINT_LIMITS.IMAGE_URL_MAX) {
          imageRefs.push(dataUrl);
        }
      }

      const complaintPath = `complaints/${complaintId}`;
      try {
        await setDoc(doc(db, 'complaints', complaintId), {
          complaintId,
          userId: firebaseUser.uid,
          reporterName: clampText(profile.name, BLUEPRINT_LIMITS.NAME_MAX),
          category: input.category,
          title: cleanTitle,
          description: cleanDesc,
          imageUrls: imageRefs,
          location: cleanLocation,
          area: cleanArea,
          latitude: input.latitude,
          longitude: input.longitude,
          priority: autoPriority,
          status: 'submitted',
          assignedDepartment: autoDept,
          assignedWorker: '',
          assignedStaffId: '',
          resolutionImages: [],
          resolutionDescription: '',
          resolvedBy: '',
          verificationStatus: 'pending',
          citizenFeedback: '',
          citizenRating: 0,
          duplicateFlag: nearbyDuplicate,
          isPublic: true,
          dueAtMs,
          resolvedAtMs: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        // Initial audit timeline entry
        const updId = makeDocId('upd');
        await setDoc(doc(db, 'complaints', complaintId, 'updates', updId), {
          updateId: updId,
          complaintId,
          status: 'submitted',
          note: clampText(
            nearbyDuplicate
              ? `Submitted and flagged for nearby duplicate check (${autoDept}).`
              : `Submitted and auto-categorized to ${autoDept}.`,
            BLUEPRINT_LIMITS.NOTE_MAX
          ),
          actorId: firebaseUser.uid,
          actorName: clampText(profile.name, BLUEPRINT_LIMITS.NAME_MAX),
          actorRole: 'citizen',
          createdAt: serverTimestamp(),
        });

        // Confirmation notification
        const notifId = makeDocId('notif');
        await setDoc(doc(db, 'notifications', notifId), {
          notificationId: notifId,
          userId: firebaseUser.uid,
          complaintId,
          type: 'submitted',
          message: clampText(
            `Complaint ${complaintId} submitted and routed to ${autoDept}.`,
            BLUEPRINT_LIMITS.NOTIFICATION_MSG_MAX
          ),
          isRead: false,
          createdAt: serverTimestamp(),
        });

        showToast(`Complaint ${complaintId} submitted to Cloud Firestore.`);
        const nowMs = Date.now();
        return {
          complaintId,
          userId: firebaseUser.uid,
          reporterName: profile.name,
          category: input.category,
          title: cleanTitle,
          description: cleanDesc,
          imageUrls: imageRefs,
          location: cleanLocation,
          area: cleanArea,
          latitude: input.latitude,
          longitude: input.longitude,
          priority: autoPriority,
          status: 'submitted',
          assignedDepartment: autoDept,
          assignedWorker: '',
          assignedStaffId: '',
          resolutionImages: [],
          resolutionDescription: '',
          resolvedBy: '',
          verificationStatus: 'pending',
          citizenFeedback: '',
          citizenRating: 0,
          duplicateFlag: nearbyDuplicate,
          isPublic: true,
          dueAtMs,
          resolvedAtMs: 0,
          createdAtMs: nowMs,
          updatedAtMs: nowMs,
        };
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, complaintPath);
      }
    },
    [complaints, isSandboxMode, currentActorProfile, firebaseUser, profile, showToast]
  );

  const updateComplaintByStaff = useCallback(
    async (input: StaffUpdateInput) => {
      const target = complaints.find((c) => c.complaintId === input.complaintId);
      if (!target) throw new Error('Complaint not found.');

      if (
        input.status === 'resolved' &&
        !hasValidResolutionProof({
          existingImages: target.resolutionImages,
          newImages: input.resolutionPhotoDataUrls,
          description: input.resolutionDescription ?? target.resolutionDescription,
        })
      ) {
        throw new Error(
          'Verified Closure Policy: Please upload an after-resolution photo or provide a detailed resolution summary (min 10 chars).'
        );
      }

      const actorName = currentActorProfile?.name || 'Municipal Staff';
      const actorId = currentActorProfile?.userId || 'demo_staff_1';
      const actorRole: UserRole = effectiveRole === 'admin' ? 'admin' : 'staff';

      const nextVerificationStatus =
        input.status === 'resolved'
          ? 'awaiting_citizen'
          : input.status === 'verified_closed'
          ? 'verified'
          : target.verificationStatus;

      const resolvedAtMs = input.status === 'resolved' ? Date.now() : target.resolvedAtMs;
      const resolvedBy = input.status === 'resolved' ? actorName : target.resolvedBy;

      if (isSandboxMode) {
        const nextResolutionImages = [
          ...target.resolutionImages,
          ...(input.resolutionPhotoDataUrls || []),
        ].slice(0, 3);
        const nowMs = Date.now();

        setSandboxComplaints((prev) =>
          prev.map((c) =>
            c.complaintId === input.complaintId
              ? {
                  ...c,
                  status: input.status,
                  priority: input.priority,
                  assignedDepartment: input.assignedDepartment,
                  assignedWorker: input.assignedWorker,
                  assignedStaffId: input.assignedStaffId,
                  resolutionImages: nextResolutionImages,
                  resolutionDescription:
                    input.resolutionDescription !== undefined
                      ? clampText(input.resolutionDescription, BLUEPRINT_LIMITS.DESCRIPTION_MAX)
                      : c.resolutionDescription,
                  resolvedBy,
                  resolvedAtMs,
                  verificationStatus: nextVerificationStatus,
                  duplicateFlag: input.duplicateFlag ?? c.duplicateFlag,
                  updatedAtMs: nowMs,
                  updates: [
                    ...(c.updates || []),
                    {
                      updateId: makeDocId('upd'),
                      complaintId: c.complaintId,
                      status: input.status,
                      note: clampText(input.note || `Status updated to ${input.status}`, BLUEPRINT_LIMITS.NOTE_MAX),
                      actorId,
                      actorName,
                      actorRole,
                      createdAtMs: nowMs,
                    },
                  ],
                }
              : c
          )
        );

        const notifType =
          input.status === 'resolved'
            ? 'verification_requested'
            : input.status === 'assigned'
            ? 'assigned'
            : input.status === 'in_progress'
            ? 'work_started'
            : 'status_change';

        setSandboxNotifications((prev) => [
          {
            notificationId: makeDocId('notif'),
            userId: target.userId,
            complaintId: target.complaintId,
            type: notifType,
            message:
              input.status === 'resolved'
                ? `${target.complaintId} marked Resolved by ${actorName}. Please inspect proof and verify closure.`
                : `${target.complaintId} updated to "${input.status.replace('_', ' ')}"${
                    input.assignedWorker ? ` · Assigned to ${input.assignedWorker}` : ''
                  }.`,
            isRead: false,
            createdAtMs: nowMs,
          },
          ...prev,
        ]);
        showToast(`Updated ${target.complaintId} successfully.`);
        return;
      }

      if (!firebaseUser || !profile) throw new Error('Authentication required.');

      // Upload new after-resolution photos to complaint_media
      const nextResRefs = [...target.resolutionImages];
      for (const dataUrl of (input.resolutionPhotoDataUrls || []).slice(0, BLUEPRINT_LIMITS.IMAGE_LIST_MAX)) {
        if (nextResRefs.length >= BLUEPRINT_LIMITS.IMAGE_LIST_MAX) break;
        if (dataUrl.startsWith('data:image/')) {
          const mediaId = makeDocId('media');
          try {
            await setDoc(doc(db, 'complaint_media', mediaId), {
              mediaId,
              ownerId: firebaseUser.uid,
              complaintId: target.complaintId,
              kind: 'after',
              dataUrl: dataUrl.slice(0, BLUEPRINT_LIMITS.MEDIA_DATA_URL_MAX),
              isPublic: true,
              createdAt: serverTimestamp(),
            });
            mediaCacheRef.current[mediaId] = dataUrl;
            nextResRefs.push(`media:${mediaId}`);
          } catch (error) {
            handleFirestoreError(error, OperationType.CREATE, `complaint_media/${mediaId}`);
          }
        } else if (dataUrl.length <= BLUEPRINT_LIMITS.IMAGE_URL_MAX) {
          nextResRefs.push(dataUrl);
        }
      }

      const path = `complaints/${target.complaintId}`;
      try {
        await updateDoc(doc(db, 'complaints', target.complaintId), {
          status: input.status,
          priority: input.priority,
          assignedDepartment: clampText(input.assignedDepartment, 80),
          assignedWorker: clampText(input.assignedWorker, BLUEPRINT_LIMITS.NAME_MAX),
          assignedStaffId: clampText(input.assignedStaffId, BLUEPRINT_LIMITS.USER_ID_MAX),
          resolutionImages: nextResRefs,
          resolutionDescription: clampText(
            input.resolutionDescription !== undefined ? input.resolutionDescription : target.resolutionDescription,
            BLUEPRINT_LIMITS.DESCRIPTION_MAX
          ),
          resolvedBy: clampText(resolvedBy, BLUEPRINT_LIMITS.NAME_MAX),
          resolvedAtMs,
          verificationStatus: nextVerificationStatus,
          duplicateFlag: input.duplicateFlag ?? target.duplicateFlag,
          updatedAt: serverTimestamp(),
        });

        const updId = makeDocId('upd');
        await setDoc(doc(db, 'complaints', target.complaintId, 'updates', updId), {
          updateId: updId,
          complaintId: target.complaintId,
          status: input.status,
          note: clampText(input.note || `Status changed to ${input.status}`, BLUEPRINT_LIMITS.NOTE_MAX),
          actorId: firebaseUser.uid,
          actorName: clampText(profile.name, BLUEPRINT_LIMITS.NAME_MAX),
          actorRole,
          createdAt: serverTimestamp(),
        });

        const notifId = makeDocId('notif');
        const notifType =
          input.status === 'resolved'
            ? 'verification_requested'
            : input.status === 'assigned'
            ? 'assigned'
            : input.status === 'in_progress'
            ? 'work_started'
            : 'status_change';

        await setDoc(doc(db, 'notifications', notifId), {
          notificationId: notifId,
          userId: target.userId,
          complaintId: target.complaintId,
          type: notifType,
          message: clampText(
            input.status === 'resolved'
              ? `${target.complaintId} marked Resolved by ${profile.name}. Please verify proof to close.`
              : `${target.complaintId} updated to ${input.status.replace('_', ' ')}${
                  input.assignedWorker ? ` (${input.assignedWorker})` : ''
                }.`,
            BLUEPRINT_LIMITS.NOTIFICATION_MSG_MAX
          ),
          isRead: false,
          createdAt: serverTimestamp(),
        });

        showToast(`Complaint ${target.complaintId} updated in Firestore.`);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [complaints, currentActorProfile, effectiveRole, isSandboxMode, firebaseUser, profile, showToast]
  );

  const verifyComplaintClosure = useCallback(
    async (complaintId: string, feedback: string, rating: number) => {
      const target = complaints.find((c) => c.complaintId === complaintId);
      if (!target) return;
      const cleanFeedback = clampText(feedback || 'Confirmed resolved by citizen.', BLUEPRINT_LIMITS.FEEDBACK_MAX);
      const cleanRating = Math.max(1, Math.min(5, Math.round(rating || 5)));

      if (isSandboxMode) {
        const nowMs = Date.now();
        setSandboxComplaints((prev) =>
          prev.map((c) =>
            c.complaintId === complaintId
              ? {
                  ...c,
                  status: 'verified_closed',
                  verificationStatus: 'verified',
                  citizenFeedback: cleanFeedback,
                  citizenRating: cleanRating,
                  updatedAtMs: nowMs,
                  updates: [
                    ...(c.updates || []),
                    {
                      updateId: makeDocId('upd'),
                      complaintId,
                      status: 'verified_closed',
                      note: `Citizen verified closure (${cleanRating}/5): ${cleanFeedback}`,
                      actorId: currentActorProfile?.userId || 'demo_citizen_1',
                      actorName: currentActorProfile?.name || 'Citizen',
                      actorRole: 'citizen',
                      createdAtMs: nowMs,
                    },
                  ],
                }
              : c
          )
        );
        showToast(`${complaintId} is now Verified & Closed.`);
        return;
      }

      if (!firebaseUser || !profile) return;
      const path = `complaints/${complaintId}`;
      try {
        await updateDoc(doc(db, 'complaints', complaintId), {
          status: 'verified_closed',
          verificationStatus: 'verified',
          citizenFeedback: cleanFeedback,
          citizenRating: cleanRating,
          updatedAt: serverTimestamp(),
        });

        const updId = makeDocId('upd');
        await setDoc(doc(db, 'complaints', complaintId, 'updates', updId), {
          updateId: updId,
          complaintId,
          status: 'verified_closed',
          note: clampText(`Citizen confirmed resolution (${cleanRating}/5): ${cleanFeedback}`, BLUEPRINT_LIMITS.NOTE_MAX),
          actorId: firebaseUser.uid,
          actorName: clampText(profile.name, BLUEPRINT_LIMITS.NAME_MAX),
          actorRole: 'citizen',
          createdAt: serverTimestamp(),
        });

        showToast(`${complaintId} Verified & Closed.`);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [complaints, isSandboxMode, currentActorProfile, firebaseUser, profile, showToast]
  );

  const reopenComplaint = useCallback(
    async (complaintId: string, reason: string) => {
      const target = complaints.find((c) => c.complaintId === complaintId);
      if (!target) return;
      const cleanReason = clampText(reason || 'Issue still persists on site.', BLUEPRINT_LIMITS.FEEDBACK_MAX);

      if (isSandboxMode) {
        const nowMs = Date.now();
        setSandboxComplaints((prev) =>
          prev.map((c) =>
            c.complaintId === complaintId
              ? {
                  ...c,
                  status: 'reopened',
                  verificationStatus: 'reopened',
                  citizenFeedback: cleanReason,
                  citizenRating: 1,
                  updatedAtMs: nowMs,
                  updates: [
                    ...(c.updates || []),
                    {
                      updateId: makeDocId('upd'),
                      complaintId,
                      status: 'reopened',
                      note: `Reopened by citizen: ${cleanReason}`,
                      actorId: currentActorProfile?.userId || 'demo_citizen_1',
                      actorName: currentActorProfile?.name || 'Citizen',
                      actorRole: 'citizen',
                      createdAtMs: nowMs,
                    },
                  ],
                }
              : c
          )
        );
        setSandboxNotifications((prev) => [
          {
            notificationId: makeDocId('notif'),
            userId: target.userId,
            complaintId,
            type: 'reopened',
            message: `${complaintId} was reopened for municipal follow-up.`,
            isRead: false,
            createdAtMs: nowMs,
          },
          ...prev,
        ]);
        showToast(`${complaintId} reopened and escalated to municipal team.`);
        return;
      }

      if (!firebaseUser || !profile) return;
      const path = `complaints/${complaintId}`;
      try {
        await updateDoc(doc(db, 'complaints', complaintId), {
          status: 'reopened',
          verificationStatus: 'reopened',
          citizenFeedback: cleanReason,
          citizenRating: 1,
          updatedAt: serverTimestamp(),
        });

        const updId = makeDocId('upd');
        await setDoc(doc(db, 'complaints', complaintId, 'updates', updId), {
          updateId: updId,
          complaintId,
          status: 'reopened',
          note: clampText(`Reopened by citizen: ${cleanReason}`, BLUEPRINT_LIMITS.NOTE_MAX),
          actorId: firebaseUser.uid,
          actorName: clampText(profile.name, BLUEPRINT_LIMITS.NAME_MAX),
          actorRole: 'citizen',
          createdAt: serverTimestamp(),
        });

        const notifId = makeDocId('notif');
        await setDoc(doc(db, 'notifications', notifId), {
          notificationId: notifId,
          userId: firebaseUser.uid,
          complaintId,
          type: 'reopened',
          message: clampText(`${complaintId} reopened for municipal review.`, BLUEPRINT_LIMITS.NOTIFICATION_MSG_MAX),
          isRead: false,
          createdAt: serverTimestamp(),
        });

        showToast(`${complaintId} reopened.`);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [complaints, isSandboxMode, currentActorProfile, firebaseUser, profile, showToast]
  );

  const fetchComplaintUpdates = useCallback(
    async (complaintId: string): Promise<ComplaintUpdateEntry[]> => {
      if (isSandboxMode) {
        const found = sandboxComplaints.find((c) => c.complaintId === complaintId);
        return found?.updates || [];
      }
      if (!firebaseUser) return [];
      const path = `complaints/${complaintId}/updates`;
      try {
        const q = query(collection(db, 'complaints', complaintId, 'updates'), orderBy('createdAt', 'asc'), limit(30));
        const snap = await getDocs(q);
        return snap.docs.map((dSnap) => {
          const d = dSnap.data();
          return {
            updateId: d.updateId,
            complaintId: d.complaintId,
            status: d.status as ComplaintStatus,
            note: d.note,
            actorId: d.actorId,
            actorName: d.actorName,
            actorRole: d.actorRole as UserRole,
            createdAtMs: tsToMs(d.createdAt),
          };
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    },
    [isSandboxMode, sandboxComplaints, firebaseUser]
  );

  const resolveMediaUrl = useCallback(async (refUrl: string): Promise<string> => {
    if (!refUrl.startsWith('media:')) return refUrl;
    const mediaId = refUrl.slice(6);
    if (mediaCacheRef.current[mediaId]) return mediaCacheRef.current[mediaId];
    try {
      const snap = await getDoc(doc(db, 'complaint_media', mediaId));
      if (snap.exists()) {
        const url = String(snap.data().dataUrl || '');
        mediaCacheRef.current[mediaId] = url;
        return url;
      }
    } catch (error) {
      console.error('Failed to resolve complaint media:', error);
    }
    return '';
  }, []);

  const markNotificationRead = useCallback(
    async (notificationId: string) => {
      if (isSandboxMode) {
        setSandboxNotifications((prev) =>
          prev.map((n) => (n.notificationId === notificationId ? { ...n, isRead: true } : n))
        );
        return;
      }
      if (!firebaseUser) return;
      try {
        await updateDoc(doc(db, 'notifications', notificationId), { isRead: true });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `notifications/${notificationId}`);
      }
    },
    [isSandboxMode, firebaseUser]
  );

  const markAllNotificationsRead = useCallback(async () => {
    if (isSandboxMode) {
      setSandboxNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      return;
    }
    if (!firebaseUser) return;
    const unread = liveNotifications.filter((n) => !n.isRead);
    if (unread.length === 0) return;
    try {
      const batch = writeBatch(db);
      for (const n of unread) {
        batch.update(doc(db, 'notifications', n.notificationId), { isRead: true });
      }
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'notifications');
    }
  }, [isSandboxMode, firebaseUser, liveNotifications]);

  const updateUserRoleByAdmin = useCallback(
    async (userId: string, role: UserRole, department = '') => {
      const targetUser = allUsers.find((u) => u.userId === userId);
      if (targetUser?.email.toLowerCase() === MAIN_ADMIN_EMAIL.toLowerCase() && role !== 'admin') {
        showToast('Main Administrator role cannot be downgraded.');
        return;
      }
      if (!isMainAdmin && (role === 'admin' || targetUser?.role === 'admin')) {
        showToast('Only the Main Administrator can grant or revoke Admin roles.');
        return;
      }

      if (isSandboxMode) {
        setSandboxUsers((prev) =>
          prev.map((u) => (u.userId === userId ? { ...u, role, department, updatedAtMs: Date.now() } : u))
        );
        showToast(`Updated user role to ${role}.`);
        return;
      }
      if (!firebaseUser || effectiveRole !== 'admin') return;
      try {
        await updateDoc(doc(db, 'users', userId), {
          role,
          department: clampText(department, 80),
          updatedAt: serverTimestamp(),
        });
        setLiveUsers((prev) =>
          prev.map((u) => (u.userId === userId ? { ...u, role, department, updatedAtMs: Date.now() } : u))
        );
        showToast(`User role updated to ${role}.`);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${userId}`);
      }
    },
    [allUsers, isMainAdmin, isSandboxMode, firebaseUser, effectiveRole, showToast]
  );

  const addStaffMember = useCallback(
    async (member: Omit<StaffMember, 'staffId' | 'updatedAtMs' | 'isActive'>) => {
      const staffId = makeDocId('staff');
      if (isSandboxMode) {
        setSandboxStaff((prev) => [
          ...prev,
          { ...member, staffId, isActive: true, updatedAtMs: Date.now() },
        ]);
        showToast(`Added staff member ${member.name}.`);
        return;
      }
      if (!firebaseUser || effectiveRole !== 'admin') return;
      try {
        await setDoc(doc(db, 'staff', staffId), {
          staffId,
          name: clampText(member.name, BLUEPRINT_LIMITS.NAME_MAX),
          department: member.department,
          zone: clampText(member.zone, BLUEPRINT_LIMITS.AREA_MAX),
          availability: member.availability,
          activeCount: Math.max(0, Math.min(500, member.activeCount)),
          resolvedCount: Math.max(0, Math.min(10000, member.resolvedCount)),
          isActive: true,
          updatedAt: serverTimestamp(),
        });
        showToast(`Staff member ${member.name} added.`);
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `staff/${staffId}`);
      }
    },
    [isSandboxMode, firebaseUser, effectiveRole, showToast]
  );

  const updateStaffAvailability = useCallback(
    async (staffId: string, availability: StaffAvailability) => {
      if (isSandboxMode) {
        setSandboxStaff((prev) =>
          prev.map((s) => (s.staffId === staffId ? { ...s, availability, updatedAtMs: Date.now() } : s))
        );
        return;
      }
      if (!firebaseUser) return;
      try {
        await updateDoc(doc(db, 'staff', staffId), {
          availability,
          updatedAt: serverTimestamp(),
        });
        showToast('Staff availability updated.');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `staff/${staffId}`);
      }
    },
    [isSandboxMode, firebaseUser, showToast]
  );

  const value: CivicContextValue = {
    language,
    setLanguage,
    t: TRANSLATIONS[language],
    portalView,
    setPortalView,
    isSandboxMode,
    sandboxRole,
    enterSandboxMode,
    exitSandboxMode,
    authReady,
    firebaseUser,
    profile: currentActorProfile,
    effectiveRole,
    isMainAdmin,
    emailNeedsVerification,
    isSignedIn,
    authError,
    clearAuthError,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    resendVerificationEmail,
    refreshAuthUser,
    logOut,
    updateOwnProfile,
    complaints,
    staffList,
    notifications,
    allUsers,
    adminRequests,
    myAdminRequest,
    loadingData,
    canSeedLive,
    isSeeding,
    seedSampleDataToFirestore,
    submitComplaint,
    updateComplaintByStaff,
    verifyComplaintClosure,
    reopenComplaint,
    fetchComplaintUpdates,
    resolveMediaUrl,
    markNotificationRead,
    markAllNotificationsRead,
    updateUserRoleByAdmin,
    addStaffMember,
    updateStaffAvailability,
    submitAdminAccessRequest,
    reviewAdminAccessRequest,
    trackedComplaintId,
    setTrackedComplaintId,
    toastMessage,
    showToast,
  };

  return <CivicContext.Provider value={value}>{children}</CivicContext.Provider>;
}

export function useCivic(): CivicContextValue {
  const ctx = useContext(CivicContext);
  if (!ctx) throw new Error('useCivic must be used within CivicProvider');
  return ctx;
}
