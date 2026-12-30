import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, Loader2, Send, User } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { apiPost } from '../../services/api';
import { formatRupiah } from '../../utils/format';
import { Modal } from '../ui/Modal';
import { ImageUploader } from '../ui/ImageUploader';

const EMPTY_LINE = () => ({
  nama_barang: '',
  kategori_id: '',
  spesifikasi: '',
  qty: 1,
  satuan: 'Pcs',
  estimasi_harga_satuan: 0,
  link_pendukung: '',
  catatan: '',
  fotoUpload: null
});

function generateClientKey() {
  return `POKEY-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Modal Pengajuan Purchase Order (PO) baru oleh Pemohon (atau Admin GA).
 * - Data pemohon (Nama, NIP, Jabatan, Departemen) otomatis diambil dari profil akun.
 * - Mendukung multi-item barang + estimasi harga + foto opsional + link pendukung.
 * - Mencegah pengajuan ganda dengan client_request_key unik.
 */
export function POCreateModal({ open, onClose, onCreated }) {
  const { user, master, triggerLiveRefreshNow } = useApp();
  const toast = useToast();

  const [tujuan, setTujuan] = useState('');
  const [lines, setLines] = useState([EMPTY_LINE()]);
  const [clientKey, setClientKey] = useState(generateClientKey);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setTujuan('');
      setLines([EMPTY_LINE()]);
      setClientKey(generateClientKey());
      setSubmitting(false);
    }
  }, [open]);

  const activeCategories = useMemo(
    () => (master.categories || []).filter((c) => c.status === 'Aktif'),
    [master.categories]
  );

  const unitNames = useMemo(
    () => (master.units || []).filter((u) => u.status === 'Aktif').map((u) => u.nama_satuan),
    [master.units]
  );

  const estimasiTotal = useMemo(
    () => lines.reduce((sum, l) => sum + (Number(l.qty || 0) * Number(l.estimasi_harga_satuan || 0)), 0),
    [lines]
  );

  const updateLine = (idx, patch) => {
    setLines((prev) => prev.map((l, i) => (i === idx ? { ...l, ...patch } : l)));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    if (!tujuan.trim()) {
      toast.warning('Alasan / tujuan pengajuan PO wajib diisi.');
      return;
    }
    const validLines = lines.filter((l) => l.nama_barang.trim() && Number(l.qty) > 0);
    if (validLines.length === 0) {
      toast.warning('Isi minimal 1 nama barang dengan jumlah > 0.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        tujuan_keperluan: tujuan.trim(),
        client_request_key: clientKey,
        items: validLines.map((l) => ({
          nama_barang: l.nama_barang.trim(),
          kategori_id: l.kategori_id,
          spesifikasi: l.spesifikasi.trim(),
          qty: Number(l.qty),
          satuan: l.satuan || 'Pcs',
          estimasi_harga_satuan: Number(l.estimasi_harga_satuan || 0),
          link_pendukung: l.link_pendukung.trim(),
          catatan: l.catatan.trim(),
          foto_base64: l.fotoUpload?.base64 || '',
          foto_mime: l.fotoUpload?.mime || ''
        }))
      };

      const res = await apiPost('create_po', payload);
      toast.success(`Pengajuan PO ${res.data.no_po} berhasil dikirim untuk verifikasi Admin GA!`);
      if (onCreated) onCreated(res.data);
      onClose();
      triggerLiveRefreshNow();
    } catch (err) {
      toast.error(err.message || 'Gagal mengajukan Purchase Order.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => !submitting && onClose()}
      title="Ajukan Purchase Order (PO) Barang Baru"
      subtitle="Gunakan formulir PO ketika barang yang dibutuhkan tidak tersedia di stok gudang GA."
      size="xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Identitas Pemohon Otomatis dari Profil */}
        <div className="p-4 rounded-2xl bg-[var(--color-primary-soft)] border border-[var(--color-primary-border)]">
          <div className="flex items-center gap-2 text-xs font-extrabold text-[var(--color-primary)] mb-2">
            <User className="w-4 h-4" /> Data Pemohon (Otomatis dari Profil Akun)
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <span className="text-[var(--color-text-secondary)] block">Nama Lengkap</span>
              <span className="font-bold text-[var(--color-text)]">{user?.nama_lengkap || '-'}</span>
            </div>
            <div>
              <span className="text-[var(--color-text-secondary)] block">NIP</span>
              <span className="font-bold text-[var(--color-text)]">{user?.nip || '(Belum diisi di Profil)'}</span>
            </div>
            <div>
              <span className="text-[var(--color-text-secondary)] block">Departemen</span>
              <span className="font-bold text-[var(--color-text)]">{user?.nama_departemen || '-'}</span>
            </div>
            <div>
              <span className="text-[var(--color-text-secondary)] block">Jabatan</span>
              <span className="font-bold text-[var(--color-text)]">{user?.jabatan || '-'}</span>
            </div>
          </div>
        </div>

        <div>
          <label className="label">Alasan / Tujuan Permintaan Pembelian *</label>
          <textarea
            rows={2}
            required
            value={tujuan}
            onChange={(e) => setTujuan(e.target.value)}
            placeholder="Contoh: Kebutuhan penggantian sparepart mesin assembly lini 2 yang tidak tersedia di gudang GA."
            className="input min-h-[72px]"
          />
        </div>

        {/* Multi-Item List */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label className="label mb-0">Daftar Barang yang Diajukan ({lines.length} Barang) *</label>
            <button
              type="button"
              onClick={() => setLines([...lines, EMPTY_LINE()])}
              className="btn-secondary btn-sm"
            >
              <Plus className="w-3.5 h-3.5" /> Tambah Barang
            </button>
          </div>

          {lines.map((line, idx) => (
            <div
              key={idx}
              className="p-4 rounded-2xl bg-[var(--color-surface-subtle)] border border-[var(--color-border)] space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-[var(--color-primary)]">Barang #{idx + 1}</span>
                {lines.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setLines(lines.filter((_, i) => i !== idx))}
                    className="p-1.5 rounded-lg text-[var(--color-danger)] hover:bg-[var(--color-danger-soft)]"
                    aria-label="Hapus baris barang"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-6">
                  <label className="label">Nama Barang *</label>
                  <input
                    type="text"
                    required
                    value={line.nama_barang}
                    onChange={(e) => updateLine(idx, { nama_barang: e.target.value })}
                    placeholder="misal: Impact Wrench Cordless 18V"
                    className="input"
                  />
                </div>
                <div className="sm:col-span-6">
                  <label className="label">Kategori Barang</label>
                  <select
                    value={line.kategori_id}
                    onChange={(e) => updateLine(idx, { kategori_id: e.target.value })}
                    className="input"
                  >
                    <option value="">-- Pilih Kategori --</option>
                    {activeCategories.map((c) => (
                      <option key={c.id} value={c.id}>{c.kode_kategori} - {c.nama_kategori}</option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-12">
                  <label className="label">Spesifikasi Teknis *</label>
                  <input
                    type="text"
                    required
                    value={line.spesifikasi}
                    onChange={(e) => updateLine(idx, { spesifikasi: e.target.value })}
                    placeholder="Merk, tipe, ukuran, daya, warna, kapasitas..."
                    className="input"
                  />
                </div>

                <div className="sm:col-span-3">
                  <label className="label">Jumlah *</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={line.qty}
                    onChange={(e) => updateLine(idx, { qty: e.target.value })}
                    className="input font-bold"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="label">Satuan *</label>
                  <input
                    type="text"
                    list="po-units-list"
                    required
                    value={line.satuan}
                    onChange={(e) => updateLine(idx, { satuan: e.target.value })}
                    className="input"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="label">Est. Harga Satuan (Rp)</label>
                  <input
                    type="number"
                    min={0}
                    value={line.estimasi_harga_satuan}
                    onChange={(e) => updateLine(idx, { estimasi_harga_satuan: e.target.value })}
                    className="input"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="label">Est. Subtotal</label>
                  <div className="input flex items-center font-extrabold text-[var(--color-primary)] bg-[var(--color-surface)]">
                    {formatRupiah(Number(line.qty || 0) * Number(line.estimasi_harga_satuan || 0))}
                  </div>
                </div>

                <div className="sm:col-span-6">
                  <label className="label">Link Referensi / Marketplace (Opsional)</label>
                  <input
                    type="url"
                    value={line.link_pendukung}
                    onChange={(e) => updateLine(idx, { link_pendukung: e.target.value })}
                    placeholder="https://..."
                    className="input"
                  />
                </div>
                <div className="sm:col-span-6">
                  <label className="label">Catatan Item (Opsional)</label>
                  <input
                    type="text"
                    value={line.catatan}
                    onChange={(e) => updateLine(idx, { catatan: e.target.value })}
                    placeholder="Catatan tambahan untuk barang ini..."
                    className="input"
                  />
                </div>

                <div className="sm:col-span-12">
                  <ImageUploader
                    label="Foto Contoh Barang / Lampiran (Opsional)"
                    value={line.fotoUpload}
                    onChange={(val) => updateLine(idx, { fotoUpload: val })}
                  />
                </div>
              </div>
            </div>
          ))}
          <datalist id="po-units-list">
            {unitNames.map((u) => <option key={u} value={u} />)}
          </datalist>
        </div>

        {/* Ringkasan Total & Submit */}
        <div className="p-4 rounded-2xl bg-[var(--color-surface-subtle)] border border-[var(--color-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-xs text-[var(--color-text-secondary)]">Total Estimasi Harga PO</div>
            <div className="text-xl font-extrabold text-[var(--color-primary)]">{formatRupiah(estimasiTotal)}</div>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} disabled={submitting} className="btn-secondary">
              Batal
            </button>
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              Kirim Pengajuan PO
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
