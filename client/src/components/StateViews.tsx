import type { ReactNode } from 'react';
import { AlertCircle, Inbox, Loader2, RefreshCw } from 'lucide-react';
import type { QuotationStatus, SlabStatus } from '../types';

export function LoadingState({ label = 'Loading data...' }: { label?: string }) {
  return (
    <div
      className="card-glass rounded-2xl p-10 flex flex-col items-center justify-center gap-3 text-center"
      role="status"
      aria-live="polite"
    >
      <Loader2 className="w-7 h-7 animate-spin text-amber-400" />
      <p className="text-sm text-[var(--text-muted)]">{label}</p>
    </div>
  );
}

export function ErrorState({
  title = 'Something went wrong',
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      className="card-glass rounded-2xl p-8 border border-red-500/30 flex flex-col items-center justify-center gap-3 text-center"
      role="alert"
    >
      <div className="w-12 h-12 rounded-2xl bg-red-500/15 flex items-center justify-center text-red-400">
        <AlertCircle className="w-6 h-6" />
      </div>
      <h3 className="text-base font-bold">{title}</h3>
      <p className="text-sm text-[var(--text-muted)] max-w-md">{message}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="btn-secondary text-sm mt-1">
          <RefreshCw className="w-4 h-4" />
          Try Again
        </button>
      )}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="card-glass rounded-2xl p-10 flex flex-col items-center justify-center gap-3 text-center">
      <div className="w-12 h-12 rounded-2xl bg-amber-500/12 flex items-center justify-center text-amber-400">
        {icon ?? <Inbox className="w-6 h-6" />}
      </div>
      <h3 className="text-base font-bold">{title}</h3>
      <p className="text-sm text-[var(--text-muted)] max-w-md">{description}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function SlabBadge({ status }: { status: SlabStatus }) {
  const styles: Record<SlabStatus, string> = {
    safe: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30',
    moderate: 'bg-sky-500/15 text-sky-600 dark:text-sky-300 border-sky-500/30',
    overuse: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
    heavy: 'bg-red-500/15 text-red-600 dark:text-red-300 border-red-500/30',
  };
  const labels: Record<SlabStatus, string> = {
    safe: 'Safe Slab',
    moderate: 'Moderate',
    overuse: 'Overuse (Rs 48)',
    heavy: 'Heavy (Rs 55)',
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${styles[status]}`}>
      {labels[status]}
    </span>
  );
}

export function QuoteStatusBadge({ status }: { status: QuotationStatus }) {
  const styles: Record<QuotationStatus, string> = {
    pending: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
    reviewed: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
    approved: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
    rejected: 'bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize border ${styles[status]}`}
    >
      {status}
    </span>
  );
}

export function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-xs text-red-500 mt-1 font-medium">{message}</p>;
}
