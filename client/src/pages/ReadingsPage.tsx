import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Calculator,
  Camera,
  Edit3,
  Image as ImageIcon,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { apiRequest, ApiError } from '../api/client';
import { useToast } from '../context/ToastContext';
import type { MeterReading } from '../types';
import { calculateWapdaBill, currentYearMonth, formatPkr } from '../utils/solar';
import { extractZodErrors, readingFormSchema } from '../utils/validators';
import {
  EmptyState,
  ErrorState,
  FieldError,
  LoadingState,
  SlabBadge,
} from '../components/StateViews';

export function ReadingsPage() {
  const { addToast } = useToast();
  const [readings, setReadings] = useState<MeterReading[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Form state
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState({
    label: 'Main House Meter',
    previousReading: '',
    currentReading: '',
    readingMonth: currentYearMonth(),
    notes: '',
  });
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const loadReadings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (statusFilter !== 'all') qs.set('status', statusFilter);
      const res = await apiRequest<{ readings: MeterReading[] }>(`/readings?${qs.toString()}`);
      setReadings(res.readings);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load meter readings.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    const timer = setTimeout(loadReadings, 180);
    return () => clearTimeout(timer);
  }, [loadReadings]);

  const previewUnits =
    form.previousReading !== '' && form.currentReading !== ''
      ? Math.max(0, Number(form.currentReading) - Number(form.previousReading))
      : 0;
  const previewBill = calculateWapdaBill(previewUnits);

  const handlePhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const fd = new FormData();
      fd.append('photo', file);
      const res = await apiRequest<{ photoUrl: string; hint: string }>('/uploads/meter-photo', {
        method: 'POST',
        body: fd,
      });
      setPhotoUrl(res.photoUrl);
      addToast('Meter photo uploaded! Confirm numeric reading below.', 'success');
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Upload failed.', 'error');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setForm({
      label: 'Main House Meter',
      previousReading: '',
      currentReading: '',
      readingMonth: currentYearMonth(),
      notes: '',
    });
    setPhotoUrl(null);
    setErrors({});
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = readingFormSchema.safeParse(form);
    if (!parsed.success) {
      setErrors(extractZodErrors(parsed.error));
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      if (editingId) {
        await apiRequest(`/readings/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify({ ...parsed.data, photoUrl }),
        });
        addToast('Meter reading updated.', 'success');
      } else {
        await apiRequest('/readings', {
          method: 'POST',
          body: JSON.stringify({ ...parsed.data, photoUrl }),
        });
        addToast(
          previewUnits > 300
            ? `Saved! Overuse alert triggered (${previewUnits} units).`
            : 'Meter reading saved successfully.',
          previewUnits > 300 ? 'warning' : 'success'
        );
      }
      resetForm();
      loadReadings();
    } catch (err) {
      if (err instanceof ApiError) {
        addToast(err.message, 'error');
        if (err.fieldErrors) setErrors(err.fieldErrors);
      } else {
        addToast('Could not save meter reading.', 'error');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = (r: MeterReading) => {
    setEditingId(r.id);
    setForm({
      label: r.label,
      previousReading: String(r.previousReading),
      currentReading: String(r.currentReading),
      readingMonth: r.readingMonth,
      notes: r.notes,
    });
    setPhotoUrl(r.photoUrl);
    setErrors({});
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Delete this meter reading? Any linked quotation will remain unlinked.')) {
      return;
    }
    try {
      await apiRequest(`/readings/${id}`, { method: 'DELETE' });
      addToast('Meter reading deleted.', 'info');
      if (editingId === id) resetForm();
      loadReadings();
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Failed to delete reading.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <span className="badge-solar">Picture se Bill &amp; Meter Logs</span>
        <h1 className="text-2xl sm:text-3xl font-black mt-2">Meter Readings &amp; Bill Predictor</h1>
        <p className="text-sm text-[var(--text-muted)] mt-1">
          Upload a meter photo, log readings, inspect exact WAPDA slab breakdowns, and trigger overuse alerts.
        </p>
      </div>

      {/* Add/Edit Form */}
      <div className="grid lg:grid-cols-5 gap-5">
        <form onSubmit={handleSubmit} className="lg:col-span-3 card-glass rounded-2xl p-6 space-y-4" noValidate>
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-base flex items-center gap-2">
              {editingId ? <Edit3 className="w-4 h-4 text-amber-400" /> : <Plus className="w-4 h-4 text-amber-400" />}
              {editingId ? 'Edit Meter Reading' : 'Log New Meter Reading'}
            </h2>
            {editingId && (
              <button type="button" onClick={resetForm} className="text-xs text-[var(--text-muted)] hover:text-amber-400 cursor-pointer">
                Cancel edit
              </button>
            )}
          </div>

          <div className="grid sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="reading-label" className="block text-xs font-semibold mb-1">
                Meter Label
              </label>
              <input
                id="reading-label"
                className={`input-field ${errors.label ? 'input-error' : ''}`}
                value={form.label}
                onChange={(e) => setForm({ ...form, label: e.target.value })}
                placeholder="e.g. Main House Meter"
              />
              <FieldError message={errors.label} />
            </div>
            <div>
              <label htmlFor="reading-month" className="block text-xs font-semibold mb-1">
                Billing Month
              </label>
              <input
                id="reading-month"
                type="month"
                className={`input-field ${errors.readingMonth ? 'input-error' : ''}`}
                value={form.readingMonth}
                onChange={(e) => setForm({ ...form, readingMonth: e.target.value })}
              />
              <FieldError message={errors.readingMonth} />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="prev-reading" className="block text-xs font-semibold mb-1">
                Previous Reading (kWh)
              </label>
              <input
                id="prev-reading"
                type="number"
                className={`input-field ${errors.previousReading ? 'input-error' : ''}`}
                placeholder="e.g. 12000"
                value={form.previousReading}
                onChange={(e) => setForm({ ...form, previousReading: e.target.value })}
              />
              <FieldError message={errors.previousReading} />
            </div>
            <div>
              <label htmlFor="curr-reading" className="block text-xs font-semibold mb-1">
                Current Reading (kWh)
              </label>
              <input
                id="curr-reading"
                type="number"
                className={`input-field ${errors.currentReading ? 'input-error' : ''}`}
                placeholder="e.g. 12540"
                value={form.currentReading}
                onChange={(e) => setForm({ ...form, currentReading: e.target.value })}
              />
              <FieldError message={errors.currentReading} />
            </div>
          </div>

          {/* Photo upload */}
          <div className="rounded-xl border border-dashed border-[var(--border-strong)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/12 text-amber-500 flex items-center justify-center shrink-0">
                <Camera className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-semibold">Meter Photo (JPG, PNG, WebP · max 5MB)</p>
                <p className="text-[11px] text-[var(--text-subtle)]">
                  {photoUrl ? 'Photo attached and saved on server.' : 'Optional photo proof stored with this reading.'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {photoUrl && (
                <button
                  type="button"
                  onClick={() => setPhotoUrl(null)}
                  className="w-8 h-8 rounded-lg border border-[var(--border)] flex items-center justify-center text-red-400 cursor-pointer"
                  aria-label="Remove photo"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              <label className="btn-secondary text-xs py-2 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                {uploadingPhoto ? 'Uploading...' : photoUrl ? 'Replace Photo' : 'Upload Photo'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePhotoUpload}
                  className="hidden"
                  disabled={uploadingPhoto}
                />
              </label>
            </div>
          </div>

          {photoUrl && (
            <div className="rounded-xl overflow-hidden border border-[var(--border)] max-h-40 flex items-center justify-center bg-black/20">
              <img src={photoUrl} alt="Uploaded meter" className="max-h-40 object-contain" />
            </div>
          )}

          <div>
            <label htmlFor="reading-notes" className="block text-xs font-semibold mb-1">
              Notes (optional)
            </label>
            <input
              id="reading-notes"
              className="input-field"
              placeholder="e.g. Summer AC usage, geyser running"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>

          <button type="submit" disabled={submitting} className="btn-primary w-full">
            {submitting ? 'Saving...' : editingId ? 'Update Meter Reading' : 'Save Reading & Predict Bill'}
          </button>
        </form>

        {/* Live Slab Preview */}
        <div className="lg:col-span-2 card-glass rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-base">Live Slab Preview</h2>
            <SlabBadge status={previewBill.slabStatus} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-[var(--surface-strong)] p-3.5">
              <p className="text-xs text-[var(--text-subtle)]">Consumed</p>
              <p className="text-2xl font-black mt-0.5">{previewUnits} u</p>
            </div>
            <div className="rounded-xl bg-amber-500/12 border border-amber-500/25 p-3.5">
              <p className="text-xs text-amber-600 dark:text-amber-300">Est. Bill</p>
              <p className="text-2xl font-black text-amber-500 mt-0.5">
                {formatPkr(previewBill.billPkr)}
              </p>
            </div>
          </div>

          {previewBill.breakdown.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] py-6 text-center">
              Enter previous and current readings to see the slab-by-slab calculation.
            </p>
          ) : (
            <div className="space-y-2">
              {previewBill.breakdown.map((b) => (
                <div
                  key={b.label}
                  className="flex items-center justify-between text-xs py-2 border-b border-[var(--border)] last:border-0"
                >
                  <div>
                    <p className="font-semibold">{b.label}</p>
                    <p className="text-[var(--text-subtle)]">
                      {b.units} units × Rs {b.rate}
                    </p>
                  </div>
                  <strong>{formatPkr(b.subtotal)}</strong>
                </div>
              ))}
              <div className="pt-2 flex justify-between text-xs text-[var(--text-muted)]">
                <span>Average rate</span>
                <strong>Rs {previewBill.avgRatePkr}/unit</strong>
              </div>
            </div>
          )}

          {previewUnits > 0 && (
            <Link
              to={`/calculator?units=${Math.max(50, previewUnits)}`}
              className="btn-emerald w-full text-sm"
            >
              <Calculator className="w-4 h-4" />
              Size Solar for {previewUnits} Units
            </Link>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[var(--text-subtle)] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            className="input-field pl-10"
            placeholder="Search by label or notes..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="input-field sm:w-52"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by slab status"
        >
          <option value="all">All Slab Statuses</option>
          <option value="safe">Safe (≤ 200)</option>
          <option value="moderate">Moderate (201–300)</option>
          <option value="overuse">Overuse (301–700)</option>
          <option value="heavy">Heavy (701+)</option>
        </select>
      </div>

      {/* Readings Table */}
      {loading ? (
        <LoadingState label="Loading meter readings..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadReadings} />
      ) : readings.length === 0 ? (
        <EmptyState
          title="No meter readings found"
          description={
            search || statusFilter !== 'all'
              ? 'Try clearing your search or status filter.'
              : 'Use the form above to log your first reading and calculate exact WAPDA slabs.'
          }
        />
      ) : (
        <div className="card-glass rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase text-[var(--text-subtle)] border-b border-[var(--border)] bg-[var(--surface-strong)]">
                <tr>
                  <th className="py-3.5 px-4">Month</th>
                  <th className="py-3.5 px-4">Meter</th>
                  <th className="py-3.5 px-4">Reading</th>
                  <th className="py-3.5 px-4">Units</th>
                  <th className="py-3.5 px-4">Est. Bill</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {readings.map((r) => (
                  <tr key={r.id} className="hover:bg-[var(--surface-strong)]/60 transition-colors">
                    <td className="py-3.5 px-4 font-semibold whitespace-nowrap">{r.readingMonth}</td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{r.label}</span>
                        {r.photoUrl && (
                          <a
                            href={r.photoUrl}
                            target="_blank"
                            rel="noreferrer"
                            title="View uploaded meter photo"
                            className="text-amber-500 hover:text-amber-400"
                          >
                            <ImageIcon className="w-4 h-4" />
                          </a>
                        )}
                      </div>
                      {r.notes && (
                        <p className="text-xs text-[var(--text-subtle)] truncate max-w-[200px]">{r.notes}</p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[var(--text-muted)] whitespace-nowrap">
                      {r.previousReading} → {r.currentReading}
                    </td>
                    <td className="py-3.5 px-4 font-bold">{r.unitsConsumed}</td>
                    <td className="py-3.5 px-4 font-bold whitespace-nowrap">{formatPkr(r.estimatedBillPkr)}</td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <SlabBadge status={r.slabStatus} />
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          to={`/calculator?units=${Math.max(50, Math.round(r.unitsConsumed))}&readingId=${r.id}`}
                          className="p-2 rounded-lg hover:bg-emerald-500/15 text-emerald-500"
                          title="Create solar quotation from this reading"
                        >
                          <Calculator className="w-4 h-4" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => startEdit(r)}
                          className="p-2 rounded-lg hover:bg-amber-500/15 text-amber-500 cursor-pointer"
                          title="Edit reading"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(r.id)}
                          className="p-2 rounded-lg hover:bg-red-500/15 text-red-400 cursor-pointer"
                          title="Delete reading"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
