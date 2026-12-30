import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FileCheck2, Search, Eye, RefreshCw } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiPost } from '../services/api';
import {
  formatDateID,
  formatNumber,
  formatRupiah,
  getPOStatusBadgeClass
} from '../utils/format';
import { EmptyState, ErrorState, Pagination, SkeletonTable } from '../components/ui/CommonUI';
import { PODetailModal } from '../components/po/PODetailModal';

const APPROVAL_STATUS_FILTERS = [
  { id: 'ALL', label: 'Semua Status' },
  { id: 'Menunggu Approval Dept Head', label: 'Menunggu Approval' },
  { id: 'Disetujui Dept Head', label: 'Disetujui' },
  { id: 'Ditolak Dept Head', label: 'Ditolak' },
  { id: 'Selesai', label: 'Selesai' }
];

/**
 * Menu PERSETUJUAN PO (Menu Utama Dept Head):
 * Menampilkan 10 kolom lengkap:
 * 1. Nomor PO, 2. Tanggal Pengajuan, 3. Nama Pemohon, 4. NIP, 5. Departemen,
 * 6. Nama Barang, 7. Jumlah, 8. Estimasi Harga, 9. Status, 10. Aksi (Detail)
 */
export function POApprovalsPage() {
  const { master, pageParams, liveTick, liveEnabled } = useApp();

  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState(pageParams?.statusFilter || 'ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);

  const [selectedPoId, setSelectedPoId] = useState(pageParams?.openPoId || '');

  useEffect(() => {
    if (pageParams?.openPoId) setSelectedPoId(pageParams.openPoId);
    if (pageParams?.statusFilter) setStatusFilter(pageParams.statusFilter);
  }, [pageParams]);

  const loadData = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setError('');
    }
    try {
      const res = await apiPost('list_pos', {
        mode: 'dept_head_approval',
        departemen_id: deptFilter,
        start_date: startDate,
        end_date: endDate
      });
      setList(res.data || []);
    } catch (err) {
      if (!silent) setError(err.message || 'Gagal memuat daftar persetujuan PO.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [deptFilter, startDate, endDate]);

  useEffect(() => {
    loadData(false);
  }, [loadData]);

  useEffect(() => {
    if (liveTick > 0 && !selectedPoId) loadData(true);
  }, [liveTick, selectedPoId, loadData]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return list.filter((po) => {
      if (statusFilter !== 'ALL') {
        if (statusFilter === 'Disetujui Dept Head') {
          if (po.dh_status !== 'Disetujui' || po.status === 'Selesai') return false;
        } else if (po.status !== statusFilter) {
          return false;
        }
      }
      if (q) {
        const itemsText = (po.items || []).map((i) => i.nama_barang).join(' ');
        const hay = `${po.no_po} ${po.nama_pemohon} ${po.nip_pemohon} ${po.nama_departemen} ${itemsText}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [list, statusFilter, search]);

  const pageSize = 12;
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="space-y-5">
      {/* Bar Status Live + Refresh */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {liveEnabled && (
            <span className="live-pill">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-success)] animate-pulse" /> Live Approval PO
            </span>
          )}
          <span className="text-xs font-semibold text-[var(--color-text-secondary)]">
            Menampilkan <b>{filtered.length}</b> pengajuan PO
          </span>
        </div>
        <button type="button" onClick={() => loadData(false)} className="btn-secondary btn-sm">
          <RefreshCw className="w-4 h-4" /> Segarkan
        </button>
      </div>

      {/* Filter Bar */}
      <div className="card p-4 space-y-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {APPROVAL_STATUS_FILTERS.map((st) => {
            const activeMap = {
              ALL: 'bg-[#2563EB] text-white border-[#2563EB]',
              'Menunggu Approval Dept Head': 'bg-[#EA580C] text-white border-[#EA580C]',
              'Disetujui Dept Head': 'bg-[#15803D] text-white border-[#15803D]',
              'Ditolak Dept Head': 'bg-[#B91C1C] text-white border-[#B91C1C]',
              Selesai: 'bg-[#0284C7] text-white border-[#0284C7]'
            };
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => { setStatusFilter(st.id); setPage(1); }}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition min-h-[36px] border ${
                  statusFilter === st.id
                    ? `${activeMap[st.id]} shadow-sm`
                    : 'bg-[var(--color-surface)] text-[var(--color-text-secondary)] border-[var(--color-border)] hover:border-[var(--color-primary)]'
                }`}
              >
                {st.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Cari nomor PO, pemohon, NIP..."
              className="input pl-10"
            />
          </div>
          <select value={deptFilter} onChange={(e) => { setDeptFilter(e.target.value); setPage(1); }} className="input">
            <option value="">Semua Departemen</option>
            {(master.departments || []).map((d) => (
              <option key={d.id} value={d.id}>{d.nama_departemen}</option>
            ))}
          </select>
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="input" aria-label="Dari tanggal" />
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="input" aria-label="Sampai tanggal" />
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <SkeletonTable rows={6} />
      ) : error ? (
        <ErrorState message={error} onRetry={() => loadData(false)} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={FileCheck2}
          title="Belum ada pengajuan PO"
          description="Pengajuan PO yang sudah diverifikasi Admin GA akan tampil di tabel ini untuk keputusan approval Anda."
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="hidden lg:block overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr>
                  <th>Nomor PO</th>
                  <th>Tanggal</th>
                  <th>Nama Pemohon</th>
                  <th>NIP</th>
                  <th>Departemen</th>
                  <th>Nama Barang</th>
                  <th className="text-center">Jumlah</th>
                  <th className="text-right">Estimasi Harga</th>
                  <th className="text-center">Status</th>
                  <th className="text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {paginated.map((po) => (
                  <tr key={po.id}>
                    <td className="font-extrabold text-[var(--color-primary)] whitespace-nowrap">{po.no_po}</td>
                    <td className="whitespace-nowrap">{formatDateID(po.tanggal)}</td>
                    <td className="font-bold text-[var(--color-text)]">{po.nama_pemohon}</td>
                    <td className="text-[var(--color-text-secondary)] whitespace-nowrap">{po.nip_pemohon || '-'}</td>
                    <td>{po.nama_departemen}</td>
                    <td className="font-semibold text-[var(--color-text)] max-w-[220px] truncate">{po.ringkasan_barang}</td>
                    <td className="text-center font-bold whitespace-nowrap">{formatNumber(po.total_qty)}</td>
                    <td className="text-right font-bold whitespace-nowrap">{formatRupiah(po.estimasi_total)}</td>
                    <td className="text-center">
                      <span className={`badge ${getPOStatusBadgeClass(po.status)}`}>{po.status}</span>
                    </td>
                    <td className="text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedPoId(po.id)}
                        className={po.can_dept_head_decide ? 'btn-primary btn-sm' : 'btn-secondary btn-sm'}
                      >
                        <Eye className="w-3.5 h-3.5" /> {po.can_dept_head_decide ? 'Putuskan' : 'Detail'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile/Tablet Cards */}
          <div className="lg:hidden divide-y divide-[var(--color-border)]">
            {paginated.map((po) => (
              <div key={po.id} className="p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-extrabold text-sm text-[var(--color-primary)]">{po.no_po}</span>
                  <span className={`badge text-[10px] ${getPOStatusBadgeClass(po.status)}`}>{po.status}</span>
                </div>
                <div className="text-sm font-bold text-[var(--color-text)]">{po.ringkasan_barang}</div>
                <div className="text-xs text-[var(--color-text-secondary)]">
                  {po.nama_pemohon} (NIP: {po.nip_pemohon}) • {po.nama_departemen} • {formatDateID(po.tanggal)}
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-[var(--color-border)]">
                  <div className="text-xs">
                    Qty: <b>{formatNumber(po.total_qty)}</b> • <b className="text-[var(--color-primary)]">{formatRupiah(po.estimasi_total)}</b>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedPoId(po.id)}
                    className={po.can_dept_head_decide ? 'btn-primary btn-sm' : 'btn-secondary btn-sm'}
                  >
                    <Eye className="w-3.5 h-3.5" /> {po.can_dept_head_decide ? 'Putuskan' : 'Detail'}
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="px-4 pb-4">
            <Pagination page={page} pageSize={pageSize} total={filtered.length} onPageChange={setPage} />
          </div>
        </div>
      )}

      <PODetailModal
        poId={selectedPoId}
        open={Boolean(selectedPoId)}
        onClose={() => setSelectedPoId('')}
        onUpdated={() => loadData(true)}
      />
    </div>
  );
}
