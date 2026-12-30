import React, { useState } from 'react';
import { Save, Lock, Loader2, UserCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { apiPost } from '../services/api';
import { getRoleLabel } from '../utils/format';
import { ImageUploader } from '../components/ui/ImageUploader';

export function ProfilePage() {
  const { user, setUser } = useApp();
  const toast = useToast();

  const [nama, setNama] = useState(user?.nama_lengkap || '');
  const [nip, setNip] = useState(user?.nip || '');
  const [jabatan, setJabatan] = useState(user?.jabatan || '');
  const [noHp, setNoHp] = useState(user?.no_hp || '');
  const [photoUpload, setPhotoUpload] = useState(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const payload = { nama_lengkap: nama.trim(), nip: nip.trim(), jabatan: jabatan.trim(), no_hp: noHp.trim() };
      if (photoUpload) {
        payload.foto_base64 = photoUpload.base64;
        payload.foto_mime = photoUpload.mime;
      }
      const res = await apiPost('update_profile', payload);
      setUser(res.data);
      setPhotoUpload(null);
      toast.success('Profil Anda berhasil diperbarui.');
    } catch (err) {
      toast.error(err.message || 'Gagal memperbarui profil.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast.warning('Konfirmasi password baru tidak cocok.');
      return;
    }
    setSavingPwd(true);
    try {
      await apiPost('change_password', { old_password: oldPassword, new_password: newPassword });
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast.success('Password Anda berhasil diubah.');
    } catch (err) {
      toast.error(err.message || 'Gagal mengganti password.');
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <div className="w-full space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleSaveProfile} className="card p-6 lg:col-span-7 space-y-4">
          <div className="flex items-center gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Informasi Akun</h2>
              <p className="text-xs text-slate-400">@{user?.username} • {user?.email} • {getRoleLabel(user?.role)}</p>
            </div>
          </div>

          <div>
            <label className="label">Nama Lengkap *</label>
            <input type="text" required value={nama} onChange={(e) => setNama(e.target.value)} className="input" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label">NIP (Nomor Induk Pegawai)</label>
              <input type="text" value={nip} onChange={(e) => setNip(e.target.value)} placeholder="misal: HIM-PRD-105" className="input" />
            </div>
            <div>
              <label className="label">Jabatan</label>
              <input type="text" value={jabatan} onChange={(e) => setJabatan(e.target.value)} placeholder="misal: Staff / Supervisor" className="input" />
            </div>
          </div>
          <div>
            <label className="label">No. HP / WhatsApp</label>
            <input type="text" value={noHp} onChange={(e) => setNoHp(e.target.value)} className="input" />
          </div>
          <div>
            <label className="label">Departemen</label>
            <input type="text" disabled value={user?.nama_departemen || '-'} className="input disabled:opacity-60" />
          </div>

          <ImageUploader
            label="Foto Profil"
            currentUrl={user?.foto_url || ''}
            value={photoUpload}
            onChange={setPhotoUpload}
          />

          <div className="flex justify-end pt-2">
            <button type="submit" disabled={savingProfile} className="btn-primary">
              {savingProfile ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Simpan Profil
            </button>
          </div>
        </form>

        <form onSubmit={handleChangePassword} className="card p-6 lg:col-span-5 space-y-4 self-start">
          <div className="flex items-center gap-2 pb-3 border-b border-[var(--color-border)]">
            <Lock className="w-4 h-4 text-[var(--color-primary)]" />
            <h2 className="text-base font-bold text-[var(--color-text)]">Ganti Password</h2>
          </div>

          <div>
            <label className="label">Password Lama *</label>
            <input type="password" required value={oldPassword} onChange={(e) => setOldPassword(e.target.value)} className="input" />
          </div>
          <div>
            <label className="label">Password Baru (min. 8 karakter, huruf & angka) *</label>
            <input type="password" required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="input" />
          </div>
          <div>
            <label className="label">Konfirmasi Password Baru *</label>
            <input type="password" required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="input" />
          </div>

          <button type="submit" disabled={savingPwd} className="btn-secondary w-full">
            {savingPwd && <Loader2 className="w-4 h-4 animate-spin" />}
            Perbarui Password
          </button>
        </form>
      </div>
    </div>
  );
}
