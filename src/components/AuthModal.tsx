import React, { useEffect, useRef, useState } from 'react';
import { Building2, KeyRound, Mail, Shield, ShieldCheck, User, X } from 'lucide-react';
import { useCivic } from '../context/CivicContext';
import { AppPortalView, DEPARTMENTS, MAIN_ADMIN_EMAIL, MunicipalDepartment } from '../types/civic';

interface AuthModalProps {
  open: boolean;
  targetPortal?: AppPortalView;
  onClose: () => void;
}

export function AuthModal({ open, targetPortal, onClose }: AuthModalProps) {
  const {
    t,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    enterSandboxMode,
    authError,
    clearAuthError,
    isSignedIn,
    effectiveRole,
    profile,
    myAdminRequest,
    setPortalView,
  } = useCivic();

  const primaryButtonRef = useRef<HTMLButtonElement>(null);
  const [authTab, setAuthTab] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [requestAdminAccess, setRequestAdminAccess] = useState(targetPortal === 'admin');
  const [department, setDepartment] = useState<MunicipalDepartment>(DEPARTMENTS[6]);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    clearAuthError();
    setRequestAdminAccess(targetPortal === 'admin');
    const prevFocused = document.activeElement as HTMLElement | null;
    primaryButtonRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      prevFocused?.focus();
    };
  }, [open, onClose, targetPortal, clearAuthError]);

  if (!open) return null;

  const handleGoogleSignIn = async () => {
    setBusy(true);
    try {
      const ok = await signInWithGoogle(targetPortal);
      if (ok) onClose();
    } finally {
      setBusy(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (authTab === 'signin') {
        const ok = await signInWithEmail(email, password, targetPortal);
        if (ok) onClose();
      } else {
        const ok = await signUpWithEmail({
          name,
          email,
          password,
          requestAdminAccess,
          department,
          reason,
          targetPortal: requestAdminAccess ? 'admin' : targetPortal,
        });
        if (ok) onClose();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      aria-describedby="auth-modal-desc"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-6 sm:p-7 relative my-auto max-h-[92vh] overflow-y-auto">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-lg text-slate-500 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5132]"
          aria-label="Close sign in dialog"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="mb-5">
          <p className="text-xs font-semibold text-[#0F5132] mb-1">CIVIC CARE Portal Access</p>
          <h2 id="auth-modal-title" className="text-2xl font-bold text-slate-900">
            {targetPortal === 'admin' ? 'Administrator Sign In & Approval' : 'Sign in to connect with Cloud Firestore'}
          </h2>
          <p id="auth-modal-desc" className="text-sm text-slate-600 mt-1.5 leading-relaxed">
            {targetPortal === 'admin'
              ? `Main Admin (${MAIN_ADMIN_EMAIL}) has direct full access. New administrators who sign up must be approved by the Main Admin before viewing any city data.`
              : 'Authenticate with Google or Email & Password to submit reports, track progress, and verify fixes.'}
          </p>
        </div>

        {isSignedIn && effectiveRole !== 'admin' && targetPortal === 'admin' && (
          <div className="mb-4 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-2">
            <p>
              Signed in as <strong className="font-mono">{profile?.email}</strong> ({effectiveRole}).{' '}
              {myAdminRequest?.status === 'pending'
                ? 'Your Admin access request is currently pending Main Admin approval.'
                : myAdminRequest?.status === 'rejected'
                ? 'Your previous Admin access request was rejected by the Main Admin.'
                : 'To view Admin Portal data, request approval from the Main Admin or sign in with the Main Admin account.'}
            </p>
            <button
              type="button"
              onClick={() => {
                setPortalView('admin');
                onClose();
              }}
              className="font-semibold text-[#0F5132] underline"
            >
              Go to Admin Access Request page
            </button>
          </div>
        )}

        {isSignedIn && effectiveRole === 'citizen' && targetPortal === 'staff' && (
          <div className="mb-4 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
            Your signed-in account currently has Citizen permissions. An Administrator can promote your account to Municipal Staff in the Admin Portal, or you can explore Staff workflows in Demo Sandbox below.
          </div>
        )}

        {authError && (
          <div role="alert" className="mb-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
            {authError}
          </div>
        )}

        {/* Google One-Tap Sign-In */}
        <button
          ref={primaryButtonRef}
          type="button"
          disabled={busy}
          onClick={handleGoogleSignIn}
          className="w-full py-3 px-4 rounded-xl bg-[#0F5132] text-white text-sm font-semibold hover:bg-[#0B3D25] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#0F5132] transition-colors flex items-center justify-center gap-2.5"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="currentColor"
              d="M21.35 11.1h-9.18v2.92h5.27c-.23 1.24-.92 2.29-1.95 3v2.48h3.15c1.85-1.7 2.91-4.21 2.91-7.18 0-.42-.04-.83-.2-1.22z"
            />
            <path
              fill="currentColor"
              d="M12.17 22c2.64 0 4.86-.88 6.48-2.38l-3.15-2.48c-.88.59-2 .94-3.33.94-2.56 0-4.73-1.73-5.51-4.05H3.41v2.56C5.03 19.8 8.34 22 12.17 22z"
            />
            <path
              fill="currentColor"
              d="M6.66 14.03a5.88 5.88 0 0 1 0-3.76V7.71H3.41a9.82 9.82 0 0 0 0 8.88l3.25-2.56z"
            />
            <path
              fill="currentColor"
              d="M12.17 6.22c1.44 0 2.73.5 3.74 1.47l2.8-2.8C17.02 3.31 14.8 2.3 12.17 2.3 8.34 2.3 5.03 4.5 3.41 7.71l3.25 2.56c.78-2.32 2.95-4.05 5.51-4.05z"
            />
          </svg>
          {t.btnSignInGoogle}
        </button>

        {/* Email & Password Sign In / New Admin Sign Up */}
        <div className="my-5 border-t border-slate-200 relative">
          <span className="absolute left-1/2 -translate-x-1/2 -top-2.5 bg-white px-3 text-[11px] font-medium text-slate-500">
            Or use Email & Password
          </span>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg mb-4" role="tablist" aria-label="Email authentication mode">
          <button
            type="button"
            role="tab"
            aria-selected={authTab === 'signin'}
            onClick={() => {
              setAuthTab('signin');
              clearAuthError();
            }}
            className={`flex-1 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              authTab === 'signin' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={authTab === 'signup'}
            onClick={() => {
              setAuthTab('signup');
              clearAuthError();
            }}
            className={`flex-1 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              authTab === 'signup' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Sign Up / Request Admin
          </button>
        </div>

        <form onSubmit={handleEmailSubmit} className="space-y-3">
          {authTab === 'signup' && (
            <div>
              <label htmlFor="auth-name" className="block text-xs font-semibold text-slate-700 mb-1">
                Full Name
              </label>
              <input
                id="auth-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Syed Shahid"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F5132]/30"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs font-semibold text-slate-700 mb-1">
              Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={targetPortal === 'admin' ? MAIN_ADMIN_EMAIL : 'name@example.com'}
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F5132]/30"
              />
            </div>
          </div>

          <div>
            <label htmlFor="auth-password" className="block text-xs font-semibold text-slate-700 mb-1">
              Password
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                id="auth-password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F5132]/30"
              />
            </div>
          </div>

          {authTab === 'signup' && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
              <label className="flex items-start gap-2 text-xs text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={requestAdminAccess}
                  onChange={(e) => setRequestAdminAccess(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-[#0F5132] focus:ring-[#0F5132]"
                />
                <span>
                  <strong className="font-semibold">Request Administrator Portal Access</strong>
                  <span className="block text-[11px] text-slate-500">
                    Requires explicit Main Admin ({MAIN_ADMIN_EMAIL}) approval before any admin data is visible.
                  </span>
                </span>
              </label>

              {requestAdminAccess && email.trim().toLowerCase() !== MAIN_ADMIN_EMAIL.toLowerCase() && (
                <div className="space-y-2 pt-1">
                  <div>
                    <label htmlFor="auth-admin-dept" className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Municipal Department
                    </label>
                    <select
                      id="auth-admin-dept"
                      value={department}
                      onChange={(e) => setDepartment(e.target.value as MunicipalDepartment)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs text-slate-900"
                    >
                      {DEPARTMENTS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="auth-admin-reason" className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Role & Reason for Admin Access
                    </label>
                    <textarea
                      id="auth-admin-reason"
                      rows={2}
                      required={requestAdminAccess}
                      minLength={5}
                      maxLength={400}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="e.g. Ward Supervisor overseeing road repairs and crew dispatch..."
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs text-slate-900"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 px-4 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-60 transition-colors"
          >
            {busy
              ? 'Please wait...'
              : authTab === 'signin'
              ? 'Sign In with Email & Password'
              : requestAdminAccess
              ? 'Create Account & Request Main Admin Approval'
              : 'Create Account'}
          </button>
        </form>

        <div className="mt-3 p-2.5 rounded-lg bg-emerald-50/70 border border-emerald-200 flex items-start gap-2 text-[11px] text-emerald-950">
          <ShieldCheck className="w-4 h-4 text-[#0F5132] shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            <strong>Main Admin:</strong> <span className="font-mono">{MAIN_ADMIN_EMAIL}</span>. Sign in with Google for instant Main Admin access, or enable Email/Password in Firebase Console to use your chosen password.
          </span>
        </div>

        <div className="my-5 border-t border-slate-200 relative">
          <span className="absolute left-1/2 -translate-x-1/2 -top-2.5 bg-white px-3 text-xs font-medium text-slate-500">
            Or test all roles locally
          </span>
        </div>

        <div className="space-y-2.5">
          <p className="text-xs font-semibold text-slate-700">Interactive Demo Sandbox (Sample Data Only)</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => {
                enterSandboxMode('citizen');
                onClose();
              }}
              className="p-3 rounded-xl border border-slate-200 hover:border-[#0F5132] hover:bg-emerald-50/40 text-left transition-colors"
            >
              <User className="w-4 h-4 text-[#0F5132] mb-1.5" />
              <div className="text-xs font-bold text-slate-900">Citizen</div>
              <div className="text-[11px] text-slate-500">Report & verify</div>
            </button>
            <button
              type="button"
              onClick={() => {
                enterSandboxMode('staff');
                onClose();
              }}
              className="p-3 rounded-xl border border-slate-200 hover:border-[#0F5132] hover:bg-emerald-50/40 text-left transition-colors"
            >
              <Building2 className="w-4 h-4 text-blue-700 mb-1.5" />
              <div className="text-xs font-bold text-slate-900">Municipal Staff</div>
              <div className="text-[11px] text-slate-500">Dispatch & resolve</div>
            </button>
            <button
              type="button"
              onClick={() => {
                enterSandboxMode('admin');
                onClose();
              }}
              className="p-3 rounded-xl border border-slate-200 hover:border-[#0F5132] hover:bg-emerald-50/40 text-left transition-colors"
            >
              <Shield className="w-4 h-4 text-slate-800 mb-1.5" />
              <div className="text-xs font-bold text-slate-900">Administrator</div>
              <div className="text-[11px] text-slate-500">Analytics & roles</div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
