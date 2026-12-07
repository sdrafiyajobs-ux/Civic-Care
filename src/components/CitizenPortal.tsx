import React, { useMemo, useRef, useState } from 'react';
import {
  Bell,
  Camera,
  CheckCircle2,
  Crosshair,
  FilePlus2,
  Image as ImageIcon,
  ListChecks,
  Map as MapIcon,
  MapPin,
  Search,
  Trash2,
  User,
} from 'lucide-react';
import { useCivic } from '../context/CivicContext';
import {
  BLUEPRINT_LIMITS,
  CATEGORY_TO_DEPARTMENT,
  Complaint,
  ComplaintStatus,
  IssueCategory,
  LanguageCode,
} from '../types/civic';
import { DEFAULT_CITY_CENTER } from '../lib/sampleData';
import { compressImageFile } from '../lib/imageUtils';
import { findNearbyDuplicate } from '../lib/civicLogic';
import { CivicMap } from './CivicMap';
import { ComplaintTimeline } from './ComplaintTimeline';
import { CivicPhoto } from './CivicPhoto';
import { LANGUAGES } from '../i18n/translations';

type CitizenTab = 'report' | 'my_complaints' | 'nearby_map' | 'notifications';

const ISSUE_CATEGORIES: IssueCategory[] = [
  'garbage',
  'roads',
  'drainage',
  'water',
  'streetlight',
  'cleanliness',
  'toilets',
  'other',
];

const WARD_OPTIONS = [
  'Ward 04 · North Zone',
  'Ward 06 · Lake Zone',
  'Ward 08 · East Zone',
  'Ward 12 · Central Zone',
  'Ward 15 · South Zone',
  'Ward 19 · West Zone',
];

interface CitizenPortalProps {
  initialTab?: CitizenTab;
}

