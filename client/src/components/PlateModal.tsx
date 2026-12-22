import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type { Plate } from '../types';
import { ApiError } from '../api/client';
import { extractZodErrors, plateFormSchema } from '../utils/validators';
import { FieldError } from './StateViews';

const PANEL_TYPES: Plate['panelType'][] = [
  'N-Type',
  'Hi-MO 6',
  'TopCon',
  'Vertex',
  'Mono PERC',
  'Bifacial',
];

interface PlateModalProps {
  initial?: Plate | null;
  onClose: () => void;
  onSave: (payload: Omit<Plate, 'id' | 'pricePerWatt' | 'createdAt' | 'updatedAt'>) => Promise<void>;
}

export function PlateModal({ initial, onClose, onSave }: PlateModalProps) {
  const [form, setForm] = useState({
    brand: initial?.brand ?? '',
    model: initial?.model ?? '',
    wattage: String(initial?.wattage ?? 585),
    pricePkr: String(initial?.pricePkr ?? 31000),
    panelType: (initial?.panelType ?? 'N-Type') as Plate['panelType'],
    efficiency: String(initial?.efficiency ?? 22.4),
    warrantyYears: String(initial?.warrantyYears ?? 25),
    sqftPerPlate: String(initial?.sqftPerPlate ?? 20),
    stockQty: String(initial?.stockQty ?? 50),
    inStock: initial?.inStock ?? true,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setServerError('');

    const parsed = plateFormSchema.safeParse(form);
    if (!parsed.success) {
      setErrors(extractZodErrors(parsed.error));
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      await onSave(parsed.data);
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(err.message);
        if (err.fieldErrors) setErrors(err.fieldErrors);
      } else {
        setServerError('Failed to save solar plate.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="card-glass rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 bg-[var(--bg-elevated)]">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold">{initial ? 'Edit Solar Plate' : 'Add Solar Plate'}</h3>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-[var(--surface-strong)] flex items-center justify-center cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {serverError && (
          <div className="mb-4 p-3 rounded-xl bg-red-500/12 border border-red-500/30 text-sm text-red-500">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Brand</label>
              <input
                className={`input-field ${errors.brand ? 'input-error' : ''}`}
                value={form.brand}
                onChange={(e) => setForm({ ...form, brand: e.target.value })}
                placeholder="e.g. Jinko"
              />
              <FieldError message={errors.brand} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Model</label>
              <input
                className={`input-field ${errors.model ? 'input-error' : ''}`}
                value={form.model}
                onChange={(e) => setForm({ ...form, model: e.target.value })}
                placeholder="e.g. Tiger Neo 585W"
              />
              <FieldError message={errors.model} />
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Wattage (W)</label>
              <input
                type="number"
                className={`input-field ${errors.wattage ? 'input-error' : ''}`}
                value={form.wattage}
                onChange={(e) => setForm({ ...form, wattage: e.target.value })}
              />
              <FieldError message={errors.wattage} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Price (PKR)</label>
              <input
                type="number"
                className={`input-field ${errors.pricePkr ? 'input-error' : ''}`}
                value={form.pricePkr}
                onChange={(e) => setForm({ ...form, pricePkr: e.target.value })}
              />
              <FieldError message={errors.pricePkr} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Type</label>
              <select
                className="input-field"
                value={form.panelType}
                onChange={(e) => setForm({ ...form, panelType: e.target.value as Plate['panelType'] })}
              >
                {PANEL_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Efficiency (%)</label>
              <input
                type="number"
                step="0.1"
                className={`input-field ${errors.efficiency ? 'input-error' : ''}`}
                value={form.efficiency}
                onChange={(e) => setForm({ ...form, efficiency: e.target.value })}
              />
              <FieldError message={errors.efficiency} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Warranty (yrs)</label>
              <input
                type="number"
                className={`input-field ${errors.warrantyYears ? 'input-error' : ''}`}
                value={form.warrantyYears}
                onChange={(e) => setForm({ ...form, warrantyYears: e.target.value })}
              />
              <FieldError message={errors.warrantyYears} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Stock Qty</label>
              <input
                type="number"
                className={`input-field ${errors.stockQty ? 'input-error' : ''}`}
                value={form.stockQty}
                onChange={(e) => setForm({ ...form, stockQty: e.target.value })}
              />
              <FieldError message={errors.stockQty} />
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={form.inStock}
                onChange={(e) => setForm({ ...form, inStock: e.target.checked })}
                className="w-4 h-4 accent-amber-400"
              />
              Available in stock
            </label>
            <div className="text-xs text-[var(--text-muted)]">
              Per Watt:{' '}
              <strong>
                Rs{' '}
                {Number(form.wattage) > 0
                  ? (Number(form.pricePkr) / Number(form.wattage)).toFixed(2)
                  : '0.00'}
              </strong>
            </div>
          </div>

          <div className="flex gap-2.5 pt-3">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn-primary flex-1">
              {submitting ? 'Saving...' : initial ? 'Update Plate' : 'Create Plate'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
