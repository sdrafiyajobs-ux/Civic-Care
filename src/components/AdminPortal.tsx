import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  Eye,
  Flame,
  LayoutDashboard,
  MessageSquare,
  Search,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import { useCivic } from '../context/CivicContext';
import { Complaint, DEPARTMENTS, MAIN_ADMIN_EMAIL, MunicipalDepartment, UserRole } from '../types/civic';
import { computeDepartmentStats, isComplaintOverdue, serializeComplaintsToCsv } from '../lib/civicLogic';
import { CivicMap } from './CivicMap';
import { CivicPhoto } from './CivicPhoto';
import { ComplaintTimeline } from './ComplaintTimeline';

type AdminTab = 'overview' | 'approvals' | 'analytics' | 'heatmap' | 'feedback' | 'users';
type OverviewIssueFilter = 'all' | 'active' | 'solved' | 'overdue';

const PIE_COLORS = ['#0F5132', '#2563EB', '#EA580C', '#DC2626', '#059669', '#475569', '#D97706', '#0D9488'];

export function AdminPortal() {
  const {
    t,
    profile,
    isMainAdmin,
    complaints,
    staffList,
    allUsers,
    adminRequests,
    updateUserRoleByAdmin,
    addStaffMember,
    reviewAdminAccessRequest,
    canSeedLive,
    isSeeding,
    seedSampleDataToFirestore,
  } = useCivic();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [issueFilter, setIssueFilter] = useState<OverviewIssueFilter>('all');
  const [issueSearch, setIssueSearch] = useState('');
  const [inspectedComplaint, setInspectedComplaint] = useState<Complaint | null>(null);

  // Admin approval review notes keyed by requestId
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [reviewingId, setReviewingId] = useState<string | null>(null);

  // Add staff form
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffDept, setNewStaffDept] = useState<MunicipalDepartment>(DEPARTMENTS[0]);
  const [newStaffZone, setNewStaffZone] = useState('Ward 04 · North Zone');
  const [addingStaff, setAddingStaff] = useState(false);

  const pendingRequests = useMemo(
    () => adminRequests.filter((r) => r.status === 'pending'),
    [adminRequests]
  );

  const reviewedRequests = useMemo(
    () => adminRequests.filter((r) => r.status !== 'pending'),
    [adminRequests]
  );

  const summary = useMemo(() => {
    const total = complaints.length;
    const resolved = complaints.filter((c) => ['resolved', 'verified_closed'].includes(c.status)).length;
    const verified = complaints.filter((c) => c.status === 'verified_closed').length;
    const active = complaints.filter((c) => !['resolved', 'verified_closed'].includes(c.status)).length;
    const overdue = complaints.filter((c) => isComplaintOverdue(c)).length;

    const resolvedDurations = complaints
      .filter((c) => c.resolvedAtMs > c.createdAtMs)
      .map((c) => (c.resolvedAtMs - c.createdAtMs) / (3600 * 1000));
    const avgResolutionHrs =
      resolvedDurations.length > 0
        ? (resolvedDurations.reduce((a, b) => a + b, 0) / resolvedDurations.length).toFixed(1)
        : '28.4';

    const ratings = complaints.filter((c) => c.citizenRating > 0).map((c) => c.citizenRating);
    const avgRating =
      ratings.length > 0
        ? (ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1)
        : '4.6';

    const closureRate = total > 0 ? Math.round((resolved / total) * 100) : 0;

    return { total, active, resolved, verified, overdue, avgResolutionHrs, avgRating, closureRate };
  }, [complaints]);

  // Filtered complaints for Overview "How Issues Are Solved" table
  const overviewComplaints = useMemo(() => {
    const q = issueSearch.trim().toLowerCase();
    return complaints.filter((c) => {
      if (issueFilter === 'active' && ['resolved', 'verified_closed'].includes(c.status)) return false;
      if (issueFilter === 'solved' && !['resolved', 'verified_closed'].includes(c.status)) return false;
      if (issueFilter === 'overdue' && !isComplaintOverdue(c)) return false;
      if (q) {
        return (
          c.complaintId.toLowerCase().includes(q) ||
          c.title.toLowerCase().includes(q) ||
          c.assignedWorker.toLowerCase().includes(q) ||
          c.assignedDepartment.toLowerCase().includes(q) ||
          c.area.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [complaints, issueFilter, issueSearch]);

  // Live Worker Activity Matrix ("How Workers Are Working")
  const workerPerformance = useMemo(() => {
    return staffList.map((member) => {
      const assigned = complaints.filter(
        (c) => c.assignedStaffId === member.staffId || c.assignedWorker === member.name
      );
      const activeTasks = assigned.filter((c) => !['resolved', 'verified_closed'].includes(c.status));
      const inProgressCount = activeTasks.filter((c) => c.status === 'in_progress').length;
      const overdueCount = activeTasks.filter((c) => isComplaintOverdue(c)).length;
      const solvedHere = assigned.filter((c) => ['resolved', 'verified_closed'].includes(c.status));
      const verifiedHere = assigned.filter((c) => c.status === 'verified_closed');
      const totalResolved = member.resolvedCount + solvedHere.length;
      const totalHandled = totalResolved + activeTasks.length;
      const efficiencyPct = totalHandled > 0 ? Math.round((totalResolved / totalHandled) * 100) : 100;

      return {
        ...member,
        activeTasks,
        inProgressCount,
        overdueCount,
        solvedHereCount: solvedHere.length,
        verifiedHereCount: verifiedHere.length,
        totalResolved,
        efficiencyPct,
      };
    });
  }, [staffList, complaints]);

  // Department-wise Pending vs Resolved Chart Data
  const deptChartData = useMemo(
    () =>
      computeDepartmentStats(complaints).map((row) => ({
        name: row.shortName,
        fullName: row.dept,
        Pending: row.pending,
        Resolved: row.resolved,
      })),
    [complaints]
  );

  const handleExportCsv = () => {
    const csv = serializeComplaintsToCsv(complaints);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `civic-care-report-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // Area-wise Complaint Statistics
  const areaChartData = useMemo(() => {
    const counts: Record<string, { area: string; Total: number; Urgent: number }> = {};
    for (const c of complaints) {
      const key = c.area || 'Unassigned Ward';
      if (!counts[key]) counts[key] = { area: key.split('·')[0].trim(), Total: 0, Urgent: 0 };
      counts[key].Total += 1;
      if (c.priority === 'urgent' || c.priority === 'high') counts[key].Urgent += 1;
    }
    return Object.values(counts);
  }, [complaints]);

  // Category Breakdown
  const categoryChartData = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const c of complaints) {
      const label = t.categories[c.category];
      counts[label] = (counts[label] || 0) + 1;
    }
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [complaints, t]);

  const overdueList = useMemo(() => complaints.filter((c) => isComplaintOverdue(c)), [complaints]);

  const feedbackList = useMemo(
    () => complaints.filter((c) => c.citizenFeedback.trim().length > 0 || c.citizenRating > 0),
    [complaints]
  );

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStaffName.trim()) return;
    setAddingStaff(true);
    try {
      await addStaffMember({
        name: newStaffName.trim(),
        department: newStaffDept,
        zone: newStaffZone.trim() || 'Central Zone',
        availability: 'available',
        activeCount: 0,
        resolvedCount: 0,
      });
      setNewStaffName('');
    } finally {
      setAddingStaff(false);
    }
  };

  const handleReviewRequest = async (requestId: string, decision: 'approved' | 'rejected') => {
    setReviewingId(requestId);
    try {
      await reviewAdminAccessRequest(requestId, decision, reviewNotes[requestId] || '');
      setReviewNotes((prev) => ({ ...prev, [requestId]: '' }));
    } finally {
      setReviewingId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="text-xs font-semibold text-[#0F5132]">Administrator Command Center</span>
            {isMainAdmin && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100 text-[#0F5132] text-[11px] font-bold">
                <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                Main Admin
              </span>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight">
            {t.adminDashboardTitle}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Full visibility into how civic issues are solved, live field worker activity, analytics, and admin access approvals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-[#0F5132]" aria-hidden="true" />
            Export CSV
          </button>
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
        </div>
      </div>

      {/* Main Admin Pending Approvals Alert Banner */}
      {isMainAdmin && pendingRequests.length > 0 && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <UserCheck className="w-5 h-5 text-amber-800 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-xs text-amber-950">
              <p className="font-bold text-sm">
                {pendingRequests.length} New Admin Sign-Up Request{pendingRequests.length > 1 ? 's' : ''} Awaiting Your Approval
              </p>
              <p className="text-amber-900 mt-0.5">
                New administrators cannot view any Admin Portal data until you explicitly approve their request.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('approvals')}
            className="px-4 py-2 rounded-xl bg-amber-900 text-white text-xs font-semibold hover:bg-amber-950 whitespace-nowrap"
          >
            Review Requests ({pendingRequests.length})
          </button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Administrator dashboard views"
        className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl w-fit"
      >
        {(
          [
            { id: 'overview', label: 'Full Overview', icon: LayoutDashboard, badge: 0 },
            { id: 'approvals', label: 'Admin Approvals', icon: UserCheck, badge: pendingRequests.length },
            { id: 'analytics', label: 'Analytics & Charts', icon: BarChart3, badge: 0 },
            { id: 'heatmap', label: 'Issue Heatmap', icon: Flame, badge: 0 },
            { id: 'feedback', label: 'Overdue & Feedback', icon: MessageSquare, badge: overdueList.length },
            { id: 'users', label: 'Users & Staff', icon: Users, badge: 0 },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === tab.id ? 'bg-white text-[#0F5132] shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{tab.label}</span>
              {tab.badge > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-900 font-mono text-[10px] font-bold">
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Citywide KPIs */}
      <div className="bg-white border border-slate-200 rounded-2xl grid grid-cols-2 lg:grid-cols-5 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="p-5">
          <p className="text-xs text-slate-500">Total City Complaints</p>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-slate-950 mt-1">{summary.total}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">{summary.active} active · {summary.resolved} solved</p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500">Resolution Rate</p>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-[#0F5132] mt-1">
            {summary.closureRate}%
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">{summary.verified} citizen-verified</p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500">Avg. Resolution Time</p>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-blue-700 mt-1">
            {summary.avgResolutionHrs} hrs
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">{staffList.length} field workers tracked</p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500">Overdue SLA Cases</p>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-red-700 mt-1">{summary.overdue}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">Needs immediate dispatch</p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500">Citizen Verification Rating</p>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-slate-950 mt-1">
            {summary.avgRating} / 5
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">From verified closures</p>
        </div>
      </div>

      {/* TAB 1: FULL EXECUTIVE OVERVIEW (HOW ISSUES ARE SOLVED + HOW WORKERS ARE WORKING) */}
      {activeTab === 'overview' && (
        <div className="space-y-8">
          {/* Inspected Complaint Full Timeline Drawer */}
          {inspectedComplaint && (
            <div className="space-y-2">
              <ComplaintTimeline
                complaint={inspectedComplaint}
                canCitizenVerify={false}
                onClose={() => setInspectedComplaint(null)}
              />
            </div>
          )}

          {/* Section A: How Issues Are Solved */}
          <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <ClipboardCheck className="w-4 h-4 text-[#0F5132]" aria-hidden="true" />
                  <h2 className="text-base font-bold text-slate-950">
                    How Civic Issues Are Solved — Live Resolution &amp; Proof Tracker
                  </h2>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Monitor every complaint from submission to before/after proof photo, resolution notes, and citizen verification.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  <input
                    type="text"
                    aria-label="Search overview complaints"
                    value={issueSearch}
                    onChange={(e) => setIssueSearch(e.target.value)}
                    placeholder="Search ID, worker, area..."
                    className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-900 w-48"
                  />
                </div>
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'active', label: 'Active' },
                    { id: 'solved', label: 'Solved' },
                    { id: 'overdue', label: 'Overdue' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    aria-pressed={issueFilter === f.id}
                    onClick={() => setIssueFilter(f.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                      issueFilter === f.id
                        ? 'border-[#0F5132] bg-emerald-50 text-[#0F5132]'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                    <th className="py-3 px-4">Complaint &amp; Evidence</th>
                    <th className="py-3 px-4">Assigned Team</th>
                    <th className="py-3 px-4">Current Stage</th>
                    <th className="py-3 px-4">How It Was Solved / Live Progress</th>
                    <th className="py-3 px-4 text-right">Audit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {overviewComplaints.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-slate-500">
                        No civic complaints match this filter.
                      </td>
                    </tr>
                  ) : (
                    overviewComplaints.map((c) => {
                      const overdue = isComplaintOverdue(c);
                      const isSolved = c.status === 'resolved' || c.status === 'verified_closed';
                      return (
                        <tr key={c.complaintId} className="hover:bg-slate-50/80 align-top">
                          <td className="py-3.5 px-4 max-w-xs">
                            <div className="flex items-start gap-3">
                              {c.imageUrls[0] && (
                                <CivicPhoto
                                  src={c.imageUrls[0]}
                                  alt={c.title}
                                  className="w-12 h-10 object-cover rounded-lg border border-slate-200 shrink-0"
                                />
                              )}
                              <div className="min-w-0">
                                <div className="font-mono font-bold text-slate-900">
                                  {c.complaintId}{' '}
                                  {overdue && <span className="text-red-700 font-semibold ml-1">· Overdue</span>}
                                </div>
                                <p className="font-semibold text-slate-800 leading-snug mt-0.5">{c.title}</p>
                                <p className="text-[11px] text-slate-500 mt-0.5">
                                  {c.area} · {c.location}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <p className="font-semibold text-slate-900">{c.assignedDepartment || 'Unassigned'}</p>
                            <p className="text-[11px] text-slate-500">
                              Worker: {c.assignedWorker || 'Pending assignment'}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-semibold ${
                                c.status === 'verified_closed'
                                  ? 'bg-emerald-100 text-[#0F5132]'
                                  : c.status === 'resolved'
                                  ? 'bg-emerald-50 text-emerald-800'
                                  : c.status === 'reopened'
                                  ? 'bg-red-50 text-red-700'
                                  : 'bg-blue-50 text-blue-800'
                              }`}
                            >
                              {t.statuses[c.status]}
                            </span>
                            {c.citizenRating > 0 && (
                              <span className="block text-[11px] font-mono text-slate-600 mt-1">
                                Citizen rating: {c.citizenRating}/5
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 max-w-sm">
                            {isSolved ? (
                              <div className="flex items-start gap-2.5">
                                {c.resolutionImages[0] && (
                                  <CivicPhoto
                                    src={c.resolutionImages[0]}
                                    alt={`After repair for ${c.complaintId}`}
                                    className="w-12 h-10 object-cover rounded-lg border border-emerald-200 shrink-0"
                                  />
                                )}
                                <div className="min-w-0">
                                  <p className="text-slate-800 leading-relaxed">
                                    {c.resolutionDescription || 'Marked resolved with photo proof.'}
                                  </p>
                                  <p className="text-[11px] text-emerald-800 font-medium mt-0.5">
                                    Resolved by {c.resolvedBy || c.assignedWorker || 'Municipal Crew'}
                                  </p>
                                </div>
                              </div>
                            ) : (
                              <p className="text-slate-600 leading-relaxed">
                                {c.updates && c.updates.length > 0
                                  ? c.updates[c.updates.length - 1].note
                                  : 'Awaiting field crew progress update.'}
                              </p>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setInspectedComplaint(c)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-[#0F5132] font-semibold hover:bg-emerald-50"
                            >
                              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                              Inspect
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Section B: How Workers Are Working */}
          <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#0F5132]" aria-hidden="true" />
                  <h2 className="text-base font-bold text-slate-950">
                    How Municipal Workers Are Working — Live Crew Activity &amp; Workload
                  </h2>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Track every worker&apos;s live availability, assigned complaints, overdue tasks, and verified completion score.
                </p>
              </div>
              <span className="text-xs font-mono text-slate-500">
                {staffList.filter((s) => s.availability !== 'on_leave').length} / {staffList.length} crews on duty
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                    <th className="py-3 px-4">Worker &amp; Ward</th>
                    <th className="py-3 px-4">Department</th>
                    <th className="py-3 px-4">Duty Status</th>
                    <th className="py-3 px-4">Current Assigned Work</th>
                    <th className="py-3 px-4 text-right">Pending / Overdue</th>
                    <th className="py-3 px-4 text-right">Resolved &amp; Efficiency</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {workerPerformance.map((w) => (
                    <tr key={w.staffId} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-slate-900">{w.name}</p>
                        <p className="text-[11px] text-slate-500">{w.zone}</p>
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 whitespace-nowrap">{w.department}</td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-md font-semibold capitalize ${
                            w.availability === 'available'
                              ? 'bg-emerald-50 text-[#0F5132]'
                              : w.availability === 'busy'
                              ? 'bg-amber-50 text-amber-800'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {w.availability.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 max-w-xs">
                        {w.activeTasks.length === 0 ? (
                          <span className="text-slate-400">No active backlog — ready for dispatch</span>
                        ) : (
                          <div className="space-y-1">
                            {w.activeTasks.slice(0, 2).map((task) => (
                              <div key={task.complaintId} className="truncate">
                                <span className="font-mono font-semibold text-slate-900">{task.complaintId}</span>
                                <span className="text-slate-500"> · {task.title}</span>
                              </div>
                            ))}
                            {w.activeTasks.length > 2 && (
                              <span className="text-[11px] text-slate-500">
                                +{w.activeTasks.length - 2} more assigned
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                        <span className="font-semibold text-orange-700">{w.activeTasks.length} active</span>
                        {w.overdueCount > 0 && (
                          <span className="block text-[11px] font-bold text-red-700">
                            {w.overdueCount} overdue
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="font-mono tabular-nums font-bold text-[#0F5132]">
                          {w.totalResolved} solved ({w.efficiencyPct}%)
                        </div>
                        <div className="w-28 h-1.5 bg-slate-100 rounded-full overflow-hidden ml-auto mt-1">
                          <div
                            className="h-full bg-[#0F5132] rounded-full"
                            style={{ width: `${Math.min(100, w.efficiencyPct)}%` }}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: MAIN ADMIN APPROVALS QUEUE */}
      {activeTab === 'approvals' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-[#0F5132] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-950">Main Administrator Governance &amp; Access Control</h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Main Admin: <span className="font-mono font-semibold text-slate-900">{MAIN_ADMIN_EMAIL}</span> · Signed in as{' '}
                  <span className="font-mono text-slate-800">{profile?.email}</span>. Every new admin signup requires Main Admin approval before any portal data is shown.
                </p>
              </div>
            </div>
            <span className="text-xs font-mono font-semibold text-[#0F5132] shrink-0">
              {pendingRequests.length} pending · {reviewedRequests.length} reviewed
            </span>
          </div>

          {/* Pending Requests */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-700" aria-hidden="true" />
                <h3 className="text-base font-bold text-slate-950">Pending Admin Sign-Up Requests</h3>
              </div>
              {!isMainAdmin && (
                <span className="text-xs text-amber-800 font-medium">
                  View-only — Only Main Admin ({MAIN_ADMIN_EMAIL}) can approve or reject.
                </span>
              )}
            </div>

            {pendingRequests.length === 0 ? (
              <div className="p-10 text-center space-y-1.5">
                <CheckCircle2 className="w-7 h-7 text-emerald-600 mx-auto" aria-hidden="true" />
                <p className="text-sm font-semibold text-slate-800">No pending admin requests</p>
                <p className="text-xs text-slate-500">
                  When a new administrator signs up and requests Admin access, their request will appear here immediately for your approval.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {pendingRequests.map((req) => (
                  <div key={req.requestId} className="p-5 space-y-4">
                    <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-slate-950">{req.name}</span>
                          <span className="text-xs font-mono text-slate-600">{req.email}</span>
                          <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[11px] font-semibold">
                            Pending Approval
                          </span>
                        </div>
                        <p className="text-xs text-slate-600">
                          <span className="font-semibold text-slate-800">Department:</span> {req.department} ·{' '}
                          <span className="font-semibold text-slate-800">Requested:</span>{' '}
                          {new Date(req.createdAtMs).toLocaleString()}
                        </p>
                        <p className="text-sm text-slate-800 bg-slate-50 border border-slate-200 rounded-xl p-3 mt-2">
                          {req.reason}
                        </p>
                      </div>
                    </div>

                    {isMainAdmin && (
                      <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
                        <input
                          type="text"
                          aria-label={`Review note for ${req.name}`}
                          value={reviewNotes[req.requestId] || ''}
                          onChange={(e) =>
                            setReviewNotes((prev) => ({ ...prev, [req.requestId]: e.target.value }))
                          }
                          placeholder="Optional approval or rejection note..."
                          maxLength={300}
                          className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900"
                        />
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={reviewingId === req.requestId}
                            onClick={() => void handleReviewRequest(req.requestId, 'approved')}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F5132] text-white text-xs font-semibold hover:bg-[#0B3D25] disabled:opacity-60"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            Approve Admin Access
                          </button>
                          <button
                            type="button"
                            disabled={reviewingId === req.requestId}
                            onClick={() => void handleReviewRequest(req.requestId, 'rejected')}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold hover:bg-red-700 disabled:opacity-60"
                          >
                            <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                            Reject Request
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Decision History */}
          {reviewedRequests.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="p-5 border-b border-slate-200">
                <h3 className="text-base font-bold text-slate-950">Approval &amp; Rejection History</h3>
              </div>
              <div className="divide-y divide-slate-100">
                {reviewedRequests.map((req) => (
                  <div key={req.requestId} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-slate-900">{req.name}</span>
                        <span className="font-mono text-slate-500">{req.email}</span>
                        <span
                          className={`px-2 py-0.5 rounded-md font-semibold ${
                            req.status === 'approved'
                              ? 'bg-emerald-100 text-[#0F5132]'
                              : 'bg-red-100 text-red-700'
                          }`}
                        >
                          {req.status === 'approved' ? 'Approved' : 'Rejected'}
                        </span>
                      </div>
                      {req.reviewNote && <p className="text-slate-600">Note: {req.reviewNote}</p>}
                      <p className="text-[11px] text-slate-500">
                        Reviewed by {req.reviewedBy || MAIN_ADMIN_EMAIL} · {new Date(req.updatedAtMs).toLocaleString()}
                      </p>
                    </div>
                    {isMainAdmin && req.status === 'approved' && (
                      <button
                        type="button"
                        disabled={reviewingId === req.requestId}
                        onClick={() => void handleReviewRequest(req.requestId, 'rejected')}
                        className="px-3 py-1.5 rounded-lg border border-red-200 bg-white text-red-700 font-semibold hover:bg-red-50 whitespace-nowrap self-start sm:self-center"
                      >
                        Revoke Access
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: INTERACTIVE CHARTS */}
      {activeTab === 'analytics' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div
            role="region"
            aria-label="Department-wise pending versus resolved complaints bar chart"
            className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6"
          >
            <h2 className="text-base font-bold text-slate-950 mb-1">
              Department-Wise Pending vs. Resolved Complaints
            </h2>
            <p className="text-xs text-slate-500 mb-5">
              Compare municipal department completion ratios and active backlogs.
            </p>
            <div className="h-[310px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={deptChartData} margin={{ top: 8, right: 16, left: -12, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="Pending" fill="#EA580C" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Resolved" fill="#0F5132" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6">
            <h2 className="text-base font-bold text-slate-950 mb-1">Issue Category Share</h2>
            <p className="text-xs text-slate-500 mb-4">Distribution across civic problem categories.</p>
            <div className="h-[310px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryChartData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="48%"
                    innerRadius={56}
                    outerRadius={92}
                    paddingAngle={2}
                  >
                    {categoryChartData.map((entry, idx) => (
                      <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="lg:col-span-12 bg-white border border-slate-200 rounded-2xl p-6">
            <h2 className="text-base font-bold text-slate-950 mb-1">Area / Ward-Wise Complaint Frequency</h2>
            <p className="text-xs text-slate-500 mb-5">
              Identify wards with elevated total and high-priority civic issue volume.
            </p>
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={areaChartData} margin={{ top: 8, right: 16, left: -12, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="area" tick={{ fontSize: 11, fill: '#475569' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="Total" fill="#2563EB" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Urgent" fill="#DC2626" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: LOCATION-BASED HEATMAP */}
      {activeTab === 'heatmap' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-950">{t.heatmapTitle}</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Spatial intensity zones highlight wards with concentrated civic issues and urgent escalations.
              </p>
            </div>
            <div className="text-xs text-slate-600 flex items-center gap-3">
              <span className="font-semibold text-red-700">High Density / Urgent</span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-orange-700">Moderate Density</span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-[#0F5132]">Low Density</span>
            </div>
          </div>
          <CivicMap mode="heatmap" complaints={complaints} heightClass="h-[500px]" />
        </div>
      )}

      {/* TAB 5: OVERDUE & CITIZEN FEEDBACK */}
      {activeTab === 'feedback' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-700" aria-hidden="true" />
              <h2 className="text-base font-bold text-slate-950">Overdue Complaint Monitoring</h2>
            </div>
            {overdueList.length === 0 ? (
              <p className="p-8 text-xs text-slate-500 text-center">No overdue complaints across the city.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {overdueList.map((c) => (
                  <li key={c.complaintId} className="p-4 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs font-mono">
                      <span className="font-semibold text-slate-900">{c.complaintId}</span>
                      <span className="text-red-700 font-semibold">
                        Due {new Date(c.dueAtMs).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-slate-900">{c.title}</p>
                    <p className="text-xs text-slate-500">
                      {c.assignedDepartment} · {c.assignedWorker || 'Unassigned'} · {c.area}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="p-5 border-b border-slate-200">
              <h2 className="text-base font-bold text-slate-950">Verified Citizen Feedback</h2>
            </div>
            {feedbackList.length === 0 ? (
              <p className="p-8 text-xs text-slate-500 text-center">No citizen closure reviews recorded yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {feedbackList.map((c) => (
                  <li key={c.complaintId} className="p-4 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-mono">
                      <span className="font-semibold text-slate-900">
                        {c.complaintId} · {c.reporterName}
                      </span>
                      <span
                        className={`font-semibold ${
                          c.citizenRating >= 4 ? 'text-[#0F5132]' : 'text-red-700'
                        }`}
                      >
                        Rating: {c.citizenRating}/5
                      </span>
                    </div>
                    <p className="text-sm text-slate-700">“{c.citizenFeedback}”</p>
                    <p className="text-xs text-slate-500">
                      {c.assignedDepartment} · Status: {t.statuses[c.status]}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* TAB 6: USER & STAFF MANAGEMENT */}
      {activeTab === 'users' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="p-5 border-b border-slate-200">
              <h2 className="text-base font-bold text-slate-950">User Accounts &amp; Role-Based Access Control</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Assign Citizen, Municipal Staff, or Administrator privileges. Only the Main Admin can grant or revoke Admin roles.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                    <th className="py-3 px-4">Name &amp; Email</th>
                    <th className="py-3 px-4">Language</th>
                    <th className="py-3 px-4">Role</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {allUsers.map((u) => {
                    const isPrimaryMainAccount = u.email.toLowerCase() === MAIN_ADMIN_EMAIL.toLowerCase();
                    return (
                      <tr key={u.userId}>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-1.5">
                            <p className="font-semibold text-slate-900">{u.name}</p>
                            {isPrimaryMainAccount && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-[#0F5132] text-[10px] font-bold">
                                Main Admin
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 font-mono">{u.email}</p>
                        </td>
                        <td className="py-3 px-4 uppercase font-mono text-slate-600">{u.preferredLanguage}</td>
                        <td className="py-3 px-4">
                          {isPrimaryMainAccount ? (
                            <span className="text-xs font-semibold text-[#0F5132]">Main Administrator</span>
                          ) : (
                            <select
                              value={u.role}
                              disabled={!isMainAdmin && u.role === 'admin'}
                              onChange={(e) => void updateUserRoleByAdmin(u.userId, e.target.value as UserRole)}
                              className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-800 disabled:opacity-50"
                              aria-label={`Role for ${u.name}`}
                            >
                              <option value="citizen">Citizen</option>
                              <option value="staff">Municipal Staff</option>
                              {isMainAdmin && <option value="admin">Administrator</option>}
                            </select>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-5 h-fit">
            <div className="flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-[#0F5132]" aria-hidden="true" />
              <h2 className="text-base font-bold text-slate-950">Add Field Staff Member</h2>
            </div>

            <form onSubmit={handleAddStaff} className="space-y-3.5">
              <div>
                <label htmlFor="admin-staff-name" className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Name
                </label>
                <input
                  id="admin-staff-name"
                  type="text"
                  required
                  value={newStaffName}
                  onChange={(e) => setNewStaffName(e.target.value)}
                  placeholder="e.g. Rajeshwari V."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label htmlFor="admin-staff-dept" className="block text-xs font-semibold text-slate-700 mb-1">
                  Department
                </label>
                <select
                  id="admin-staff-dept"
                  value={newStaffDept}
                  onChange={(e) => setNewStaffDept(e.target.value as MunicipalDepartment)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  {DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="admin-staff-zone" className="block text-xs font-semibold text-slate-700 mb-1">
                  Assigned Ward / Zone
                </label>
                <input
                  id="admin-staff-zone"
                  type="text"
                  required
                  value={newStaffZone}
                  onChange={(e) => setNewStaffZone(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={addingStaff}
                className="w-full py-2.5 rounded-xl bg-[#0F5132] text-white text-xs font-semibold hover:bg-[#0B3D25] disabled:opacity-50"
              >
                {addingStaff ? 'Adding Staff...' : 'Add to Municipal Roster'}
              </button>
            </form>

            <div className="pt-4 border-t border-slate-200">
              <p className="text-xs font-semibold text-slate-700 mb-2">
                Active Roster ({staffList.length} field officers)
              </p>
              <ul className="space-y-1.5 text-xs text-slate-600">
                {staffList.map((s) => (
                  <li key={s.staffId} className="flex items-center justify-between">
                    <span className="font-medium text-slate-900">{s.name}</span>
                    <span className="text-slate-500">{s.department}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
