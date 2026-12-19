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
      <div className="flex items-center justify-between gap-2 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
        {steps.map((st, idx) => (
          <React.Fragment key={st.label}>
            <div className="flex flex-col items-center text-center flex-1">
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                  st.rejected
                    ? 'bg-rose-600 text-white'
                    : st.done
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-400'
                }`}
              >
                {idx + 1}
              </div>
              <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200 mt-1">{st.label}</div>
              <div className="text-[10px] text-slate-400">{st.time ? formatDateTimeID(st.time) : '-'}</div>
            </div>
            {idx < steps.length - 1 && (
              <div className={`h-0.5 flex-1 ${st.done && !st.rejected ? 'bg-emerald-500' : 'bg-slate-200 dark:bg-slate-800'}`} />
            )}
          </React.Fragment>
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      <div className="card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-white via-amber-50/40 to-indigo-50/30 dark:from-slate-900 dark:via-slate-900 dark:to-amber-950/20">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              {isAdmin ? 'Manajemen Permintaan Barang' : 'Permintaan Barang Saya'}
            </h1>
            {liveEnabled && (
              <span className="live-pill">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> Live + Suara
              </span>
            )}
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {isAdmin
              ? 'Tinjau, setujui (penuh/sebagian), tolak, serahkan barang, dan cetak Berita Acara Serah Terima.'
              : 'Pantau status dan riwayat pengajuan barang Anda secara real-time.'}
          </p>
        </div>
        <button type="button" onClick={() => navigate('catalog')} className="btn-primary self-start sm:self-auto shrink-0">
          <Plus className="w-4 h-4" /> Buat Permintaan Baru
        </button>
      </div>

      {/* Filter Bar */}
      <div className="card p-4 space-y-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {STATUS_OPTIONS.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => { setStatusFilter(st); setPage(1); }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition min-h-[36px] border ${
                statusFilter === st
                  ? 'bg-brand-600 text-white border-brand-600'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800'
              }`}
            >
              {st === 'ALL' ? 'Semua Status' : st}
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

      {/* Request List */}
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
        <div className="space-y-3">
          {paginated.map((req) => (
            <div key={req.id} className="card p-4 sm:p-5 hover:border-brand-300 dark:hover:border-brand-700 transition">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="text-base font-extrabold text-slate-900 dark:text-white">{req.no_request}</span>
                    <span className={`badge ${getRequestBadgeClass(req.status)}`}>{req.status}</span>
                    <span className="text-xs text-slate-400 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" /> {formatDateID(req.tanggal)}
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-300">
                    Pemohon: <b className="text-slate-900 dark:text-white">{req.nama_pemohon}</b> • Departemen: <b>{req.nama_departemen}</b>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Keperluan: {req.keperluan}
                  </p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {(req.items || []).slice(0, 4).map((it) => (
                      <span
                        key={it.id}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                      >
                        {it.nama_barang} ({it.qty_diminta}{it.qty_disetujui > 0 && it.qty_disetujui !== it.qty_diminta ? ` → ${it.qty_disetujui}` : ''} {it.nama_satuan})
                      </span>
                    ))}
                    {(req.items || []).length > 4 && (
                      <span className="px-2 py-1 text-[11px] font-semibold text-slate-400">
                        +{req.items.length - 4} lainnya
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button type="button" onClick={() => openDetail(req)} className="btn-secondary btn-sm">
                    <Eye className="w-4 h-4" /> {isAdmin && req.status === 'Menunggu' ? 'Proses / Detail' : 'Detail'}
                  </button>

                  {isAdmin && (req.status === 'Disetujui' || req.status === 'Disetujui Sebagian') && (
                    <button type="button" onClick={() => openDeliver(req)} className="btn-success btn-sm">
                      <PackageCheck className="w-4 h-4" /> Tandai Diserahkan
                    </button>
                  )}

                  {(req.status === 'Disetujui' || req.status === 'Disetujui Sebagian' || req.status === 'Diserahkan') && (
                    <button type="button" onClick={() => setBastReq(req)} className="btn-secondary btn-sm">
                      <Printer className="w-4 h-4" /> Cetak BAST
                    </button>
                  )}

                  {req.status === 'Menunggu' && (req.pemohon_id === user?.id || isAdmin) && (
                    <button
                      type="button"
                      onClick={() => setCancelTarget(req)}
                      className="btn-ghost btn-sm text-rose-600 hover:text-rose-700"
                    >
                      <Ban className="w-4 h-4" /> Batalkan
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}

          <Pagination page={page} pageSize={pageSize} total={filtered.length} onPageChange={setPage} />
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
                  <span className="text-slate-400">Bukti Serah Terima:</span>{' '}
                  <a href={selectedReq.bukti_serah_url} target="_blank" rel="noreferrer" className="text-brand-600 font-bold hover:underline inline-flex items-center gap-1">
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
                        {isAdmin && selectedReq.status === 'Menunggu' ? (
                          <input
                            type="number"
                            min={0}
                            max={Math.min(it.qty_diminta, it.stok_saat_ini)}
                            value={approvedQtys[it.id] ?? 0}
                            onChange={(e) => setApprovedQtys({ ...approvedQtys, [it.id]: Number(e.target.value) })}
                            className="w-20 px-2 py-1.5 text-center font-bold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                          />
                        ) : (
                          <span className="font-extrabold text-brand-600 dark:text-brand-400">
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
            {isAdmin && selectedReq.status === 'Menunggu' ? (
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
                <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200">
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

      {/* Modal Cetak Berita Acara Serah Terima (BAST / Surat Jalan) */}
      <Modal
        open={Boolean(bastReq)}
        onClose={() => setBastReq(null)}
        title="Berita Acara Serah Terima Barang (BAST)"
        size="lg"
        footer={
          <>
            <button type="button" onClick={() => setBastReq(null)} className="btn-secondary no-print">Tutup</button>
            <button type="button" onClick={() => window.print()} className="btn-primary no-print">
              <Printer className="w-4 h-4" /> Cetak / Simpan PDF
            </button>
          </>
        }
      >
        {bastReq && (
          <div className="p-4 sm:p-6 bg-white text-slate-900 rounded-xl border border-slate-200 space-y-5">
            <div className="flex items-center justify-between border-b-2 border-slate-900 pb-4">
              <div>
                <h2 className="text-lg font-extrabold uppercase">{settings?.nama_perusahaan || 'GENERAL AFFAIRS'}</h2>
                <p className="text-xs text-slate-600">BERITA ACARA SERAH TERIMA BARANG GUDANG GA</p>
              </div>
              <div className="text-right text-xs">
                <div className="font-extrabold text-sm">{bastReq.no_request}</div>
                <div>Tanggal: {formatDateID(bastReq.tanggal_serah || bastReq.tanggal)}</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div><span className="text-slate-500">Pemohon:</span> <b>{bastReq.nama_pemohon}</b></div>
              <div><span className="text-slate-500">Departemen:</span> <b>{bastReq.nama_departemen}</b></div>
              <div className="col-span-2"><span className="text-slate-500">Keperluan:</span> {bastReq.keperluan}</div>
            </div>

            <table className="w-full text-xs border border-slate-300">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-300 p-2 text-center w-10">No</th>
                  <th className="border border-slate-300 p-2 text-left">Kode</th>
                  <th className="border border-slate-300 p-2 text-left">Nama Barang</th>
                  <th className="border border-slate-300 p-2 text-center">Diminta</th>
                  <th className="border border-slate-300 p-2 text-center">Diserahkan</th>
                  <th className="border border-slate-300 p-2 text-center">Satuan</th>
                </tr>
              </thead>
              <tbody>
                {(bastReq.items || []).map((it, idx) => (
                  <tr key={it.id}>
                    <td className="border border-slate-300 p-2 text-center">{idx + 1}</td>
                    <td className="border border-slate-300 p-2">{it.kode_barang}</td>
                    <td className="border border-slate-300 p-2 font-semibold">{it.nama_barang}</td>
                    <td className="border border-slate-300 p-2 text-center">{it.qty_diminta}</td>
                    <td className="border border-slate-300 p-2 text-center font-bold">{it.qty_disetujui}</td>
                    <td className="border border-slate-300 p-2 text-center">{it.nama_satuan}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="grid grid-cols-2 gap-8 pt-8 text-center text-xs">
              <div>
                <p>Diserahkan oleh (Admin GA),</p>
                <div className="h-16" />
                <p className="font-bold border-t border-slate-400 pt-1 inline-block min-w-[160px]">
                  {bastReq.nama_pemroses || user?.nama_lengkap}
                </p>
              </div>
              <div>
                <p>Diterima oleh (Pemohon),</p>
                <div className="h-16" />
                <p className="font-bold border-t border-slate-400 pt-1 inline-block min-w-[160px]">
                  {bastReq.nama_pemohon}
                </p>
              </div>
            </div>
          </div>
        )}
      </Modal>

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
