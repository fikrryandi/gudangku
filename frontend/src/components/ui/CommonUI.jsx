import React from 'react';
import { Inbox, RefreshCw, AlertOctagon, ChevronLeft, ChevronRight } from 'lucide-react';

export function SkeletonCard({ count = 4 }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="card p-5 space-y-3">
          <div className="h-3.5 w-24 rounded-full skeleton" />
          <div className="h-8 w-32 rounded-xl skeleton" />
          <div className="h-3 w-40 rounded-full skeleton" />
        </div>
      ))}
    </div>
  );
}

export function SkeletonTable({ rows = 6 }) {
  return (
    <div className="card overflow-hidden p-4 space-y-3">
      <div className="h-10 w-full rounded-xl skeleton" />
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-12 w-full rounded-xl skeleton" />
      ))}
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title = 'Belum ada data', description, action }) {
  return (
    <div className="card p-10 text-center flex flex-col items-center justify-center">
      <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mb-4">
        <Icon className="w-7 h-7" />
      </div>
      <h3 className="text-base font-bold text-slate-900 dark:text-white">{title}</h3>
      {description && <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-md">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ message = 'Gagal memuat data.', onRetry }) {
  return (
    <div className="card p-8 text-center flex flex-col items-center justify-center border-rose-200 dark:border-rose-900/50">
      <div className="w-12 h-12 rounded-2xl bg-rose-100 dark:bg-rose-950/70 text-rose-600 dark:text-rose-400 flex items-center justify-center mb-3">
        <AlertOctagon className="w-6 h-6" />
      </div>
      <h3 className="text-base font-bold text-slate-900 dark:text-white">Terjadi Kendala Koneksi</h3>
      <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-md">{message}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="btn-primary mt-4">
          <RefreshCw className="w-4 h-4" /> Coba Lagi
        </button>
      )}
    </div>
  );
}

export function Pagination({ page, pageSize, total, onPageChange }) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (total <= pageSize) return null;

  const start = (page - 1) * pageSize + 1;
  const end = Math.min(total, page * pageSize);

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-slate-200 dark:border-slate-800 no-print">
      <p className="text-xs text-slate-500 dark:text-slate-400">
        Menampilkan <span className="font-semibold text-slate-700 dark:text-slate-200">{start}-{end}</span> dari{' '}
        <span className="font-semibold text-slate-700 dark:text-slate-200">{total}</span> data
      </p>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, page - 1))}
          disabled={page <= 1}
          aria-label="Halaman sebelumnya"
          className="btn-secondary btn-sm"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <span className="px-3 text-xs font-semibold text-slate-700 dark:text-slate-200">
          Hal {page} / {totalPages}
        </span>
        <button
          type="button"
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
          disabled={page >= totalPages}
          aria-label="Halaman berikutnya"
          className="btn-secondary btn-sm"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
