import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  MapPin,
  RotateCcw,
  ShieldCheck,
  Star,
  UserCheck,
} from 'lucide-react';
import { Complaint, ComplaintUpdateEntry, TIMELINE_STAGES } from '../types/civic';
import { useCivic } from '../context/CivicContext';
import { CivicPhoto } from './CivicPhoto';

interface ComplaintTimelineProps {
  complaint: Complaint;
  canCitizenVerify?: boolean;
  onClose?: () => void;
}

function formatDate(ms: number): string {
  if (!ms) return '—';
  return new Date(ms).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function stageIndex(status: Complaint['status']): number {
  if (status === 'reopened') return 3;
  return TIMELINE_STAGES.indexOf(status);
}

export function ComplaintTimeline({ complaint, canCitizenVerify = false, onClose }: ComplaintTimelineProps) {
  const { t, fetchComplaintUpdates, verifyComplaintClosure, reopenComplaint } = useCivic();
  const [updates, setUpdates] = useState<ComplaintUpdateEntry[]>(complaint.updates || []);
  const [loadingUpdates, setLoadingUpdates] = useState(false);

  const [feedback, setFeedback] = useState('');
  const [rating, setRating] = useState(5);
  const [reopenMode, setReopenMode] = useState(false);
  const [reopenReason, setReopenReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    setLoadingUpdates(true);
    void fetchComplaintUpdates(complaint.complaintId)
      .then((list) => {
        if (active) setUpdates(list);
      })
      .finally(() => {
        if (active) setLoadingUpdates(false);
      });
    return () => {
      active = false;
    };
  }, [complaint.complaintId, complaint.updatedAtMs, fetchComplaintUpdates]);

  const currentIdx = stageIndex(complaint.status);
  const isOverdue =
    complaint.dueAtMs > 0 &&
    complaint.dueAtMs < Date.now() &&
    complaint.status !== 'resolved' &&
    complaint.status !== 'verified_closed';

  const handleConfirmVerify = async () => {
    setSubmitting(true);
    try {
      await verifyComplaintClosure(complaint.complaintId, feedback, rating);
      setFeedback('');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReopen = async () => {
    if (reopenReason.trim().length < 5) return;
    setSubmitting(true);
    try {
      await reopenComplaint(complaint.complaintId, reopenReason);
      setReopenMode(false);
      setReopenReason('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
      {/* Header Summary */}
      <div className="p-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-mono tabular-nums">
            <span className="font-semibold text-slate-900">{complaint.complaintId}</span>
            <span aria-hidden="true">·</span>
            <span>{t.categories[complaint.category]}</span>
            <span aria-hidden="true">·</span>
            <span
              className={
                complaint.priority === 'urgent'
                  ? 'text-red-700 font-semibold'
                  : complaint.priority === 'high'
                  ? 'text-orange-700 font-semibold'
                  : 'text-slate-700 font-medium'
              }
            >
              {t.priorities[complaint.priority]} priority
            </span>
            {isOverdue && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-red-700 font-semibold">Overdue SLA</span>
              </>
            )}
            {complaint.duplicateFlag && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-700 font-semibold">Possible Nearby Duplicate</span>
              </>
            )}
          </div>
          <h3 className="text-xl font-bold text-slate-900 leading-snug">{complaint.title}</h3>
          <p className="text-sm text-slate-600 leading-relaxed max-w-3xl">{complaint.description}</p>
          <div className="flex flex-wrap items-center gap-3 pt-2 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-[#0F5132]" />
              {complaint.location} ({complaint.area})
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {complaint.latitude.toFixed(4)}, {complaint.longitude.toFixed(4)}
            </span>
            <span aria-hidden="true">·</span>
            <span>Submitted {formatDate(complaint.createdAtMs)}</span>
          </div>
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 self-start"
          >
            Close Detail
          </button>
        )}
      </div>

      {/* Visual 6-Stage Progress Timeline */}
      <div className="p-6 border-b border-slate-200 bg-[#FAFCFB]">
        <div className="flex items-center justify-between gap-4 mb-5">
          <h4 className="text-sm font-bold text-slate-900">{t.timelineTitle}</h4>
          <span className="text-xs font-medium text-slate-600">
            {complaint.assignedDepartment || 'Pending Dispatch'}
            {complaint.assignedWorker ? ` · ${complaint.assignedWorker}` : ''}
          </span>
        </div>

        {complaint.status === 'reopened' && (
          <div className="mb-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold">Complaint Reopened by Citizen:</span>{' '}
              {complaint.citizenFeedback || 'Issue was reported as still persisting and returned to municipal staff.'}
            </div>
          </div>
        )}

        <ol className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {TIMELINE_STAGES.map((stage, idx) => {
            const completed = idx <= currentIdx && complaint.status !== 'reopened';
            const isCurrent = stage === complaint.status;
            return (
              <li
                key={stage}
                className={`p-3 rounded-xl border transition-colors ${
                  isCurrent
                    ? 'bg-emerald-50/70 border-[#0F5132] text-[#0F5132]'
                    : completed
                    ? 'bg-white border-emerald-200 text-slate-900'
                    : 'bg-white border-slate-200 text-slate-400'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[11px] font-mono tabular-nums font-semibold">0{idx + 1}</span>
                  {completed || isCurrent ? (
                    <CheckCircle2
                      className={`w-4 h-4 ${isCurrent ? 'text-[#0F5132]' : 'text-emerald-600'}`}
                    />
                  ) : (
                    <Clock className="w-3.5 h-3.5 text-slate-300" />
                  )}
                </div>
                <p className="text-xs font-semibold leading-tight">{t.statuses[stage]}</p>
              </li>
            );
          })}
        </ol>
      </div>

      {/* Verified Closure Action Box for Citizen */}
      {canCitizenVerify && complaint.status === 'resolved' && (
        <div className="p-6 border-b border-slate-200 bg-emerald-50/50">
          <div className="flex items-start gap-3 mb-4">
            <ShieldCheck className="w-5 h-5 text-[#0F5132] shrink-0 mt-0.5" />
            <div>
              <h4 className="text-base font-bold text-slate-900">Citizen Verification Required</h4>
              <p className="text-sm text-slate-700 mt-0.5">{t.awaitingVerificationPrompt}</p>
            </div>
          </div>

          {!reopenMode ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-700">Rate resolution quality:</span>
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    className={`p-1 rounded transition-colors ${
                      star <= rating ? 'text-amber-500' : 'text-slate-300'
                    }`}
                    aria-label={`Rate ${star} stars`}
                  >
                    <Star className="w-5 h-5 fill-current" />
                  </button>
                ))}
                <span className="text-xs font-mono tabular-nums text-slate-600 ml-1">{rating}/5</span>
              </div>

              <textarea
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
                rows={2}
                maxLength={600}
                placeholder={t.feedbackPlaceholder}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F5132]/30 focus:border-[#0F5132]"
              />

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleConfirmVerify}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F5132] text-white text-sm font-semibold hover:bg-[#0B3D25] disabled:opacity-50 transition-colors whitespace-nowrap"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {t.btnConfirmResolved}
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setReopenMode(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-red-300 text-red-700 text-sm font-semibold hover:bg-red-50 transition-colors whitespace-nowrap"
                >
                  <RotateCcw className="w-4 h-4" />
                  {t.btnReopenIssue}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <textarea
                value={reopenReason}
                onChange={(e) => setReopenReason(e.target.value)}
                rows={3}
                maxLength={600}
                placeholder={t.reopenReasonPlaceholder}
                className="w-full rounded-xl border border-red-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-600"
              />
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={submitting || reopenReason.trim().length < 5}
                  onClick={handleReopen}
                  className="px-4 py-2 rounded-xl bg-red-600 text-white text-sm font-semibold hover:bg-red-700 disabled:opacity-50 transition-colors whitespace-nowrap"
                >
                  Submit Reopen Request
                </button>
                <button
                  type="button"
                  onClick={() => setReopenMode(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 transition-colors whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Before & After Evidence Section */}
      <div className="p-6 border-b border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <p className="text-xs font-semibold text-slate-600 mb-2.5">{t.beforeLabel}</p>
          {complaint.imageUrls.length > 0 ? (
            <div className="grid grid-cols-1 gap-3">
              {complaint.imageUrls.map((url, idx) => (
                <CivicPhoto
                  key={`${url}-${idx}`}
                  src={url}
                  alt={`Reported issue photo ${idx + 1} for ${complaint.complaintId}`}
                  className="w-full h-56 object-cover rounded-xl border border-slate-200"
                />
              ))}
            </div>
          ) : (
            <div className="h-56 rounded-xl border border-dashed border-slate-200 bg-slate-50 flex items-center justify-center text-xs text-slate-500">
              No citizen photo uploaded
            </div>
          )}
        </div>

        <div>
          <p className="text-xs font-semibold text-slate-600 mb-2.5">{t.afterLabel}</p>
          {complaint.resolutionImages.length > 0 ? (
            <div className="space-y-3">
              {complaint.resolutionImages.map((url, idx) => (
                <CivicPhoto
                  key={`${url}-${idx}`}
                  src={url}
                  alt={`Resolution proof photo ${idx + 1} for ${complaint.complaintId}`}
                  className="w-full h-56 object-cover rounded-xl border border-emerald-200"
                />
              ))}
              {complaint.resolutionDescription && (
                <p className="text-sm text-slate-700 bg-emerald-50/60 border border-emerald-100 rounded-xl p-3.5">
                  <span className="font-semibold text-emerald-950">Staff Resolution Note: </span>
                  {complaint.resolutionDescription}
                  {complaint.resolvedBy && (
                    <span className="block text-xs text-slate-500 mt-1">
                      Completed by {complaint.resolvedBy} · {formatDate(complaint.resolvedAtMs)}
                    </span>
                  )}
                </p>
              )}
            </div>
          ) : complaint.resolutionDescription ? (
            <div className="h-56 rounded-xl border border-emerald-200 bg-emerald-50/40 p-5 flex flex-col justify-center">
              <p className="text-sm text-slate-800 leading-relaxed">{complaint.resolutionDescription}</p>
              {complaint.resolvedBy && (
                <p className="text-xs text-slate-500 mt-3">
                  Recorded by {complaint.resolvedBy} · {formatDate(complaint.resolvedAtMs)}
                </p>
              )}
            </div>
          ) : (
            <div className="h-56 rounded-xl border border-dashed border-slate-200 bg-slate-50 flex flex-col items-center justify-center p-4 text-center">
              <UserCheck className="w-6 h-6 text-slate-400 mb-2" />
              <p className="text-xs font-medium text-slate-600">
                Resolution proof photo will appear here once municipal staff complete field work.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Citizen Verification Record (if verified) */}
      {complaint.status === 'verified_closed' && complaint.citizenFeedback && (
        <div className="px-6 py-4 border-b border-slate-200 bg-emerald-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="text-sm text-emerald-950">
            <span className="font-semibold">Citizen Closure Verification:</span> “{complaint.citizenFeedback}”
          </div>
          <div className="text-xs font-mono tabular-nums font-semibold text-[#0F5132] shrink-0">
            Rating: {complaint.citizenRating}/5
          </div>
        </div>
      )}

      {/* Chronological Audit Log */}
      <div className="p-6">
        <h4 className="text-xs font-semibold text-slate-500 mb-3">Transparent Audit Trail</h4>
        {loadingUpdates ? (
          <div className="space-y-2 animate-pulse">
            <div className="h-9 bg-slate-100 rounded-lg" />
            <div className="h-9 bg-slate-100 rounded-lg" />
          </div>
        ) : updates.length === 0 ? (
          <p className="text-xs text-slate-500">Initial submission recorded on {formatDate(complaint.createdAtMs)}.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {updates.map((entry) => (
              <li key={entry.updateId} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                <div className="text-sm text-slate-800">
                  <span className="font-semibold text-slate-900">{t.statuses[entry.status]}</span>
                  <span className="text-slate-400 mx-1.5">·</span>
                  <span>{entry.note}</span>
                </div>
                <div className="text-xs text-slate-500 font-mono tabular-nums shrink-0">
                  {entry.actorName} ({entry.actorRole}) · {formatDate(entry.createdAtMs)}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
