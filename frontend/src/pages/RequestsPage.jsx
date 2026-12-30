import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ClipboardList, Search, Eye, CheckCircle2, XCircle, PackageCheck,
  Printer, Loader2, Plus, Ban, ExternalLink, Clock
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { apiPost } from '../services/api';
import { formatDateID, formatDateTimeID, formatNumber, getRequestBadgeClass } from '../utils/format';
import { Modal } from '../components/ui/Modal';
import { ConfirmModal } from '../components/ui/ConfirmModal';
import { ImageUploader } from '../components/ui/ImageUploader';
import { ItemPhoto } from '../components/ui/ItemPhoto';
import { EmptyState, ErrorState, Pagination, SkeletonTable } from '../components/ui/CommonUI';
import { FormPermintaanPrintModal } from '../components/print/FormPermintaanPrintModal';

const STATUS_OPTIONS = ['ALL', 'Menunggu', 'Disetujui', 'Disetujui Sebagian', 'Diserahkan', 'Ditolak', 'Dibatalkan'];

export function RequestsPage() {
  const {
    user, master, settings, pageParams, navigate,
    refreshNotifications, liveTick, liveEnabled, triggerLiveRefreshNow
  } = useApp();
  const toast = useToast();

  const isAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN_GA';

  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(pageParams?.statusFilter || 'ALL');
  const [deptFilter, setDeptFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);

  // Detail & Process Modal
  const [selectedReq, setSelectedReq] = useState(null);
  const [approvedQtys, setApprovedQtys] = useState({});
  const [catatanAdmin, setCatatanAdmin] = useState('');
  const [processing, setProcessing] = useState(false);

  // Deliver Modal
  const [deliverReq, setDeliverReq] = useState(null);
  const [penerima, setPenerima] = useState('');
  const [catatanSerah, setCatatanSerah] = useState('');
  const [buktiUpload, setBuktiUpload] = useState(null);
  const [delivering, setDelivering] = useState(false);

  // Cancel Confirm
  const [cancelTarget, setCancelTarget] = useState(null);
  const [canceling, setCanceling] = useState(false);

  // BAST Print Modal
  const [bastReq, setBastReq] = useState(null);

  const loadRequests = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setError('');
    }
    try {
      const res = await apiPost('list_requests', {
        status: statusFilter,
        departemen_id: deptFilter,
        start_date: startDate,
        end_date: endDate
      });
      setRequests(res.data || []);
    } catch (err) {
      if (!silent) setError(err.message || 'Gagal memuat daftar permintaan.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [statusFilter, deptFilter, startDate, endDate]);

  useEffect(() => {
    loadRequests(false);
  }, [loadRequests]);

  // Sinkronisasi LIVE daftar permintaan secara otomatis
  useEffect(() => {
    if (liveTick > 0 && !selectedReq && !deliverReq) {
      loadRequests(true);
    }
  }, [liveTick, selectedReq, deliverReq, loadRequests]);

  useEffect(() => {
    if (pageParams?.statusFilter) setStatusFilter(pageParams.statusFilter);
  }, [pageParams]);

  const openDetail = (req) => {
    setSelectedReq(req);
    setCatatanAdmin(req.catatan_admin || '');
    const initQty = {};
    (req.items || []).forEach((it) => {
      initQty[it.id] = req.status === 'Menunggu'
        ? Math.min(it.qty_diminta, it.stok_saat_ini)
        : it.qty_disetujui;
    });
    setApprovedQtys(initQty);
  };

  const handleProcess = async (decision) => {
    if (!selectedReq) return;
    if (decision === 'REJECT' && !catatanAdmin.trim()) {
      toast.warning('Mohon isi alasan penolakan pada kolom Catatan Admin.');
      return;
    }

    setProcessing(true);
    try {
      const itemsPayload = (selectedReq.items || []).map((it) => ({
        id: it.id,
        qty_disetujui: decision === 'APPROVE'
          ? Number(approvedQtys[it.id] ?? it.qty_diminta)
          : decision === 'PARTIAL'
          ? Number(approvedQtys[it.id] ?? 0)
          : 0
      }));

      await apiPost('process_request', {
        id: selectedReq.id,
        decision,
        catatan_admin: catatanAdmin.trim(),
        items: itemsPayload
      });

      toast.success(
        decision === 'REJECT'
          ? 'Permintaan berhasil ditolak.'
          : 'Permintaan berhasil diproses!'
      );
      setSelectedReq(null);
      await Promise.all([loadRequests(), refreshNotifications()]);
    } catch (err) {
      toast.error(err.message || 'Gagal memproses permintaan.');
    } finally {
      setProcessing(false);
    }
  };

  const openDeliver = (req) => {
    setDeliverReq(req);
    setPenerima(req.nama_pemohon || '');
    setCatatanSerah('');
    setBuktiUpload(null);
  };

  const handleDeliver = async (e) => {
    e.preventDefault();
    if (!deliverReq) return;
    setDelivering(true);
    try {
      const payload = {
        id: deliverReq.id,
        penerima: penerima.trim(),
        catatan_serah: catatanSerah.trim()
      };
      if (buktiUpload) {
        payload.bukti_base64 = buktiUpload.base64;
        payload.bukti_mime = buktiUpload.mime;
      }
      await apiPost('deliver_request', payload);
      toast.success(`Permintaan ${deliverReq.no_request} berhasil ditandai Diserahkan & stok otomatis berkurang!`);
      setDeliverReq(null);
      setSelectedReq(null);
      await Promise.all([loadRequests(true), triggerLiveRefreshNow()]);
    } catch (err) {
      toast.error(err.message || 'Gagal memproses penyerahan.');
    } finally {
      setDelivering(false);
    }
  };

  const handleCancel = async () => {
    if (!cancelTarget) return;
    setCanceling(true);
    try {
      await apiPost('cancel_request', { id: cancelTarget.id });
      toast.success(`Permintaan ${cancelTarget.no_request} dibatalkan.`);
      setCancelTarget(null);
      setSelectedReq(null);
      loadRequests();
    } catch (err) {
      toast.error(err.message || 'Gagal membatalkan permintaan.');
    } finally {
      setCanceling(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return requests;
    return requests.filter((r) => {
      const itemsStr = (r.items || []).map((i) => `${i.kode_barang} ${i.nama_barang}`).join(' ');
      return `${r.no_request} ${r.nama_pemohon} ${r.nama_departemen} ${r.keperluan} ${itemsStr}`.toLowerCase().includes(q);
    });
  }, [requests, search]);

  const pageSize = 12;
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  const renderStatusBadge = (status) => {
    const iconMap = {
      Menunggu: <Clock className="w-3 h-3 shrink-0" />,
      Disetujui: <CheckCircle2 className="w-3 h-3 shrink-0" />,
      'Disetujui Sebagian': <CheckCircle2 className="w-3 h-3 shrink-0" />,
      Diserahkan: <PackageCheck className="w-3 h-3 shrink-0" />,
      Ditolak: <XCircle className="w-3 h-3 shrink-0" />,
      Dibatalkan: <Ban className="w-3 h-3 shrink-0" />
    };
    return (
      <span className={`badge ${getRequestBadgeClass(status)} inline-flex items-center gap-1 whitespace-nowrap`}>
        {iconMap[status] || null}
        <span>{status}</span>
      </span>
    );
  };

  const renderActionIcons = (req) => {
    const canProcess = isAdmin && req.can_manage !== false && req.status === 'Menunggu';
    const canDeliver = isAdmin && req.can_manage !== false && (req.status === 'Disetujui' || req.status === 'Disetujui Sebagian');
    const canPrint = req.status !== 'Dibatalkan';
    const canCancel = req.status === 'Menunggu' && (req.pemohon_id === user?.id || isAdmin);

    return (
      <div className="inline-flex items-center justify-end gap-1.5">
        <button
          type="button"
          onClick={() => openDetail(req)}
          title={canProcess ? 'Proses / Detail Permintaan' : 'Lihat Detail Permintaan'}
          aria-label={canProcess ? 'Proses / Detail Permintaan' : 'Lihat Detail Permintaan'}
          className={`w-8 h-8 rounded-lg inline-flex items-center justify-center transition border ${
            canProcess
              ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary)] border-[var(--color-primary)]/25 hover:bg-[var(--color-primary)] hover:text-white shadow-sm'
              : 'bg-[var(--color-surface)] text-[var(--color-primary)] border-[var(--color-border)] hover:bg-[var(--color-primary-soft)] hover:border-[var(--color-primary)]/30'
          }`}
        >
          <Eye className="w-4 h-4" />
        </button>

        {canDeliver && (
          <button
            type="button"
            onClick={() => openDeliver(req)}
            title="Tandai Sudah Diserahkan"
            aria-label="Tandai Sudah Diserahkan"
            className="w-8 h-8 rounded-lg inline-flex items-center justify-center transition border bg-[var(--color-success-soft)] text-[var(--color-success)] border-[var(--color-success)]/25 hover:bg-[var(--color-success)] hover:text-white"
          >
            <PackageCheck className="w-4 h-4" />
          </button>
        )}

        {canPrint && (
          <button
            type="button"
            onClick={() => setBastReq(req)}
            title="Cetak Form Tanda Terima (A5)"
            aria-label="Cetak Form Tanda Terima (A5)"
            className="w-8 h-8 rounded-lg inline-flex items-center justify-center transition border bg-[var(--color-surface)] text-slate-600 dark:text-slate-300 border-[var(--color-border)] hover:bg-[var(--color-info-soft)] hover:text-[var(--color-info)] hover:border-[var(--color-info)]/30"
          >
            <Printer className="w-4 h-4" />
          </button>
        )}

        {canCancel && (
          <button
            type="button"
            onClick={() => setCancelTarget(req)}
            title="Batalkan Permintaan"
            aria-label="Batalkan Permintaan"
            className="w-8 h-8 rounded-lg inline-flex items-center justify-center transition border bg-[var(--color-surface)] text-[var(--color-danger)] border-[var(--color-border)] hover:bg-[var(--color-danger-soft)] hover:border-[var(--color-danger)]/30"
          >
            <Ban className="w-4 h-4" />
          </button>
        )}
      </div>
    );
  };

  const getInitials = (name) => {
    const parts = String(name || '?').trim().split(/\s+/);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return String(name || '?').slice(0, 2).toUpperCase();
  };

  const renderTimeline = (req) => {
    const steps = [
      { label: 'Diajukan', time: req.created_at, done: true },
      {
        label: req.status === 'Ditolak' ? 'Ditolak' : req.status === 'Dibatalkan' ? 'Dibatalkan' : 'Diproses GA',
        time: req.tanggal_proses,
        done: req.status !== 'Menunggu',
        rejected: req.status === 'Ditolak' || req.status === 'Dibatalkan'
      },
      {
        label: 'Diserahkan',
        time: req.tanggal_serah,
        done: req.status === 'Diserahkan'
      }
    ];
    return (
      <div className="flex items-center justify-between gap-2 p-3.5 rounded-2xl bg-[var(--color-surface-subtle)] border border-[var(--color-border)]">
        {steps.map((st, idx) => (
          <React.Fragment key={st.label}>
            <div className="flex flex-col items-center text-center flex-1">
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                  st.rejected
                    ? 'bg-[var(--color-danger)] text-white'
                    : st.done
                    ? 'bg-[var(--color-success)] text-white'
                    : 'bg-[var(--color-border)] text-[var(--color-text-secondary)]'
                }`}
              >
                {idx + 1}
              </div>
              <div className="text-[11px] font-bold text-[var(--color-text)] mt-1">{st.label}</div>
              <div className="text-[10px] text-[var(--color-text-secondary)]">{st.time ? formatDateTimeID(st.time) : '-'}</div>
            </div>
            {idx < steps.length - 1 && (
              <div className={`h-0.5 flex-1 ${st.done && !st.rejected ? 'bg-[var(--color-success)]' : 'bg-[var(--color-border)]'}`} />
            )}
          </React.Fragment>
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Bar Aksi Ringkas (Judul sudah tampil di Header atas) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          {liveEnabled && (
            <span className="live-pill">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-success)] animate-pulse" /> Live + Suara Aktif
            </span>
          )}
        </div>
        <button type="button" onClick={() => navigate('catalog')} className="btn-primary btn-sm shrink-0">
          <Plus className="w-4 h-4" /> Buat Permintaan Baru
        </button>
      </div>

      {/* Filter Bar */}
      <div className="card p-4 space-y-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {STATUS_OPTIONS.map((st) => {
            const activePillMap = {
              ALL: 'bg-[#2563EB] text-white border-[#2563EB]',
              Menunggu: 'bg-[#D97706] text-white border-[#D97706]',
              Disetujui: 'bg-[#0284C7] text-white border-[#0284C7]',
              'Disetujui Sebagian': 'bg-[#0891B2] text-white border-[#0891B2]',
              Diserahkan: 'bg-[#059669] text-white border-[#059669]',
              Ditolak: 'bg-[#DC2626] text-white border-[#DC2626]',
              Dibatalkan: 'bg-[#475569] text-white border-[#475569]'
            };
            return (
              <button
                key={st}
                type="button"
                onClick={() => { setStatusFilter(st); setPage(1); }}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition min-h-[36px] border ${
                  statusFilter === st
                    ? `${activePillMap[st] || 'bg-[var(--color-primary)] text-[var(--color-primary-fg)] border-[var(--color-primary)]'} shadow-sm`
                    : 'bg-[var(--color-surface)] text-[var(--color-text-secondary)] border-[var(--color-border)] hover:border-[var(--color-primary)]'
                }`}
              >
                {st === 'ALL' ? 'Semua Status' : st}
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
              placeholder="Cari no request, barang, pemohon..."
              className="input pl-10"
            />
          </div>
          {isAdmin && (
            <select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} className="input">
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

      {/* Request Table (Desktop) & Cards (Mobile) */}
      {loading ? (
        <SkeletonTable rows={6} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadRequests} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="Belum ada permintaan barang"
          description="Belum ada permintaan yang sesuai dengan filter Anda."
          action={
            <button type="button" onClick={() => navigate('catalog')} className="btn-primary">
              Buka Katalog Barang
            </button>
          }
        />
      ) : (
        <div className="space-y-4">
          {/* Desktop Aesthetic Table */}
          <div className="hidden lg:block card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left border-collapse">
                <thead>
                  <tr className="border-b border-[var(--color-border)] text-[11px] font-extrabold uppercase tracking-wider">
                    <th className="py-3.5 pl-5 pr-3 whitespace-nowrap">No. Request &amp; Tanggal</th>
                    <th className="py-3.5 px-3 whitespace-nowrap">Pemohon</th>
                    <th className="py-3.5 px-3">Barang Diminta</th>
                    <th className="py-3.5 px-3">Keperluan</th>
                    <th className="py-3.5 px-3 whitespace-nowrap">Status</th>
                    <th className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)]">
                  {paginated.map((req) => {
                    const statusDot =
                      req.status === 'Menunggu'
                        ? 'bg-[#D97706]'
                        : req.status === 'Disetujui' || req.status === 'Disetujui Sebagian'
                        ? 'bg-[#0284C7]'
                        : req.status === 'Diserahkan'
                        ? 'bg-[#059669]'
                        : req.status === 'Ditolak'
                        ? 'bg-[#DC2626]'
                        : 'bg-[#64748B]';

                    const items = req.items || [];
                    return (
                      <tr key={req.id} className="group transition-colors">
                        {/* No. Request & Tanggal */}
                        <td className="py-3.5 pl-5 pr-3 align-middle whitespace-nowrap">
                          <div className="flex items-center gap-2.5">
                            <span className={`w-2 h-2 rounded-full shrink-0 ${statusDot}`} />
                            <div>
                              <button
                                type="button"
                                onClick={() => openDetail(req)}
                                className="font-extrabold text-[13px] text-[var(--color-text)] hover:text-[var(--color-primary)] transition text-left"
                              >
                                {req.no_request}
                              </button>
                              <div className="text-[11px] text-[var(--color-text-secondary)] flex items-center gap-1 mt-0.5">
                                <Clock className="w-3 h-3 opacity-75" />
                                <span>{formatDateID(req.tanggal)}</span>
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Pemohon & Departemen */}
                        <td className="py-3.5 px-3 align-middle whitespace-nowrap">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-full bg-[var(--color-primary-soft)] text-[var(--color-primary)] font-extrabold text-[11px] flex items-center justify-center shrink-0 border border-[var(--color-primary)]/15">
                              {getInitials(req.nama_pemohon)}
                            </div>
                            <div className="min-w-0">
                              <div className="text-[13px] font-bold text-[var(--color-text)] truncate max-w-[170px]">
                                {req.nama_pemohon}
                              </div>
                              <div className="text-[11px] text-[var(--color-text-secondary)] truncate max-w-[170px]">
                                {req.nama_departemen}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Barang Diminta */}
                        <td className="py-3.5 px-3 align-middle">
                          <div className="flex flex-wrap items-center gap-1.5 max-w-[290px]">
                            {items.slice(0, 2).map((it) => (
                              <span
                                key={it.id}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[var(--color-surface-subtle)] border border-[var(--color-border)] text-[var(--color-text)]"
                              >
                                <span className="truncate max-w-[145px]" title={it.nama_barang}>{it.nama_barang}</span>
                                <span className="px-1.5 py-0.5 rounded-md bg-[var(--color-primary-soft)] text-[var(--color-primary)] font-extrabold text-[10px] whitespace-nowrap">
                                  {it.qty_diminta}
                                  {it.qty_disetujui > 0 && it.qty_disetujui !== it.qty_diminta ? ` → ${it.qty_disetujui}` : ''} {it.nama_satuan}
                                </span>
                              </span>
                            ))}
                            {items.length > 2 && (
                              <span className="px-2 py-1 rounded-lg text-[11px] font-bold bg-[var(--color-surface-subtle)] text-[var(--color-text-secondary)] border border-[var(--color-border)]">
                                +{items.length - 2} lainnya
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Keperluan */}
                        <td className="py-3.5 px-3 align-middle">
                          <p
                            className="text-xs text-[var(--color-text-secondary)] line-clamp-2 max-w-[220px] leading-relaxed"
                            title={req.keperluan}
                          >
                            {req.keperluan || '-'}
                          </p>
                        </td>

                        {/* Status */}
                        <td className="py-3.5 px-3 align-middle whitespace-nowrap">
                          {renderStatusBadge(req.status)}
                        </td>

                        {/* Aksi (Ikon saja) */}
                        <td className="py-3.5 pl-3 pr-5 align-middle text-right whitespace-nowrap">
                          {renderActionIcons(req)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Footer Tabel + Pagination */}
            {filtered.length > pageSize ? (
              <div className="px-5 pb-4 bg-[var(--color-surface-subtle)]/40">
                <Pagination page={page} pageSize={pageSize} total={filtered.length} onPageChange={setPage} />
              </div>
            ) : (
              <div className="px-5 py-3 border-t border-[var(--color-border)] bg-[var(--color-surface-subtle)]/40 flex items-center justify-between gap-3">
                <div className="text-xs font-medium text-[var(--color-text-secondary)]">
                  Menampilkan <b className="text-[var(--color-text)]">{paginated.length}</b> dari <b className="text-[var(--color-text)]">{filtered.length}</b> permintaan
                </div>
              </div>
            )}
          </div>

          {/* Mobile & Tablet Compact Card View */}
          <div className="lg:hidden space-y-3">
            {paginated.map((req) => {
              const statusAccent =
                req.status === 'Menunggu'
                  ? 'border-l-[#D97706]'
                  : req.status === 'Disetujui' || req.status === 'Disetujui Sebagian'
                  ? 'border-l-[#0284C7]'
                  : req.status === 'Diserahkan'
                  ? 'border-l-[#059669]'
                  : req.status === 'Ditolak'
                  ? 'border-l-[#DC2626]'
                  : 'border-l-[#64748B]';
              return (
                <div key={req.id} className={`card border-l-4 ${statusAccent} p-4 space-y-3`}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <button
                        type="button"
                        onClick={() => openDetail(req)}
                        className="text-sm font-extrabold text-[var(--color-text)] hover:text-[var(--color-primary)] text-left"
                      >
                        {req.no_request}
                      </button>
                      <div className="text-[11px] text-[var(--color-text-secondary)] flex items-center gap-1 mt-0.5">
                        <Clock className="w-3 h-3" /> {formatDateID(req.tanggal)}
                      </div>
                    </div>
                    {renderStatusBadge(req.status)}
                  </div>

                  <div className="text-xs text-[var(--color-text-secondary)]">
                    <b className="text-[var(--color-text)]">{req.nama_pemohon}</b> • {req.nama_departemen}
                  </div>

                  <p className="text-xs text-[var(--color-text-secondary)] line-clamp-2">
                    {req.keperluan}
                  </p>

                  <div className="flex flex-wrap gap-1.5">
                    {(req.items || []).slice(0, 3).map((it) => (
                      <span
                        key={it.id}
                        className="px-2 py-1 rounded-lg text-[11px] font-semibold bg-[var(--color-surface-subtle)] border border-[var(--color-border)] text-[var(--color-text)]"
                      >
                        {it.nama_barang} ({it.qty_diminta}{it.qty_disetujui > 0 && it.qty_disetujui !== it.qty_diminta ? ` → ${it.qty_disetujui}` : ''} {it.nama_satuan})
                      </span>
                    ))}
                    {(req.items || []).length > 3 && (
                      <span className="px-2 py-1 text-[11px] font-semibold text-[var(--color-text-secondary)]">
                        +{req.items.length - 3} lainnya
                      </span>
                    )}
                  </div>

                  <div className="pt-2.5 border-t border-[var(--color-border)] flex items-center justify-between gap-2">
                    <span className="text-[11px] text-[var(--color-text-secondary)]">
                      {(req.items || []).length} jenis barang
                    </span>
                    {renderActionIcons(req)}
                  </div>
                </div>
              );
            })}

            <Pagination page={page} pageSize={pageSize} total={filtered.length} onPageChange={setPage} />
          </div>
        </div>
      )}

      {/* Modal Detail & Approval Permintaan */}
      <Modal
        open={Boolean(selectedReq)}
        onClose={() => !processing && setSelectedReq(null)}
        title={`Detail Permintaan ${selectedReq?.no_request || ''}`}
        subtitle={`Diajukan oleh ${selectedReq?.nama_pemohon || ''} (${selectedReq?.nama_departemen || ''})`}
        size="xl"
      >
        {selectedReq && (
          <div className="space-y-5">
            {renderTimeline(selectedReq)}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-xs">
              <div><span className="text-slate-400">Status:</span> <span className={`badge ml-1 ${getRequestBadgeClass(selectedReq.status)}`}>{selectedReq.status}</span></div>
              <div><span className="text-slate-400">Tanggal Pengajuan:</span> <b>{formatDateID(selectedReq.tanggal)}</b></div>
              <div className="sm:col-span-2"><span className="text-slate-400">Keperluan:</span> <b>{selectedReq.keperluan}</b></div>
              {selectedReq.nama_pemroses && (
                <div><span className="text-slate-400">Diproses oleh:</span> <b>{selectedReq.nama_pemroses}</b></div>
              )}
              {selectedReq.bukti_serah_url && (
                <div>
                  <span className="text-[var(--color-text-secondary)]">Bukti Serah Terima:</span>{' '}
                  <a href={selectedReq.bukti_serah_url} target="_blank" rel="noreferrer" className="text-[var(--color-primary)] font-bold hover:underline inline-flex items-center gap-1">
                    Lihat Foto <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              )}
            </div>

            {/* Tabel Item Permintaan */}
            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-2xl">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 dark:bg-slate-800/90 text-slate-500 uppercase">
                  <tr>
                    <th className="p-3">Barang</th>
                    <th className="p-3 text-center">Stok Gudang</th>
                    <th className="p-3 text-center">Diminta</th>
                    <th className="p-3 text-center">Disetujui</th>
                    <th className="p-3">Catatan Item</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(selectedReq.items || []).map((it) => (
                    <tr key={it.id}>
                      <td className="p-3">
                        <div className="flex items-center gap-2.5">
                          <ItemPhoto src={it.foto_url} alt={it.nama_barang} className="w-9 h-9 rounded-lg" />
                          <div>
                            <div className="font-bold text-slate-900 dark:text-white">{it.nama_barang}</div>
                            <div className="text-[11px] text-slate-400">{it.kode_barang}</div>
                          </div>
                        </div>
                      </td>
                      <td className="p-3 text-center font-semibold">
                        {formatNumber(it.stok_saat_ini)} {it.nama_satuan}
                      </td>
                      <td className="p-3 text-center font-bold">{it.qty_diminta} {it.nama_satuan}</td>
                      <td className="p-3 text-center">
                        {isAdmin && selectedReq.can_manage !== false && selectedReq.status === 'Menunggu' ? (
                          <input
                            type="number"
                            min={0}
                            max={Math.min(it.qty_diminta, it.stok_saat_ini)}
                            value={approvedQtys[it.id] ?? 0}
                            onChange={(e) => setApprovedQtys({ ...approvedQtys, [it.id]: Number(e.target.value) })}
                            className="w-20 px-2 py-1.5 text-center font-bold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                          />
                        ) : (
                          <span className="font-extrabold text-[var(--color-primary)]">
                            {it.qty_disetujui} {it.nama_satuan}
                          </span>
                        )}
                      </td>
                      <td className="p-3 text-slate-500">{it.catatan || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Area Catatan & Aksi Admin */}
            {isAdmin && selectedReq.can_manage !== false && selectedReq.status === 'Menunggu' ? (
              <div className="space-y-4 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div>
                  <label className="label">Catatan Admin GA (Wajib diisi bila Menolak)</label>
                  <textarea
                    rows={2}
                    value={catatanAdmin}
                    onChange={(e) => setCatatanAdmin(e.target.value)}
                    placeholder="Contoh: Disetujui sebagian karena stok terbatas, silakan ambil di loket GA..."
                    className="input min-h-[72px]"
                  />
                </div>
                <div className="flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    disabled={processing}
                    onClick={() => handleProcess('REJECT')}
                    className="btn-danger"
                  >
                    {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : <XCircle className="w-4 h-4" />}
                    Tolak Permintaan
                  </button>
                  <button
                    type="button"
                    disabled={processing}
                    onClick={() => handleProcess('PARTIAL')}
                    className="btn-primary"
                  >
                    {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                    Simpan Persetujuan (Sesuai Qty)
                  </button>
                </div>
              </div>
            ) : (
              selectedReq.catatan_admin && (
                <div className="p-3.5 rounded-xl bg-[var(--color-warning-soft)] border border-[var(--color-warning)]/30 text-xs text-[var(--color-warning)]">
                  <b>Catatan Admin GA:</b> {selectedReq.catatan_admin}
                </div>
              )
            )}
          </div>
        )}
      </Modal>

      {/* Modal Serah Terima Barang */}
      <Modal
        open={Boolean(deliverReq)}
        onClose={() => !delivering && setDeliverReq(null)}
        title={`Serah Terima Barang (${deliverReq?.no_request || ''})`}
        subtitle="Menandai Diserahkan akan otomatis membuat transaksi Barang Keluar dan mengurangi stok gudang."
      >
        <form onSubmit={handleDeliver} className="space-y-4">
          <div>
            <label className="label">Nama Penerima Barang *</label>
            <input
              type="text"
              required
              value={penerima}
              onChange={(e) => setPenerima(e.target.value)}
              className="input"
            />
          </div>
          <div>
            <label className="label">Catatan Penyerahan (Opsional)</label>
            <input
              type="text"
              value={catatanSerah}
              onChange={(e) => setCatatanSerah(e.target.value)}
              placeholder="Contoh: Diterima lengkap dalam kondisi baik"
              className="input"
            />
          </div>
          <ImageUploader
            label="Foto Bukti Serah Terima (Opsional, langsung dari Kamera HP)"
            value={buktiUpload}
            onChange={setBuktiUpload}
          />
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button type="button" onClick={() => setDeliverReq(null)} disabled={delivering} className="btn-secondary">Batal</button>
            <button type="submit" disabled={delivering} className="btn-success">
              {delivering && <Loader2 className="w-4 h-4 animate-spin" />}
              Konfirmasi & Serahkan Barang
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Cetak Form Permintaan Barang Resmi PT HIM (A5 Landscape) */}
      <FormPermintaanPrintModal req={bastReq} onClose={() => setBastReq(null)} />

      <ConfirmModal
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleCancel}
        loading={canceling}
        title="Batalkan Permintaan?"
        description={`Permintaan ${cancelTarget?.no_request} akan dibatalkan dan tidak dapat diproses lagi.`}
        confirmText="Ya, Batalkan"
      />
    </div>
  );
}
