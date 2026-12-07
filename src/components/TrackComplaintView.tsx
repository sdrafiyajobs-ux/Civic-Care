import React, { useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { useCivic } from '../context/CivicContext';
import { createSampleComplaints } from '../lib/sampleData';
import { ComplaintTimeline } from './ComplaintTimeline';
import { CivicMap } from './CivicMap';

export function TrackComplaintView() {
  const { t, complaints, trackedComplaintId, setTrackedComplaintId, profile, isSignedIn } = useCivic();
  const [queryId, setQueryId] = useState(trackedComplaintId || 'CC-2026-1002');
  const [searchedId, setSearchedId] = useState(trackedComplaintId || 'CC-2026-1002');

  useEffect(() => {
    if (trackedComplaintId) {
      setQueryId(trackedComplaintId);
      setSearchedId(trackedComplaintId);
    }
  }, [trackedComplaintId]);

  const searchablePool = useMemo(() => {
    if (complaints.length > 0) return complaints;
    return createSampleComplaints();
  }, [complaints]);

  const matched = useMemo(() => {
    const clean = searchedId.trim().toLowerCase();
    if (!clean) return null;
    return searchablePool.find((c) => c.complaintId.toLowerCase() === clean) || null;
  }, [searchedId, searchablePool]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchedId(queryId.trim());
    setTrackedComplaintId(queryId.trim());
  };

  const quickIds = searchablePool.slice(0, 4).map((c) => c.complaintId);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8">
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight mb-2">
          {t.btnTrackComplaint}
        </h1>
        <p className="text-sm text-slate-600 mb-6">
          Enter any unique CIVIC CARE Complaint ID to view real-time status stages, assigned department, and resolution proof.
        </p>

        <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-3 max-w-2xl">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              aria-label="Complaint ID"
              value={queryId}
              onChange={(e) => setQueryId(e.target.value)}
              placeholder={t.trackPlaceholder}
              className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-300 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F5132]/30 focus:border-[#0F5132]"
            />
          </div>
          <button
            type="submit"
            className="px-6 py-3 rounded-xl bg-[#0F5132] text-white text-sm font-semibold hover:bg-[#0B3D25] transition-colors whitespace-nowrap shrink-0"
          >
            {t.trackButton}
          </button>
        </form>

        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span>Quick lookup:</span>
          {quickIds.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setQueryId(id);
                setSearchedId(id);
              }}
              className="font-mono font-semibold text-[#0F5132] hover:underline px-2 py-1 rounded bg-emerald-50/70"
            >
              {id}
            </button>
          ))}
        </div>
      </div>

      {matched ? (
        <div className="space-y-6">
          <ComplaintTimeline
            complaint={matched}
            canCitizenVerify={isSignedIn && profile?.userId === matched.userId}
          />
          <div className="bg-white border border-slate-200 rounded-2xl p-6">
            <h3 className="text-sm font-bold text-slate-900 mb-3">Exact Reported Location</h3>
            <CivicMap
              mode="issues"
              complaints={[matched]}
              selectedPosition={{ lat: matched.latitude, lng: matched.longitude }}
              heightClass="h-[320px]"
            />
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center">
          <p className="text-sm font-semibold text-slate-800">{t.trackNotFound}</p>
          <p className="text-xs text-slate-500 mt-1">
            Try one of the quick lookup IDs above or submit a new civic issue in the Citizen Portal.
          </p>
        </div>
      )}
    </div>
  );
}
