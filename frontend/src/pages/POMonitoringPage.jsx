import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FileSpreadsheet, Search, Eye, Plus, RefreshCw, ShoppingBag, Printer } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiPost } from '../services/api';
import {
  formatDateID,
  formatNumber,
  formatRupiah,
  getPOStatusBadgeClass,
  getPOSubStatusBadgeClass
} from '../utils/format';
import { EmptyState, ErrorState, Pagination, SkeletonTable } from '../components/ui/CommonUI';
import { PODetailModal } from '../components/po/PODetailModal';
import { POCreateModal } from '../components/po/POCreateModal';
import { PODocumentPrintModal } from '../components/print/PODocumentPrintModal';

const MONITORING_FILTERS = [
  { id: 'ALL', label: 'Semua Pengajuan' },
  { id: 'Menunggu Verifikasi Admin GA', label: 'Menunggu Verifikasi Admin GA' },
  { id: 'Ditolak Admin GA', label: 'Ditolak Admin GA' },
  { id: 'Menunggu Approval Dept Head', label: 'Menunggu Approval Dept Head' },
  { id: 'Disetujui Dept Head', label: 'Disetujui Dept Head' },
  { id: 'Ditolak Dept Head', label: 'Ditolak Dept Head' },
  { id: 'Menunggu Pembelian', label: 'Menunggu Pembelian' },
  { id: 'Proses Pembelian', label: 'Proses Pembelian' },
  { id: 'Barang Siap Diserahkan', label: 'Barang Siap Diserahkan' },
  { id: 'Menunggu Konfirmasi Pemohon', label: 'Menunggu Konfirmasi Pemohon' },
  { id: 'Selesai', label: 'Selesai' }
];

/**
 * Menu MONITORING PENGAJUAN PO (Dept Head — read-only monitoring)
 * sekaligus halaman Pengajuan & Kelola PO untuk Pemohon dan Admin GA / Super Admin!
 * Menampilkan status multi-tahap:
 * Status Admin GA | Status Dept Head | Status Pembelian | Status Penyerahan | Status Akhir
 */
