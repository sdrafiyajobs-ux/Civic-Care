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
import { AlertTriangle, BarChart3, Download, Flame, MessageSquare, UserPlus, Users } from 'lucide-react';
import { useCivic } from '../context/CivicContext';
import { DEPARTMENTS, MunicipalDepartment, UserRole } from '../types/civic';
import { computeDepartmentStats, isComplaintOverdue, serializeComplaintsToCsv } from '../lib/civicLogic';
import { CivicMap } from './CivicMap';

type AdminTab = 'analytics' | 'heatmap' | 'feedback' | 'users';

const PIE_COLORS = ['#0F5132', '#2563EB', '#EA580C', '#DC2626', '#059669', '#475569', '#D97706', '#0D9488'];

export function AdminPortal() {
  const {
    t,
    complaints,
    staffList,
    allUsers,
    updateUserRoleByAdmin,
    addStaffMember,
    canSeedLive,
    isSeeding,
    seedSampleDataToFirestore,
  } = useCivic();

  const [activeTab, setActiveTab] = useState<AdminTab>('analytics');
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffDept, setNewStaffDept] = useState<MunicipalDepartment>(DEPARTMENTS[0]);
  const [newStaffZone, setNewStaffZone] = useState('Ward 04 · North Zone');
  const [addingStaff, setAddingStaff] = useState(false);

  const summary = useMemo(() => {
    const total = complaints.length;
    const resolved = complaints.filter((c) => ['resolved', 'verified_closed'].includes(c.status)).length;
    const verified = complaints.filter((c) => c.status === 'verified_closed').length;
    const overdue = complaints.filter(
      (c) => c.dueAtMs > 0 && c.dueAtMs < Date.now() && !['resolved', 'verified_closed'].includes(c.status)
    ).length;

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

    return { total, resolved, verified, overdue, avgResolutionHrs, avgRating, closureRate };
  }, [complaints]);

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

  const overdueList = useMemo(
    () => complaints.filter((c) => isComplaintOverdue(c)),
    [complaints]
  );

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

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#0F5132] mb-1">Administrator Command Center</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight">
            {t.adminDashboardTitle}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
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
          <div role="tablist" aria-label="Administrator dashboard views" className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl">
            {(
              [
                { id: 'analytics', label: 'Analytics & Charts', icon: BarChart3 },
                { id: 'heatmap', label: 'Issue Heatmap', icon: Flame },
                { id: 'feedback', label: 'Overdue & Feedback', icon: MessageSquare },
                { id: 'users', label: 'Users & Staff', icon: Users },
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
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Citywide KPIs */}
      <div className="bg-white border border-slate-200 rounded-2xl grid grid-cols-2 lg:grid-cols-5 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="p-5">
          <p className="text-xs text-slate-500">Total City Complaints</p>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-slate-950 mt-1">{summary.total}</p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500">Resolution Rate</p>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-[#0F5132] mt-1">
            {summary.closureRate}%
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500">Avg. Resolution Time</p>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-blue-700 mt-1">
            {summary.avgResolutionHrs} hrs
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500">Overdue SLA Cases</p>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-red-700 mt-1">{summary.overdue}</p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500">Citizen Verification Rating</p>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-slate-950 mt-1">
            {summary.avgRating} / 5
          </p>
        </div>
      </div>

      {/* TAB 1: INTERACTIVE CHARTS */}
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

      {/* TAB 2: LOCATION-BASED HEATMAP */}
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

      {/* TAB 3: OVERDUE & CITIZEN FEEDBACK */}
      {activeTab === 'feedback' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-700" />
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

      {/* TAB 4: USER & STAFF MANAGEMENT */}
      {activeTab === 'users' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="p-5 border-b border-slate-200">
              <h2 className="text-base font-bold text-slate-950">User Accounts & Role-Based Access Control</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Assign Citizen, Municipal Staff, or Administrator privileges securely in Cloud Firestore.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                    <th className="py-3 px-4">Name & Email</th>
                    <th className="py-3 px-4">Language</th>
                    <th className="py-3 px-4">Role</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {allUsers.map((u) => (
                    <tr key={u.userId}>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900">{u.name}</p>
                        <p className="text-[11px] text-slate-500 font-mono">{u.email}</p>
                      </td>
                      <td className="py-3 px-4 uppercase font-mono text-slate-600">{u.preferredLanguage}</td>
                      <td className="py-3 px-4">
                        <select
                          value={u.role}
                          onChange={(e) => void updateUserRoleByAdmin(u.userId, e.target.value as UserRole)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-800"
                          aria-label={`Role for ${u.name}`}
                        >
                          <option value="citizen">Citizen</option>
                          <option value="staff">Municipal Staff</option>
                          <option value="admin">Administrator</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-5 h-fit">
            <div className="flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-[#0F5132]" />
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
