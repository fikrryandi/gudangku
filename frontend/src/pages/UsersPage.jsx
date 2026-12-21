import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Pencil, KeyRound, UserX, Loader2, Search, LockOpen, Users } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { apiPost } from '../services/api';
import { formatDateTimeID, getRoleLabel } from '../utils/format';
import { Modal } from '../components/ui/Modal';
import { ConfirmModal } from '../components/ui/ConfirmModal';
import { ErrorState, SkeletonTable } from '../components/ui/CommonUI';

const EMPTY_USER = {
  id: '',
  nama_lengkap: '',
  username: '',
  email: '',
  password: '',
  role: 'PEMOHON',
  departemen_id: '',
  no_hp: '',
  status: 'Aktif',
  must_change_password: true
};

export function UsersPage() {
  const { user: currentUser, master } = useApp();
  const toast = useToast();

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_USER);
  const [saving, setSaving] = useState(false);

  const [resetTarget, setResetTarget] = useState(null);
  const [resetPwd, setResetPwd] = useState('');
  const [resetting, setResetting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiPost('list_users');
      setUsers(res.data || []);
    } catch (err) {
      setError(err.message || 'Gagal memuat daftar pengguna.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const action = form.id ? 'update_user' : 'create_user';
      await apiPost(action, form);
      toast.success(form.id ? 'Data pengguna diperbarui.' : 'Pengguna baru berhasil ditambahkan.');
      setFormOpen(false);
      loadUsers();
    } catch (err) {
      toast.error(err.message || 'Gagal menyimpan pengguna.');
    } finally {
      setSaving(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!resetTarget) return;
    setResetting(true);
    try {
      await apiPost('reset_user_password', { id: resetTarget.id, new_password: resetPwd });
      toast.success(`Password "${resetTarget.username}" berhasil direset. Pengguna wajib mengganti password saat login.`);
      setResetTarget(null);
      setResetPwd('');
      loadUsers();
    } catch (err) {
      toast.error(err.message || 'Gagal reset password.');
    } finally {
      setResetting(false);
    }
  };

  const handleUnlock = async (u) => {
    try {
      await apiPost('update_user', { ...u, unlock_account: true });
      toast.success(`Kunci akun "${u.username}" berhasil dibuka.`);
      loadUsers();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDeactivate = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiPost('delete_user', { id: deleteTarget.id });
      toast.success(`Akun "${deleteTarget.username}" dinonaktifkan.`);
      setDeleteTarget(null);
      loadUsers();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) =>
      `${u.nama_lengkap} ${u.username} ${u.email} ${u.role} ${u.nama_departemen}`.toLowerCase().includes(q)
    );
  }, [users, search]);

  return (
    <div className="space-y-5">
      <div className="card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-white via-fuchsia-50/55 to-pink-50/50 dark:from-slate-900 dark:via-slate-900 dark:to-fuchsia-950/25">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-fuchsia-500 via-purple-500 to-pink-500 text-white flex items-center justify-center shadow-md shadow-fuchsia-500/25 shrink-0">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">Manajemen Pengguna</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Kelola akun Super Admin, Admin GA, dan Pemohon, atur role, reset password, serta pantau last login.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => { setForm(EMPTY_USER); setFormOpen(true); }}
          className="btn-primary self-start sm:self-auto shrink-0"
        >
          <Plus className="w-4 h-4" /> Tambah Pengguna
        </button>
      </div>

      <div className="card p-4">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, username, email, role..."
            className="input pl-10"
          />
        </div>
      </div>

      {loading ? (
        <SkeletonTable rows={5} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadUsers} />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/90 border-b border-slate-200 dark:border-slate-700 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Pengguna</th>
                  <th className="px-4 py-3">Role & Departemen</th>
                  <th className="px-4 py-3 text-center">Status</th>
                  <th className="px-4 py-3">Login Terakhir</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((u) => {
                  const isLocked = u.locked_until && new Date(u.locked_until).getTime() > Date.now();
                  return (
                    <tr key={u.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900 dark:text-white">{u.nama_lengkap}</div>
                        <div className="text-xs text-slate-400">@{u.username} • {u.email}</div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <span
                          className={`badge ${
                            u.role === 'SUPER_ADMIN'
                              ? 'bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300'
                              : u.role === 'ADMIN_GA'
                              ? 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300'
                              : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {getRoleLabel(u.role)}
                        </span>
                        <div className="text-slate-500 mt-1">{u.nama_departemen || '-'}</div>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span
                          className={`badge ${
                            isLocked
                              ? 'bg-rose-100 text-rose-700'
                              : u.status === 'Aktif'
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {isLocked ? 'Terkunci' : u.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {u.last_login ? formatDateTimeID(u.last_login) : 'Belum pernah login'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          {isLocked && (
                            <button type="button" onClick={() => handleUnlock(u)} title="Buka Kunci Akun" className="p-2 rounded-lg text-amber-600 hover:bg-amber-50">
                              <LockOpen className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => { setForm({ ...u, password: '' }); setFormOpen(true); }}
                            title="Edit Pengguna"
                            className="p-2 rounded-lg text-brand-600 hover:bg-brand-50 dark:hover:bg-brand-950/50"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => { setResetTarget(u); setResetPwd(''); }}
                            title="Reset Password"
                            className="p-2 rounded-lg text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/50"
                          >
                            <KeyRound className="w-4 h-4" />
                          </button>
                          {u.id !== currentUser?.id && u.status === 'Aktif' && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(u)}
                              title="Nonaktifkan Akun"
                              className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                            >
                              <UserX className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Tambah / Edit User */}
      <Modal
        open={formOpen}
        onClose={() => !saving && setFormOpen(false)}
        title={form.id ? `Edit Pengguna (@${form.username})` : 'Tambah Pengguna Baru'}
        size="md"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="label">Nama Lengkap *</label>
              <input type="text" required value={form.nama_lengkap} onChange={(e) => setForm({ ...form, nama_lengkap: e.target.value })} className="input" />
            </div>
            <div>
              <label className="label">Username *</label>
              <input
                type="text"
                required
                disabled={Boolean(form.id)}
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value.toLowerCase().replace(/\s/g, '') })}
                className="input disabled:opacity-60"
              />
            </div>
            <div>
              <label className="label">Email *</label>
              <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="input" />
            </div>
            {!form.id && (
              <div className="sm:col-span-2">
                <label className="label">Password Awal (min. 8 karakter, huruf & angka) *</label>
                <input type="password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="input" />
              </div>
            )}
            <div>
              <label className="label">Role *</label>
              <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="input">
                <option value="PEMOHON">Pemohon (Karyawan)</option>
                <option value="ADMIN_GA">Admin GA</option>
                <option value="SUPER_ADMIN">Super Admin</option>
              </select>
            </div>
            <div>
              <label className="label">Departemen</label>
              <select value={form.departemen_id || ''} onChange={(e) => setForm({ ...form, departemen_id: e.target.value })} className="input">
                <option value="">-- Pilih Departemen --</option>
                {(master.departments || []).map((d) => (
                  <option key={d.id} value={d.id}>{d.nama_departemen}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">No. HP / WhatsApp</label>
              <input type="text" value={form.no_hp || ''} onChange={(e) => setForm({ ...form, no_hp: e.target.value })} className="input" />
            </div>
            <div>
              <label className="label">Status Akun</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="input">
                <option value="Aktif">Aktif</option>
                <option value="Nonaktif">Nonaktif</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button type="button" onClick={() => setFormOpen(false)} disabled={saving} className="btn-secondary">Batal</button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              Simpan Pengguna
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Reset Password */}
      <Modal
        open={Boolean(resetTarget)}
        onClose={() => !resetting && setResetTarget(null)}
        title={`Reset Password (@${resetTarget?.username || ''})`}
        subtitle="Pengguna akan diminta mengganti password setelah login dengan password sementara ini."
        size="sm"
      >
        <form onSubmit={handleResetPassword} className="space-y-4">
          <div>
            <label className="label">Password Baru Sementara *</label>
            <input
              type="text"
              required
              minLength={8}
              value={resetPwd}
              onChange={(e) => setResetPwd(e.target.value)}
              placeholder="Contoh: ResetGA2026!"
              className="input"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setResetTarget(null)} className="btn-secondary">Batal</button>
            <button type="submit" disabled={resetting} className="btn-primary">
              {resetting && <Loader2 className="w-4 h-4 animate-spin" />}
              Reset Password
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeactivate}
        loading={deleting}
        title="Nonaktifkan Akun Pengguna?"
        description={`Pengguna "${deleteTarget?.nama_lengkap}" tidak akan bisa login lagi sampai diaktifkan kembali.`}
        confirmText="Ya, Nonaktifkan"
      />
    </div>
  );
}
