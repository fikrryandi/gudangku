import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2, XCircle, Clock, Loader2, ExternalLink, ShieldCheck,
  ShoppingBag, Truck, PackageCheck, User, Building2, FileText,
  AlertTriangle, Ban, Printer
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { apiPost } from '../../services/api';
import {
  formatDateID,
  formatDateTimeID,
  formatNumber,
  formatRupiah,
  getPOStatusBadgeClass,
  getPOSubStatusBadgeClass
} from '../../utils/format';
import { getCategoryColor } from '../../utils/theme';
import { Modal } from '../ui/Modal';
import { ImageUploader } from '../ui/ImageUploader';
import { PODocumentPrintModal } from '../print/PODocumentPrintModal';

/**
 * Modal Detail Purchase Order (PO) Lengkap:
 * 1. Informasi Pemohon (Nama, NIP, Departemen, Jabatan, Tanggal, Nomor PO, Alasan)
 * 2. Informasi Barang (Tabel multi-item + foto + link pendukung + total estimasi)
 * 3. Informasi Verifikasi Admin GA (+ info pembelian & penyerahan)
 * 4. Timeline Riwayat Persetujuan (7-8 tahap lengkap + penanggung jawab aktif)
 * + Panel aksi sesuai role (Dept Head Approval, Admin GA Verifikasi/Pembelian/Serah, Pemohon Konfirmasi)
 */
