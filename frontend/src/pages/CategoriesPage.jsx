import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Loader2, Tags, Package } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { apiPost } from '../services/api';
import { CATEGORY_ICONS, CategoryIcon } from '../components/ui/CategoryIcon';
import { Modal } from '../components/ui/Modal';
import { ConfirmModal } from '../components/ui/ConfirmModal';
import { EmptyState, ErrorState, SkeletonCard } from '../components/ui/CommonUI';

const COLOR_PRESETS = [
  '#2563EB', '#4F46E5', '#7C3AED', '#059669', '#0D9488',
  '#D97706', '#EA580C', '#DC2626', '#DB2777', '#475569'
];

const EMPTY_FORM = {
  id: '',
  nama_kategori: '',
  kode_kategori: '',
  deskripsi: '',
  ikon: 'Package',
  warna: '#2563EB',
  status: 'Aktif'
};

export function CategoriesPage() {
  const { refreshMaster } = useApp();
  const toast = useToast();

  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiPost('list_categories');
      setList(res.data || []);
    } catch (err) {
      setError(err.message || 'Gagal memuat kategori.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = () => {
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (cat) => {
    setForm({
      id: cat.id,
      nama_kategori: cat.nama_kategori,
      kode_kategori: cat.kode_kategori,
      deskripsi: cat.deskripsi || '',
      ikon: cat.ikon || 'Package',
      warna: cat.warna || '#2563EB',
      status: cat.status || 'Aktif'
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiPost('save_category', form);
      toast.success(form.id ? 'Kategori berhasil diperbarui.' : 'Kategori baru berhasil ditambahkan.');
      setModalOpen(false);
      await Promise.all([loadData(), refreshMaster()]);
    } catch (err) {
      toast.error(err.message || 'Gagal menyimpan kategori.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await apiPost('delete_category', { id: deleteTarget.id });
      toast.success(res.message || 'Kategori diperbarui.');
      setDeleteTarget(null);
      await Promise.all([loadData(), refreshMaster()]);
    } catch (err) {
      toast.error(err.message || 'Gagal menghapus kategori.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-white via-violet-50/50 to-pink-50/45 dark:from-slate-900 dark:via-slate-900 dark:to-violet-950/25">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-violet-500 via-purple-500 to-fuchsia-500 text-white flex items-center justify-center shadow-md shadow-purple-500/25 shrink-0">
            <Tags className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">Manajemen Kategori Barang</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Tambah atau sesuaikan kategori secara dinamis. Kategori baru langsung muncul di filter, katalog, dan laporan.
            </p>
          </div>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary self-start sm:self-auto shrink-0">
          <Plus className="w-4 h-4" /> Tambah Kategori
        </button>
      </div>

      {loading ? (
        <SkeletonCard count={6} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : list.length === 0 ? (
        <EmptyState
          icon={Tags}
          title="Belum ada kategori"
          description="Buat kategori pertama Anda (misalnya ATK, APD, Kebersihan)."
          action={
            <button type="button" onClick={openCreate} className="btn-primary">
              <Plus className="w-4 h-4" /> Tambah Kategori
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {list.map((cat) => (
            <div key={cat.id} className="card p-5 flex flex-col justify-between gap-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3.5 min-w-0">
                  <div
                    className="w-12 h-12 rounded-2xl flex items-center justify-center text-white shadow-xs shrink-0"
                    style={{ backgroundColor: cat.warna || '#2563EB' }}
                  >
                    <CategoryIcon name={cat.ikon} className="w-6 h-6" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-extrabold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                        {cat.kode_kategori}
                      </span>
                      <span
                        className={`badge ${
                          cat.status === 'Aktif'
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {cat.status}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white mt-1 truncate">
                      {cat.nama_kategori}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                      {cat.deskripsi || 'Tidak ada deskripsi'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                  <Package className="w-4 h-4 text-slate-400" />
                  {cat.jumlah_barang || 0} barang aktif
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(cat)}
                    aria-label="Edit kategori"
                    className="btn-ghost btn-sm"
                  >
                    <Pencil className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(cat)}
                    aria-label="Hapus atau nonaktifkan kategori"
                    className="btn-ghost btn-sm text-rose-600 hover:text-rose-700"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Form Kategori */}
      <Modal
        open={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        title={form.id ? 'Edit Kategori' : 'Tambah Kategori Baru'}
        subtitle="Kode singkat digunakan sebagai awalan otomatis kode barang (misal: ATK-0001)."
      >
        <form id="cat-form" onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="label">Nama Kategori *</label>
              <input
                type="text"
                required
                value={form.nama_kategori}
                onChange={(e) => setForm({ ...form, nama_kategori: e.target.value })}
                placeholder="misal: Perlengkapan Medis / P3K"
                className="input"
              />
            </div>
            <div>
              <label className="label">Kode Singkat (2-6 huruf) *</label>
              <input
                type="text"
                required
                maxLength={6}
                value={form.kode_kategori}
                onChange={(e) => setForm({ ...form, kode_kategori: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '') })}
                placeholder="P3K"
                className="input uppercase font-bold"
              />
            </div>
          </div>

          <div>
            <label className="label">Deskripsi</label>
            <textarea
              rows={2}
              value={form.deskripsi}
              onChange={(e) => setForm({ ...form, deskripsi: e.target.value })}
              placeholder="Penjelasan singkat jenis barang dalam kategori ini..."
              className="input min-h-[76px]"
            />
          </div>

          <div>
            <label className="label">Warna Label</label>
            <div className="flex flex-wrap gap-2">
              {COLOR_PRESETS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setForm({ ...form, warna: hex })}
                  aria-label={`Pilih warna ${hex}`}
                  className={`w-8 h-8 rounded-full transition transform ${
                    form.warna === hex ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white scale-110' : 'opacity-80 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>

          <div>
            <label className="label">Pilih Ikon</label>
            <div className="grid grid-cols-8 gap-2">
              {Object.keys(CATEGORY_ICONS).map((iconName) => (
                <button
                  key={iconName}
                  type="button"
                  onClick={() => setForm({ ...form, ikon: iconName })}
                  title={iconName}
                  className={`p-2.5 rounded-xl border flex items-center justify-center transition ${
                    form.ikon === iconName
                      ? 'border-brand-600 bg-brand-50 dark:bg-brand-950/60 text-brand-600 dark:text-brand-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <CategoryIcon name={iconName} className="w-4 h-4" />
                </button>
              ))}
            </div>
          </div>

          {form.id && (
            <div>
              <label className="label">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="input"
              >
                <option value="Aktif">Aktif</option>
                <option value="Nonaktif">Nonaktif</option>
              </select>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button type="button" onClick={() => setModalOpen(false)} disabled={saving} className="btn-secondary">
              Batal
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              Simpan Kategori
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Hapus / Nonaktifkan Kategori?"
        description={`Kategori "${deleteTarget?.nama_kategori}" akan dinonaktifkan (soft delete) jika sudah dipakai oleh barang, atau dihapus permanen jika masih kosong.`}
        confirmText="Ya, Proses"
      />
    </div>
  );
}
