import React, { useState } from 'react';
import { Clock, Lock, MailCheck, RefreshCw, ShieldAlert, ShieldCheck, XCircle } from 'lucide-react';
import { useCivic } from '../context/CivicContext';
import { AppPortalView, BLUEPRINT_LIMITS, DEPARTMENTS, MAIN_ADMIN_EMAIL, MunicipalDepartment } from '../types/civic';

interface AdminAccessGateProps {
  onOpenAuth: (target?: AppPortalView) => void;
}

export function AdminAccessGate({ onOpenAuth }: AdminAccessGateProps) {
  const {
    isSignedIn,
    profile,
    emailNeedsVerification,
    myAdminRequest,
    submitAdminAccessRequest,
    resendVerificationEmail,
    refreshAuthUser,
    enterSandboxMode,
    setPortalView,
    logOut,
  } = useCivic();

  const [department, setDepartment] = useState<MunicipalDepartment>(DEPARTMENTS[6]);
  const [reason, setReason] = useState('');
  const [showResubmitForm, setShowResubmitForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await submitAdminAccessRequest(department, reason);
      setReason('');
      setShowResubmitForm(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to submit Admin access request.');
    } finally {
      setSubmitting(false);
    }
  };

  // Case 1: Not signed in yet
  if (!isSignedIn) {
    return (
      <div className="max-w-xl mx-auto px-4 py-14">
        <div className="bg-white border border-slate-200 rounded-2xl p-7 sm:p-8 text-center space-y-5">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-[#0F5132] flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-bold text-slate-950">Administrator Portal Access</h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Sign in as the Main Administrator (<span className="font-mono font-semibold text-slate-900">{MAIN_ADMIN_EMAIL}</span>) for direct access to citywide operations, issue resolution tracking, worker performance, and approval controls.
            </p>
            <p className="text-xs text-slate-500 leading-relaxed">
              New administrators who sign up must wait for explicit Main Admin approval before any Admin Portal data is displayed.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => onOpenAuth('admin')}
              className="px-5 py-2.5 rounded-xl bg-[#0F5132] text-white text-sm font-semibold hover:bg-[#0B3D25] transition-colors"
            >
              Open Admin Login / Sign Up
            </button>
            <button
              type="button"
              onClick={() => enterSandboxMode('admin')}
              className="px-5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-800 text-sm font-semibold hover:bg-slate-50 transition-colors"
            >
              Explore Admin Demo Sandbox
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Case 2: Signed in via Email/Password, but email verification pending
  if (emailNeedsVerification) {
    return (
      <div className="max-w-xl mx-auto px-4 py-14">
        <div className="bg-white border border-amber-200 rounded-2xl p-7 sm:p-8 space-y-5">
          <div className="flex items-start gap-3">
            <MailCheck className="w-6 h-6 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <h1 className="text-xl font-bold text-slate-950">Verify Your Email Address First</h1>
              <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                You are signed in as <span className="font-mono font-semibold text-slate-900">{profile?.email}</span>, but your email has not been verified yet. Click the verification link sent to your inbox, then refresh below to activate access or submit your Admin approval request.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void refreshAuthUser()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F5132] text-white text-xs font-semibold hover:bg-[#0B3D25]"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              I&apos;ve Verified — Refresh Access
            </button>
            <button
              type="button"
              onClick={() => void resendVerificationEmail()}
              className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              Resend Verification Email
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Case 3: Pending approval from Main Admin (zero admin data exposed)
  if (myAdminRequest?.status === 'pending') {
    return (
      <div className="max-w-xl mx-auto px-4 py-14">
        <div className="bg-white border border-amber-200 rounded-2xl p-7 sm:p-8 space-y-5">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-semibold text-amber-800 uppercase tracking-wide">Approval Pending</p>
              <h1 className="text-xl font-bold text-slate-950 mt-0.5">
                Waiting for Main Admin Permission
              </h1>
              <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                Your request to access the CIVIC CARE Administrator Portal has been sent to the Main Administrator (
                <span className="font-mono font-semibold text-slate-900">{MAIN_ADMIN_EMAIL}</span>). All administrative data remains hidden until approved.
              </p>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1.5 text-slate-700">
            <div>
              <span className="font-semibold text-slate-900">Applicant:</span> {myAdminRequest.name} (
              <span className="font-mono">{myAdminRequest.email}</span>)
            </div>
            <div>
              <span className="font-semibold text-slate-900">Department:</span> {myAdminRequest.department}
            </div>
            <div>
              <span className="font-semibold text-slate-900">Reason:</span> {myAdminRequest.reason}
            </div>
            <div>
              <span className="font-semibold text-slate-900">Submitted:</span>{' '}
              {new Date(myAdminRequest.createdAtMs).toLocaleString()}
            </div>
          </div>

          <p className="text-xs text-slate-500">
            This page updates automatically in real time as soon as the Main Admin approves or rejects your request.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => setPortalView('citizen')}
              className="px-4 py-2 rounded-xl bg-[#0F5132] text-white text-xs font-semibold hover:bg-[#0B3D25]"
            >
              Return to Citizen Portal
            </button>
            <button
              type="button"
              onClick={() => void logOut()}
              className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Sign Out &amp; Switch Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Case 4: Rejected by Main Admin (strictly no admin data shown)
  if (myAdminRequest?.status === 'rejected' && !showResubmitForm) {
    return (
      <div className="max-w-xl mx-auto px-4 py-14">
        <div className="bg-white border border-red-200 rounded-2xl p-7 sm:p-8 space-y-5">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-50 text-red-700 flex items-center justify-center shrink-0">
              <XCircle className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-semibold text-red-700 uppercase tracking-wide">Access Denied</p>
              <h1 className="text-xl font-bold text-slate-950 mt-0.5">
                Admin Access Request Rejected
              </h1>
              <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                The Main Administrator did not approve Administrator access for{' '}
                <span className="font-mono font-semibold text-slate-900">{profile?.email}</span>. Administrator portal data is not accessible to this account.
              </p>
            </div>
          </div>

          {myAdminRequest.reviewNote && (
            <div className="p-4 rounded-xl bg-red-50/70 border border-red-200 text-xs text-red-900">
              <span className="font-semibold">Main Admin Note:</span> {myAdminRequest.reviewNote}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => setPortalView('citizen')}
              className="px-4 py-2 rounded-xl bg-[#0F5132] text-white text-xs font-semibold hover:bg-[#0B3D25]"
            >
              Go to Citizen Portal
            </button>
            <button
              type="button"
              onClick={() => {
                setDepartment(
                  (DEPARTMENTS.includes(myAdminRequest.department as MunicipalDepartment)
                    ? myAdminRequest.department
                    : DEPARTMENTS[6]) as MunicipalDepartment
                );
                setReason('');
                setShowResubmitForm(true);
              }}
              className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              Submit Revised Request
            </button>
            <button
              type="button"
              onClick={() => void logOut()}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Switch Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Case 5: Signed in as non-admin with no pending request yet (or resubmitting)
  return (
    <div className="max-w-xl mx-auto px-4 py-12">
      <div className="bg-white border border-slate-200 rounded-2xl p-7 sm:p-8 space-y-6">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-[#0F5132] flex items-center justify-center shrink-0">
            <ShieldAlert className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-950">Request Administrator Approval</h1>
            <p className="text-sm text-slate-600 mt-1 leading-relaxed">
              Signed in as <span className="font-mono font-semibold text-slate-900">{profile?.email}</span>. To protect municipal records, new administrators require explicit approval from the Main Admin (
              <span className="font-mono font-semibold text-slate-900">{MAIN_ADMIN_EMAIL}</span>) before any Admin Portal data is shown.
            </p>
          </div>
        </div>

        <form onSubmit={handleRequestSubmit} className="space-y-4">
          <div>
            <label htmlFor="req-admin-dept" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Department / Office
            </label>
            <select
              id="req-admin-dept"
              value={department}
              onChange={(e) => setDepartment(e.target.value as MunicipalDepartment)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white text-slate-900"
            >
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="req-admin-reason" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Why do you need Administrator access? *
            </label>
            <textarea
              id="req-admin-reason"
              required
              rows={3}
              minLength={BLUEPRINT_LIMITS.REASON_MIN}
              maxLength={BLUEPRINT_LIMITS.REASON_MAX}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Describe your official municipal role, ward jurisdiction, and reason for requesting admin login..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F5132]/30"
            />
          </div>

          {errorMsg && (
            <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
              {errorMsg}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F5132] text-white text-sm font-semibold hover:bg-[#0B3D25] disabled:opacity-60"
            >
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              {submitting ? 'Sending Request...' : 'Request Main Admin Approval'}
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('admin')}
              className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              Sign In as Main Admin Instead
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
