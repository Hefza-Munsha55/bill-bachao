import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Edit3,
  MessageCircle,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { apiRequest, ApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { Quotation, QuotationStatus } from '../types';
import { buildWhatsAppUrl, formatPkr } from '../utils/solar';
import { extractZodErrors, quotationFormSchema } from '../utils/validators';
import {
  EmptyState,
  ErrorState,
  FieldError,
  LoadingState,
  QuoteStatusBadge,
} from '../components/StateViews';

export function QuotationsPage() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const isAdmin = user?.role === 'admin';

  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [editing, setEditing] = useState<Quotation | null>(null);
  const [editUnits, setEditUnits] = useState('');
  const [editCustomerNotes, setEditCustomerNotes] = useState('');
  const [editStatus, setEditStatus] = useState<QuotationStatus>('pending');
  const [editAdminNotes, setEditAdminNotes] = useState('');
  const [editErrors, setEditErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const loadQuotes = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams();
      if (statusFilter !== 'all') qs.set('status', statusFilter);
      if (search.trim()) qs.set('search', search.trim());
      if (isAdmin) qs.set('scope', 'all');
      const res = await apiRequest<{ quotations: Quotation[] }>(`/quotations?${qs.toString()}`);
      setQuotations(res.quotations);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load quotations.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search, isAdmin]);

  useEffect(() => {
    const t = setTimeout(loadQuotes, 180);
    return () => clearTimeout(t);
  }, [loadQuotes]);

  const openEdit = (q: Quotation) => {
    setEditing(q);
    setEditUnits(String(q.unitsPerMonth));
    setEditCustomerNotes(q.customerNotes);
    setEditStatus(q.status);
    setEditAdminNotes(q.adminNotes);
    setEditErrors({});
  };

  const handleSaveEdit = async () => {
    if (!editing) return;
    const parsed = quotationFormSchema.safeParse({
      plateId: editing.plateId,
      unitsPerMonth: editUnits,
      customerNotes: editCustomerNotes,
    });
    if (!parsed.success) {
      setEditErrors(extractZodErrors(parsed.error));
      return;
    }

    setEditErrors({});
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        unitsPerMonth: parsed.data.unitsPerMonth,
        customerNotes: parsed.data.customerNotes ?? '',
      };
      if (isAdmin) {
        payload.status = editStatus;
        payload.adminNotes = editAdminNotes;
      }
      await apiRequest(`/quotations/${editing.id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      addToast('Quotation updated.', 'success');
      setEditing(null);
      loadQuotes();
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors) {
        setEditErrors(err.fieldErrors);
      }
      addToast(err instanceof Error ? err.message : 'Failed to update quotation.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickApprove = async (q: Quotation) => {
    try {
      await apiRequest(`/quotations/${q.id}`, {
        method: 'PUT',
        body: JSON.stringify({ status: 'approved', adminNotes: q.adminNotes || 'Approved by Admin.' }),
      });
      addToast(`Quotation #${q.id} approved! Customer notified.`, 'success');
      loadQuotes();
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Approval failed.', 'error');
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Delete this quotation permanently?')) return;
    try {
      await apiRequest(`/quotations/${id}`, { method: 'DELETE' });
      addToast('Quotation deleted.', 'info');
      loadQuotes();
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Delete failed.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="badge-solar">{isAdmin ? 'All Customer Quotations' : 'My Quotations'}</span>
          <h1 className="text-2xl sm:text-3xl font-black mt-2">Solar Quotations</h1>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            {isAdmin
              ? 'Review customer quotations, update statuses, and send live WebSocket approval alerts.'
              : 'Track your saved solar system estimates, update notes, or share on WhatsApp.'}
          </p>
        </div>
        <Link to="/calculator" className="btn-primary text-sm">
          <Plus className="w-4 h-4" />
          New Quotation
        </Link>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[var(--text-subtle)] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            className="input-field pl-10"
            placeholder="Search panel, customer, or notes..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="input-field sm:w-48"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by quotation status"
        >
          <option value="all">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="reviewed">Reviewed</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      {loading ? (
        <LoadingState label="Loading quotations..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadQuotes} />
      ) : quotations.length === 0 ? (
        <EmptyState
          title="No quotations yet"
          description="Use the Solar Calculator to size your rooftop system and save your first quotation."
          action={
            <Link to="/calculator" className="btn-primary text-sm">
              Open Solar Calculator
            </Link>
          }
        />
      ) : (
        <div className="grid lg:grid-cols-2 gap-4">
          {quotations.map((q) => (
            <div key={q.id} className="card-glass rounded-2xl p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold text-[var(--text-subtle)]">#{q.id}</span>
                    <QuoteStatusBadge status={q.status} />
                    {q.readingMonth && (
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-[var(--surface-strong)] text-[var(--text-muted)]">
                        Linked: {q.readingMonth}
                      </span>
                    )}
                  </div>
                  <h2 className="text-lg font-extrabold mt-1">
                    {q.systemKw} kW — {q.plateBrand} {q.plateModel}
                  </h2>
                  {isAdmin && (
                    <p className="text-xs text-[var(--text-muted)]">
                      {q.userName} · {q.userCity} ({q.userEmail})
                    </p>
                  )}
                </div>
                <div className="text-right">
                  <p className="text-xl font-black text-amber-500">{formatPkr(q.estimatedCostPkr)}</p>
                  <p className="text-xs text-emerald-500 font-semibold">
                    Save {formatPkr(q.monthlySavingPkr)}/mo
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2 text-center text-xs">
                <div className="rounded-xl bg-[var(--surface-strong)] py-2">
                  <p className="text-[var(--text-subtle)]">Usage</p>
                  <strong>{q.unitsPerMonth} u</strong>
                </div>
                <div className="rounded-xl bg-[var(--surface-strong)] py-2">
                  <p className="text-[var(--text-subtle)]">Plates</p>
                  <strong>{q.platesCount}×</strong>
                </div>
                <div className="rounded-xl bg-[var(--surface-strong)] py-2">
                  <p className="text-[var(--text-subtle)]">Space</p>
                  <strong>{q.roofSqft} sqft</strong>
                </div>
                <div className="rounded-xl bg-[var(--surface-strong)] py-2">
                  <p className="text-[var(--text-subtle)]">ROI</p>
                  <strong>{q.roiYears} yrs</strong>
                </div>
              </div>

              {(q.customerNotes || q.adminNotes) && (
                <div className="space-y-1.5 text-xs">
                  {q.customerNotes && (
                    <p className="text-[var(--text-muted)]">
                      <strong>Customer note:</strong> {q.customerNotes}
                    </p>
                  )}
                  {q.adminNotes && (
                    <p className="text-emerald-600 dark:text-emerald-300 bg-emerald-500/10 rounded-lg px-3 py-2">
                      <strong>Admin note:</strong> {q.adminNotes}
                    </p>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--border)]">
                {isAdmin && q.status !== 'approved' && (
                  <button
                    type="button"
                    onClick={() => handleQuickApprove(q)}
                    className="btn-emerald text-xs py-2 px-3"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Approve
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => openEdit(q)}
                  className="btn-secondary text-xs py-2 px-3"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const text = `Quotation #${q.id} | ${q.systemKw} kW (${q.platesCount} × ${q.plateBrand} ${q.plateModel}) | Est. Cost: ${formatPkr(q.estimatedCostPkr)} | Saving: ${formatPkr(q.monthlySavingPkr)}/mo - Bill Bachao`;
                    window.open(buildWhatsAppUrl(text), '_blank', 'noopener,noreferrer');
                  }}
                  className="btn-secondary text-xs py-2 px-3 text-emerald-500"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  WhatsApp
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(q.id)}
                  className="btn-secondary text-xs py-2 px-3 text-red-400 ml-auto"
                  aria-label="Delete quotation"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Edit Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="card-glass rounded-2xl w-full max-w-md p-6 bg-[var(--bg-elevated)] space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-lg">Update Quotation #{editing.id}</h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="w-8 h-8 rounded-lg hover:bg-[var(--surface-strong)] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Monthly Units (kWh)</label>
              <input
                type="number"
                className={`input-field ${editErrors.unitsPerMonth ? 'input-error' : ''}`}
                value={editUnits}
                onChange={(e) => setEditUnits(e.target.value)}
                min={50}
                max={20000}
              />
              <FieldError message={editErrors.unitsPerMonth} />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Customer Notes</label>
              <textarea
                rows={3}
                className={`input-field resize-none ${editErrors.customerNotes ? 'input-error' : ''}`}
                value={editCustomerNotes}
                onChange={(e) => setEditCustomerNotes(e.target.value)}
              />
              <FieldError message={editErrors.customerNotes} />
            </div>

            {isAdmin && (
              <>
                <div>
                  <label className="block text-xs font-semibold mb-1">Status (Admin)</label>
                  <select
                    className="input-field"
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as QuotationStatus)}
                  >
                    <option value="pending">Pending</option>
                    <option value="reviewed">Reviewed</option>
                    <option value="approved">Approved</option>
                    <option value="rejected">Rejected</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Admin Notes</label>
                  <textarea
                    rows={2}
                    className="input-field resize-none"
                    value={editAdminNotes}
                    onChange={(e) => setEditAdminNotes(e.target.value)}
                    placeholder="Site survey details, inverter recommendation..."
                  />
                </div>
              </>
            )}

            <div className="flex gap-2.5 pt-2">
              <button type="button" onClick={() => setEditing(null)} className="btn-secondary flex-1">
                Cancel
              </button>
              <button type="button" disabled={saving} onClick={handleSaveEdit} className="btn-primary flex-1">
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
