import React, { useState } from 'react';
import { Plus, Pencil, Trash2, Loader2, Database } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { apiPost } from '../services/api';
import { Modal } from '../components/ui/Modal';
import { ConfirmModal } from '../components/ui/ConfirmModal';

export function MasterDataPage() {
  const { user, master, refreshMaster } = useApp();
  const toast = useToast();
  const isSuper = user?.role === 'SUPER_ADMIN';

  const [tab, setTab] = useState('units'); // units | suppliers | locations | departments
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const tabs = [
    { id: 'units', label: 'Satuan', count: master.units?.length || 0, canEdit: true },
    { id: 'suppliers', label: 'Supplier', count: master.suppliers?.length || 0, canEdit: true },
    { id: 'locations', label: 'Lokasi / Rak', count: master.locations?.length || 0, canEdit: isSuper },
    { id: 'departments', label: 'Departemen', count: master.departments?.length || 0, canEdit: isSuper }
  ];

  const currentTabObj = tabs.find((t) => t.id === tab);
  const currentList = master[tab] || [];

  const openCreate = () => {
    setForm({ status: 'Aktif' });
    setModalOpen(true);
  };

  const openEdit = (item) => {
    setForm({ ...item });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    const actionMap = {
      units: 'save_unit',
      suppliers: 'save_supplier',
      locations: 'save_location',
      departments: 'save_department'
    };
    try {
      await apiPost(actionMap[tab], form);
      toast.success('Data master berhasil disimpan.');
      setModalOpen(false);
      await refreshMaster();
    } catch (err) {
      toast.error(err.message || 'Gagal menyimpan data.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    const actionMap = {
      units: 'delete_unit',
      suppliers: 'delete_supplier',
      locations: 'delete_location',
      departments: 'delete_department'
    };
    try {
      await apiPost(actionMap[tab], { id: deleteTarget.id });
      toast.success('Data master berhasil dihapus/dinonaktifkan.');
      setDeleteTarget(null);
      await refreshMaster();
    } catch (err) {
      toast.error(err.message || 'Gagal memproses penghapusan.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-l-4 border-l-[#0F766E] bg-gradient-to-r from-[#CCFBF1]/70 via-[var(--color-surface)] to-[#DCFCE7]/50 dark:from-[#134E4A]/45 dark:via-[#111C2E] dark:to-[#064E3B]/25">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#0F766E] to-[#14B8A6] text-white shadow-md shadow-teal-600/20 flex items-center justify-center shrink-0">
            <Database className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[var(--color-text)] tracking-tight">Master Data</h1>
            <p className="text-sm text-[var(--color-text-secondary)] mt-0.5">
              Kelola data referensi Satuan, Supplier, Lokasi/Rak, dan Departemen.
            </p>
          </div>
        </div>
        {currentTabObj?.canEdit && (
          <button type="button" onClick={openCreate} className="btn-primary self-start sm:self-auto shrink-0">
            <Plus className="w-4 h-4" /> Tambah {currentTabObj.label}
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition min-h-[40px] border ${
              tab === t.id
                ? 'bg-[var(--color-primary)] text-[var(--color-primary-fg)] border-[var(--color-primary)]'
                : 'bg-[var(--color-surface)] text-[var(--color-text-secondary)] border-[var(--color-border)] hover:border-[var(--color-primary)]'
            }`}
          >
            {t.label} ({t.count})
          </button>
        ))}
      </div>

      {!currentTabObj?.canEdit && (
        <div className="p-3.5 rounded-xl bg-[var(--color-info-soft)] border border-[var(--color-info)]/30 text-xs text-[var(--color-info)]">
          Mode baca-saja: Hanya <b>Super Admin</b> yang dapat mengubah data {currentTabObj?.label}.
        </div>
      )}

      {/* List Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 dark:bg-slate-800/90 border-b border-slate-200 dark:border-slate-700 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Nama</th>
                {tab === 'locations' && <th className="px-4 py-3">Keterangan</th>}
                {tab === 'suppliers' && (
                  <>
                    <th className="px-4 py-3">Kontak & Telepon</th>
                    <th className="px-4 py-3">Alamat</th>
                  </>
                )}
                <th className="px-4 py-3 text-center">Status</th>
                {currentTabObj?.canEdit && <th className="px-4 py-3 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {currentList.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-slate-400">
                    <Database className="w-8 h-8 mx-auto mb-2 opacity-40" />
                    Belum ada data {currentTabObj?.label}.
                  </td>
                </tr>
              ) : (
                currentList.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-bold text-slate-900 dark:text-white">
                      {row.nama_satuan || row.nama_supplier || row.nama_lokasi || row.nama_departemen}
                      <div className="text-[11px] font-normal text-slate-400">{row.id}</div>
                    </td>
                    {tab === 'locations' && <td className="px-4 py-3 text-xs text-slate-500">{row.keterangan || '-'}</td>}
                    {tab === 'suppliers' && (
                      <>
                        <td className="px-4 py-3 text-xs">
                          <div className="font-semibold">{row.kontak || '-'}</div>
                          <div className="text-slate-400">{row.telepon || '-'}</div>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500 max-w-xs">{row.alamat || '-'}</td>
                      </>
                    )}
                    <td className="px-4 py-3 text-center">
                      <span
                        className={`badge ${
                          row.status === 'Aktif'
                            ? 'bg-[var(--color-success-soft)] text-[var(--color-success)]'
                            : 'bg-[var(--color-surface-subtle)] text-[var(--color-text-secondary)] border border-[var(--color-border)]'
                        }`}
                      >
                        {row.status || 'Aktif'}
                      </span>
                    </td>
                    {currentTabObj?.canEdit && (
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex gap-1">
                          <button type="button" onClick={() => openEdit(row)} className="p-2 rounded-lg text-[var(--color-primary)] hover:bg-[var(--color-primary-soft)]">
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button type="button" onClick={() => setDeleteTarget(row)} className="p-2 rounded-lg text-[var(--color-danger)] hover:bg-[var(--color-danger-soft)]">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Form Master */}
      <Modal
        open={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        title={`${form.id ? 'Edit' : 'Tambah'} ${currentTabObj?.label}`}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {tab === 'units' && (
            <div>
              <label className="label">Nama Satuan *</label>
              <input type="text" required value={form.nama_satuan || ''} onChange={(e) => setForm({ ...form, nama_satuan: e.target.value })} placeholder="misal: Pcs, Box, Rim, Pack" className="input" />
            </div>
          )}

          {tab === 'locations' && (
            <>
              <div>
                <label className="label">Nama Lokasi / Rak *</label>
                <input type="text" required value={form.nama_lokasi || ''} onChange={(e) => setForm({ ...form, nama_lokasi: e.target.value })} placeholder="misal: Gudang Utama - Rak A3" className="input" />
              </div>
              <div>
                <label className="label">Keterangan</label>
                <input type="text" value={form.keterangan || ''} onChange={(e) => setForm({ ...form, keterangan: e.target.value })} className="input" />
              </div>
            </>
          )}

          {tab === 'departments' && (
            <div>
              <label className="label">Nama Departemen *</label>
              <input type="text" required value={form.nama_departemen || ''} onChange={(e) => setForm({ ...form, nama_departemen: e.target.value })} placeholder="misal: Marketing & Sales" className="input" />
            </div>
          )}

          {tab === 'suppliers' && (
            <>
              <div>
                <label className="label">Nama Supplier *</label>
                <input type="text" required value={form.nama_supplier || ''} onChange={(e) => setForm({ ...form, nama_supplier: e.target.value })} className="input" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="label">Nama Kontak / PIC</label>
                  <input type="text" value={form.kontak || ''} onChange={(e) => setForm({ ...form, kontak: e.target.value })} className="input" />
                </div>
                <div>
                  <label className="label">Telepon / WA</label>
                  <input type="text" value={form.telepon || ''} onChange={(e) => setForm({ ...form, telepon: e.target.value })} className="input" />
                </div>
              </div>
              <div>
                <label className="label">Alamat</label>
                <textarea rows={2} value={form.alamat || ''} onChange={(e) => setForm({ ...form, alamat: e.target.value })} className="input min-h-[70px]" />
              </div>
              <div>
                <label className="label">Keterangan</label>
                <input type="text" value={form.keterangan || ''} onChange={(e) => setForm({ ...form, keterangan: e.target.value })} className="input" />
              </div>
            </>
          )}

          {form.id && (
            <div>
              <label className="label">Status</label>
              <select value={form.status || 'Aktif'} onChange={(e) => setForm({ ...form, status: e.target.value })} className="input">
                <option value="Aktif">Aktif</option>
                <option value="Nonaktif">Nonaktif</option>
              </select>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button type="button" onClick={() => setModalOpen(false)} disabled={saving} className="btn-secondary">Batal</button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              Simpan
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title={`Hapus / Nonaktifkan ${currentTabObj?.label}?`}
        description="Jika data master sudah pernah dipakai pada barang atau transaksi, sistem otomatis melakukan soft-delete (status Nonaktif)."
      />
    </div>
  );
}
