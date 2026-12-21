import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Lock, User, Loader2, ShieldCheck, Package, BarChart3, CheckCircle2, AlertTriangle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { apiGet, apiPost, isApiConfigured } from '../services/api';

export function LoginPage() {
  const { login, settings, setSettings } = useApp();
  const toast = useToast();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const apiReady = isApiConfigured();

  useEffect(() => {
    if (!apiReady) return;
    apiGet('public_branding')
      .then((res) => {
        if (res.data) setSettings((prev) => ({ ...prev, ...res.data }));
      })
      .catch(() => {});
  }, [apiReady, setSettings]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!username.trim() || !password) {
      setError('Username/email dan password wajib diisi.');
      return;
    }
    setLoading(true);
    try {
      const loggedUser = await login(username.trim(), password, remember);
      toast.success(`Selamat datang, ${loggedUser.nama_lengkap}!`);
    } catch (err) {
      setError(err.message || 'Gagal login. Periksa kembali kredensial Anda.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-[var(--color-bg)]">
      {/* Left Professional Navy Panel */}
      <div className="hidden lg:flex lg:col-span-6 xl:col-span-7 relative overflow-hidden bg-[#0F2A4A] text-white p-12 flex-col justify-between">
        <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-[#2563EB]/25 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-32 -left-24 w-96 h-96 rounded-full bg-[#0EA5E9]/15 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex items-center gap-3.5">
          {settings?.logo_url ? (
            <img
              src={settings.logo_url}
              alt="Logo"
              referrerPolicy="no-referrer"
              className="w-11 h-11 rounded-xl object-contain bg-white p-1 shadow-sm"
            />
          ) : (
            <div className="w-11 h-11 rounded-xl bg-[#2563EB] flex items-center justify-center font-extrabold text-lg shadow-sm">
              GA
            </div>
          )}
          <div>
            <div className="text-base font-extrabold tracking-tight">Sistem Inventory Gudang GA</div>
            <div className="text-xs text-[#CBD5E1]">{settings?.nama_perusahaan || 'General Affairs Management'}</div>
          </div>
        </div>

        <div className="relative z-10 max-w-xl space-y-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 text-xs font-semibold text-blue-100">
            <ShieldCheck className="w-4 h-4 text-[#4ADE80]" />
            Terintegrasi Google Sheets & Google Drive
          </div>
          <h1 className="text-4xl xl:text-5xl font-extrabold leading-tight tracking-tight">
            Kelola Stok Gudang GA Lebih Cepat, Akurat & Transparan.
          </h1>
          <p className="text-[#CBD5E1] text-base leading-relaxed">
            Pantau stok real-time, proses permintaan barang karyawan dengan approval terstruktur, catat barang masuk & keluar,
            hingga laporan kartu stok & tanda terima A5 dalam satu sistem terpadu.
          </p>

          <div className="grid grid-cols-3 gap-4 pt-2">
            {[
              { icon: Package, title: 'Multi-Kategori', desc: 'ATK, APD, Kebersihan & kustom' },
              { icon: CheckCircle2, title: 'Anti Race-Condition', desc: 'LockService stok aman' },
              { icon: BarChart3, title: 'Laporan Instan', desc: 'Export Excel, CSV & PDF' }
            ].map((feat) => {
              const Icon = feat.icon;
              return (
                <div key={feat.title} className="p-4 rounded-xl bg-white/[0.06] border border-white/10">
                  <Icon className="w-5 h-5 text-[#60A5FA] mb-2" />
                  <div className="text-xs font-bold text-white">{feat.title}</div>
                  <div className="text-[11px] text-[#94A3B8] mt-0.5">{feat.desc}</div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="relative z-10 text-xs text-[#94A3B8]">
          © {new Date().getFullYear()} {settings?.nama_perusahaan || 'General Affairs'}. Seluruh aktivitas tercatat pada Audit Log.
        </div>
      </div>

      {/* Right Login Form */}
      <div className="lg:col-span-6 xl:col-span-5 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          <div className="lg:hidden flex items-center gap-3 justify-center mb-2">
            {settings?.logo_url ? (
              <img src={settings.logo_url} alt="Logo" className="w-11 h-11 rounded-xl object-contain bg-white border border-[var(--color-border)] p-1" />
            ) : (
              <div className="w-11 h-11 rounded-xl bg-[#0F2A4A] text-white font-extrabold flex items-center justify-center">
                GA
              </div>
            )}
            <div>
              <div className="text-base font-extrabold text-[var(--color-text)]">Inventory Gudang GA</div>
              <div className="text-xs text-[var(--color-text-secondary)]">{settings?.nama_perusahaan || 'General Affairs'}</div>
            </div>
          </div>

          <div className="card overflow-hidden shadow-elevated">
            <div className="h-1 w-full bg-[var(--color-primary)]" />
            <div className="p-6 sm:p-8">
              <div className="mb-6">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--color-primary-soft)] text-[var(--color-primary)] text-[11px] font-bold mb-2">
                  <ShieldCheck className="w-3.5 h-3.5" /> Portal Akses Gudang
                </span>
                <h2 className="text-2xl font-extrabold text-[var(--color-text)] tracking-tight">Masuk ke Akun</h2>
                <p className="text-sm text-[var(--color-text-secondary)] mt-1">
                  Gunakan username atau email perusahaan Anda untuk melanjutkan.
                </p>
              </div>

              {!apiReady && (
                <div className="mb-5 p-3.5 rounded-xl bg-[var(--color-warning-soft)] border border-amber-500/30 flex items-start gap-2.5 text-xs text-[var(--color-warning)]">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold">VITE_API_URL belum diatur.</span> Salin URL Web App Apps Script (<code>/exec</code>) ke
                    file <code>frontend/src/config.js</code> atau Environment Variable di Vercel lalu rebuild.
                  </div>
                </div>
              )}

              {error && (
                <div className="mb-5 p-3.5 rounded-xl bg-[var(--color-danger-soft)] border border-red-600/25 text-xs font-medium text-[var(--color-danger)]">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label htmlFor="login-user" className="label">Username atau Email</label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[var(--color-text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="login-user"
                      type="text"
                      autoComplete="username"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="misal: superadmin atau nama@perusahaan.co.id"
                      className="input pl-10"
                      disabled={loading}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="login-pass" className="label">Password</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[var(--color-text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="login-pass"
                      type={showPwd ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Masukkan password Anda"
                      className="input pl-10 pr-11"
                      disabled={loading}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPwd((v) => !v)}
                      aria-label={showPwd ? 'Sembunyikan password' : 'Lihat password'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-lg text-[var(--color-text-muted)] hover:text-[var(--color-primary)]"
                    >
                      {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <label className="inline-flex items-center gap-2 text-xs text-[var(--color-text-secondary)] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={remember}
                      onChange={(e) => setRemember(e.target.checked)}
                      className="w-4 h-4 rounded border-[var(--color-border-strong)] accent-[#2563EB]"
                    />
                    Ingat sesi saya
                  </label>
                  <span className="text-xs text-[var(--color-text-muted)]">Lupa password? Hubungi Super Admin</span>
                </div>

                <button type="submit" disabled={loading || !apiReady} className="btn-primary w-full mt-2">
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" /> Memverifikasi...
                    </>
                  ) : (
                    'Masuk Sekarang'
                  )}
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Layar wajib ganti password pada login pertama.
 */
export function ForceChangePasswordScreen() {
  const { user, setUser, logout } = useApp();
  const toast = useToast();

  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      setError('Password baru minimal 8 karakter dan wajib mengandung huruf serta angka.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Konfirmasi password baru tidak cocok.');
      return;
    }

    setLoading(true);
    try {
      await apiPost('change_password', {
        old_password: oldPassword,
        new_password: newPassword
      });
      setUser({ ...user, must_change_password: false });
      toast.success('Password berhasil diperbarui! Selamat menggunakan sistem.');
    } catch (err) {
      setError(err.message || 'Gagal mengganti password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[var(--color-bg)]">
      <div className="card max-w-md w-full overflow-hidden shadow-elevated">
        <div className="h-1 w-full bg-[var(--color-warning)]" />
        <div className="p-6 sm:p-8">
          <div className="w-12 h-12 rounded-xl bg-[var(--color-warning-soft)] text-[var(--color-warning)] flex items-center justify-center mb-4">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-extrabold text-[var(--color-text)]">Wajib Ganti Password</h2>
          <p className="text-sm text-[var(--color-text-secondary)] mt-1">
            Demi keamanan akun <span className="font-bold text-[var(--color-primary)]">{user?.username}</span>,
            Anda harus mengganti password default sebelum mengakses dashboard.
          </p>

          {error && (
            <div className="mt-4 p-3 rounded-xl bg-[var(--color-danger-soft)] border border-red-600/25 text-xs text-[var(--color-danger)]">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4 mt-5">
            <div>
              <label className="label">Password Lama / Sementara</label>
              <input type="password" value={oldPassword} onChange={(e) => setOldPassword(e.target.value)} className="input" required />
            </div>
            <div>
              <label className="label">Password Baru (min. 8 karakter, huruf & angka)</label>
              <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="input" required />
            </div>
            <div>
              <label className="label">Konfirmasi Password Baru</label>
              <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="input" required />
            </div>
            <div className="flex gap-2.5 pt-2">
              <button type="button" onClick={logout} className="btn-secondary flex-1">Keluar</button>
              <button type="submit" disabled={loading} className="btn-primary flex-1">
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                Simpan Password
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