export function PODetailModal({ poId, open, onClose, onUpdated }) {
  const { user, triggerLiveRefreshNow } = useApp();
  const toast = useToast();

  const [po, setPo] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Dept Head approval modals
  const [approveConfirmOpen, setApproveConfirmOpen] = useState(false);
  const [rejectConfirmOpen, setRejectConfirmOpen] = useState(false);
  const [dhNotes, setDhNotes] = useState('');
  const [dhSubmitting, setDhSubmitting] = useState(false);

  // Admin GA verification form
  const [gaStockChecked, setGaStockChecked] = useState(false);
  const [gaNotes, setGaNotes] = useState('');
  const [gaSubmitting, setGaSubmitting] = useState(false);

  // Admin GA purchasing & handover form
  const [vendorName, setVendorName] = useState('');
  const [actualTotal, setActualTotal] = useState('');
  const [purchaseNotes, setPurchaseNotes] = useState('');
  const [proofUpload, setProofUpload] = useState(null);
  const [purchaseSubmitting, setPurchaseSubmitting] = useState(false);

  // Pemohon confirmation / cancel
  const [confirmNotes, setConfirmNotes] = useState('');
  const [pemohonSubmitting, setPemohonSubmitting] = useState(false);

  // Print / Download Bukti Fisik PO Modal
  const [printOpen, setPrintOpen] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!poId) return;
    setLoading(true);
    setError('');
    try {
      const res = await apiPost('get_po_detail', { id: poId });
      const data = res.data;
      setPo(data);
      setVendorName(data.vendor_name || '');
      setActualTotal(data.actual_total > 0 ? String(data.actual_total) : String(data.estimasi_total || ''));
      setPurchaseNotes('');
      setProofUpload(null);
      setGaStockChecked(false);
      setGaNotes('');
      setDhNotes('');
      setConfirmNotes('');
    } catch (err) {
      setError(err.message || 'Gagal memuat detail Purchase Order.');
    } finally {
      setLoading(false);
    }
  }, [poId]);

  useEffect(() => {
    if (open && poId) {
      loadDetail();
    } else if (!open) {
      setPo(null);
      setApproveConfirmOpen(false);
      setRejectConfirmOpen(false);
    }
  }, [open, poId, loadDetail]);

  const isDeptHead = user?.role === 'DEPT_HEAD';
  const isAdminGA = user?.role === 'ADMIN_GA' || user?.role === 'SUPER_ADMIN';
  const isOwner = po && user && po.pemohon_id === user.id;

  const afterMutation = async (updatedPo, msg) => {
    setPo(updatedPo);
    toast.success(msg);
    if (onUpdated) onUpdated(updatedPo);
    triggerLiveRefreshNow();
  };

  /* ===== DEPT HEAD ACTIONS ===== */
  const handleDeptHeadDecide = async (decision) => {
    if (!po) return;
    if (decision === 'REJECT' && !dhNotes.trim()) {
      toast.warning('Alasan penolakan WAJIB diisi.');
      return;
    }
    setDhSubmitting(true);
    try {
      const res = await apiPost('po_dept_head_decide', {
        id: po.id,
        decision,
        catatan: dhNotes.trim()
      });
      setApproveConfirmOpen(false);
      setRejectConfirmOpen(false);
      await afterMutation(
        res.data,
        decision === 'APPROVE'
          ? `PO ${po.no_po} berhasil DISETUJUI. Admin GA telah diberi notifikasi.`
          : `PO ${po.no_po} berhasil DITOLAK. Admin GA dan Pemohon telah diberi notifikasi.`
      );
    } catch (err) {
      toast.error(err.message || 'Gagal menyimpan keputusan approval.');
    } finally {
      setDhSubmitting(false);
    }
  };

  /* ===== ADMIN GA STAGE 1: VERIFICATION ===== */
  const handleGAVerify = async (decision) => {
    if (!po) return;
    if (decision === 'APPROVE' && !gaStockChecked) {
      toast.warning('Centang konfirmasi bahwa barang tidak tersedia di stok gudang GA.');
      return;
    }
    if (decision === 'REJECT' && !gaNotes.trim()) {
      toast.warning('Alasan penolakan wajib diisi pada kolom Catatan Admin GA.');
      return;
    }
    setGaSubmitting(true);
    try {
      const res = await apiPost('po_ga_verify', {
        id: po.id,
        decision,
        stock_unavailable_confirmed: gaStockChecked,
        catatan: gaNotes.trim()
      });
      await afterMutation(
        res.data,
        decision === 'APPROVE'
          ? `Verifikasi PO ${po.no_po} disetujui dan diteruskan ke Dept Head!`
          : `Pengajuan PO ${po.no_po} ditolak oleh Admin GA.`
      );
    } catch (err) {
      toast.error(err.message || 'Gagal memproses verifikasi Admin GA.');
    } finally {
      setGaSubmitting(false);
    }
  };

  /* ===== ADMIN GA STAGE 2-4: PURCHASING & HANDOVER ===== */
  const handleGAPurchaseStage = async (stage) => {
    if (!po) return;
    setPurchaseSubmitting(true);
    try {
      const payload = {
        id: po.id,
        stage,
        vendor_name: vendorName.trim(),
        actual_total: actualTotal ? Number(actualTotal) : undefined,
        catatan: purchaseNotes.trim()
      };
      if (proofUpload) {
        payload.bukti_base64 = proofUpload.base64;
        payload.bukti_mime = proofUpload.mime;
      }
      const res = await apiPost('po_ga_purchase_update', payload);
      setPurchaseNotes('');
      setProofUpload(null);
      const labelMap = {
        START_PURCHASE: `PO ${po.no_po} masuk tahap Proses Pembelian.`,
        MARK_READY: `Barang PO ${po.no_po} ditandai Siap Diserahkan.`,
        HANDOVER: `Barang PO ${po.no_po} diserahkan ke pemohon (menunggu konfirmasi pemohon).`
      };
      await afterMutation(res.data, labelMap[stage]);
    } catch (err) {
      toast.error(err.message || 'Gagal memperbarui status pembelian.');
    } finally {
      setPurchaseSubmitting(false);
    }
  };

  /* ===== PEMOHON CONFIRMATION / CANCEL ===== */
  const handlePemohonConfirm = async () => {
    if (!po) return;
    setPemohonSubmitting(true);
    try {
      const res = await apiPost('po_pemohon_confirm', {
        id: po.id,
        catatan: confirmNotes.trim()
      });
      await afterMutation(res.data, `Penerimaan barang PO ${po.no_po} dikonfirmasi. PO Selesai!`);
    } catch (err) {
      toast.error(err.message || 'Gagal mengonfirmasi penerimaan.');
    } finally {
      setPemohonSubmitting(false);
    }
  };

  const handlePemohonCancel = async () => {
    if (!po) return;
    setPemohonSubmitting(true);
    try {
      const res = await apiPost('cancel_po', { id: po.id, alasan: 'Dibatalkan oleh pemohon' });
      await afterMutation(res.data, `Pengajuan PO ${po.no_po} dibatalkan.`);
    } catch (err) {
      toast.error(err.message || 'Gagal membatalkan PO.');
    } finally {
      setPemohonSubmitting(false);
    }
  };

  /* ===== BUILD 7-STAGE TIMELINE ===== */
  const buildTimelineSteps = (data) => {
    const gaApproved = data.ga_status === 'Disetujui';
    const gaRejected = data.ga_status === 'Ditolak';
    const dhApproved = data.dh_status === 'Disetujui';
    const dhRejected = data.dh_status === 'Ditolak';
    const canceled = data.status === 'Dibatalkan';

    const purchaseStarted = Boolean(data.purchase_started_at) ||
      ['Proses Pembelian', 'Barang Siap Diserahkan', 'Menunggu Konfirmasi Pemohon', 'Selesai'].includes(data.status);
    const readyDone = Boolean(data.ready_at) ||
      ['Barang Siap Diserahkan', 'Menunggu Konfirmasi Pemohon', 'Selesai'].includes(data.status);
    const handedOver = Boolean(data.handed_over_at) ||
      ['Menunggu Konfirmasi Pemohon', 'Selesai'].includes(data.status);
    const completed = data.status === 'Selesai';

    return [
      {
        num: 1,
        title: 'Pengajuan oleh Pemohon',
        state: canceled ? 'rejected' : 'done',
        statusLabel: canceled ? 'Dibatalkan' : 'Terkirim',
        actor: data.nama_pemohon,
        time: data.created_at,
        notes: data.tujuan_keperluan
      },
      {
        num: 2,
        title: 'Verifikasi Admin GA',
        state: gaRejected ? 'rejected' : gaApproved ? 'done' : canceled ? 'idle' : 'active',
        statusLabel: gaRejected ? 'Ditolak Admin GA' : gaApproved ? 'Disetujui (Stok Kosong)' : canceled ? 'Dibatalkan' : 'Sedang Diverifikasi',
        actor: data.ga_verified_name || 'Admin GA',
        time: data.ga_verified_at,
        notes: data.ga_notes
      },
      {
        num: 3,
        title: 'Approval Dept Head',
        state: dhRejected ? 'rejected' : dhApproved ? 'done' : data.status === 'Menunggu Approval Dept Head' ? 'active' : 'idle',
        statusLabel: dhRejected ? 'Ditolak Dept Head' : dhApproved ? 'Disetujui Dept Head' : data.status === 'Menunggu Approval Dept Head' ? 'Menunggu Approval' : 'Belum Diproses',
        actor: data.dh_approved_name || 'Dept Head',
        time: data.dh_approved_at,
        notes: data.dh_notes
      },
      {
        num: 4,
        title: 'Proses Pembelian oleh Admin GA',
        state: readyDone ? 'done' : data.status === 'Proses Pembelian' ? 'active' : dhApproved && data.status === 'Disetujui Dept Head' ? 'active' : 'idle',
        statusLabel: readyDone ? 'Selesai Dibeli' : data.status === 'Proses Pembelian' ? 'Sedang Dibeli' : dhApproved ? 'Menunggu Pembelian' : 'Belum Diproses',
        actor: data.purchased_name || 'Admin GA',
        time: data.purchase_started_at,
        notes: data.vendor_name ? `Vendor: ${data.vendor_name}${data.purchase_notes ? ` — ${data.purchase_notes}` : ''}` : data.purchase_notes
      },
      {
        num: 5,
        title: 'Barang Diterima Gudang / Siap Diserahkan',
        state: handedOver ? 'done' : data.status === 'Barang Siap Diserahkan' ? 'active' : 'idle',
        statusLabel: handedOver ? 'Sudah Tersedia' : data.status === 'Barang Siap Diserahkan' ? 'Siap Diserahkan' : 'Belum Diproses',
        actor: data.purchased_name || 'Admin GA',
        time: data.ready_at,
        notes: ''
      },
      {
        num: 6,
        title: 'Penyerahan ke Pemohon',
        state: completed ? 'done' : data.status === 'Menunggu Konfirmasi Pemohon' ? 'active' : 'idle',
        statusLabel: completed ? 'Sudah Diserahkan' : data.status === 'Menunggu Konfirmasi Pemohon' ? 'Menunggu Konfirmasi Pemohon' : 'Belum Diserahkan',
        actor: data.handed_over_name || 'Admin GA',
        time: data.handed_over_at,
        notes: data.handover_notes
      },
      {
        num: 7,
        title: 'Konfirmasi Pemohon & PO Selesai',
        state: completed ? 'done' : 'idle',
        statusLabel: completed ? 'PO Selesai' : 'Belum Selesai',
        actor: completed ? data.nama_pemohon : 'Pemohon',
        time: data.confirmed_at,
        notes: data.confirmation_notes
      }
    ];
  };

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title={po ? `Detail Purchase Order — ${po.no_po}` : 'Detail Purchase Order'}
        subtitle={po ? `Status: ${po.status} • PIC Saat Ini: ${po.current_pic}` : 'Memuat detail pengajuan...'}
        size="xl"
      >
        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center gap-3 text-sm text-[var(--color-text-secondary)]">
            <Loader2 className="w-7 h-7 animate-spin text-[var(--color-primary)]" />
            Memuat detail Purchase Order...
          </div>
        ) : error ? (
          <div className="p-4 rounded-xl bg-[var(--color-danger-soft)] text-[var(--color-danger)] text-sm font-semibold">
            {error}
          </div>
        ) : po ? (
          <div className="space-y-5">
            {/* Status Banner + Penanggung Jawab Saat Ini + Tombol Bukti Fisik PO */}
            <div className="p-4 rounded-2xl bg-[var(--color-surface-subtle)] border border-[var(--color-border)] flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`badge ${getPOStatusBadgeClass(po.status)}`}>{po.status}</span>
                <span className="text-xs font-semibold text-[var(--color-text-secondary)]">
                  Penanggung Jawab Saat Ini: <b className="text-[var(--color-text)]">{po.current_pic}</b>
                </span>
              </div>
              <div className="flex items-center gap-3">
                {(po.status === 'Selesai' || po.dh_status === 'Disetujui') && (
                  <button
                    type="button"
                    onClick={() => setPrintOpen(true)}
                    className={po.status === 'Selesai' ? 'btn-success btn-sm' : 'btn-secondary btn-sm'}
                  >
                    <Printer className="w-4 h-4" />
                    {po.status === 'Selesai' ? 'Cetak / PDF Bukti Fisik PO' : 'Cetak Dokumen PO'}
                  </button>
                )}
                <div className="text-right">
                  <div className="text-[11px] text-[var(--color-text-secondary)]">Estimasi Total PO</div>
                  <div className="text-lg font-extrabold text-[var(--color-primary)]">{formatRupiah(po.estimasi_total)}</div>
                </div>
              </div>
            </div>

            {/* BAGIAN 1: INFORMASI PEMOHON */}
            <section className="rounded-2xl border border-[var(--color-border)] overflow-hidden">
              <div className="px-4 py-2.5 bg-[var(--color-table-head)] border-b border-[var(--color-border)] flex items-center gap-2">
                <User className="w-4 h-4 text-[var(--color-primary)]" />
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--color-table-head-text)]">
                  1. Informasi Pemohon
                </h3>
              </div>
              <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                <div>
                  <span className="text-[var(--color-text-secondary)] block">Nama Lengkap</span>
                  <span className="font-bold text-[var(--color-text)] text-sm">{po.nama_pemohon}</span>
                </div>
                <div>
                  <span className="text-[var(--color-text-secondary)] block">NIP</span>
                  <span className="font-bold text-[var(--color-text)]">{po.nip_pemohon || '-'}</span>
                </div>
                <div>
                  <span className="text-[var(--color-text-secondary)] block">Departemen</span>
                  <span className="font-bold text-[var(--color-text)]">{po.nama_departemen}</span>
                </div>
                <div>
                  <span className="text-[var(--color-text-secondary)] block">Jabatan</span>
                  <span className="font-bold text-[var(--color-text)]">{po.jabatan_pemohon || '-'}</span>
                </div>
                <div>
                  <span className="text-[var(--color-text-secondary)] block">Nomor PO</span>
                  <span className="font-bold text-[var(--color-primary)]">{po.no_po}</span>
                </div>
                <div>
                  <span className="text-[var(--color-text-secondary)] block">Tanggal Pengajuan</span>
                  <span className="font-bold text-[var(--color-text)]">{formatDateID(po.tanggal)}</span>
                </div>
                <div className="sm:col-span-2 lg:col-span-3 pt-2 border-t border-[var(--color-border)]">
                  <span className="text-[var(--color-text-secondary)] block">Alasan / Tujuan Permintaan Barang</span>
                  <p className="font-semibold text-[var(--color-text)] mt-0.5 leading-relaxed">{po.tujuan_keperluan}</p>
                </div>
              </div>
            </section>

            {/* BAGIAN 2: INFORMASI BARANG (MULTI-ITEM) */}
            <section className="rounded-2xl border border-[var(--color-border)] overflow-hidden">
              <div className="px-4 py-2.5 bg-[var(--color-table-head)] border-b border-[var(--color-border)] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShoppingBag className="w-4 h-4 text-[var(--color-primary)]" />
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--color-table-head-text)]">
                    2. Informasi Barang ({po.items?.length || 0} Jenis)
                  </h3>
                </div>
                <span className="text-xs font-bold text-[var(--color-primary)]">
                  Total Qty: {formatNumber(po.total_qty)}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr>
                      <th className="px-3 py-2.5">Barang & Spesifikasi</th>
                      <th className="px-3 py-2.5">Kategori</th>
                      <th className="px-3 py-2.5 text-center">Jumlah</th>
                      <th className="px-3 py-2.5 text-right">Est. Harga Satuan</th>
                      <th className="px-3 py-2.5 text-right">Est. Subtotal</th>
                      <th className="px-3 py-2.5 text-center">Lampiran</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(po.items || []).map((it, idx) => (
                      <tr key={it.id}>
                        <td className="px-3 py-2.5">
                          <div className="flex items-start gap-2.5">
                            {it.foto_url && (
                              <a href={it.foto_url} target="_blank" rel="noreferrer" className="shrink-0">
                                <img
                                  src={it.foto_url}
                                  alt={it.nama_barang}
                                  referrerPolicy="no-referrer"
                                  className="w-11 h-11 rounded-lg object-cover border border-[var(--color-border)]"
                                />
                              </a>
                            )}
                            <div className="min-w-0">
                              <div className="font-bold text-[var(--color-text)]">{it.nama_barang}</div>
                              <div className="text-[11px] text-[var(--color-text-secondary)] mt-0.5">
                                {it.spesifikasi || 'Tidak ada spesifikasi tambahan'}
                              </div>
                              {it.catatan && (
                                <div className="text-[11px] text-[var(--color-text-muted)] italic mt-0.5">Catatan: {it.catatan}</div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <span
                            className="badge text-white"
                            style={{ backgroundColor: getCategoryColor(it.warna_kategori, idx) }}
                          >
                            {it.kode_kategori || it.nama_kategori || 'Umum'}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-center font-bold whitespace-nowrap">
                          {formatNumber(it.qty)} {it.satuan}
                        </td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">
                          {it.estimasi_harga_satuan > 0 ? formatRupiah(it.estimasi_harga_satuan) : '-'}
                        </td>
                        <td className="px-3 py-2.5 text-right font-bold whitespace-nowrap">
                          {it.estimasi_subtotal > 0 ? formatRupiah(it.estimasi_subtotal) : '-'}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <div className="flex flex-col items-center gap-1">
                            {it.foto_url && (
                              <a href={it.foto_url} target="_blank" rel="noreferrer" className="text-[var(--color-primary)] font-semibold hover:underline inline-flex items-center gap-1">
                                Foto <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                            {it.link_pendukung && (
                              <a href={it.link_pendukung} target="_blank" rel="noreferrer" className="text-[var(--color-info)] font-semibold hover:underline inline-flex items-center gap-1">
                                Link <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                            {!it.foto_url && !it.link_pendukung && <span className="text-[var(--color-text-muted)]">-</span>}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-[var(--color-surface-subtle)] font-extrabold">
                      <td colSpan={4} className="px-3 py-2.5 text-right text-[var(--color-text)]">
                        ESTIMASI TOTAL HARGA PO
                      </td>
                      <td className="px-3 py-2.5 text-right text-sm text-[var(--color-primary)]">
                        {formatRupiah(po.estimasi_total)}
                      </td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
            </section>

            {/* BAGIAN 3: INFORMASI VERIFIKASI ADMIN GA & APPROVAL DEPT HEAD */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <section className="rounded-2xl border border-[var(--color-border)] overflow-hidden">
                <div className="px-4 py-2.5 bg-[var(--color-table-head)] border-b border-[var(--color-border)] flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[var(--color-primary)]" />
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--color-table-head-text)]">
                      3. Verifikasi Admin GA
                    </h3>
                  </div>
                  <span className={`badge ${getPOSubStatusBadgeClass(po.ga_status)}`}>{po.ga_status}</span>
                </div>
                <div className="p-4 space-y-2 text-xs">
                  <div><span className="text-[var(--color-text-secondary)]">Verifikator Admin GA:</span> <b>{po.ga_verified_name || '-'}</b></div>
                  <div><span className="text-[var(--color-text-secondary)]">Waktu Verifikasi:</span> <b>{po.ga_verified_at ? formatDateTimeID(po.ga_verified_at) : '-'}</b></div>
                  <div>
                    <span className="text-[var(--color-text-secondary)]">Keterangan Stok Gudang:</span>{' '}
                    {po.ga_stock_unavailable_confirmed ? (
                      <span className="font-bold text-[var(--color-success)]">Terkonfirmasi tidak tersedia di stok gudang GA</span>
                    ) : (
                      <span className="text-[var(--color-text-muted)]">Belum dikonfirmasi</span>
                    )}
                  </div>
                  <div><span className="text-[var(--color-text-secondary)]">Catatan Admin GA:</span> <b>{po.ga_notes || '-'}</b></div>
                </div>
              </section>

              <section className="rounded-2xl border border-[var(--color-border)] overflow-hidden">
                <div className="px-4 py-2.5 bg-[var(--color-table-head)] border-b border-[var(--color-border)] flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-[var(--color-warning)]" />
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--color-table-head-text)]">
                      Keputusan Dept Head
                    </h3>
                  </div>
                  <span className={`badge ${getPOSubStatusBadgeClass(po.dh_status)}`}>{po.dh_status}</span>
                </div>
                <div className="p-4 space-y-2 text-xs">
                  <div><span className="text-[var(--color-text-secondary)]">Dept Head:</span> <b>{po.dh_approved_name || '-'}</b></div>
                  <div><span className="text-[var(--color-text-secondary)]">Waktu Keputusan:</span> <b>{po.dh_approved_at ? formatDateTimeID(po.dh_approved_at) : '-'}</b></div>
                  <div>
                    <span className="text-[var(--color-text-secondary)]">
                      {po.dh_status === 'Ditolak' ? 'Alasan Penolakan:' : 'Catatan Approval:'}
                    </span>{' '}
                    <b className={po.dh_status === 'Ditolak' ? 'text-[var(--color-danger)]' : ''}>
                      {po.dh_notes || '-'}
                    </b>
                  </div>
                  {(po.vendor_name || po.actual_total > 0 || po.purchase_proof_url || po.handover_proof_url) && (
                    <div className="pt-2 mt-2 border-t border-[var(--color-border)] space-y-1">
                      {po.vendor_name && <div><span className="text-[var(--color-text-secondary)]">Vendor/Toko:</span> <b>{po.vendor_name}</b></div>}
                      {po.actual_total > 0 && <div><span className="text-[var(--color-text-secondary)]">Realisasi Harga:</span> <b>{formatRupiah(po.actual_total)}</b></div>}
                      <div className="flex flex-wrap gap-3 pt-1">
                        {po.purchase_proof_url && (
                          <a href={po.purchase_proof_url} target="_blank" rel="noreferrer" className="text-[var(--color-primary)] font-bold hover:underline inline-flex items-center gap-1">
                            Bukti Pembelian <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                        {po.handover_proof_url && (
                          <a href={po.handover_proof_url} target="_blank" rel="noreferrer" className="text-[var(--color-success)] font-bold hover:underline inline-flex items-center gap-1">
                            Bukti Penyerahan <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </section>
            </div>

            {/* BAGIAN 4: TIMELINE RIWAYAT PERSETUJUAN */}
            <section className="rounded-2xl border border-[var(--color-border)] overflow-hidden">
              <div className="px-4 py-2.5 bg-[var(--color-table-head)] border-b border-[var(--color-border)] flex items-center gap-2">
                <FileText className="w-4 h-4 text-[var(--color-primary)]" />
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--color-table-head-text)]">
                  4. Riwayat & Timeline Perjalanan PO
                </h3>
              </div>
              <div className="p-4 space-y-3">
                {buildTimelineSteps(po).map((st) => (
                  <div key={st.num} className="flex items-start gap-3">
                    <div
                      className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 mt-0.5 ${
                        st.state === 'done'
                          ? 'bg-[#15803D] text-white'
                          : st.state === 'rejected'
                          ? 'bg-[#B91C1C] text-white'
                          : st.state === 'active'
                          ? 'bg-[#D97706] text-white ring-4 ring-[#FEF3C7] dark:ring-amber-950/60'
                          : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
                      }`}
                    >
                      {st.state === 'done' ? <CheckCircle2 className="w-4 h-4" /> : st.state === 'rejected' ? <XCircle className="w-4 h-4" /> : st.num}
                    </div>
                    <div className="flex-1 min-w-0 pb-3 border-b border-[var(--color-border)] last:border-b-0 last:pb-0">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-xs font-bold text-[var(--color-text)]">{st.title}</div>
                        <span
                          className={`badge text-[10px] ${
                            st.state === 'done'
                              ? 'bg-[var(--color-success-soft)] text-[var(--color-success)]'
                              : st.state === 'rejected'
                              ? 'bg-[var(--color-danger-soft)] text-[var(--color-danger)]'
                              : st.state === 'active'
                              ? 'bg-[var(--color-warning-soft)] text-[var(--color-warning)]'
                              : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                          }`}
                        >
                          {st.statusLabel}
                        </span>
                      </div>
                      <div className="text-[11px] text-[var(--color-text-secondary)] mt-0.5">
                        PIC: <b>{st.actor}</b> {st.time ? `• ${formatDateTimeID(st.time)}` : ''}
                      </div>
                      {st.notes && (
                        <p className="text-[11px] text-[var(--color-text-secondary)] mt-1 bg-[var(--color-surface-subtle)] px-2.5 py-1.5 rounded-lg border border-[var(--color-border)]">
                          {st.notes}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* ==================== PANEL AKSI DEPT HEAD (APPROVAL) ==================== */}
            {isDeptHead && po.can_dept_head_decide && (
              <div className="p-4 rounded-2xl bg-[var(--color-warning-soft)] border border-[#D97706]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-[var(--color-warning)] shrink-0 mt-0.5" />
                  <div>
                    <div className="text-sm font-extrabold text-[var(--color-text)]">Menunggu Keputusan Approval Anda</div>
                    <p className="text-xs text-[var(--color-text-secondary)] mt-0.5">
                      Keputusan yang dikirim bersifat permanen dan tercatat pada Audit Trail sistem.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => { setDhNotes(''); setRejectConfirmOpen(true); }}
                    className="btn-danger"
                  >
                    <XCircle className="w-4 h-4" /> TOLAK PO
                  </button>
                  <button
                    type="button"
                    onClick={() => { setDhNotes(''); setApproveConfirmOpen(true); }}
                    className="btn-success"
                  >
                    <CheckCircle2 className="w-4 h-4" /> SETUJUI PO
                  </button>
                </div>
              </div>
            )}

            {/* ==================== PANEL AKSI ADMIN GA: TAHAP 1 VERIFIKASI ==================== */}
            {isAdminGA && po.status === 'Menunggu Verifikasi Admin GA' && (
              <div className="p-4 rounded-2xl bg-[var(--color-primary-soft)] border border-[var(--color-primary-border)] space-y-3">
                <div className="text-sm font-extrabold text-[var(--color-text)]">
                  Tahap 1 — Verifikasi Admin GA (Cek Ketersediaan Stok Gudang)
                </div>
                <label className="flex items-start gap-2.5 text-xs text-[var(--color-text)] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={gaStockChecked}
                    onChange={(e) => setGaStockChecked(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded accent-[var(--color-primary)]"
                  />
                  <span>
                    <b>Konfirmasi Stok Kosong:</b> Saya telah memeriksa stok gudang GA dan memastikan barang yang diajukan tidak tersedia sehingga perlu dilakukan Purchase Order (PO).
                  </span>
                </label>
                <div>
                  <label className="label">Catatan Verifikasi Admin GA (Wajib diisi jika Menolak)</label>
                  <textarea
                    rows={2}
                    value={gaNotes}
                    onChange={(e) => setGaNotes(e.target.value)}
                    placeholder="Contoh: Stok gudang kosong, direkomendasikan pembelian via supplier..."
                    className="input min-h-[70px]"
                  />
                </div>
                <div className="flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    disabled={gaSubmitting}
                    onClick={() => handleGAVerify('REJECT')}
                    className="btn-danger btn-sm"
                  >
                    {gaSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <XCircle className="w-4 h-4" />}
                    Tolak Pengajuan
                  </button>
                  <button
                    type="button"
                    disabled={gaSubmitting}
                    onClick={() => handleGAVerify('APPROVE')}
                    className="btn-success btn-sm"
                  >
                    {gaSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                    Verifikasi & Teruskan ke Dept Head
                  </button>
                </div>
              </div>
            )}

            {/* ==================== PANEL AKSI ADMIN GA: PEMBELIAN & PENYERAHAN ==================== */}
            {isAdminGA && po.ga_status === 'Disetujui' && po.dh_status === 'Disetujui' &&
              ['Disetujui Dept Head', 'Proses Pembelian', 'Barang Siap Diserahkan'].includes(po.status) && (
              <div className="p-4 rounded-2xl bg-[var(--color-success-soft)]/70 border border-[#15803D]/30 space-y-3">
                <div className="flex items-center gap-2 text-sm font-extrabold text-[var(--color-text)]">
                  <Truck className="w-4 h-4 text-[var(--color-success)]" />
                  Tindak Lanjut Pembelian & Penyerahan (Admin GA)
                </div>

                {(po.status === 'Disetujui Dept Head' || po.status === 'Proses Pembelian') && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="label">Nama Vendor / Toko (Opsional)</label>
                      <input
                        type="text"
                        value={vendorName}
                        onChange={(e) => setVendorName(e.target.value)}
                        placeholder="misal: PT. Mitra Teknik / Tokopedia Official"
                        className="input"
                      />
                    </div>
                    <div>
                      <label className="label">Realisasi Total Harga Pembelian (Rp)</label>
                      <input
                        type="number"
                        min={0}
                        value={actualTotal}
                        onChange={(e) => setActualTotal(e.target.value)}
                        className="input"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="label">
                    {po.status === 'Barang Siap Diserahkan' ? 'Catatan Penyerahan ke Pemohon' : 'Catatan Pembelian / Penerimaan'}
                  </label>
                  <input
                    type="text"
                    value={purchaseNotes}
                    onChange={(e) => setPurchaseNotes(e.target.value)}
                    placeholder="Tambahkan keterangan transaksi atau kondisi barang..."
                    className="input"
                  />
                </div>

                {(po.status === 'Proses Pembelian' || po.status === 'Barang Siap Diserahkan') && (
                  <ImageUploader
                    label={po.status === 'Barang Siap Diserahkan' ? 'Foto Bukti Penyerahan ke Pemohon (Opsional)' : 'Foto Nota / Bukti Pembelian (Opsional)'}
                    value={proofUpload}
                    onChange={setProofUpload}
                  />
                )}

                <div className="flex flex-wrap justify-end gap-2">
                  {po.status === 'Disetujui Dept Head' && (
                    <button
                      type="button"
                      disabled={purchaseSubmitting}
                      onClick={() => handleGAPurchaseStage('START_PURCHASE')}
                      className="btn-primary btn-sm"
                    >
                      {purchaseSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShoppingBag className="w-4 h-4" />}
                      Mulai Proses Pembelian
                    </button>
                  )}
                  {(po.status === 'Proses Pembelian' || po.status === 'Disetujui Dept Head') && (
                    <button
                      type="button"
                      disabled={purchaseSubmitting}
                      onClick={() => handleGAPurchaseStage('MARK_READY')}
                      className="btn-success btn-sm"
                    >
                      {purchaseSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <PackageCheck className="w-4 h-4" />}
                      Tandai Barang Siap Diserahkan
                    </button>
                  )}
                  {po.status === 'Barang Siap Diserahkan' && (
                    <button
                      type="button"
                      disabled={purchaseSubmitting}
                      onClick={() => handleGAPurchaseStage('HANDOVER')}
                      className="btn-success btn-sm"
                    >
                      {purchaseSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Truck className="w-4 h-4" />}
                      Serahkan Barang ke Pemohon
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* ==================== PANEL AKSI PEMOHON: KONFIRMASI PENERIMAAN ==================== */}
            {isOwner && !isDeptHead && po.status === 'Menunggu Konfirmasi Pemohon' && (
              <div className="p-4 rounded-2xl bg-[var(--color-success-soft)] border border-[#15803D]/35 space-y-3">
                <div className="text-sm font-extrabold text-[var(--color-text)]">
                  Konfirmasi Penerimaan Barang PO
                </div>
                <p className="text-xs text-[var(--color-text-secondary)]">
                  Admin GA telah menyerahkan barang PO ini. Silakan periksa barang Anda lalu klik konfirmasi untuk menyelesaikan PO.
                </p>
                <input
                  type="text"
                  value={confirmNotes}
                  onChange={(e) => setConfirmNotes(e.target.value)}
                  placeholder="Catatan penerimaan (opsional, misal: Barang diterima lengkap & sesuai spesifikasi)"
                  className="input"
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={pemohonSubmitting}
                    onClick={handlePemohonConfirm}
                    className="btn-success"
                  >
                    {pemohonSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                    Konfirmasi Barang Diterima (Selesaikan PO)
                  </button>
                </div>
              </div>
            )}

            {/* Banner Bukti Fisik PO Selesai di bagian bawah agar mudah diunduh/dicetak */}
            {po.status === 'Selesai' && (
              <div className="p-4 rounded-2xl bg-[var(--color-success-soft)] border border-[#15803D]/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-[var(--color-success)] shrink-0 mt-0.5" />
                  <div>
                    <div className="text-sm font-extrabold text-[var(--color-text)]">Proses PO Selesai — Bukti Fisik Tersedia</div>
                    <p className="text-xs text-[var(--color-text-secondary)] mt-0.5">
                      Cetak dokumen resmi PT HIM (A4) untuk arsip fisik, simpan PDF, atau unduh file Excel (.xlsx).
                    </p>
                  </div>
                </div>
                <button type="button" onClick={() => setPrintOpen(true)} className="btn-success btn-sm shrink-0">
                  <Printer className="w-4 h-4" /> Buka &amp; Cetak Bukti PO
                </button>
              </div>
            )}

            {isOwner && !isDeptHead && po.status === 'Menunggu Verifikasi Admin GA' && (
              <div className="flex justify-end pt-2 border-t border-[var(--color-border)]">
                <button
                  type="button"
                  disabled={pemohonSubmitting}
                  onClick={handlePemohonCancel}
                  className="btn-ghost btn-sm text-[var(--color-danger)] hover:bg-[var(--color-danger-soft)]"
                >
                  {pemohonSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Ban className="w-4 h-4" />}
                  Batalkan Pengajuan PO
                </button>
              </div>
            )}
          </div>
        ) : null}
      </Modal>

      {/* Modal Konfirmasi SETUJUI PO (Dept Head) */}
      <Modal
        open={approveConfirmOpen}
        onClose={() => !dhSubmitting && setApproveConfirmOpen(false)}
        title="Konfirmasi Persetujuan PO"
        subtitle="Setelah disetujui, Admin GA akan menerima notifikasi untuk memulai proses pembelian."
        size="sm"
      >
        {po && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl bg-[var(--color-success-soft)] border border-[#15803D]/25 text-xs space-y-1">
              <div><span className="text-[var(--color-text-secondary)]">Nomor PO:</span> <b className="text-[var(--color-text)]">{po.no_po}</b></div>
              <div><span className="text-[var(--color-text-secondary)]">Pemohon:</span> <b className="text-[var(--color-text)]">{po.nama_pemohon} ({po.nama_departemen})</b></div>
              <div><span className="text-[var(--color-text-secondary)]">Estimasi Total:</span> <b className="text-[var(--color-success)]">{formatRupiah(po.estimasi_total)}</b></div>
            </div>
            <div>
              <label className="label">Catatan Approval (Opsional)</label>
              <textarea
                rows={3}
                value={dhNotes}
                onChange={(e) => setDhNotes(e.target.value)}
                placeholder="Contoh: Disetujui sesuai kebutuhan operasional, harap pilih vendor resmi."
                className="input min-h-[80px]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--color-border)]">
              <button type="button" onClick={() => setApproveConfirmOpen(false)} disabled={dhSubmitting} className="btn-secondary">
                Batal
              </button>
              <button type="button" onClick={() => handleDeptHeadDecide('APPROVE')} disabled={dhSubmitting} className="btn-success">
                {dhSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                Konfirmasi Persetujuan
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal Konfirmasi TOLAK PO (Dept Head — Alasan WAJIB) */}
      <Modal
        open={rejectConfirmOpen}
        onClose={() => !dhSubmitting && setRejectConfirmOpen(false)}
        title="Konfirmasi Penolakan PO"
        subtitle="PO yang ditolak akan dihentikan permanen dan tidak dapat diproses pembelian."
        size="sm"
      >
        {po && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl bg-[var(--color-danger-soft)] border border-[#B91C1C]/25 text-xs space-y-1">
              <div><span className="text-[var(--color-text-secondary)]">Nomor PO:</span> <b className="text-[var(--color-text)]">{po.no_po}</b></div>
              <div><span className="text-[var(--color-text-secondary)]">Pemohon:</span> <b className="text-[var(--color-text)]">{po.nama_pemohon} ({po.nama_departemen})</b></div>
            </div>
            <div>
              <label className="label">Alasan Penolakan (WAJIB DIISI) *</label>
              <textarea
                rows={3}
                required
                value={dhNotes}
                onChange={(e) => setDhNotes(e.target.value)}
                placeholder="Tuliskan alasan penolakan secara jelas agar dapat dilihat Admin GA dan Pemohon..."
                className="input min-h-[88px]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--color-border)]">
              <button type="button" onClick={() => setRejectConfirmOpen(false)} disabled={dhSubmitting} className="btn-secondary">
                Batal
              </button>
              <button
                type="button"
                onClick={() => handleDeptHeadDecide('REJECT')}
                disabled={dhSubmitting || !dhNotes.trim()}
                className="btn-danger"
              >
                {dhSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                Konfirmasi Penolakan
              </button>
            </div>
          </div>
        )}
      </Modal>
      {/* Modal Cetak / Simpan PDF / Export Excel Bukti Fisik PO */}
      <PODocumentPrintModal po={po} open={printOpen} onClose={() => setPrintOpen(false)} />
    </>
  );
}
