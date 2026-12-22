import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Calculator,
  Camera,
  FileText,
  Gauge,
  Sun,
  TrendingDown,
  Zap,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type { DashboardSummary } from '../types';
import { formatPkr } from '../utils/solar';
import { EmptyState, ErrorState, LoadingState, SlabBadge } from '../components/StateViews';

export function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<DashboardSummary>('/dashboard/summary');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load dashboard summary.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <LoadingState label="Loading your solar & bill dashboard..." />;
  if (error || !data) {
    return <ErrorState message={error || 'Dashboard data unavailable.'} onRetry={load} />;
  }

  const { stats, latestReading, monthlyTrend } = data;
  const isOveruse =
    latestReading && (latestReading.slabStatus === 'overuse' || latestReading.slabStatus === 'heavy');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="badge-solar">Dashboard</span>
          <h1 className="text-2xl sm:text-3xl font-black mt-2">
            Assalam-o-Alaikum, {user?.name.split(' ')[0]} 👋
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            Live overview of your WAPDA meter consumption, slab warnings, and solar quotations.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/readings" className="btn-secondary text-sm">
            <Camera className="w-4 h-4" />
            Log Reading
          </Link>
          <Link to="/calculator" className="btn-primary text-sm">
            <Calculator className="w-4 h-4" />
            Size Solar System
          </Link>
        </div>
      </div>

      {/* Overuse Alert Banner */}
      {isOveruse && latestReading && (
        <div className="rounded-2xl p-4 sm:p-5 bg-amber-500/12 border border-amber-500/35 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-sm">
                Overuse Slab Alert — {latestReading.unitsConsumed} units in {latestReading.readingMonth}
              </p>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Estimated bill {formatPkr(latestReading.estimatedBillPkr)}. Going solar can cut roughly 85% of this cost with net metering.
              </p>
            </div>
          </div>
          <Link
            to={`/calculator?units=${latestReading.unitsConsumed}`}
            className="btn-primary text-xs py-2 shrink-0"
          >
            Calculate Savings
          </Link>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card-glass rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between text-[var(--text-muted)]">
            <span className="text-xs font-semibold">Avg Monthly Usage</span>
            <Gauge className="w-4 h-4 text-amber-400" />
          </div>
          <p className="text-2xl font-black">{stats.avgMonthlyUnits} kWh</p>
          <p className="text-xs text-[var(--text-subtle)]">{stats.totalReadings} meter reading(s) logged</p>
        </div>

        <div className="card-glass rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between text-[var(--text-muted)]">
            <span className="text-xs font-semibold">Avg WAPDA Bill</span>
            <Zap className="w-4 h-4 text-red-400" />
          </div>
          <p className="text-2xl font-black">{formatPkr(stats.avgMonthlyBill)}</p>
          <p className="text-xs text-[var(--text-subtle)]">{stats.overuseCount} overuse month(s) detected</p>
        </div>

        <div className="card-glass rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between text-[var(--text-muted)]">
            <span className="text-xs font-semibold">Best Solar Saving</span>
            <TrendingDown className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-2xl font-black text-emerald-500">
            {formatPkr(stats.bestMonthlySaving)}/mo
          </p>
          <p className="text-xs text-[var(--text-subtle)]">From your saved quotations</p>
        </div>

        <div className="card-glass rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between text-[var(--text-muted)]">
            <span className="text-xs font-semibold">Quotations</span>
            <FileText className="w-4 h-4 text-sky-400" />
          </div>
          <p className="text-2xl font-black">{stats.totalQuotations}</p>
          <p className="text-xs text-[var(--text-subtle)]">
            {stats.approvedQuotations} approved · {stats.pendingQuotations} pending
          </p>
        </div>
      </div>

      {/* Chart + Quick Actions */}
      <div className="grid lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 card-glass rounded-2xl p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="font-bold text-base">WAPDA Bill vs Solar Net-Metered Bill</h2>
              <p className="text-xs text-[var(--text-muted)]">
                Based on your persisted monthly meter readings (PKR)
              </p>
            </div>
            {latestReading && <SlabBadge status={latestReading.slabStatus} />}
          </div>

          {monthlyTrend.length === 0 ? (
            <EmptyState
              title="No readings yet"
              description="Log your first meter reading to visualize your monthly electricity bill and projected solar savings."
              action={
                <Link to="/readings" className="btn-primary text-sm">
                  Add First Reading
                </Link>
              }
            />
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthlyTrend} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="billGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#facc15" stopOpacity={0.45} />
                      <stop offset="95%" stopColor="#facc15" stopOpacity={0.0} />
                    </linearGradient>
                    <linearGradient id="solarGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#22c55e" stopOpacity={0.45} />
                      <stop offset="95%" stopColor="#22c55e" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} stroke="#94a3b8" />
                  <YAxis tick={{ fontSize: 12 }} stroke="#94a3b8" />
                  <Tooltip
                    formatter={(value: number, name: string) => [
                      formatPkr(value),
                      name === 'billPkr' ? 'WAPDA Bill' : 'With Solar (85% off)',
                    ]}
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid rgba(148,163,184,0.3)',
                      backgroundColor: '#0f172a',
                      color: '#f8fafc',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="billPkr"
                    stroke="#facc15"
                    strokeWidth={2.5}
                    fill="url(#billGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="estimatedSolarBillPkr"
                    stroke="#22c55e"
                    strokeWidth={2.5}
                    fill="url(#solarGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Quick Tools */}
        <div className="space-y-3">
          {[
            {
              to: '/readings',
              icon: Camera,
              title: 'Meter & Bill Predictor',
              desc: 'Upload meter photos or enter readings to track slab usage.',
            },
            {
              to: '/calculator',
              icon: Sun,
              title: 'Solar Calculator',
              desc: 'Pick a real panel, view 5-year payback & save a quotation.',
            },
            {
              to: '/plates',
              icon: Zap,
              title: 'Plates Price Today',
              desc: `Compare ${stats.platesCount} live Tier-1 solar panels by Rs/watt.`,
            },
            {
              to: '/quotations',
              icon: FileText,
              title: 'My Quotations',
              desc: 'Track status updates, edit notes, or share on WhatsApp.',
            },
          ].map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="card-glass rounded-2xl p-4 flex items-center gap-3.5 hover:border-amber-400/50 transition-colors group"
            >
              <div className="w-10 h-10 rounded-xl bg-amber-500/12 text-amber-500 dark:text-amber-400 flex items-center justify-center shrink-0">
                <item.icon className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-bold text-sm">{item.title}</p>
                <p className="text-xs text-[var(--text-muted)] line-clamp-1">{item.desc}</p>
              </div>
              <ArrowRight className="w-4 h-4 text-[var(--text-subtle)] group-hover:text-amber-400 group-hover:translate-x-0.5 transition-all" />
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
