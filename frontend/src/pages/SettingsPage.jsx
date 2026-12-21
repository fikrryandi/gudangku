import React, { useCallback, useEffect, useState } from 'react';
import { Save, Loader2, Settings } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { apiPost } from '../services/api';
import { ImageUploader } from '../components/ui/ImageUploader';
import { ErrorState, SkeletonCard } from '../components/ui/CommonUI';

export function SettingsPage() {
  const { setSettings } = useApp();
  const toast = useToast();

  const [form, setForm] = useState(null);
  const [logoUpload, setLogoUpload] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiPost('get_settings');
      setForm(res.data || {});
    } catch (err) {
      setError(err.message || 'Gagal memuat pengaturan sistem.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form };
      if (logoUpload) {
        payload.logo_base64 = logoUpload.base64;
        payload.logo_mime = logoUpload.mime;
      }
      const res = await apiPost('update_settings', payload);
      setForm(res.data);
      setLogoUpload(null);
      setSettings((prev) => ({
        ...prev,
        nama_perusahaan: res.data.nama_perusahaan,
        logo_url: res.data.logo_url,
        default_stok_minimum: Number(res.data.default_stok_minimum || 5),
        default_theme: res.data.default_theme || 'light',
        form_no_dokumen: res.data.form_no_dokumen ?? form.form_no_dokumen ?? 'HIM-GA-FPB-01',
        form_revisi: res.data.form_revisi ?? form.form_revisi ?? '00',
        form_tanggal: res.data.form_tanggal ?? form.form_tanggal ?? '',
        form_halaman: res.data.form_halaman ?? form.form_halaman ?? '1 dari 1'
      }));
      toast.success('Pengaturan aplikasi berhasil disimpan.');
    } catch (err) {
      toast.error(err.message || 'Gagal menyimpan pengaturan.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <SkeletonCard count={4} />;
  if (error) return <ErrorState message={error} onRetry={loadSettings} />;
  if (!form) return null;

  return (
    <div className="w-full space-y-6">
      <div className="card p-5 flex items-center gap-3.5 border-l-4 border-l-[#0F2A4A] bg-gradient-to-r from-[#E2E8F0]/75 via-[var(--color-surface)] to-[#EFF6FF]/65 dark:from-[#1E293B]/60 dark:via-[#111C2E] dark:to-[#172554]/25">
        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#0F2A4A] to-[#1E40AF] text-white shadow-md shadow-blue-900/25 flex items-center justify-center shrink-0">
          <Settings className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[var(--color-text)] tracking-tight">Pengaturan Sistem</h1>
          <p className="text-sm text-[var(--color-text-secondary)] mt-0.5">
            Konfigurasi identitas perusahaan, nomor dokumen Form A5, batas stok default, dan keamanan sesi.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="card p-6 space-y-5">
        <div>
          <label className="label">Nama Perusahaan / Instansi *</label>
          <input
            type="text"
            required
            value={form.nama_perusahaan || ''}
            onChange={(e) => setForm({ ...form, nama_perusahaan: e.target.value })}
            className="input"
          />
        </div>

        <ImageUploader
          label="Logo Perusahaan (Disimpan ke Google Drive folder 'Logo')"
          currentUrl={form.logo_url || ''}
          value={logoUpload}
          onChange={setLogoUpload}
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800">
          <div>
            <label className="label">Prefix Barang Masuk</label>
            <input
              type="text"
              maxLength={6}
              value={form.prefix_stock_in || 'IN'}
              onChange={(e) => setForm({ ...form, prefix_stock_in: e.target.value.toUpperCase() })}
              className="input uppercase font-bold"
            />
          </div>
          <div>
            <label className="label">Prefix Barang Keluar</label>
            <input
              type="text"
              maxLength={6}
              value={form.prefix_stock_out || 'OUT'}
              onChange={(e) => setForm({ ...form, prefix_stock_out: e.target.value.toUpperCase() })}
              className="input uppercase font-bold"
            />
          </div>
          <div>
            <label className="label">Prefix Permintaan</label>
            <input
              type="text"
              maxLength={6}
              value={form.prefix_request || 'REQ'}
              onChange={(e) => setForm({ ...form, prefix_request: e.target.value.toUpperCase() })}
              className="input uppercase font-bold"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="label">Stok Minimum Default</label>
            <input
              type="number"
              min={0}
              value={form.default_stok_minimum || 5}
              onChange={(e) => setForm({ ...form, default_stok_minimum: e.target.value })}
              className="input"
            />
          </div>
          <div>
            <label className="label">Masa Berlaku Sesi (Jam)</label>
            <input
              type="number"
              min={1}
              max={168}
              value={form.session_hours || 8}
              onChange={(e) => setForm({ ...form, session_hours: e.target.value })}
              className="input"
            />
          </div>
          <div>
            <label className="label">Tema Default</label>
            <select
              value={form.default_theme || 'light'}
              onChange={(e) => setForm({ ...form, default_theme: e.target.value })}
              className="input"
            >
              <option value="light">Mode Terang (Light)</option>
              <option value="dark">Mode Gelap (Dark)</option>
            </select>
          </div>
        </div>

        {/* Pengaturan Kop & Nomor Dokumen ISO Form Tanda Terima (A5) */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Pengaturan Dokumen Form Tanda Terima / Permintaan Barang (A5)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Nilai di bawah ini otomatis muncul di pojok kanan atas kop Form Tanda Terima saat dicetak oleh semua role.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="label">No. Dokumen</label>
              <input
                type="text"
                value={form.form_no_dokumen ?? 'HIM-GA-FPB-01'}
                onChange={(e) => setForm({ ...form, form_no_dokumen: e.target.value })}
                placeholder="Contoh: HIM-GA-FPB-01"
                className="input font-semibold"
              />
            </div>
            <div>
              <label className="label">Revisi</label>
              <input
                type="text"
                value={form.form_revisi ?? '00'}
                onChange={(e) => setForm({ ...form, form_revisi: e.target.value })}
                placeholder="Contoh: 00 atau 01"
                className="input"
              />
            </div>
            <div>
              <label className="label">Tanggal Dokumen</label>
              <input
                type="text"
                value={form.form_tanggal ?? ''}
                onChange={(e) => setForm({ ...form, form_tanggal: e.target.value })}
                placeholder="Kosong = tgl request (mis. 01-01-2026)"
                className="input"
              />
            </div>
            <div>
              <label className="label">Halaman</label>
              <input
                type="text"
                value={form.form_halaman ?? '1 dari 1'}
                onChange={(e) => setForm({ ...form, form_halaman: e.target.value })}
                placeholder="Contoh: 1 dari 1"
                className="input"
              />
            </div>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div>
            <div className="text-sm font-bold text-slate-900 dark:text-white">Notifikasi Email Otomatis (MailApp)</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Kirim email ke pemohon saat status permintaan disetujui atau ditolak (kuota Google: 100 email/hari akun gratis).
            </div>
          </div>
          <input
            type="checkbox"
            checked={String(form.enable_email_notification) === 'true'}
            onChange={(e) => setForm({ ...form, enable_email_notification: e.target.checked ? 'true' : 'false' })}
            className="w-5 h-5 rounded accent-[var(--color-primary)] shrink-0"
          />
        </div>

        <div className="flex justify-end pt-2">
          <button type="submit" disabled={saving} className="btn-primary">
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Simpan Pengaturan
          </button>
        </div>
      </form>
    </div>
  );
}
