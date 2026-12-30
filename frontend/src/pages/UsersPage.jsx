import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Pencil, KeyRound, UserX, Loader2, Search, LockOpen, Tags, Check } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { apiPost } from '../services/api';
import { formatDateTimeID, getRoleLabel } from '../utils/format';
import { getCategoryColor } from '../utils/theme';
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
  nip: '',
  jabatan: '',
  departemen_id: '',
  no_hp: '',
  status: 'Aktif',
  allowed_category_ids: [],
  allowed_department_ids: [],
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
      const payload = {
        ...form,
        allowed_category_ids: form.role === 'ADMIN_GA' ? (form.allowed_category_ids || []) : [],
        allowed_department_ids: form.role === 'DEPT_HEAD' ? (form.allowed_department_ids || []) : []
      };
      await apiPost(action, payload);
      toast.success(form.id ? 'Data pengguna diperbarui.' : 'Pengguna baru berhasil ditambahkan.');
      setFormOpen(false);
      loadUsers();
    } catch (err) {
      toast.error(err.message || 'Gagal menyimpan pengguna.');
    } finally {
      setSaving(false);
    }
  };

  const toggleCategoryId = (catId) => {
    setForm((prev) => {
      const current = Array.isArray(prev.allowed_category_ids) ? prev.allowed_category_ids : [];
      const exists = current.includes(catId);
      return {
        ...prev,
        allowed_category_ids: exists ? current.filter((id) => id !== catId) : [...current, catId]
      };
    });
  };

  const toggleDepartmentId = (deptId) => {
    setForm((prev) => {
      const current = Array.isArray(prev.allowed_department_ids) ? prev.allowed_department_ids : [];
      const exists = current.includes(deptId);
      return {
        ...prev,
        allowed_department_ids: exists ? current.filter((id) => id !== deptId) : [...current, deptId]
      };
    });
  };

  const activeDepartments = useMemo(
    () => (master.departments || []).filter((d) => d.status === 'Aktif'),
    [master.departments]
  );

  const deptMap = useMemo(() => {
    const map = {};
    (master.departments || []).forEach((d) => { map[d.id] = d.nama_departemen; });
    return map;
  }, [master.departments]);

  const activeCategories = useMemo(
    () => (master.categories || []).filter((c) => c.status === 'Aktif'),
    [master.categories]
  );

  const catMap = useMemo(() => {
    const map = {};
    (master.categories || []).forEach((c, idx) => {
      map[c.id] = { ...c, safeColor: getCategoryColor(c.warna, idx) };
    });
    return map;
  }, [master.categories]);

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
    return users.filter((u) => {
      const catNames = (u.allowed_category_ids || [])
        .map((id) => (catMap[id] ? `${catMap[id].kode_kategori} ${catMap[id].nama_kategori}` : ''))
        .join(' ');
      return `${u.nama_lengkap} ${u.username} ${u.email} ${u.role} ${u.nama_departemen} ${catNames}`.toLowerCase().includes(q);
    });
  }, [users, search, catMap]);

  return (
    <div className="space-y-5">
      {/* Bar Pencarian & Tambah Pengguna (Judul sudah tampil di Header atas) */}
      <div className="card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, username, email, role..."
            className="input pl-10"
          />
        </div>
        <button
          type="button"
          onClick={() => { setForm(EMPTY_USER); setFormOpen(true); }}
          className="btn-primary btn-sm self-start sm:self-auto shrink-0"
        >
          <Plus className="w-4 h-4" /> Tambah Pengguna
        </button>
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
                  <th className="px-4 py-3">Lingkup Kewenangan</th>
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
                        <div className="text-xs text-slate-400">
                          @{u.username} • {u.email}
                          {u.nip ? ` • NIP: ${u.nip}` : ''}
                        </div>
                        {u.jabatan && <div className="text-[11px] text-[var(--color-text-secondary)]">{u.jabatan}</div>}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <span
                          className={`badge ${
                            u.role === 'SUPER_ADMIN'
                              ? 'bg-[#0F2A4A] text-white dark:bg-[#1E3A8A] dark:text-[#E2E8F0]'
                              : u.role === 'ADMIN_GA'
                              ? 'bg-[var(--color-info-soft)] text-[var(--color-info)]'
                              : u.role === 'DEPT_HEAD'
                              ? 'bg-[#FEF3C7] text-[#B45309] dark:bg-amber-950/60 dark:text-amber-300'
                              : 'bg-[var(--color-surface-subtle)] text-[var(--color-text-secondary)] border border-[var(--color-border)]'
                          }`}
                        >
                          {getRoleLabel(u.role)}
                        </span>
                        <div className="text-[var(--color-text-secondary)] mt-1">{u.nama_departemen || '-'}</div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {u.role === 'ADMIN_GA' ? (
                          (u.allowed_category_ids || []).length > 0 ? (
                            <div className="flex flex-wrap gap-1.5 max-w-[240px]">
                              {u.allowed_category_ids.map((cid, cIdx) => {
                                const cat = catMap[cid];
                                const label = cat ? `${cat.kode_kategori}` : cid;
                                const bg = cat ? cat.safeColor : getCategoryColor('', cIdx);
                                return (
                                  <span
                                    key={cid}
                                    title={cat ? cat.nama_kategori : cid}
                                    style={{ backgroundColor: bg }}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold text-white shadow-sm"
                                  >
                                    {label}
                                  </span>
                                );
                              })}
                            </div>
                          ) : (
                            <span className="badge bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
                              Semua Kategori
                            </span>
                          )
                        ) : u.role === 'DEPT_HEAD' ? (
                          (u.allowed_department_ids || []).length > 0 ? (
                            <div className="flex flex-wrap gap-1 max-w-[240px]">
                              {u.allowed_department_ids.map((did) => (
                                <span key={did} className="badge bg-[#FEF3C7] text-[#B45309] dark:bg-amber-950/60 dark:text-amber-300">
                                  {deptMap[did] || did}
                                </span>
                              ))}
                            </div>
                          ) : u.nama_departemen ? (
                            <span className="badge bg-[#FEF3C7] text-[#B45309] dark:bg-amber-950/60 dark:text-amber-300">
                              Dept: {u.nama_departemen}
                            </span>
                          ) : (
                            <span className="badge bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
                              Semua Departemen
                            </span>
                          )
                        ) : u.role === 'SUPER_ADMIN' ? (
                          <span className="text-[11px] font-semibold text-[var(--color-text-secondary)]">Akses Penuh</span>
                        ) : (
                          <span className="text-[11px] text-[var(--color-text-muted)]">-</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span
                          className={`badge ${
                            isLocked
                              ? 'bg-[var(--color-danger-soft)] text-[var(--color-danger)]'
                              : u.status === 'Aktif'
                              ? 'bg-[var(--color-success-soft)] text-[var(--color-success)]'
                              : 'bg-[var(--color-surface-subtle)] text-[var(--color-text-secondary)] border border-[var(--color-border)]'
                          }`}
                        >
                          {isLocked ? 'Terkunci' : u.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-[var(--color-text-secondary)]">
                        {u.last_login ? formatDateTimeID(u.last_login) : 'Belum pernah login'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          {isLocked && (
                            <button type="button" onClick={() => handleUnlock(u)} title="Buka Kunci Akun" className="p-2 rounded-lg text-[var(--color-warning)] hover:bg-[var(--color-warning-soft)]">
                              <LockOpen className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setForm({
                                ...u,
                                password: '',
                                nip: u.nip || '',
                                jabatan: u.jabatan || '',
                                allowed_category_ids: Array.isArray(u.allowed_category_ids) ? u.allowed_category_ids : [],
                                allowed_department_ids: Array.isArray(u.allowed_department_ids) ? u.allowed_department_ids : []
                              });
                              setFormOpen(true);
                            }}
                            title="Edit Pengguna"
                            className="p-2 rounded-lg text-[var(--color-primary)] hover:bg-[var(--color-primary-soft)]"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => { setResetTarget(u); setResetPwd(''); }}
                            title="Reset Password"
                            className="p-2 rounded-lg text-[var(--color-warning)] hover:bg-[var(--color-warning-soft)]"
                          >
                            <KeyRound className="w-4 h-4" />
                          </button>
                          {u.id !== currentUser?.id && u.status === 'Aktif' && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(u)}
                              title="Nonaktifkan Akun"
                              className="p-2 rounded-lg text-[var(--color-danger)] hover:bg-[var(--color-danger-soft)]"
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
                <option value="DEPT_HEAD">Dept Head (Approval PO)</option>
                <option value="ADMIN_GA">Admin GA</option>
                <option value="SUPER_ADMIN">Super Admin</option>
              </select>
            </div>
            <div>
              <label className="label">Departemen Utama</label>
              <select value={form.departemen_id || ''} onChange={(e) => setForm({ ...form, departemen_id: e.target.value })} className="input">
                <option value="">-- Pilih Departemen --</option>
                {(master.departments || []).map((d) => (
                  <option key={d.id} value={d.id}>{d.nama_departemen}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">NIP (Nomor Induk Pegawai)</label>
              <input type="text" value={form.nip || ''} onChange={(e) => setForm({ ...form, nip: e.target.value })} placeholder="misal: HIM-PRD-105" className="input" />
            </div>
            <div>
              <label className="label">Jabatan</label>
              <input type="text" value={form.jabatan || ''} onChange={(e) => setForm({ ...form, jabatan: e.target.value })} placeholder="misal: Supervisor / Dept Head" className="input" />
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

          {/* Pengaturan PIC Kategori Barang khusus untuk role ADMIN_GA */}
          {form.role === 'ADMIN_GA' && (
            <div className="p-4 rounded-2xl bg-[var(--color-primary-soft)] border border-[var(--color-primary-border)] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-[var(--color-primary)] text-[var(--color-primary-fg)] flex items-center justify-center shrink-0">
                    <Tags className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-extrabold text-[var(--color-text)]">
                      Pembagian Kategori Barang (PIC Admin GA)
                    </div>
                    <div className="text-[11px] text-[var(--color-text-secondary)]">
                      Notifikasi permintaan & pengelolaan stok hanya masuk sesuai kategori yang dipilih.
                    </div>
                  </div>
                </div>
                {(form.allowed_category_ids || []).length > 0 && (
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, allowed_category_ids: [] })}
                    className="text-[11px] font-bold text-[var(--color-primary)] hover:underline"
                  >
                    Reset ke Semua Kategori
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {activeCategories.map((cat, idx) => {
                  const checked = (form.allowed_category_ids || []).includes(cat.id);
                  const color = getCategoryColor(cat.warna, idx);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => toggleCategoryId(cat.id)}
                      className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition ${
                        checked
                          ? 'bg-[var(--color-surface)] border-[var(--color-primary)] ring-1 ring-[var(--color-primary)] shadow-sm'
                          : 'bg-[var(--color-surface)]/80 border-[var(--color-border)] hover:border-[var(--color-primary-border)]'
                      }`}
                    >
                      <span
                        className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 border transition ${
                          checked
                            ? 'bg-[var(--color-primary)] border-[var(--color-primary)] text-[var(--color-primary-fg)]'
                            : 'border-[var(--color-border-strong)] bg-[var(--color-surface)]'
                        }`}
                      >
                        {checked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </span>
                      <span
                        className="px-1.5 py-0.5 rounded text-[10px] font-bold text-white shrink-0"
                        style={{ backgroundColor: color }}
                      >
                        {cat.kode_kategori}
                      </span>
                      <span className="text-xs font-semibold text-[var(--color-text)] truncate">
                        {cat.nama_kategori}
                      </span>
                    </button>
                  );
                })}
              </div>

              <p className="text-[11px] text-[var(--color-text-secondary)]">
                {(form.allowed_category_ids || []).length === 0
                  ? 'Mode aktif: Semua Kategori (Admin ini menerima notifikasi dan dapat mengelola seluruh kategori).'
                  : `Dipilih ${(form.allowed_category_ids || []).length} kategori. Jika pemohon mengajukan barang dari beberapa kategori berbeda, sistem otomatis memisahkan permintaan ke masing-masing Admin PIC.`}
              </p>
            </div>
          )}

          {/* Pengaturan Wewenang Departemen khusus untuk role DEPT_HEAD */}
          {form.role === 'DEPT_HEAD' && (
            <div className="p-4 rounded-2xl bg-[var(--color-warning-soft)] border border-[#D97706]/30 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-extrabold text-[var(--color-text)]">
                    Kewenangan Approval Departemen (Dept Head)
                  </div>
                  <div className="text-[11px] text-[var(--color-text-secondary)]">
                    Opsional: pilih beberapa departemen bila Dept Head membawahi lebih dari 1 departemen. Jika kosong, otomatis mengikuti Departemen Utama (atau Semua Departemen jika Departemen Utama kosong).
                  </div>
                </div>
                {(form.allowed_department_ids || []).length > 0 && (
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, allowed_department_ids: [] })}
                    className="text-[11px] font-bold text-[var(--color-warning)] hover:underline"
                  >
                    Reset Pilihan
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {activeDepartments.map((dept) => {
                  const checked = (form.allowed_department_ids || []).includes(dept.id);
                  return (
                    <button
                      key={dept.id}
                      type="button"
                      onClick={() => toggleDepartmentId(dept.id)}
                      className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition ${
                        checked
                          ? 'bg-[var(--color-surface)] border-[#D97706] ring-1 ring-[#D97706] shadow-sm'
                          : 'bg-[var(--color-surface)]/80 border-[var(--color-border)] hover:border-[#D97706]/50'
                      }`}
                    >
                      <span
                        className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 border transition ${
                          checked
                            ? 'bg-[#D97706] border-[#D97706] text-white'
                            : 'border-[var(--color-border-strong)] bg-[var(--color-surface)]'
                        }`}
                      >
                        {checked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </span>
                      <span className="text-xs font-semibold text-[var(--color-text)] truncate">
                        {dept.nama_departemen}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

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
