import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calculator, Edit3, Plus, Search, Trash2 } from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { Plate } from '../types';
import { formatPkr } from '../utils/solar';
import { PlateModal } from '../components/PlateModal';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';

export function PlatesPage() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const isAdmin = user?.role === 'admin';

  const [plates, setPlates] = useState<Plate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [sort, setSort] = useState('ppw_asc');
  const [modalPlate, setModalPlate] = useState<Plate | null | undefined>(undefined);

  const loadPlates = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (typeFilter !== 'all') qs.set('type', typeFilter);
      if (sort) qs.set('sort', sort);
      const res = await apiRequest<{ plates: Plate[] }>(`/plates?${qs.toString()}`);
      setPlates(res.plates);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load solar panels.');
    } finally {
      setLoading(false);
    }
  }, [search, typeFilter, sort]);

  useEffect(() => {
    const t = setTimeout(loadPlates, 180);
    return () => clearTimeout(t);
  }, [loadPlates]);

  const handleSave = async (
    payload: Omit<Plate, 'id' | 'pricePerWatt' | 'createdAt' | 'updatedAt'>
  ) => {
    if (modalPlate && modalPlate.id) {
      await apiRequest(`/plates/${modalPlate.id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      addToast('Solar plate updated.', 'success');
    } else {
      await apiRequest('/plates', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      addToast('New solar plate added to catalog.', 'success');
    }
    loadPlates();
  };

  const handleDelete = async (plate: Plate) => {
    if (!window.confirm(`Delete ${plate.brand} ${plate.model}?`)) return;
    try {
      await apiRequest(`/plates/${plate.id}`, { method: 'DELETE' });
      addToast('Solar plate deleted.', 'info');
      loadPlates();
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Cannot delete plate.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="badge-solar">Plates &amp; Pricing Today</span>
          <h1 className="text-2xl sm:text-3xl font-black mt-2">Solar Plates Price List</h1>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            Compare live Tier-1 panels by wattage, efficiency, warranty, and exact price per watt.
          </p>
        </div>
        {isAdmin && (
          <button type="button" onClick={() => setModalPlate(null)} className="btn-primary text-sm">
            <Plus className="w-4 h-4" />
            Add Solar Plate
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="grid sm:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[var(--text-subtle)] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            className="input-field pl-10"
            placeholder="Search brand or model..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="input-field"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          aria-label="Filter by technology"
        >
          <option value="all">All Panel Types</option>
          <option value="N-Type">N-Type</option>
          <option value="Hi-MO 6">Hi-MO 6</option>
          <option value="TopCon">TopCon</option>
          <option value="Vertex">Vertex</option>
          <option value="Mono PERC">Mono PERC</option>
          <option value="Bifacial">Bifacial</option>
        </select>
        <select
          className="input-field"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          aria-label="Sort panels"
        >
          <option value="ppw_asc">Best Price / Watt</option>
          <option value="price_asc">Lowest Price First</option>
          <option value="price_desc">Highest Price First</option>
          <option value="watt_desc">Highest Wattage</option>
          <option value="eff_desc">Highest Efficiency</option>
        </select>
      </div>

      {loading ? (
        <LoadingState label="Fetching live solar panel prices..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadPlates} />
      ) : plates.length === 0 ? (
        <EmptyState
          title="No matching solar plates"
          description="Try adjusting your search query or panel type filter."
        />
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {plates.map((plate) => (
            <div key={plate.id} className="card-glass rounded-2xl p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-amber-500">
                      {plate.panelType}
                    </span>
                    <h2 className="text-lg font-extrabold leading-tight">
                      {plate.brand} <span className="font-semibold text-[var(--text-muted)]">{plate.model}</span>
                    </h2>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border shrink-0 ${
                      plate.inStock
                        ? 'bg-emerald-500/12 text-emerald-500 border-emerald-500/30'
                        : 'bg-red-500/12 text-red-400 border-red-500/30'
                    }`}
                  >
                    {plate.inStock ? `${plate.stockQty} left` : 'Out of stock'}
                  </span>
                </div>

                <div className="flex items-baseline justify-between pt-1 border-t border-[var(--border)]">
                  <div>
                    <p className="text-2xl font-black">{formatPkr(plate.pricePkr)}</p>
                    <p className="text-xs text-[var(--text-subtle)]">Rs {plate.pricePerWatt} / Watt</p>
                  </div>
                  <p className="text-xl font-black text-amber-500">{plate.wattage}W</p>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="rounded-xl bg-[var(--surface-strong)] py-2">
                    <p className="text-[var(--text-subtle)]">Eff.</p>
                    <strong>{plate.efficiency}%</strong>
                  </div>
                  <div className="rounded-xl bg-[var(--surface-strong)] py-2">
                    <p className="text-[var(--text-subtle)]">Warranty</p>
                    <strong>{plate.warrantyYears} yrs</strong>
                  </div>
                  <div className="rounded-xl bg-[var(--surface-strong)] py-2">
                    <p className="text-[var(--text-subtle)]">Space</p>
                    <strong>{plate.sqftPerPlate} sqft</strong>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Link
                  to={user ? `/calculator?plateId=${plate.id}` : '/login'}
                  className="btn-primary flex-1 text-xs py-2.5"
                >
                  <Calculator className="w-3.5 h-3.5" />
                  Get Quotation
                </Link>
                {isAdmin && (
                  <>
                    <button
                      type="button"
                      onClick={() => setModalPlate(plate)}
                      className="btn-secondary p-2.5"
                      title="Edit plate"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(plate)}
                      className="btn-secondary p-2.5 hover:border-red-400 text-red-400"
                      title="Delete plate"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {modalPlate !== undefined && (
        <PlateModal
          initial={modalPlate}
          onClose={() => setModalPlate(undefined)}
          onSave={handleSave}
        />
      )}
    </div>
  );
}
