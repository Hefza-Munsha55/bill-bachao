import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  BellRing,
  Camera,
  CheckCircle2,
  ShieldCheck,
  SunMedium,
  Zap,
} from 'lucide-react';
import { WAPDA_SLABS } from '../utils/solar';
import { useAuth } from '../context/AuthContext';

export function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="space-y-14 pb-8">
      {/* Hero */}
      <section className="grid lg:grid-cols-12 gap-8 items-center pt-4">
        <div className="lg:col-span-7 space-y-6">
          <span className="badge-solar">Made in Gujranwala for Pakistan</span>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight leading-[1.05]">
            Bijli ka bill
            <br />
            <span className="text-amber-500 dark:text-amber-400">samjho, bachaao.</span>
          </h1>
          <p className="text-base sm:text-lg text-[var(--text-muted)] max-w-xl leading-relaxed">
            Predict exact WAPDA slab bills, upload meter photos, track monthly overuse alerts,
            size your rooftop solar system for Gujranwala sunlight (5.5 peak hours), and request
            verified quotations in real time.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Link to={user ? '/dashboard' : '/register'} className="btn-primary text-sm sm:text-base">
              {user ? 'Open Dashboard' : 'Get Started — Free'}
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link to="/plates" className="btn-secondary text-sm sm:text-base">
              Live Plates Price
            </Link>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs text-[var(--text-subtle)]">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              Exact WAPDA slab engine
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              Real-time WebSocket alerts
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              Role-based Admin Console
            </span>
          </div>
        </div>

        {/* Highlight Card */}
        <div className="lg:col-span-5">
          <div className="card-glass rounded-3xl p-6 sm:p-7 space-y-5 relative overflow-hidden">
            <div className="absolute -top-20 -right-20 w-56 h-56 rounded-full bg-amber-400/20 blur-3xl pointer-events-none" />
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-subtle)]">
                Sample 600-Unit Home
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-500/15 text-red-500 border border-red-500/30">
                Overuse Slab
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3.5">
              <div className="p-4 rounded-2xl bg-[var(--surface-strong)]">
                <p className="text-xs text-[var(--text-subtle)]">Current WAPDA Bill</p>
                <p className="text-2xl font-black text-red-500 mt-1">Rs 23,500</p>
              </div>
              <div className="p-4 rounded-2xl bg-emerald-500/12 border border-emerald-500/25">
                <p className="text-xs text-emerald-700 dark:text-emerald-300">After 5 kW Solar</p>
                <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">Rs 3,525</p>
              </div>
            </div>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between py-1.5 border-b border-[var(--border)]">
                <span className="text-[var(--text-muted)]">System Size</span>
                <strong>5.0 kW (9 × 585W plates)</strong>
              </div>
              <div className="flex justify-between py-1.5 border-b border-[var(--border)]">
                <span className="text-[var(--text-muted)]">Roof Space Required</span>
                <strong>180 sq ft</strong>
              </div>
              <div className="flex justify-between py-1.5 border-b border-[var(--border)]">
                <span className="text-[var(--text-muted)]">Monthly Net Savings</span>
                <strong className="text-emerald-500">Rs 19,975 / mo (85%)</strong>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-[var(--text-muted)]">Estimated Payback</span>
                <strong>~3.6 Years</strong>
              </div>
            </div>
            <Link to={user ? '/calculator' : '/register'} className="btn-emerald w-full text-sm">
              Calculate Your Own Roof
            </Link>
          </div>
        </div>
      </section>

      {/* Stat Strip */}
      <section className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { value: 'Rs 48/unit', label: '301–700 slab threshold with instant overuse alerts' },
          { value: '1 kW = 120 u', label: 'Gujranwala baseline using 5.5 peak sun hours/day' },
          { value: '85% Saving', label: 'Net metering bill offset + annual CO₂ & trees saved' },
          { value: '8+ Brands', label: 'Live Tier-1 prices: Jinko, Longi, Canadian, JA & Trina' },
        ].map((item) => (
          <div key={item.value} className="card-glass rounded-2xl p-5">
            <h3 className="text-2xl font-black text-amber-500 dark:text-amber-400">{item.value}</h3>
            <p className="text-xs text-[var(--text-muted)] mt-1.5 leading-relaxed">{item.label}</p>
          </div>
        ))}
      </section>

      {/* Feature Grid */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <span className="badge-solar">End-to-End Platform</span>
            <h2 className="text-2xl sm:text-3xl font-extrabold mt-2">
              Everything you need to go solar
            </h2>
          </div>
          <Link to="/plates" className="text-sm font-semibold text-amber-500 hover:underline">
            Browse solar panels →
          </Link>
        </div>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            {
              icon: Camera,
              title: 'Meter Photo Upload & Bill Logs',
              desc: 'Upload JPG/PNG/WebP meter photos directly to our backend, log yesterday vs today readings, and see exact slab breakdowns.',
            },
            {
              icon: SunMedium,
              title: 'Solar Sizing & Payback Engine',
              desc: 'Size systems using real catalog panels, calculate roof space, CO₂/trees saved, and visualize your 5-year ROI curve.',
            },
            {
              icon: Zap,
              title: 'Live Solar Plate Catalog',
              desc: 'Search, filter by technology (N-Type, TopCon, Hi-MO 6, Bifacial), and sort by price per watt or efficiency.',
            },
            {
              icon: BarChart3,
              title: 'Analytics Dashboard',
              desc: 'Track monthly consumption trends, compare WAPDA bills against net-metered solar costs, and monitor quotation status.',
            },
            {
              icon: BellRing,
              title: 'Real-Time WebSocket Alerts',
              desc: 'Receive instant overuse slab alerts (>300 units) and live quotation approval notifications pushed straight to your navbar.',
            },
            {
              icon: ShieldCheck,
              title: 'Role-Based Admin Console',
              desc: 'Full inventory CRUD on solar plates, quotation workflow approval, inquiry tracking, and user analytics restricted to admins.',
            },
          ].map((f) => (
            <div key={f.title} className="card-glass rounded-2xl p-6 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-500 dark:text-amber-400 flex items-center justify-center">
                <f.icon className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-base">{f.title}</h3>
              <p className="text-sm text-[var(--text-muted)] leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* WAPDA Slabs */}
      <section className="card-glass rounded-3xl p-6 sm:p-8 space-y-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold">WAPDA Tariff Slab Reference</h2>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            Crossing 300 units jumps your marginal rate to Rs 48/unit. Our tracker alerts you automatically.
          </p>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {WAPDA_SLABS.map((slab) => (
            <div
              key={slab.label}
              className={`rounded-2xl p-4 border ${
                slab.rate >= 48
                  ? 'bg-red-500/10 border-red-500/25'
                  : 'bg-[var(--surface-strong)] border-[var(--border)]'
              }`}
            >
              <p className="text-xs font-semibold text-[var(--text-muted)]">{slab.label}</p>
              <p className="text-xl font-black mt-1">Rs {slab.rate}/u</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
