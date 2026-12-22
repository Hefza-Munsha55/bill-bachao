import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  FilePlus2,
  Leaf,
  Maximize2,
  MessageCircle,
  Sun,
  TrendingUp,
  Zap,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiRequest, ApiError } from '../api/client';
import { useToast } from '../context/ToastContext';
import type { MeterReading, Plate } from '../types';
import { buildWhatsAppUrl, calculateSolarSystem, formatPkr } from '../utils/solar';
import { extractZodErrors, quotationFormSchema } from '../utils/validators';
import { ErrorState, FieldError, LoadingState, SlabBadge } from '../components/StateViews';

export function CalculatorPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [plates, setPlates] = useState<Plate[]>([]);
  const [readings, setReadings] = useState<MeterReading[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [unitsInput, setUnitsInput] = useState(() => {
    const qp = searchParams.get('units');
    return qp && Number(qp) > 0 ? qp : '600';
  });
  const [plateId, setPlateId] = useState<string>(searchParams.get('plateId') || '');
  const [readingId, setReadingId] = useState<string>(searchParams.get('readingId') || '');
  const [customerNotes, setCustomerNotes] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const [platesRes, readingsRes] = await Promise.all([
          apiRequest<{ plates: Plate[] }>('/plates?inStock=true'),
          apiRequest<{ readings: MeterReading[] }>('/readings'),
        ]);
        if (!active) return;
        setPlates(platesRes.plates);
        setReadings(readingsRes.readings);
        if (!plateId && platesRes.plates[0]) {
          setPlateId(String(platesRes.plates[0].id));
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Failed to load solar catalog.');
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  const selectedPlate = useMemo(
    () => plates.find((p) => String(p.id) === plateId) ?? plates[0] ?? null,
    [plates, plateId]
  );

  const unitsNum = Math.max(1, Number(unitsInput) || 0);
  const result = useMemo(
    () =>
      calculateSolarSystem({
        unitsPerMonth: unitsNum,
        plateWattage: selectedPlate?.wattage,
        platePricePkr: selectedPlate?.pricePkr,
        sqftPerPlate: selectedPlate?.sqftPerPlate,
      }),
    [unitsNum, selectedPlate]
  );

  const handleSaveQuotation = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = quotationFormSchema.safeParse({
      plateId: selectedPlate?.id ?? 0,
      unitsPerMonth: unitsInput,
      customerNotes,
    });
    if (!parsed.success) {
      setErrors(extractZodErrors(parsed.error));
      return;
    }

    setErrors({});
    setSaving(true);
    try {
      await apiRequest('/quotations', {
        method: 'POST',
        body: JSON.stringify({
          plateId: parsed.data.plateId,
          readingId: readingId ? Number(readingId) : null,
          unitsPerMonth: parsed.data.unitsPerMonth,
          customerNotes: parsed.data.customerNotes,
        }),
      });
      addToast('Quotation saved! Admin team has been notified in real time.', 'success');
      navigate('/quotations');
    } catch (err) {
      if (err instanceof ApiError) {
        addToast(err.message, 'error');
        if (err.fieldErrors) setErrors(err.fieldErrors);
      } else {
        addToast('Could not save quotation.', 'error');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleWhatsApp = () => {
    const text = `Assalam-o-Alaikum! My monthly bill is ${unitsNum} units (${formatPkr(
      result.currentBillPkr
    )}). Recommended system: ${result.systemKw} kW (${result.platesCount} × ${
      selectedPlate?.brand ?? 'Solar'
    } ${selectedPlate?.wattage ?? 585}W), est. cost ${formatPkr(
      result.estimatedCostPkr
    )}. From Bill Bachao.`;
    window.open(buildWhatsAppUrl(text), '_blank', 'noopener,noreferrer');
  };

  if (loading) return <LoadingState label="Loading solar panels and calculator..." />;
  if (error) return <ErrorState message={error} onRetry={() => window.location.reload()} />;

  return (
    <div className="space-y-6">
      <div>
        <span className="badge-solar">Gujranwala Sun Data · 5.5 Peak Hours</span>
        <h1 className="text-2xl sm:text-3xl font-black mt-2">Solar System &amp; ROI Calculator</h1>
        <p className="text-sm text-[var(--text-muted)] mt-1">
          Formula: 1 kW ≈ 120 units/month. Pick a live solar plate from our database and save your quotation.
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Controls */}
        <form onSubmit={handleSaveQuotation} className="lg:col-span-5 card-glass rounded-2xl p-6 space-y-4 h-fit" noValidate>
          <h2 className="font-bold text-base">Configure Your System</h2>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="calc-units" className="text-xs font-semibold">
                Monthly Electricity Usage (units / kWh)
              </label>
              <SlabBadge status={result.slabStatus} />
            </div>
            <input
              id="calc-units"
              type="number"
              className={`input-field text-lg font-bold ${errors.unitsPerMonth ? 'input-error' : ''}`}
              value={unitsInput}
              onChange={(e) => setUnitsInput(e.target.value)}
              min={50}
              max={20000}
            />
            <input
              type="range"
              min={100}
              max={2000}
              step={20}
              value={Math.min(2000, Math.max(100, Number(unitsInput) || 100))}
              onChange={(e) => setUnitsInput(e.target.value)}
              className="w-full mt-2 accent-amber-400"
              aria-label="Usage slider"
            />
            <FieldError message={errors.unitsPerMonth} />
          </div>

          <div>
            <label htmlFor="calc-plate" className="block text-xs font-semibold mb-1">
              Select Solar Plate (live catalog)
            </label>
            <select
              id="calc-plate"
              className="input-field"
              value={selectedPlate?.id ?? ''}
              onChange={(e) => setPlateId(e.target.value)}
            >
              {plates.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.brand} {p.model} ({p.wattage}W · {formatPkr(p.pricePkr)})
                </option>
              ))}
            </select>
            <FieldError message={errors.plateId} />
          </div>

          {readings.length > 0 && (
            <div>
              <label htmlFor="calc-reading" className="block text-xs font-semibold mb-1">
                Link to Meter Reading (optional)
              </label>
              <select
                id="calc-reading"
                className="input-field"
                value={readingId}
                onChange={(e) => {
                  setReadingId(e.target.value);
                  const found = readings.find((r) => String(r.id) === e.target.value);
                  if (found) setUnitsInput(String(Math.max(50, Math.round(found.unitsConsumed))));
                }}
              >
                <option value="">None</option>
                {readings.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.readingMonth} — {r.label} ({r.unitsConsumed} units)
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label htmlFor="calc-notes" className="block text-xs font-semibold mb-1">
              Installation Notes (optional)
            </label>
            <textarea
              id="calc-notes"
              rows={3}
              className="input-field resize-none"
              placeholder="e.g. Flat concrete roof, want net metering + hybrid inverter..."
              value={customerNotes}
              onChange={(e) => setCustomerNotes(e.target.value)}
            />
          </div>

          <div className="space-y-2.5 pt-2">
            <button type="submit" disabled={saving || !selectedPlate} className="btn-primary w-full">
              <FilePlus2 className="w-4 h-4" />
              {saving ? 'Saving Quotation...' : 'Save as Quotation'}
            </button>
            <button type="button" onClick={handleWhatsApp} className="btn-emerald w-full text-sm">
              <MessageCircle className="w-4 h-4" />
              Share Quotation on WhatsApp
            </button>
          </div>
        </form>

        {/* Results */}
        <div className="lg:col-span-7 space-y-5">
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="card-glass rounded-2xl p-5">
              <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span>Recommended Size</span>
                <Sun className="w-4 h-4 text-amber-400" />
              </div>
              <p className="text-3xl font-black text-amber-500 mt-1">{result.systemKw} kW</p>
              <p className="text-xs text-[var(--text-subtle)] mt-1">
                {result.platesCount} × {selectedPlate?.wattage ?? 585}W plates
              </p>
            </div>

            <div className="card-glass rounded-2xl p-5">
              <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span>Estimated Total Cost</span>
                <Zap className="w-4 h-4 text-sky-400" />
              </div>
              <p className="text-2xl font-black mt-1">{formatPkr(result.estimatedCostPkr)}</p>
              <p className="text-xs text-[var(--text-subtle)] mt-1">
                Plates: {formatPkr(result.plateCostPkr)} + BOS
              </p>
            </div>

            <div className="card-glass rounded-2xl p-5">
              <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span>Monthly Savings (85%)</span>
                <TrendingUp className="w-4 h-4 text-emerald-400" />
              </div>
              <p className="text-2xl font-black text-emerald-500 mt-1">
                {formatPkr(result.monthlySavingPkr)}
              </p>
              <p className="text-xs text-[var(--text-subtle)] mt-1">
                Current bill: {formatPkr(result.currentBillPkr)}
              </p>
            </div>

            <div className="card-glass rounded-2xl p-5">
              <p className="text-xs text-[var(--text-muted)]">Payback / ROI</p>
              <p className="text-2xl font-black mt-1">{result.roiYears} yrs</p>
              <p className="text-xs text-[var(--text-subtle)] mt-1">
                {formatPkr(result.annualSavingPkr)} / year saved
              </p>
            </div>

            <div className="card-glass rounded-2xl p-5">
              <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span>Roof Space Needed</span>
                <Maximize2 className="w-4 h-4 text-[var(--text-subtle)]" />
              </div>
              <p className="text-2xl font-black mt-1">{result.roofSqft} sqft</p>
              <p className="text-xs text-[var(--text-subtle)] mt-1">
                {selectedPlate?.sqftPerPlate ?? 20} sqft per panel
              </p>
            </div>

            <div className="card-glass rounded-2xl p-5">
              <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span>CO₂ / Trees Impact</span>
                <Leaf className="w-4 h-4 text-emerald-400" />
              </div>
              <p className="text-2xl font-black mt-1">{result.treesSavedYear} trees</p>
              <p className="text-xs text-[var(--text-subtle)] mt-1">
                ~{result.co2SavedKgYear.toLocaleString()} kg CO₂ / yr offset
              </p>
            </div>
          </div>

          {/* 5-Year Payback Chart */}
          <div className="card-glass rounded-2xl p-5 sm:p-6">
            <h3 className="font-bold text-base mb-1">5-Year Payback Projection</h3>
            <p className="text-xs text-[var(--text-muted)] mb-4">
              Cumulative electricity bill savings vs initial turnkey solar investment (PKR)
            </p>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={result.paybackSchedule} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                  <XAxis dataKey="year" tick={{ fontSize: 12 }} stroke="#94a3b8" />
                  <YAxis tick={{ fontSize: 12 }} stroke="#94a3b8" />
                  <Tooltip
                    formatter={(val: number, name: string) => [
                      formatPkr(val),
                      name === 'savings' ? 'Cumulative Savings' : 'System Investment',
                    ]}
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid rgba(148,163,184,0.3)',
                      backgroundColor: '#0f172a',
                      color: '#f8fafc',
                    }}
                  />
                  <Line type="monotone" dataKey="savings" stroke="#22c55e" strokeWidth={3} dot={{ r: 4 }} />
                  <Line type="monotone" dataKey="investment" stroke="#facc15" strokeWidth={2.5} strokeDasharray="6 4" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
