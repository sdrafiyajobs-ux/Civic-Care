import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ClipboardList,
  Map as MapIcon,
  Search,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { useCivic } from '../context/CivicContext';
import {
  BLUEPRINT_LIMITS,
  Complaint,
  ComplaintPriority,
  ComplaintStatus,
  DEPARTMENTS,
  IssueCategory,
  StaffAvailability,
} from '../types/civic';
import { compressImageFile } from '../lib/imageUtils';
import { CivicMap } from './CivicMap';
import { CivicPhoto } from './CivicPhoto';
import { ComplaintTimeline } from './ComplaintTimeline';

type StaffTab = 'queue' | 'workload' | 'map';

const ALL_CATEGORIES: IssueCategory[] = [
  'garbage',
  'roads',
  'drainage',
  'water',
  'streetlight',
  'cleanliness',
  'toilets',
  'other',
];

function isOverdueComplaint(c: Complaint): boolean {
  return (
    c.dueAtMs > 0 &&
    c.dueAtMs < Date.now() &&
    c.status !== 'resolved' &&
    c.status !== 'verified_closed'
  );
}

export function StaffPortal() {
  const {
    t,
    complaints,
    staffList,
    updateComplaintByStaff,
    updateStaffAvailability,
    canSeedLive,
    isSeeding,
    seedSampleDataToFirestore,
  } = useCivic();

  const [activeTab, setActiveTab] = useState<StaffTab>('queue');
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<'all' | IssueCategory>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ComplaintStatus>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | ComplaintPriority>('all');
  const [onlyOverdue, setOnlyOverdue] = useState(false);
  const [onlyDuplicates, setOnlyDuplicates] = useState(false);

  // Selected complaint workbench
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editStatus, setEditStatus] = useState<ComplaintStatus>('under_review');
  const [editPriority, setEditPriority] = useState<ComplaintPriority>('medium');
  const [editDept, setEditDept] = useState<string>(DEPARTMENTS[0]);
  const [editStaffId, setEditStaffId] = useState<string>('');
  const [editNote, setEditNote] = useState('');
  const [editResDesc, setEditResDesc] = useState('');
  const [editResPhotos, setEditResPhotos] = useState<string[]>([]);
  const [editDuplicateFlag, setEditDuplicateFlag] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const proofInputRef = useRef<HTMLInputElement>(null);

  const activeComplaint = useMemo(
    () => complaints.find((c) => c.complaintId === editingId) || null,
    [complaints, editingId]
  );

  const openWorkbench = (c: Complaint) => {
    setEditingId(c.complaintId);
    setEditStatus(c.status === 'submitted' ? 'assigned' : c.status);
    setEditPriority(c.priority);
    setEditDept(c.assignedDepartment || DEPARTMENTS[0]);
    setEditStaffId(c.assignedStaffId || '');
    setEditNote('');
    setEditResDesc(c.resolutionDescription || '');
    setEditResPhotos([]);
    setEditDuplicateFlag(c.duplicateFlag);
    setFormError(null);
  };

  // KPI calculations
  const kpis = useMemo(() => {
    const total = complaints.length;
    const newlySubmitted = complaints.filter((c) => c.status === 'submitted').length;
    const pending = complaints.filter((c) =>
      ['submitted', 'under_review', 'assigned', 'reopened'].includes(c.status)
    ).length;
    const inProgress = complaints.filter((c) => c.status === 'in_progress').length;
    const resolved = complaints.filter((c) =>
      ['resolved', 'verified_closed'].includes(c.status)
    ).length;
    const overdue = complaints.filter(isOverdueComplaint).length;
    return { total, newlySubmitted, pending, inProgress, resolved, overdue };
  }, [complaints]);

  const filteredComplaints = useMemo(() => {
    return complaints.filter((c) => {
      if (catFilter !== 'all' && c.category !== catFilter) return false;
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (priorityFilter !== 'all' && c.priority !== priorityFilter) return false;
      if (onlyOverdue && !isOverdueComplaint(c)) return false;
      if (onlyDuplicates && !c.duplicateFlag) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          c.complaintId.toLowerCase().includes(q) ||
          c.title.toLowerCase().includes(q) ||
          c.location.toLowerCase().includes(q) ||
          c.area.toLowerCase().includes(q) ||
          c.assignedWorker.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [complaints, catFilter, statusFilter, priorityFilter, onlyOverdue, onlyDuplicates, search]);

  // Workload summary per staff member derived directly from live complaints + baseline resolved counts
  const staffWorkloads = useMemo(() => {
    return staffList.map((member) => {
      const assigned = complaints.filter(
        (c) => c.assignedStaffId === member.staffId || c.assignedWorker === member.name
      );
      const pending = assigned.filter((c) => !['resolved', 'verified_closed'].includes(c.status)).length;
      const overdue = assigned.filter(isOverdueComplaint).length;
      const resolvedHere = assigned.filter((c) => ['resolved', 'verified_closed'].includes(c.status)).length;
      return {
        ...member,
        livePending: pending,
        liveOverdue: overdue,
        totalResolved: member.resolvedCount + resolvedHere,
      };
    });
  }, [staffList, complaints]);

  const deptWorkloads = useMemo(() => {
    return DEPARTMENTS.map((dept) => {
      const items = complaints.filter((c) => c.assignedDepartment === dept);
      const pending = items.filter((c) => !['resolved', 'verified_closed'].includes(c.status)).length;
      const overdue = items.filter(isOverdueComplaint).length;
      const resolved = items.filter((c) => ['resolved', 'verified_closed'].includes(c.status)).length;
      return { dept, total: items.length, pending, overdue, resolved };
    });
  }, [complaints]);

  const handleProofUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setFormError(null);
    try {
      const next = [...editResPhotos];
      for (const file of Array.from(files)) {
        if (next.length >= BLUEPRINT_LIMITS.IMAGE_LIST_MAX) break;
        const compressed = await compressImageFile(file);
        next.push(compressed);
      }
      setEditResPhotos(next);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to process resolution image.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSaveWorkbench = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeComplaint) return;
    setFormError(null);

    const matchedWorker = staffList.find((s) => s.staffId === editStaffId);
    const workerName = matchedWorker ? matchedWorker.name : activeComplaint.assignedWorker;

    setSaving(true);
    try {
      await updateComplaintByStaff({
        complaintId: activeComplaint.complaintId,
        status: editStatus,
        priority: editPriority,
        assignedDepartment: editDept,
        assignedWorker: workerName,
        assignedStaffId: editStaffId,
        note:
          editNote.trim() ||
          `Updated status to ${t.statuses[editStatus]}${workerName ? ` · Assigned to ${workerName}` : ''}.`,
        resolutionDescription: editResDesc,
        resolutionPhotoDataUrls: editResPhotos,
        duplicateFlag: editDuplicateFlag,
      });
      setEditNote('');
      setEditResPhotos([]);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save update.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Header & Overdue Alert */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-blue-700 mb-1">Municipal Staff Operations</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight">
            {t.staffDashboardTitle}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {canSeedLive && (
            <button
              type="button"
              disabled={isSeeding}
              onClick={() => void seedSampleDataToFirestore()}
              className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
            >
              {isSeeding ? 'Loading...' : t.btnLoadSampleData}
            </button>
          )}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
            {(
              [
                { id: 'queue', label: 'Complaint Queue', icon: ClipboardList },
                { id: 'workload', label: t.workloadTitle, icon: Users },
                { id: 'map', label: 'Operations Map', icon: MapIcon },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    activeTab === tab.id ? 'bg-white text-[#0F5132] shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Centralized 6-KPI Strip */}
      <div className="bg-white border border-slate-200 rounded-2xl grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 divide-y md:divide-y-0 md:divide-x divide-slate-200">
        {[
          { label: t.kpiTotal, value: kpis.total, color: 'text-slate-950' },
          { label: t.kpiNew, value: kpis.newlySubmitted, color: 'text-blue-700' },
          { label: t.kpiPending, value: kpis.pending, color: 'text-orange-700' },
          { label: t.kpiInProgress, value: kpis.inProgress, color: 'text-blue-800' },
          { label: t.kpiResolved, value: kpis.resolved, color: 'text-[#0F5132]' },
          { label: t.kpiOverdue, value: kpis.overdue, color: kpis.overdue > 0 ? 'text-red-700' : 'text-slate-600' },
        ].map((item) => (
          <div key={item.label} className="p-4">
            <p className="text-xs font-medium text-slate-500">{item.label}</p>
            <p className={`text-2xl font-extrabold font-mono tabular-nums mt-1 ${item.color}`}>
              {item.value}
            </p>
          </div>
        ))}
      </div>

      {kpis.overdue > 0 && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 flex flex-wrap items-center justify-between gap-3 text-xs text-red-900">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 text-red-700 shrink-0" />
            <span>
              <strong className="font-semibold">{kpis.overdue} overdue complaint(s)</strong> have exceeded department SLA timelines and require immediate crew dispatch.
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setActiveTab('queue');
              setOnlyOverdue((prev) => !prev);
            }}
            className="font-semibold text-red-800 underline whitespace-nowrap"
          >
            {onlyOverdue ? 'Show all complaints' : 'Filter overdue only'}
          </button>
        </div>
      )}

      {/* TAB 1: COMPLAINT MANAGEMENT QUEUE + WORKBENCH */}
      {activeTab === 'queue' && (
        <div className="space-y-6">
          {activeComplaint && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left: Staff Dispatch & Resolution Proof Form */}
              <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 h-fit space-y-5">
                <div className="flex items-start justify-between gap-2 pb-4 border-b border-slate-200">
                  <div>
                    <p className="text-xs font-mono font-semibold text-[#0F5132]">
                      {activeComplaint.complaintId}
                    </p>
                    <h2 className="text-base font-bold text-slate-950 mt-0.5">
                      Dispatch & Resolution Workbench
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingId(null)}
                    className="text-xs font-semibold text-slate-600 hover:text-slate-900"
                  >
                    Close
                  </button>
                </div>

                {activeComplaint.status === 'verified_closed' ? (
                  <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#0F5132] shrink-0 mt-0.5" />
                    <span>
                      This complaint is <strong>Verified & Closed</strong> by the citizen and locked against staff edits to preserve audit integrity.
                    </span>
                  </div>
                ) : (
                  <form onSubmit={handleSaveWorkbench} className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
                        <select
                          value={editStatus}
                          onChange={(e) => setEditStatus(e.target.value as ComplaintStatus)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-medium bg-white"
                        >
                          {(['submitted', 'under_review', 'assigned', 'in_progress', 'resolved', 'reopened'] as ComplaintStatus[]).map(
                            (st) => (
                              <option key={st} value={st}>
                                {t.statuses[st]}
                              </option>
                            )
                          )}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Priority</label>
                        <select
                          value={editPriority}
                          onChange={(e) => setEditPriority(e.target.value as ComplaintPriority)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-medium bg-white"
                        >
                          {(['low', 'medium', 'high', 'urgent'] as ComplaintPriority[]).map((p) => (
                            <option key={p} value={p}>
                              {t.priorities[p]}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Assigned Department
                      </label>
                      <select
                        value={editDept}
                        onChange={(e) => setEditDept(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-medium bg-white"
                      >
                        {DEPARTMENTS.map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Assign Field Worker
                      </label>
                      <select
                        value={editStaffId}
                        onChange={(e) => setEditStaffId(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-medium bg-white"
                      >
                        <option value="">Unassigned</option>
                        {staffList.map((s) => (
                          <option key={s.staffId} value={s.staffId}>
                            {s.name} — {s.department} ({s.availability})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Progress Comment (recorded in audit timeline)
                      </label>
                      <textarea
                        rows={2}
                        maxLength={BLUEPRINT_LIMITS.NOTE_MAX}
                        value={editNote}
                        onChange={(e) => setEditNote(e.target.value)}
                        placeholder="e.g. Crew dispatched with asphalt patch mix; expected completion within 4 hours."
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                      />
                    </div>

                    {/* Resolution Proof Section (Mandatory when marking Resolved) */}
                    <div className="p-4 rounded-xl bg-emerald-50/50 border border-emerald-200 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-emerald-950">
                          Resolution Proof (Required for Resolved status)
                        </span>
                        <button
                          type="button"
                          onClick={() => proofInputRef.current?.click()}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F5132] text-white text-[11px] font-semibold hover:bg-[#0B3D25] whitespace-nowrap"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          Upload After Photo
                        </button>
                        <input
                          ref={proofInputRef}
                          type="file"
                          accept="image/*"
                          onChange={handleProofUpload}
                          className="hidden"
                        />
                      </div>

                      {editResPhotos.length > 0 && (
                        <div className="grid grid-cols-2 gap-2">
                          {editResPhotos.map((src, i) => (
                            <div key={i} className="relative rounded-lg overflow-hidden border border-emerald-200">
                              <img src={src} alt="Resolution proof preview" className="w-full h-24 object-cover" />
                              <button
                                type="button"
                                onClick={() => setEditResPhotos((prev) => prev.filter((_, idx) => idx !== i))}
                                className="absolute top-1 right-1 p-1 rounded bg-slate-900/75 text-white"
                                aria-label="Remove proof photo"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                      <textarea
                        rows={3}
                        maxLength={BLUEPRINT_LIMITS.DESCRIPTION_MAX}
                        value={editResDesc}
                        onChange={(e) => setEditResDesc(e.target.value)}
                        placeholder="Describe exact municipal work completed so the citizen can verify and approve closure..."
                        className="w-full px-3 py-2 rounded-lg border border-emerald-200 bg-white text-xs"
                      />
                    </div>

                    <label className="flex items-center gap-2 text-xs text-slate-700">
                      <input
                        type="checkbox"
                        checked={editDuplicateFlag}
                        onChange={(e) => setEditDuplicateFlag(e.target.checked)}
                        className="rounded border-slate-300 text-[#0F5132] focus:ring-[#0F5132]"
                      />
                      Mark as duplicate / linked nearby report
                    </label>

                    {formError && (
                      <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                        {formError}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={saving}
                      className="w-full py-2.5 rounded-xl bg-[#0F5132] text-white text-sm font-semibold hover:bg-[#0B3D25] disabled:opacity-50 transition-colors"
                    >
                      {saving ? 'Saving Update...' : t.btnSaveUpdate}
                    </button>
                  </form>
                )}
              </div>

              {/* Right: Full Citizen Complaint Details & Evidence */}
              <div className="lg:col-span-7">
                <ComplaintTimeline complaint={activeComplaint} canCitizenVerify={false} />
              </div>
            </div>
          )}

          {/* Filters & Data Grid */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t.searchPlaceholder}
                  className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-xs text-slate-900"
                />
              </div>

              <select
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value as 'all' | IssueCategory)}
                className="px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white text-slate-700"
                aria-label="Filter category"
              >
                <option value="all">{t.filterCategory}: {t.filterAll}</option>
                {ALL_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {t.categories[cat]}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | ComplaintStatus)}
                className="px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white text-slate-700"
                aria-label="Filter status"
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

              <select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value as 'all' | ComplaintPriority)}
                className="px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white text-slate-700"
                aria-label="Filter priority"
              >
                <option value="all">{t.filterPriority}: {t.filterAll}</option>
                {(['urgent', 'high', 'medium', 'low'] as ComplaintPriority[]).map((p) => (
                  <option key={p} value={p}>
                    {t.priorities[p]}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setOnlyDuplicates((p) => !p)}
                className={`px-3 py-2 rounded-lg border text-xs font-medium whitespace-nowrap ${
                  onlyDuplicates
                    ? 'border-amber-500 bg-amber-50 text-amber-900'
                    : 'border-slate-200 bg-white text-slate-700'
                }`}
              >
                Duplicates Only
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                    <th className="py-3 px-4">Complaint ID</th>
                    <th className="py-3 px-4">Issue & Location</th>
                    <th className="py-3 px-4">Department / Worker</th>
                    <th className="py-3 px-4">Priority</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredComplaints.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-slate-500">
                        No complaints match the current filters.
                      </td>
                    </tr>
                  ) : (
                    filteredComplaints.map((c) => {
                      const overdue = isOverdueComplaint(c);
                      return (
                        <tr
                          key={c.complaintId}
                          className={`hover:bg-slate-50/80 transition-colors ${
                            editingId === c.complaintId ? 'bg-emerald-50/40' : ''
                          }`}
                        >
                          <td className="py-3.5 px-4 font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                            <div>{c.complaintId}</div>
                            <div className="text-[11px] font-normal text-slate-500">
                              {new Date(c.createdAtMs).toLocaleDateString()}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 max-w-xs">
                            <div className="flex items-center gap-3">
                              {c.imageUrls[0] ? (
                                <CivicPhoto
                                  src={c.imageUrls[0]}
                                  alt={c.title}
                                  className="w-11 h-9 object-cover rounded border border-slate-200 shrink-0"
                                />
                              ) : (
                                <div className="w-11 h-9 rounded bg-slate-100 flex items-center justify-center shrink-0">
                                  <Camera className="w-3.5 h-3.5 text-slate-400" />
                                </div>
                              )}
                              <div className="min-w-0">
                                <p className="font-semibold text-slate-900 truncate">{c.title}</p>
                                <p className="text-[11px] text-slate-500 truncate">
                                  {c.location} · {c.area}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className="font-medium text-slate-800">{c.assignedDepartment}</div>
                            <div className="text-[11px] text-slate-500">
                              {c.assignedWorker || 'Unassigned'}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span
                              className={`font-semibold ${
                                c.priority === 'urgent'
                                  ? 'text-red-700'
                                  : c.priority === 'high'
                                  ? 'text-orange-700'
                                  : c.priority === 'medium'
                                  ? 'text-blue-700'
                                  : 'text-slate-600'
                              }`}
                            >
                              {t.priorities[c.priority]}
                            </span>
                            {overdue && <span className="block text-[11px] font-semibold text-red-700">Overdue</span>}
                            {c.duplicateFlag && (
                              <span className="block text-[11px] font-semibold text-amber-700">Duplicate flag</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span
                              className={`font-semibold ${
                                c.status === 'verified_closed'
                                  ? 'text-[#0F5132]'
                                  : c.status === 'resolved'
                                  ? 'text-emerald-700'
                                  : c.status === 'reopened'
                                  ? 'text-red-700'
                                  : 'text-slate-800'
                              }`}
                            >
                              {t.statuses[c.status]}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => openWorkbench(c)}
                              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold text-[#0F5132] hover:bg-emerald-50 transition-colors"
                            >
                              Manage
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: WORKLOAD VISIBILITY */}
      {activeTab === 'workload' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="p-5 border-b border-slate-200">
              <h2 className="text-base font-bold text-slate-950">Field Worker Workload & Performance</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Live pending queues, overdue alerts, and lifetime resolved counts per municipal worker.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                    <th className="py-3 px-4">Worker & Zone</th>
                    <th className="py-3 px-4">Department</th>
                    <th className="py-3 px-4 text-right">Pending</th>
                    <th className="py-3 px-4 text-right">Overdue</th>
                    <th className="py-3 px-4 text-right">Resolved</th>
                    <th className="py-3 px-4">Availability</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {staffWorkloads.map((w) => (
                    <tr key={w.staffId} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900">{w.name}</p>
                        <p className="text-[11px] text-slate-500">{w.zone}</p>
                      </td>
                      <td className="py-3 px-4 text-slate-700">{w.department}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-orange-700">
                        {w.livePending}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-red-700">
                        {w.liveOverdue}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#0F5132]">
                        {w.totalResolved}
                      </td>
                      <td className="py-3 px-4">
                        <select
                          value={w.availability}
                          onChange={(e) =>
                            void updateStaffAvailability(w.staffId, e.target.value as StaffAvailability)
                          }
                          className="px-2 py-1 rounded border border-slate-200 bg-white text-xs text-slate-700"
                          aria-label={`Availability for ${w.name}`}
                        >
                          <option value="available">Available</option>
                          <option value="busy">Busy</option>
                          <option value="on_leave">On Leave</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl overflow-hidden h-fit">
            <div className="p-5 border-b border-slate-200">
              <h2 className="text-base font-bold text-slate-950">Department-Wise Workload</h2>
              <p className="text-xs text-slate-500 mt-0.5">Active complaint backlog across municipal units.</p>
            </div>
            <div className="divide-y divide-slate-100">
              {deptWorkloads.map((d) => (
                <div key={d.dept} className="px-5 py-3.5 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{d.dept}</p>
                    <p className="text-xs text-slate-500 font-mono tabular-nums">
                      {d.resolved} resolved · {d.overdue} overdue
                    </p>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <span className="text-lg font-bold text-slate-950">{d.pending}</span>
                    <span className="block text-[11px] text-slate-500">pending</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: OPERATIONS MAP */}
      {activeTab === 'map' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-950">Exact Reported Locations — Municipal Dispatch Map</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Select any marker to jump directly into its Dispatch & Resolution Workbench.
            </p>
          </div>
          <CivicMap
            mode="issues"
            complaints={filteredComplaints}
            onSelectComplaint={(c) => {
              openWorkbench(c);
              setActiveTab('queue');
            }}
            heightClass="h-[500px]"
          />
        </div>
      )}
    </div>
  );
}
