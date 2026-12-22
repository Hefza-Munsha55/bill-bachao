import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FileText,
  Mail,
  ShieldCheck,
  Sun,
  Users,
  Zap,
} from 'lucide-react';
import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { apiRequest } from '../api/client';
import type { AdminOverview } from '../types';
import { formatPkr } from '../utils/solar';
import { ErrorState, LoadingState } from '../components/StateViews';

const STATUS_COLORS: Record<string, string> = {
  pending: '#facc15',
  reviewed: '#38bdf8',
  approved: '#22c55e',
  rejected: '#f87171',
};

export function AdminPage() {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<AdminOverview>('/dashboard/admin');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load admin console.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <LoadingState label="Loading admin analytics..." />;
  if (error || !data) {
    return <ErrorState message={error || 'Admin data unavailable.'} onRetry={load} />;
  }

  const { overview, quotationsByStatus, users, inquiries } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-emerald-500/15 text-emerald-500 border border-emerald-500/30">
            <ShieldCheck className="w-3.5 h-3.5" />
            Admin Console
          </span>
          <h1 className="text-2xl sm:text-3xl font-black mt-2">Platform Overview</h1>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            Role-restricted analytics, registered customers, quotations pipeline, and contact inquiries.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/plates" className="btn-secondary text-sm">
            Manage Plates
          </Link>
          <Link to="/quotations" className="btn-primary text-sm">
            Review Quotations
          </Link>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card-glass rounded-2xl p-5 space-y-1">
          <div className="flex justify-between text-xs text-[var(--text-muted)]">
            <span>Registered Users</span>
            <Users className="w-4 h-4 text-sky-400" />
          </div>
          <p className="text-2xl font-black">{overview.usersCount}</p>
          <p className="text-xs text-[var(--text-subtle)]">{overview.readingsCount} readings logged</p>
        </div>
        <div className="card-glass rounded-2xl p-5 space-y-1">
          <div className="flex justify-between text-xs text-[var(--text-muted)]">
            <span>Catalog Panels</span>
            <Zap className="w-4 h-4 text-amber-400" />
          </div>
          <p className="text-2xl font-black">{overview.platesCount}</p>
          <p className="text-xs text-[var(--text-subtle)]">Editable on Plates page</p>
        </div>
        <div className="card-glass rounded-2xl p-5 space-y-1">
          <div className="flex justify-between text-xs text-[var(--text-muted)]">
            <span>Quotation Pipeline</span>
            <Sun className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-2xl font-black text-emerald-500">{formatPkr(overview.pipelinePkr)}</p>
          <p className="text-xs text-[var(--text-subtle)]">
            {overview.quotationsTotal} quotes · {overview.totalKw} kW total
          </p>
        </div>
        <div className="card-glass rounded-2xl p-5 space-y-1">
          <div className="flex justify-between text-xs text-[var(--text-muted)]">
            <span>Contact Inquiries</span>
            <Mail className="w-4 h-4 text-amber-400" />
          </div>
          <p className="text-2xl font-black">{overview.inquiriesCount}</p>
          <p className="text-xs text-[var(--text-subtle)]">Saved from Contact page</p>
        </div>
      </div>

      {/* Chart + Inquiries */}
      <div className="grid lg:grid-cols-5 gap-5">
        <div className="lg:col-span-2 card-glass rounded-2xl p-6 space-y-4">
          <h2 className="font-bold text-base flex items-center gap-2">
            <FileText className="w-4 h-4 text-amber-400" />
            Quotations by Status
          </h2>
          {quotationsByStatus.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] py-10 text-center">No quotations yet.</p>
          ) : (
            <>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={quotationsByStatus}
                      dataKey="count"
                      nameKey="status"
                      innerRadius={52}
                      outerRadius={82}
                      paddingAngle={4}
                    >
                      {quotationsByStatus.map((entry) => (
                        <Cell
                          key={entry.status}
                          fill={STATUS_COLORS[entry.status] || '#94a3b8'}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        borderRadius: '12px',
                        backgroundColor: '#0f172a',
                        color: '#f8fafc',
                        border: '1px solid rgba(148,163,184,0.3)',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex flex-wrap gap-3 justify-center text-xs">
                {quotationsByStatus.map((s) => (
                  <span key={s.status} className="inline-flex items-center gap-1.5 capitalize">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: STATUS_COLORS[s.status] || '#94a3b8' }}
                    />
                    {s.status}: <strong>{s.count}</strong>
                  </span>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="lg:col-span-3 card-glass rounded-2xl p-6 space-y-3">
          <h2 className="font-bold text-base">Recent Contact Inquiries</h2>
          {inquiries.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] py-10 text-center">
              No inquiries submitted yet.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border)] max-h-72 overflow-y-auto">
              {inquiries.map((inq) => (
                <div key={inq.id} className="py-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-bold text-sm">{inq.name}</p>
                    <span className="text-[11px] text-[var(--text-subtle)]">
                      {inq.monthlyUnits ? `${inq.monthlyUnits} units/mo` : 'General'}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--text-muted)]">{inq.message}</p>
                  <p className="text-[11px] text-[var(--text-subtle)]">
                    {inq.phone || 'No phone'} · {inq.email || 'No email'}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Users Table */}
      <div className="card-glass rounded-2xl overflow-hidden">
        <div className="p-5 border-b border-[var(--border)]">
          <h2 className="font-bold text-base">Registered Accounts</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase text-[var(--text-subtle)] bg-[var(--surface-strong)]">
              <tr>
                <th className="py-3 px-4">Name</th>
                <th className="py-3 px-4">Email</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">City</th>
                <th className="py-3 px-4">Readings</th>
                <th className="py-3 px-4">Quotations</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="py-3 px-4 font-semibold">{u.name}</td>
                  <td className="py-3 px-4 text-[var(--text-muted)]">{u.email}</td>
                  <td className="py-3 px-4">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                        u.role === 'admin'
                          ? 'bg-emerald-500/15 text-emerald-500'
                          : 'bg-amber-500/15 text-amber-500'
                      }`}
                    >
                      {u.role}
                    </span>
                  </td>
                  <td className="py-3 px-4">{u.city}</td>
                  <td className="py-3 px-4">{u.readingsCount}</td>
                  <td className="py-3 px-4">{u.quotationsCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
