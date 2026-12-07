import React, { useEffect, useRef } from 'react';
import { Building2, Shield, User, X } from 'lucide-react';
import { useCivic } from '../context/CivicContext';
import { AppPortalView } from '../types/civic';

interface AuthModalProps {
  open: boolean;
  targetPortal?: AppPortalView;
  onClose: () => void;
}

export function AuthModal({ open, targetPortal, onClose }: AuthModalProps) {
  const { t, signInWithGoogle, enterSandboxMode, authError, isSignedIn, effectiveRole } = useCivic();
  const primaryButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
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
  }, [open, onClose]);

  if (!open) return null;

  const handleGoogleSignIn = async () => {
    await signInWithGoogle(targetPortal);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      aria-describedby="auth-modal-desc"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-6 sm:p-8 relative">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-lg text-slate-500 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5132]"
          aria-label="Close sign in dialog"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="mb-6">
          <p className="text-xs font-semibold text-[#0F5132] mb-1">CIVIC CARE Portal Access</p>
          <h2 id="auth-modal-title" className="text-2xl font-bold text-slate-900">
            Sign in to connect with Cloud Firestore
          </h2>
          <p id="auth-modal-desc" className="text-sm text-slate-600 mt-1.5 leading-relaxed">
            Authenticate with Google to submit persistent reports, upload proof photos, and receive real-time status updates.
          </p>
        </div>

        {isSignedIn && effectiveRole === 'citizen' && (targetPortal === 'staff' || targetPortal === 'admin') && (
          <div className="mb-5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
            Your signed-in account currently has Citizen permissions. An Administrator can promote your account to Municipal Staff in the Admin Portal, or you can explore the Staff/Admin workflows right now in Demo Sandbox below.
          </div>
        )}

        {authError && (
          <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
            {authError}
          </div>
        )}

        <button
          ref={primaryButtonRef}
          type="button"
          onClick={handleGoogleSignIn}
          className="w-full py-3 px-4 rounded-xl bg-[#0F5132] text-white text-sm font-semibold hover:bg-[#0B3D25] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#0F5132] transition-colors flex items-center justify-center gap-2.5"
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

        <p className="text-[11px] text-slate-500 mt-3 leading-relaxed">
          Phone number & language preferences can be saved inside your Citizen Profile after sign-in. To also enable Email/Password or SMS OTP providers, activate them under Firebase Console → Authentication → Sign-in method.
        </p>

        <div className="my-6 border-t border-slate-200 relative">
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