export function POMonitoringPage() {
  const { user, master, pageParams, navigate, liveTick, liveEnabled } = useApp();

  const isDeptHead = user?.role === 'DEPT_HEAD';
  const isPemohon = user?.role === 'PEMOHON';

  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(pageParams?.statusFilter || 'ALL');
  const [deptFilter, setDeptFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);

  const [selectedPoId, setSelectedPoId] = useState(pageParams?.openPoId || '');
  const [printPo, setPrintPo] = useState(null);
  const [createOpen, setCreateOpen] = useState(Boolean(pageParams?.openCreate));

  useEffect(() => {
    if (pageParams?.openPoId) setSelectedPoId(pageParams.openPoId);
    if (pageParams?.statusFilter) setStatusFilter(pageParams.statusFilter);
    if (pageParams?.openCreate && !isDeptHead) setCreateOpen(true);
  }, [pageParams, isDeptHead]);

  const loadData = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setError('');
    }
    try {
      const res = await apiPost('list_pos', {
        status: statusFilter,
        departemen_id: isPemohon ? '' : deptFilter,
        start_date: startDate,
        end_date: endDate
      });
      setList(res.data || []);
    } catch (err) {
      if (!silent) setError(err.message || 'Gagal memuat daftar pengajuan PO.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [statusFilter, deptFilter, startDate, endDate, isPemohon]);

  useEffect(() => {
    loadData(false);
  }, [loadData]);

  useEffect(() => {
    if (liveTick > 0 && !selectedPoId && !createOpen) loadData(true);
  }, [liveTick, selectedPoId, createOpen, loadData]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter((po) => {
      const itemsText = (po.items || []).map((i) => i.nama_barang).join(' ');
      return `${po.no_po} ${po.nama_pemohon} ${po.nip_pemohon} ${po.nama_departemen} ${po.tujuan_keperluan} ${itemsText}`
        .toLowerCase()
        .includes(q);
    });
  }, [list, search]);

  const pageSize = 12;
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="space-y-5">
      {/* Bar Aksi Ringkas */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {liveEnabled && (
            <span className="live-pill">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-success)] animate-pulse" /> Sinkronisasi Real-Time
            </span>
          )}
          <span className="text-xs font-semibold text-[var(--color-text-secondary)]">
            Total <b>{filtered.length}</b> pengajuan PO
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => loadData(false)} className="btn-secondary btn-sm">
            <RefreshCw className="w-4 h-4" /> Segarkan
          </button>
          {!isDeptHead && (
            <>
              <button type="button" onClick={() => navigate('po_catalog')} className="btn-secondary btn-sm">
                <ShoppingBag className="w-4 h-4 text-[var(--color-primary)]" /> Katalog Barang PO
              </button>
              <button type="button" onClick={() => setCreateOpen(true)} className="btn-primary btn-sm">
                <Plus className="w-4 h-4" /> Ajukan PO Custom
              </button>
            </>
          )}
        </div>
      </div>

      {/* Filter Bar (11 Status Monitoring Lengkap) */}
      <div className="card p-4 space-y-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {MONITORING_FILTERS.map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => { setStatusFilter(st.id); setPage(1); }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition min-h-[34px] border ${
                statusFilter === st.id
                  ? 'bg-[var(--color-primary)] text-[var(--color-primary-fg)] border-[var(--color-primary)] shadow-sm'
                  : 'bg-[var(--color-surface)] text-[var(--color-text-secondary)] border-[var(--color-border)] hover:border-[var(--color-primary)]'
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Cari no PO, pemohon, NIP, barang..."
              className="input pl-10"
            />
          </div>
          {!isPemohon && (
            <select value={deptFilter} onChange={(e) => { setDeptFilter(e.target.value); setPage(1); }} className="input">
              <option value="">Semua Departemen</option>
              {(master.departments || []).map((d) => (
                <option key={d.id} value={d.id}>{d.nama_departemen}</option>
              ))}
            </select>
          )}
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="input" aria-label="Dari tanggal" />
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="input" aria-label="Sampai tanggal" />
        </div>
      </div>

      {/* Monitoring Table */}
      {loading ? (
        <SkeletonTable rows={6} />
      ) : error ? (
        <ErrorState message={error} onRetry={() => loadData(false)} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={FileSpreadsheet}
          title="Belum ada data Purchase Order"
          description={
            isDeptHead
              ? 'Belum ada pengajuan PO yang sesuai dengan filter.'
              : 'Butuh barang yang tidak tersedia di stok gudang GA? Ajukan Purchase Order sekarang.'
          }
          action={
            !isDeptHead ? (
              <button type="button" onClick={() => setCreateOpen(true)} className="btn-primary">
                <Plus className="w-4 h-4" /> Ajukan PO Pertama
              </button>
            ) : null
          }
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="hidden xl:block overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr>
                  <th>Nomor PO & Tgl</th>
                  <th>Pemohon & NIP</th>
                  <th>Departemen</th>
                  <th>Barang & Qty</th>
                  <th className="text-center">Status Admin GA</th>
                  <th className="text-center">Status Dept Head</th>
                  <th className="text-center">Status Pembelian</th>
                  <th className="text-center">Status Penyerahan</th>
                  <th className="text-center">Status Akhir</th>
                  <th className="text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {paginated.map((po) => (
                  <tr key={po.id}>
                    <td className="whitespace-nowrap">
                      <div className="font-extrabold text-[var(--color-primary)]">{po.no_po}</div>
                      <div className="text-[11px] text-[var(--color-text-secondary)]">{formatDateID(po.tanggal)}</div>
                    </td>
                    <td>
                      <div className="font-bold text-[var(--color-text)]">{po.nama_pemohon}</div>
                      <div className="text-[11px] text-[var(--color-text-secondary)]">NIP: {po.nip_pemohon || '-'}</div>
                    </td>
                    <td>{po.nama_departemen}</td>
                    <td>
                      <div className="font-semibold text-[var(--color-text)] max-w-[200px] truncate">{po.ringkasan_barang}</div>
                      <div className="text-[11px] text-[var(--color-text-secondary)]">
                        {formatNumber(po.total_qty)} unit • {formatRupiah(po.estimasi_total)}
                      </div>
                    </td>
                    <td className="text-center">
                      <span className={`badge text-[10px] ${getPOSubStatusBadgeClass(po.ga_status)}`}>{po.ga_status}</span>
                    </td>
                    <td className="text-center">
                      <span className={`badge text-[10px] ${getPOSubStatusBadgeClass(po.dh_status)}`}>{po.dh_status}</span>
                    </td>
                    <td className="text-center">
                      <span className={`badge text-[10px] ${getPOSubStatusBadgeClass(po.purchase_status)}`}>{po.purchase_status}</span>
                    </td>
                    <td className="text-center">
                      <span className={`badge text-[10px] ${getPOSubStatusBadgeClass(po.handover_status)}`}>{po.handover_status}</span>
                    </td>
                    <td className="text-center">
                      <span className={`badge text-[10px] ${getPOStatusBadgeClass(po.status)}`}>{po.status}</span>
                    </td>
                    <td className="text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {(po.status === 'Selesai' || po.dh_status === 'Disetujui') && (
                          <button
                            type="button"
                            onClick={() => setPrintPo(po)}
                            title="Cetak / Simpan PDF Bukti Fisik PO"
                            className={po.status === 'Selesai' ? 'btn-success btn-sm' : 'btn-secondary btn-sm'}
                          >
                            <Printer className="w-3.5 h-3.5" /> Bukti PO
                          </button>
                        )}
                        <button type="button" onClick={() => setSelectedPoId(po.id)} className="btn-secondary btn-sm">
                          <Eye className="w-3.5 h-3.5" /> Detail
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile / Tablet Cards */}
          <div className="xl:hidden divide-y divide-[var(--color-border)]">
            {paginated.map((po) => (
              <div key={po.id} className="p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <span className="font-extrabold text-sm text-[var(--color-primary)]">{po.no_po}</span>
                    <span className="text-xs text-[var(--color-text-secondary)] ml-2">{formatDateID(po.tanggal)}</span>
                  </div>
                  <span className={`badge text-[10px] ${getPOStatusBadgeClass(po.status)}`}>{po.status}</span>
                </div>
                <div className="text-sm font-bold text-[var(--color-text)]">{po.ringkasan_barang}</div>
                <div className="text-xs text-[var(--color-text-secondary)]">
                  Pemohon: <b>{po.nama_pemohon}</b> (NIP: {po.nip_pemohon}) • {po.nama_departemen} • Qty: <b>{formatNumber(po.total_qty)}</b>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] pt-1">
                  <div className="p-2 rounded-lg bg-[var(--color-surface-subtle)] border border-[var(--color-border)]">
                    <span className="text-[var(--color-text-muted)] block">Admin GA</span>
                    <span className={`badge mt-0.5 text-[10px] ${getPOSubStatusBadgeClass(po.ga_status)}`}>{po.ga_status}</span>
                  </div>
                  <div className="p-2 rounded-lg bg-[var(--color-surface-subtle)] border border-[var(--color-border)]">
                    <span className="text-[var(--color-text-muted)] block">Dept Head</span>
                    <span className={`badge mt-0.5 text-[10px] ${getPOSubStatusBadgeClass(po.dh_status)}`}>{po.dh_status}</span>
                  </div>
                  <div className="p-2 rounded-lg bg-[var(--color-surface-subtle)] border border-[var(--color-border)]">
                    <span className="text-[var(--color-text-muted)] block">Pembelian</span>
                    <span className={`badge mt-0.5 text-[10px] ${getPOSubStatusBadgeClass(po.purchase_status)}`}>{po.purchase_status}</span>
                  </div>
                  <div className="p-2 rounded-lg bg-[var(--color-surface-subtle)] border border-[var(--color-border)]">
                    <span className="text-[var(--color-text-muted)] block">Penyerahan</span>
                    <span className={`badge mt-0.5 text-[10px] ${getPOSubStatusBadgeClass(po.handover_status)}`}>{po.handover_status}</span>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--color-border)]">
                  <span className="text-xs font-bold text-[var(--color-primary)]">{formatRupiah(po.estimasi_total)}</span>
                  <div className="flex items-center gap-1.5">
                    {(po.status === 'Selesai' || po.dh_status === 'Disetujui') && (
                      <button type="button" onClick={() => setPrintPo(po)} className="btn-success btn-sm">
                        <Printer className="w-3.5 h-3.5" /> Bukti PO
                      </button>
                    )}
                    <button type="button" onClick={() => setSelectedPoId(po.id)} className="btn-primary btn-sm">
                      <Eye className="w-3.5 h-3.5" /> Detail
                    </button>
                  </div>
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

      <PODocumentPrintModal
        po={printPo}
        open={Boolean(printPo)}
        onClose={() => setPrintPo(null)}
      />

      {!isDeptHead && (
        <POCreateModal
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          onCreated={() => loadData(true)}
        />
      )}
    </div>
  );
}
