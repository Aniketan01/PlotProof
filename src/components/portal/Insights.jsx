import React, { useEffect, useState } from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { Clock, CheckCircle2, FileCheck2, XCircle, Search } from 'lucide-react';
import { api } from '../../lib/api';
import { formatDate } from '../../lib/format';
import { Alert, Button, PageHeader, Skeleton, Tabs } from '../ui';

const tooltipStyle = {
  contentStyle: { background: 'var(--pp-surface)', border: '1px solid var(--pp-line)', borderRadius: 12, fontSize: 12, color: 'var(--pp-ink)' },
  cursor: { fill: 'var(--pp-subtle)' }
};

function Kpi({ icon: Icon, label, value }) {
  return (
    <div className="card p-5">
      <div className="flex items-center gap-2 text-sm text-muted"><Icon className="h-4 w-4" /> {label}</div>
      <div className="mt-2 font-display text-3xl font-semibold text-ink">{value}</div>
    </div>
  );
}

const ACTION_LABELS = {
  VERIFY_APPLICATION: 'Ran automatic check',
  OFFICER_APPROVED: 'Approved',
  OFFICER_REJECTED: 'Rejected',
  OFFICER_NEEDS_REVIEW: 'Marked for review',
  ADD_COMMENT: 'Added comment',
  REQUEST_MORE_DOCUMENTS: 'Requested documents',
  OFFICER_2FA_LOGIN: 'Officer login (2FA)'
};

export default function Insights() {
  const [tab, setTab] = useState('analytics');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [logs, setLogs] = useState(null);
  const [filters, setFilters] = useState({ user: '', action: '', from: '' });

  const loadLogs = async () => {
    const params = new URLSearchParams(Object.entries(filters).filter(([, v]) => v));
    try {
      setLogs(await api(`/audit-logs?${params}`));
    } catch (e) {
      setError(e.message);
    }
  };

  useEffect(() => {
    api('/analytics').then(setData).catch((e) => setError(e.message));
    loadLogs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <PageHeader
        eyebrow="Officer workspace"
        title="Insights & audit"
        description="How verifications are going, and a complete log of every action taken."
        actions={<Tabs value={tab} onChange={setTab} tabs={[{ value: 'analytics', label: 'Analytics' }, { value: 'audit', label: 'Audit log' }]} />}
      />
      {error && <Alert tone="danger" className="mb-6">{error}</Alert>}

      {tab === 'analytics' ? (
        !data ? (
          <div className="grid gap-4 sm:grid-cols-4"><Skeleton className="h-28" /><Skeleton className="h-28" /><Skeleton className="h-28" /><Skeleton className="h-28" /></div>
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <Kpi icon={FileCheck2} label="Applications" value={data.totalApplications} />
              <Kpi icon={CheckCircle2} label="Approval rate" value={`${data.approvalRate}%`} />
              <Kpi icon={Clock} label="Avg. processing" value={`${data.avgProcessingHours} h`} />
              <Kpi icon={XCircle} label="Approved / rejected" value={`${data.approved} / ${data.rejected}`} />
            </div>
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="card p-5">
                <h3 className="text-sm font-semibold">Applications per day</h3>
                <div className="mt-4 h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.applicationsPerDay}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--pp-line)" vertical={false} />
                      <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'var(--pp-muted)' }} axisLine={false} tickLine={false} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--pp-muted)' }} axisLine={false} tickLine={false} width={28} />
                      <Tooltip {...tooltipStyle} />
                      <Bar dataKey="count" name="Applications" fill="#1f8a68" radius={[6, 6, 0, 0]} maxBarSize={36} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
              <div className="card p-5">
                <h3 className="text-sm font-semibold">Most common problems</h3>
                <div className="mt-4 h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.topRejectionReasons} layout="vertical" margin={{ left: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--pp-line)" horizontal={false} />
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--pp-muted)' }} axisLine={false} tickLine={false} />
                      <YAxis dataKey="reason" type="category" width={170} tick={{ fontSize: 11, fill: 'var(--pp-muted)' }} axisLine={false} tickLine={false} />
                      <Tooltip {...tooltipStyle} />
                      <Bar dataKey="count" name="Times" fill="#e11d48" radius={[0, 6, 6, 0]} maxBarSize={22} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>
        )
      ) : (
        <div className="card overflow-hidden">
          <form className="grid gap-3 border-b border-line p-4 sm:grid-cols-4" onSubmit={(e) => { e.preventDefault(); loadLogs(); }}>
            <input className="input h-10" placeholder="Person" value={filters.user} onChange={(e) => setFilters({ ...filters, user: e.target.value })} />
            <select className="input h-10" value={filters.action} onChange={(e) => setFilters({ ...filters, action: e.target.value })}>
              <option value="">All actions</option>
              {Object.entries(ACTION_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <input className="input h-10" type="date" value={filters.from} onChange={(e) => setFilters({ ...filters, from: e.target.value })} aria-label="From date" />
            <Button type="submit" icon={Search} className="h-10">Filter</Button>
          </form>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs font-semibold uppercase tracking-wider text-muted">
                  <th className="px-5 py-3">When</th><th className="px-5 py-3">Who</th><th className="px-5 py-3">Action</th><th className="px-5 py-3">Application</th><th className="px-5 py-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {!logs && <tr><td colSpan={5} className="p-5"><Skeleton className="h-6" /></td></tr>}
                {logs?.length === 0 && <tr><td colSpan={5} className="px-5 py-10 text-center text-muted">No matching activity.</td></tr>}
                {logs?.map((l) => (
                  <tr key={l.id} className="hover:bg-subtle/50">
                    <td className="px-5 py-3 whitespace-nowrap text-muted">{formatDate(l.created_at, true)}</td>
                    <td className="px-5 py-3"><div className="font-medium text-ink">{l.actor_name}</div><div className="text-xs capitalize text-muted">{l.actor_role}</div></td>
                    <td className="px-5 py-3 text-ink">{ACTION_LABELS[l.action] || l.action}</td>
                    <td className="px-5 py-3"><span className="mono text-body">{l.target_id}</span></td>
                    <td className="max-w-xs px-5 py-3 text-muted">{l.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}
