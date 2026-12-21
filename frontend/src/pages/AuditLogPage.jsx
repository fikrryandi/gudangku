import React, { useCallback, useEffect, useState } from 'react';
import { ShieldAlert, Search, RefreshCw, Eye } from 'lucide-react';
import { apiPost } from '../services/api';
import { formatDateTimeID } from '../utils/format';
import { Modal } from '../components/ui/Modal';
import { EmptyState, ErrorState, Pagination, SkeletonTable } from '../components/ui/CommonUI';

export function AuditLogPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [aksiFilter, setAksiFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);
  const [detailLog, setDetailLog] = useState(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiPost('list_audit_logs', {
        search,
        aksi: aksiFilter,
        start_date: startDate,
        end_date: endDate,
        limit: 300
      });
      setLogs(res.data || []);
      setPage(1);
    } catch (err) {
      setError(err.message || 'Gagal memuat audit log.');
    } finally {
      setLoading(false);
    }
  }, [search, aksiFilter, startDate, endDate]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const pageSize = 20;
  const paginated = logs.slice((page - 1) * pageSize, page * pageSize);

  const prettyJson = (str) => {
    if (!str) return '-';
    try {
      return JSON.stringify(JSON.parse(str), null, 2);
    } catch {
      return str;
    }
  };

  return (
    <div className="space-y-5">
      <div className="card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-l-4 border-l-[#B91C1C] bg-gradient-to-r from-[#FEE2E2]/75 via-[var(--color-surface)] to-[#FEF3C7]/45 dark:from-[#450A0A]/45 dark:via-[#111C2E] dark:to-[#451A03]/20">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#B91C1C] to-[#DC2626] text-white shadow-md shadow-red-700/20 flex items-center justify-center shrink-0">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[var(--color-text)] tracking-tight">Audit Log Sistem</h1>
            <p className="text-sm text-[var(--color-text-secondary)] mt-0.5">
              Jejak rekam lengkap setiap perubahan data, login, transaksi stok, dan persetujuan.
            </p>
          </div>
        </div>
        <button type="button" onClick={loadLogs} className="btn-secondary btn-sm self-start sm:self-auto shrink-0">
          <RefreshCw className="w-4 h-4" /> Segarkan
        </button>
      </div>

      <div className="card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama user, tabel, ID record..."
            className="input pl-10"
          />
        </div>
        <select value={aksiFilter} onChange={(e) => setAksiFilter(e.target.value)} className="input">
          <option value="">Semua Aksi</option>
          {['LOGIN', 'CREATE', 'UPDATE', 'DELETE', 'SOFT_DELETE', 'STOCK_IN', 'STOCK_OUT', 'STOCK_OPNAME', 'CREATE_REQUEST', 'DELIVER_REQUEST', 'UPDATE_SETTINGS', 'RESET_PASSWORD'].map((a) => (
            <option key={a} value={a}>{a}</option>
          ))}
        </select>
        <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="input" aria-label="Dari tanggal" />
        <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="input" aria-label="Sampai tanggal" />
      </div>

      {loading ? (
        <SkeletonTable rows={8} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadLogs} />
      ) : logs.length === 0 ? (
        <EmptyState icon={ShieldAlert} title="Tidak ada catatan audit" description="Belum ada aktivitas yang cocok dengan filter." />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/90 border-b border-slate-200 dark:border-slate-700 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Waktu</th>
                  <th className="px-4 py-3">Pengguna</th>
                  <th className="px-4 py-3">Aksi</th>
                  <th className="px-4 py-3">Tabel & Record ID</th>
                  <th className="px-4 py-3 text-right">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {paginated.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-2.5 whitespace-nowrap text-xs text-slate-500">{formatDateTimeID(l.timestamp)}</td>
                    <td className="px-4 py-2.5 font-semibold text-slate-900 dark:text-white">{l.nama}</td>
                    <td className="px-4 py-2.5">
                      <span className="badge bg-[var(--color-primary-soft)] text-[var(--color-primary)]">{l.aksi}</span>
                    </td>
                    <td className="px-4 py-2.5 text-xs">
                      <b>{l.tabel}</b> • <span className="text-slate-400">{l.record_id}</span>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button type="button" onClick={() => setDetailLog(l)} className="btn-ghost btn-sm">
                        <Eye className="w-3.5 h-3.5" /> Diff
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-4 pb-4">
            <Pagination page={page} pageSize={pageSize} total={logs.length} onPageChange={setPage} />
          </div>
        </div>
      )}

      <Modal
        open={Boolean(detailLog)}
        onClose={() => setDetailLog(null)}
        title={`Detail Audit: ${detailLog?.aksi || ''}`}
        subtitle={`${detailLog?.nama || ''} • ${formatDateTimeID(detailLog?.timestamp)} • ${detailLog?.tabel} (${detailLog?.record_id})`}
        size="lg"
      >
        {detailLog && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <div className="font-bold text-slate-500 mb-1.5">Data Sebelum (Lama)</div>
              <pre className="p-3 rounded-xl bg-slate-100 dark:bg-slate-950 overflow-x-auto max-h-72 text-[11px]">
                {prettyJson(detailLog.data_lama)}
              </pre>
            </div>
            <div>
              <div className="font-bold text-[var(--color-text-secondary)] mb-1.5">Data Sesudah (Baru)</div>
              <pre className="p-3 rounded-xl bg-[var(--color-success-soft)]/60 text-[var(--color-text)] overflow-x-auto max-h-72 text-[11px]">
                {prettyJson(detailLog.data_baru)}
              </pre>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