export function CitizenPortal({ initialTab = 'my_complaints' }: CitizenPortalProps) {
  const {
    t,
    profile,
    complaints,
    notifications,
    submitComplaint,
    markNotificationRead,
    markAllNotificationsRead,
    updateOwnProfile,
    language,
    canSeedLive,
    isSeeding,
    seedSampleDataToFirestore,
  } = useCivic();

  const [activeTab, setActiveTab] = useState<CitizenTab>(initialTab);
  const [selectedComplaint, setSelectedComplaint] = useState<Complaint | null>(null);

  // Report Form State
  const [category, setCategory] = useState<IssueCategory>('garbage');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [locationText, setLocationText] = useState('');
  const [area, setArea] = useState(WARD_OPTIONS[3]);
  const [coords, setCoords] = useState<{ lat: number; lng: number }>(DEFAULT_CITY_CENTER);
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'loading' | 'ok' | 'error'>('idle');
  const [photos, setPhotos] = useState<string[]>([]);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedReceipt, setSubmittedReceipt] = useState<Complaint | null>(null);

  // Filters for My Complaints
  const [statusFilter, setStatusFilter] = useState<'all' | ComplaintStatus>('all');
  const [searchTerm, setSearchTerm] = useState('');

  // Profile quick update
  const [phoneInput, setPhoneInput] = useState(profile?.phone || '');
  const [nameInput, setNameInput] = useState(profile?.name || '');

  const galleryInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const myComplaints = useMemo(() => {
    const uid = profile?.userId;
    if (!uid) return [];
    return complaints.filter((c) => c.userId === uid);
  }, [complaints, profile]);

  const filteredMyComplaints = useMemo(() => {
    return myComplaints.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        return (
          c.complaintId.toLowerCase().includes(q) ||
          c.title.toLowerCase().includes(q) ||
          c.location.toLowerCase().includes(q) ||
          c.area.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [myComplaints, statusFilter, searchTerm]);

  const awaitingVerificationCount = myComplaints.filter((c) => c.status === 'resolved').length;
  const unreadNotifCount = notifications.filter((n) => !n.isRead).length;

  // Duplicate proximity alert while reporting
  const potentialDuplicate = useMemo(
    () => findNearbyDuplicate(complaints, category, coords, 250),
    [complaints, category, coords]
  );

  const handleDetectGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus('error');
      return;
    }
    setGpsStatus('loading');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setCoords({ lat, lng });
        setGpsStatus('ok');
        if (!locationText.trim()) {
          setLocationText(`GPS Pin (${lat.toFixed(4)}, ${lng.toFixed(4)})`);
        }
      },
      () => {
        setGpsStatus('error');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setPhotoError(null);
    try {
      const nextPhotos = [...photos];
      for (const file of Array.from(files)) {
        if (nextPhotos.length >= BLUEPRINT_LIMITS.IMAGE_LIST_MAX) break;
        const compressed = await compressImageFile(file);
        nextPhotos.push(compressed);
      }
      setPhotos(nextPhotos);
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Unable to process image.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < BLUEPRINT_LIMITS.TITLE_MIN) return;
    if (description.trim().length < BLUEPRINT_LIMITS.DESCRIPTION_MIN) return;
    if (locationText.trim().length < BLUEPRINT_LIMITS.LOCATION_MIN) return;

    setSubmitting(true);
    try {
      const created = await submitComplaint({
        title,
        category,
        description,
        location: locationText,
        area,
        latitude: coords.lat,
        longitude: coords.lng,
        photoDataUrls: photos,
      });
      setSubmittedReceipt(created);
      setTitle('');
      setDescription('');
      setLocationText('');
      setPhotos([]);
    } finally {
      setSubmitting(false);
    }
  };

  // Sync currently open timeline detail with live complaint updates
  const liveSelectedComplaint = useMemo(() => {
    if (!selectedComplaint) return null;
    return complaints.find((c) => c.complaintId === selectedComplaint.complaintId) || selectedComplaint;
  }, [selectedComplaint, complaints]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Citizen Hero Action Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div>
          <p className="text-xs font-semibold text-[#0F5132] mb-1">Citizen Dashboard</p>
          <h1 className="text-2xl font-bold text-slate-950 tracking-tight">
            Welcome, {profile?.name || 'Resident'}
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 mt-1.5 font-mono tabular-nums">
            <span>{myComplaints.length} reported</span>
            <span aria-hidden="true">·</span>
            <span className="text-emerald-800 font-semibold">
              {myComplaints.filter((c) => c.status === 'verified_closed').length} verified closed
            </span>
            {awaitingVerificationCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-orange-700 font-semibold">
                  {awaitingVerificationCount} awaiting your verification
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {canSeedLive && (
            <button
              type="button"
              disabled={isSeeding}
              onClick={() => void seedSampleDataToFirestore()}
              className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              {isSeeding ? 'Loading sample data...' : t.btnLoadSampleData}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setSubmittedReceipt(null);
              setSelectedComplaint(null);
              setActiveTab('report');
            }}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#0F5132] text-white text-sm font-semibold hover:bg-[#0B3D25] transition-colors whitespace-nowrap"
          >
            <FilePlus2 className="w-4 h-4" />
            {t.btnReportIssue}
          </button>
        </div>
      </div>

      {/* Segmented Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Citizen portal sections"
        className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-xl w-fit"
      >
        {(
          [
            { id: 'my_complaints', label: t.myComplaints, icon: ListChecks, count: myComplaints.length },
            { id: 'report', label: t.btnReportIssue, icon: FilePlus2, count: 0 },
            { id: 'nearby_map', label: t.nearbyIssuesMap, icon: MapIcon, count: complaints.length },
            { id: 'notifications', label: t.notificationsTitle, icon: Bell, count: unreadNotifCount },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setActiveTab(tab.id);
                setSelectedComplaint(null);
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                active ? 'bg-white text-[#0F5132] shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{tab.label}</span>
              {tab.count > 0 && (
                <span className="font-mono tabular-nums text-[11px] text-slate-500">({tab.count})</span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: EASY ISSUE REPORTING */}
      {activeTab === 'report' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8">
          {submittedReceipt ? (
            <div className="max-w-xl mx-auto py-8 text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-[#0F5132] flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h2 className="text-2xl font-bold text-slate-950">Civic Issue Submitted</h2>
              <p className="text-sm text-slate-600">
                Your complaint has been automatically routed to{' '}
                <span className="font-semibold text-slate-900">{submittedReceipt.assignedDepartment}</span>. Save your
                unique Complaint ID to track progress:
              </p>
              <div className="py-4 px-6 rounded-xl bg-emerald-50/70 border border-emerald-200 inline-block font-mono text-2xl font-extrabold text-[#0F5132] tracking-wide">
                {submittedReceipt.complaintId}
              </div>
              {submittedReceipt.duplicateFlag && (
                <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3">
                  Note: A similar open issue exists within 250 meters. Municipal staff have been automatically alerted to consolidate field crews.
                </p>
              )}
              <div className="pt-4 flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedComplaint(submittedReceipt);
                    setActiveTab('my_complaints');
                  }}
                  className="px-5 py-2.5 rounded-xl bg-[#0F5132] text-white text-sm font-semibold hover:bg-[#0B3D25] whitespace-nowrap"
                >
                  Track This Complaint
                </button>
                <button
                  type="button"
                  onClick={() => setSubmittedReceipt(null)}
                  className="px-5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-800 text-sm font-semibold hover:bg-slate-50 whitespace-nowrap"
                >
                  Report Another Issue
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-8">
              <div>
                <h2 className="text-xl font-bold text-slate-950">{t.reportFormTitle}</h2>
                <p className="text-sm text-slate-600 mt-1">{t.reportFormSubtitle}</p>
              </div>

              {/* Step 1: Category Selection */}
              <div>
                <label className="block text-sm font-semibold text-slate-900 mb-3">
                  1. {t.fieldCategory}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {ISSUE_CATEGORIES.map((cat) => {
                    const selected = category === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategory(cat)}
                        className={`p-3.5 rounded-xl border text-left transition-colors ${
                          selected
                            ? 'border-[#0F5132] bg-emerald-50/70 text-[#0F5132]'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        <div className="text-sm font-semibold leading-snug">{t.categories[cat]}</div>
                        <div className="text-[11px] text-slate-500 mt-1">{CATEGORY_TO_DEPARTMENT[cat]}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 2: Photo Evidence */}
              <div>
                <label className="block text-sm font-semibold text-slate-900 mb-2">
                  2. {t.fieldPhotos} (up to 3)
                </label>
                <div className="flex flex-wrap items-center gap-3 mb-3">
                  <button
                    type="button"
                    onClick={() => cameraInputRef.current?.click()}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors whitespace-nowrap"
                  >
                    <Camera className="w-4 h-4" />
                    {t.btnTakePhoto}
                  </button>
                  <button
                    type="button"
                    onClick={() => galleryInputRef.current?.click()}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-50 transition-colors whitespace-nowrap"
                  >
                    <ImageIcon className="w-4 h-4 text-[#0F5132]" />
                    {t.btnUploadPhoto}
                  </button>
                  <input
                    ref={cameraInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handlePhotoSelect}
                    className="hidden"
                  />
                  <input
                    ref={galleryInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handlePhotoSelect}
                    className="hidden"
                  />
                </div>
                {photoError && <p className="text-xs text-red-700 mb-2">{photoError}</p>}
                {photos.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-3">
                    {photos.map((src, idx) => (
                      <div key={idx} className="relative rounded-xl overflow-hidden border border-slate-200">
                        <img src={src} alt={`Issue preview ${idx + 1}`} className="w-full h-36 object-cover" />
                        <button
                          type="button"
                          onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== idx))}
                          className="absolute top-2 right-2 p-1.5 rounded-lg bg-slate-900/80 text-white hover:bg-red-700"
                          aria-label="Remove photo"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Step 3: GPS & Map Picker */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <label className="block text-sm font-semibold text-slate-900">
                      3. Location & Map Pin
                    </label>
                    <p className="text-xs text-slate-500 mt-0.5">{t.pickLocationHelp}</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleDetectGps}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#0F5132] bg-emerald-50/70 text-[#0F5132] text-xs font-semibold hover:bg-emerald-100/70 transition-colors whitespace-nowrap"
                  >
                    <Crosshair className="w-4 h-4" />
                    {gpsStatus === 'loading' ? t.gpsDetecting : t.btnUseGps}
                  </button>
                </div>

                <div aria-live="polite">
                  {gpsStatus === 'ok' && <p className="text-xs font-medium text-emerald-800">{t.gpsSuccess}</p>}
                  {gpsStatus === 'error' && <p className="text-xs font-medium text-orange-700">{t.gpsError}</p>}
                </div>

                <CivicMap
                  mode="picker"
                  selectedPosition={coords}
                  onSelectPosition={(pos) => {
                    setCoords(pos);
                    if (!locationText.trim()) {
                      setLocationText(`Map Pin (${pos.lat.toFixed(4)}, ${pos.lng.toFixed(4)})`);
                    }
                  }}
                  heightClass="h-[300px]"
                />

                {potentialDuplicate && (
                  <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                    <span className="font-semibold">Nearby Duplicate Notice:</span> {t.duplicateWarning} (Matches{' '}
                    <span className="font-mono font-semibold">{potentialDuplicate.complaintId}</span>)
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                  <div>
                    <label htmlFor="loc-input" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      {t.fieldLocation} *
                    </label>
                    <input
                      id="loc-input"
                      type="text"
                      required
                      minLength={BLUEPRINT_LIMITS.LOCATION_MIN}
                      maxLength={BLUEPRINT_LIMITS.LOCATION_MAX}
                      value={locationText}
                      onChange={(e) => setLocationText(e.target.value)}
                      placeholder="e.g. Opposite Community Park Gate 2, Main Road"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F5132]/30 focus:border-[#0F5132]"
                    />
                  </div>
                  <div>
                    <label htmlFor="area-select" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      {t.fieldArea} *
                    </label>
                    <select
                      id="area-select"
                      value={area}
                      onChange={(e) => setArea(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#0F5132]/30 focus:border-[#0F5132]"
                    >
                      {WARD_OPTIONS.map((w) => (
                        <option key={w} value={w}>
                          {w}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Step 4: Details */}
              <div className="space-y-4">
                <div>
                  <label htmlFor="title-input" className="block text-sm font-semibold text-slate-900 mb-1.5">
                    4. {t.fieldTitle} *
                  </label>
                  <input
                    id="title-input"
                    type="text"
                    required
                    minLength={BLUEPRINT_LIMITS.TITLE_MIN}
                    maxLength={BLUEPRINT_LIMITS.TITLE_MAX}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Overflowing garbage container blocking pedestrian walkway"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F5132]/30 focus:border-[#0F5132]"
                  />
                </div>
                <div>
                  <label htmlFor="desc-input" className="block text-sm font-semibold text-slate-900 mb-1.5">
                    {t.fieldDescription} *
                  </label>
                  <textarea
                    id="desc-input"
                    required
                    rows={4}
                    minLength={BLUEPRINT_LIMITS.DESCRIPTION_MIN}
                    maxLength={BLUEPRINT_LIMITS.DESCRIPTION_MAX}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Describe how long the issue has existed and any safety hazards for pedestrians or vehicles..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F5132]/30 focus:border-[#0F5132]"
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setActiveTab('my_complaints')}
                  className="px-5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-3 rounded-xl bg-[#0F5132] text-white text-sm font-semibold hover:bg-[#0B3D25] disabled:opacity-50 transition-colors whitespace-nowrap"
                >
                  {submitting ? 'Submitting...' : t.btnSubmitReport}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* TAB 2: MY COMPLAINTS & TIMELINE */}
      {activeTab === 'my_complaints' && (
        <div className="space-y-6">
          {liveSelectedComplaint ? (
            <ComplaintTimeline
              complaint={liveSelectedComplaint}
              canCitizenVerify={liveSelectedComplaint.userId === profile?.userId}
              onClose={() => setSelectedComplaint(null)}
            />
          ) : (
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder={t.searchPlaceholder}
                    className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F5132]/25"
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'all' | ComplaintStatus)}
                  className="px-3 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 bg-white"
                  aria-label="Filter by status"
                >
                  <option value="all">{t.filterStatus}: {t.filterAll}</option>
                  {(['submitted', 'under_review', 'assigned', 'in_progress', 'resolved', 'verified_closed', 'reopened'] as ComplaintStatus[]).map(
                    (st) => (
                      <option key={st} value={st}>
                        {t.statuses[st]}
                      </option>
                    )
                  )}
                </select>
              </div>

              {filteredMyComplaints.length === 0 ? (
                <div className="p-12 text-center space-y-3">
                  <p className="text-sm font-semibold text-slate-800">No civic complaints yet</p>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Report a road pothole, garbage overflow, streetlight outage, or water leak to start tracking municipal action in real time.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('report')}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F5132] text-white text-xs font-semibold hover:bg-[#0B3D25]"
                  >
                    <FilePlus2 className="w-4 h-4" />
                    {t.btnReportIssue}
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-slate-200">
                  {filteredMyComplaints.map((c) => (
                    <div
                      key={c.complaintId}
                      className="p-5 hover:bg-slate-50/70 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4"
                    >
                      <div className="flex items-start gap-4 min-w-0">
                        {c.imageUrls[0] ? (
                          <CivicPhoto
                            src={c.imageUrls[0]}
                            alt={c.title}
                            className="w-20 h-16 object-cover rounded-lg border border-slate-200 shrink-0"
                          />
                        ) : (
                          <div className="w-20 h-16 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 shrink-0">
                            <MapPin className="w-5 h-5" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-mono tabular-nums mb-1">
                            <span className="font-semibold text-slate-900">{c.complaintId}</span>
                            <span aria-hidden="true">·</span>
                            <span>{t.categories[c.category]}</span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                c.status === 'verified_closed'
                                  ? 'text-[#0F5132] font-semibold'
                                  : c.status === 'resolved'
                                  ? 'text-emerald-700 font-semibold'
                                  : c.status === 'reopened'
                                  ? 'text-red-700 font-semibold'
                                  : 'text-blue-700 font-semibold'
                              }
                            >
                              {t.statuses[c.status]}
                            </span>
                          </div>
                          <h3 className="text-base font-bold text-slate-900 truncate">{c.title}</h3>
                          <p className="text-xs text-slate-500 mt-0.5 truncate">
                            {c.location} · {c.assignedDepartment}
                            {c.assignedWorker ? ` · ${c.assignedWorker}` : ''}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        {c.status === 'resolved' && (
                          <button
                            type="button"
                            onClick={() => setSelectedComplaint(c)}
                            className="px-3.5 py-2 rounded-lg bg-[#0F5132] text-white text-xs font-semibold hover:bg-[#0B3D25] whitespace-nowrap"
                          >
                            Verify Resolution
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setSelectedComplaint(c)}
                          className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                        >
                          View Timeline
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: NEARBY REPORTED ISSUES MAP */}
      {activeTab === 'nearby_map' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-lg font-bold text-slate-950">{t.nearbyIssuesMap}</h2>
                <p className="text-xs text-slate-600">
                  Click any pin to inspect public civic reports, current status, and municipal progress.
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {complaints.length} active city issues mapped
              </span>
            </div>
            <CivicMap
              mode="issues"
              complaints={complaints}
              onSelectComplaint={(c) => {
                setSelectedComplaint(c);
                setActiveTab('my_complaints');
              }}
              heightClass="h-[460px]"
            />
          </div>
        </div>
      )}

      {/* TAB 4: NOTIFICATIONS & PROFILE */}
      {activeTab === 'notifications' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex items-center justify-between gap-4">
              <h2 className="text-base font-bold text-slate-950">{t.notificationsTitle}</h2>
              {unreadNotifCount > 0 && (
                <button
                  type="button"
                  onClick={() => void markAllNotificationsRead()}
                  className="text-xs font-semibold text-[#0F5132] hover:underline"
                >
                  {t.btnMarkAllRead}
                </button>
              )}
            </div>
            {notifications.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">{t.noNotifications}</div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {notifications.map((n) => (
                  <li
                    key={n.notificationId}
                    className={`p-4 flex items-start justify-between gap-4 ${
                      n.isRead ? 'bg-white' : 'bg-emerald-50/40'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-mono text-slate-500 mb-0.5">
                        {n.complaintId} · {new Date(n.createdAtMs).toLocaleString()}
                      </div>
                      <p className={`text-sm ${n.isRead ? 'text-slate-600' : 'text-slate-900 font-medium'}`}>
                        {n.message}
                      </p>
                    </div>
                    {!n.isRead && (
                      <button
                        type="button"
                        onClick={() => void markNotificationRead(n.notificationId)}
                        className="text-xs font-semibold text-[#0F5132] hover:underline shrink-0"
                      >
                        Mark read
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 h-fit space-y-4">
            <div className="flex items-center gap-2.5">
              <User className="w-5 h-5 text-[#0F5132]" />
              <h2 className="text-base font-bold text-slate-950">Citizen Profile & Contact</h2>
            </div>
            <p className="text-xs text-slate-500">
              Your contact details are isolated under Firestore PII security rules and visible only to you and authorized administrators.
            </p>
            <div className="space-y-3">
              <div>
                <label htmlFor="citizen-profile-name" className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Name
                </label>
                <input
                  id="citizen-profile-name"
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  maxLength={BLUEPRINT_LIMITS.NAME_MAX}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label htmlFor="citizen-profile-phone" className="block text-xs font-semibold text-slate-700 mb-1">
                  {t.fieldPhone}
                </label>
                <input
                  id="citizen-profile-phone"
                  type="tel"
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  maxLength={BLUEPRINT_LIMITS.PHONE_MAX}
                  placeholder="+91 98480 00000"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
                />
              </div>
              <div>
                <label htmlFor="citizen-profile-lang" className="block text-xs font-semibold text-slate-700 mb-1">
                  Preferred Language
                </label>
                <select
                  id="citizen-profile-lang"
                  value={language}
                  onChange={(e) =>
                    void updateOwnProfile({ preferredLanguage: e.target.value as LanguageCode })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  {LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.nativeLabel} ({l.label})
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={() => void updateOwnProfile({ name: nameInput, phone: phoneInput })}
                className="w-full py-2.5 rounded-xl bg-[#0F5132] text-white text-xs font-semibold hover:bg-[#0B3D25]"
              >
                Save Contact Preferences
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
