import React, { useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard, Package, Tags, ArrowDownToLine, ArrowUpFromLine,
  ClipboardCheck, ClipboardList, FileBarChart2, Database, Users,
  Settings, ShieldAlert, ShoppingCart, ShoppingBag, Bell, Sun, Moon,
  Menu, X, LogOut, UserCircle, CheckCheck, Plus, CalendarClock
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { apiPost } from '../../services/api';
import { formatDateTimeID, getRoleLabel } from '../../utils/format';

/**
 * Metadata estetis untuk setiap halaman: nama menu, subjudul singkat, ikon, dan gradien warna.
 */
const PAGE_META = {
  dashboard: {
    title: 'Dashboard',
    subtitle: 'Ringkasan & Analitik Gudang',
    icon: LayoutDashboard,
    gradient: 'from-indigo-500 to-violet-600',
    iconColor: 'text-indigo-500 dark:text-indigo-400'
  },
  catalog: {
    title: 'Katalog Barang',
    subtitle: 'Pilih Barang & Keranjang Permintaan',
    icon: ShoppingBag,
    gradient: 'from-fuchsia-500 to-pink-600',
    iconColor: 'text-fuchsia-500 dark:text-fuchsia-400'
  },
  requests: {
    title: 'Permintaan Barang',
    subtitle: 'Pengajuan, Persetujuan & Serah Terima',
    icon: ClipboardList,
    gradient: 'from-amber-500 to-orange-600',
    iconColor: 'text-amber-500 dark:text-amber-400'
  },
  items: {
    title: 'Data Barang',
    subtitle: 'Inventaris, Stok & Label QR',
    icon: Package,
    gradient: 'from-sky-500 to-blue-600',
    iconColor: 'text-sky-500 dark:text-sky-400'
  },
  categories: {
    title: 'Kategori Barang',
    subtitle: 'Kelola Pengelompokan Dinamis',
    icon: Tags,
    gradient: 'from-violet-500 to-purple-600',
    iconColor: 'text-violet-500 dark:text-violet-400'
  },
  stock_in: {
    title: 'Barang Masuk',
    subtitle: 'Penerimaan & Restock Gudang',
    icon: ArrowDownToLine,
    gradient: 'from-emerald-500 to-teal-600',
    iconColor: 'text-emerald-500 dark:text-emerald-400'
  },
  stock_out: {
    title: 'Barang Keluar',
    subtitle: 'Distribusi & Pengeluaran Stok',
    icon: ArrowUpFromLine,
    gradient: 'from-rose-500 to-pink-600',
    iconColor: 'text-rose-500 dark:text-rose-400'
  },
  opname: {
    title: 'Stock Opname',
    subtitle: 'Penyesuaian Stok Fisik vs Sistem',
    icon: ClipboardCheck,
    gradient: 'from-cyan-500 to-teal-600',
    iconColor: 'text-cyan-500 dark:text-cyan-400'
  },
  reports: {
    title: 'Laporan & Kartu Stok',
    subtitle: 'Analisis & Export Excel / PDF',
    icon: FileBarChart2,
    gradient: 'from-blue-500 to-indigo-600',
    iconColor: 'text-blue-500 dark:text-blue-400'
  },
  master: {
    title: 'Master Data',
    subtitle: 'Satuan, Supplier, Lokasi & Departemen',
    icon: Database,
    gradient: 'from-teal-500 to-emerald-600',
    iconColor: 'text-teal-500 dark:text-teal-400'
  },
  users: {
    title: 'Manajemen Pengguna',
    subtitle: 'Akun, Role & Akses Sistem',
    icon: Users,
    gradient: 'from-purple-500 to-fuchsia-600',
    iconColor: 'text-purple-500 dark:text-purple-400'
  },
  settings: {
    title: 'Pengaturan Sistem',
    subtitle: 'Identitas Perusahaan & Preferensi',
    icon: Settings,
    gradient: 'from-slate-600 to-indigo-600',
    iconColor: 'text-slate-500 dark:text-slate-400'
  },
  audit: {
    title: 'Audit Log',
    subtitle: 'Rekam Jejak Aktivitas & Keamanan',
    icon: ShieldAlert,
    gradient: 'from-red-500 to-rose-600',
    iconColor: 'text-rose-500 dark:text-rose-400'
  },
  profile: {
    title: 'Profil Saya',
    subtitle: 'Informasi Akun & Kata Sandi',
    icon: UserCircle,
    gradient: 'from-indigo-500 to-sky-600',
    iconColor: 'text-indigo-500 dark:text-indigo-400'
  }
};

/**
 * Widget Tanggal & Jam Realtime (Locale Indonesia, update tiap detik).
 */
function RealtimeClock() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const tanggal = now.toLocaleDateString('id-ID', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });

  const waktu = now.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  });

  return (
    <div className="hidden lg:flex items-center gap-2 px-3.5 py-2 rounded-xl bg-gradient-to-r from-indigo-50/90 via-violet-50/80 to-sky-50/90 dark:from-indigo-950/60 dark:via-violet-950/50 dark:to-sky-950/50 border border-indigo-200/70 dark:border-indigo-800/60 shadow-xs">
      <CalendarClock className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
      <div className="flex items-center gap-2 text-xs whitespace-nowrap">
        <span className="font-semibold text-slate-600 dark:text-slate-300">{tanggal}</span>
        <span className="w-1 h-1 rounded-full bg-indigo-400" />
        <span className="font-extrabold tabular-nums text-indigo-700 dark:text-indigo-300 tracking-wide">
          {waktu} <span className="text-[10px] font-bold opacity-75">WIB</span>
        </span>
      </div>
    </div>
  );
}

export function AppLayout({ children }) {
  const {
    user,
    settings,
    logout,
    theme,
    toggleTheme,
    activePage,
    navigate,
    notifications,
    unreadCount,
    refreshNotifications,
    cartCount
  } = useApp();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const isSuper = user?.role === 'SUPER_ADMIN';
  const isPemohon = user?.role === 'PEMOHON';

  const currentPage = PAGE_META[activePage] || PAGE_META.dashboard;
  const ActivePageIcon = currentPage.icon;

  // Judul dinamis khusus Pemohon untuk halaman requests
  const headerTitle = activePage === 'requests' && isPemohon ? 'Permintaan Saya' : currentPage.title;

  const navGroups = useMemo(() => {
    if (isPemohon) {
      return [
        {
          label: 'Menu Utama',
          items: [
            { id: 'dashboard', label: 'Dashboard' },
            { id: 'catalog', label: 'Katalog Barang', badge: cartCount > 0 ? cartCount : null },
            { id: 'requests', label: 'Permintaan Saya' }
          ]
        },
        {
          label: 'Akun',
          items: [{ id: 'profile', label: 'Profil Saya' }]
        }
      ];
    }

    const groups = [
      {
        label: 'Utama',
        items: [
          { id: 'dashboard', label: 'Dashboard' },
          { id: 'requests', label: 'Permintaan Barang' },
          { id: 'catalog', label: 'Katalog & Buat Minta', badge: cartCount > 0 ? cartCount : null }
        ]
      },
      {
        label: 'Gudang & Stok',
        items: [
          { id: 'items', label: 'Data Barang' },
          { id: 'categories', label: 'Kategori Barang' },
          { id: 'stock_in', label: 'Barang Masuk' },
          { id: 'stock_out', label: 'Barang Keluar' },
          { id: 'opname', label: 'Stock Opname' }
        ]
      },
      {
        label: 'Analitik & Master',
        items: [
          { id: 'reports', label: 'Laporan & Kartu Stok' },
          { id: 'master', label: 'Master Data' }
        ]
      }
    ];

    if (isSuper) {
      groups.push({
        label: 'Administrasi',
        items: [
          { id: 'users', label: 'Manajemen Pengguna' },
          { id: 'settings', label: 'Pengaturan Sistem' },
          { id: 'audit', label: 'Audit Log' }
        ]
      });
    }

    groups.push({
      label: 'Akun',
      items: [{ id: 'profile', label: 'Profil Saya' }]
    });

    return groups;
  }, [isPemohon, isSuper, cartCount]);

  const mobileBottomNav = useMemo(() => {
    if (isPemohon) {
      return [
        { id: 'dashboard', label: 'Beranda', icon: LayoutDashboard },
        { id: 'catalog', label: 'Katalog', icon: ShoppingBag, badge: cartCount },
        { id: 'requests', label: 'Permintaan', icon: ClipboardList },
        { id: 'profile', label: 'Profil', icon: UserCircle }
      ];
    }
    return [
      { id: 'dashboard', label: 'Beranda', icon: LayoutDashboard },
      { id: 'items', label: 'Barang', icon: Package },
      { id: 'requests', label: 'Permintaan', icon: ClipboardList },
      { id: 'stock_in', label: 'Masuk', icon: ArrowDownToLine },
      { id: 'reports', label: 'Laporan', icon: FileBarChart2 }
    ];
  }, [isPemohon, cartCount]);

  const handleNavClick = (pageId) => {
    navigate(pageId);
    setMobileMenuOpen(false);
  };

  // Tombol garis tiga di header: di mobile buka drawer, di desktop hide/unhide sidebar
  const handleToggleSidebar = () => {
    if (window.innerWidth < 768) {
      setMobileMenuOpen((v) => !v);
    } else {
      setCollapsed((c) => !c);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await apiPost('mark_notification_read', { mark_all: true });
      refreshNotifications();
    } catch {
      // Abaikan
    }
  };

  const renderSidebarNav = (isDrawer = false) => (
    <div className="flex flex-col h-full bg-gradient-to-b from-white via-indigo-50/35 to-violet-50/40 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950/50">
      {/* Brand Header (tanpa tombol panah hide/unhide — dipindah ke header garis tiga) */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-indigo-100/80 dark:border-slate-800/90 shrink-0">
        <button
          type="button"
          onClick={() => handleNavClick('dashboard')}
          className="flex items-center gap-3 min-w-0 text-left"
        >
          {settings?.logo_url ? (
            <img
              src={settings.logo_url}
              alt="Logo"
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-2xl object-contain bg-white border border-indigo-200 p-0.5 shadow-sm shrink-0"
            />
          ) : (
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 text-white font-extrabold flex items-center justify-center shadow-md shadow-indigo-500/30 shrink-0">
              GA
            </div>
          )}
          <div className="min-w-0">
            <div className="text-sm font-extrabold bg-gradient-to-r from-indigo-700 via-violet-700 to-fuchsia-600 dark:from-indigo-300 dark:via-violet-300 dark:to-pink-300 bg-clip-text text-transparent truncate leading-tight">
              Inventory GA
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {settings?.nama_perusahaan || 'Gudang General Affairs'}
            </div>
          </div>
        </button>

        {isDrawer && (
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Tutup menu"
            className="p-2 rounded-xl text-slate-500 hover:bg-indigo-100/60 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Menu Navigasi">
        {navGroups.map((group) => (
          <div key={group.label}>
            <div className="px-3 mb-2 text-[10px] font-extrabold uppercase tracking-widest text-indigo-400 dark:text-indigo-400/70">
              {group.label}
            </div>
            <div className="space-y-1">
              {group.items.map((item) => {
                const meta = PAGE_META[item.id] || PAGE_META.dashboard;
                const Icon = meta.icon;
                const isActive = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all duration-150 min-h-[44px] ${
                      isActive
                        ? `bg-gradient-to-r ${meta.gradient} text-white shadow-md shadow-indigo-500/20 scale-[1.01]`
                        : 'text-slate-600 dark:text-slate-300 hover:bg-white/90 dark:hover:bg-slate-800/80 hover:shadow-xs'
                    }`}
                  >
                    <span
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-white dark:bg-slate-800/90 border border-slate-200/70 dark:border-slate-700/70'
                      }`}
                    >
                      <Icon className={`w-4 h-4 ${isActive ? 'text-white' : meta.iconColor}`} />
                    </span>
                    <span className="truncate flex-1 text-left">{item.label}</span>
                    {item.badge ? (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
                          isActive
                            ? 'bg-white/25 text-white'
                            : 'bg-gradient-to-r from-fuchsia-500 to-pink-500 text-white shadow-xs'
                        }`}
                      >
                        {item.badge}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* User Footer */}
      <div className="p-3 border-t border-indigo-100/80 dark:border-slate-800/90 shrink-0">
        <div className="flex items-center gap-2.5 p-2.5 rounded-2xl bg-gradient-to-r from-indigo-50/90 via-white to-violet-50/80 dark:from-slate-800/90 dark:to-indigo-950/60 border border-indigo-200/60 dark:border-indigo-800/50 shadow-xs">
          {user?.foto_url ? (
            <img
              src={user.foto_url}
              alt={user.nama_lengkap}
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-full object-cover shrink-0 ring-2 ring-indigo-400/50"
            />
          ) : (
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-indigo-500 to-fuchsia-600 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-xs">
              {(user?.nama_lengkap || 'U').substring(0, 2).toUpperCase()}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-slate-900 dark:text-white truncate">{user?.nama_lengkap}</div>
            <div className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 truncate">
              {getRoleLabel(user?.role)}
            </div>
          </div>
          <button
            type="button"
            onClick={logout}
            title="Keluar"
            aria-label="Keluar dari aplikasi"
            className="p-2 rounded-xl text-rose-500 hover:text-white hover:bg-rose-500 transition"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex">
      {/* Desktop & Tablet Sidebar (bisa di-hide/unhide penuh lewat ikon garis tiga di header) */}
      <aside
        className={`hidden md:flex flex-col fixed inset-y-0 left-0 z-30 w-64 border-r border-indigo-100/90 dark:border-slate-800/90 shadow-soft transition-transform duration-300 ease-in-out no-print ${
          collapsed ? '-translate-x-full' : 'translate-x-0'
        }`}
      >
        {renderSidebarNav(false)}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 md:hidden flex bg-slate-950/60 backdrop-blur-xs no-print"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileMenuOpen(false);
          }}
        >
          <div className="w-72 max-w-[85vw] h-full shadow-elevated overflow-hidden">
            {renderSidebarNav(true)}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-300 ease-in-out ${
          collapsed ? 'md:pl-0' : 'md:pl-64'
        }`}
      >
        {/* Topbar Estetik: Garis Tiga + Nama Menu Aktif | Tanggal & Waktu Realtime + Aksi */}
        <header className="sticky top-0 z-20 h-16 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-b border-indigo-100/90 dark:border-slate-800/90 px-4 lg:px-6 flex items-center justify-between gap-3 no-print shadow-xs">
          {/* Kiri: Ikon Garis Tiga (Hide/Unhide Sidebar) + Nama Menu Aktif */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={handleToggleSidebar}
              aria-label="Sembunyikan atau tampilkan sidebar"
              title={collapsed ? 'Tampilkan Sidebar' : 'Sembunyikan Sidebar'}
              className="p-2.5 -ml-1 rounded-xl text-indigo-600 dark:text-indigo-400 bg-indigo-50/80 dark:bg-indigo-950/50 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 border border-indigo-200/60 dark:border-indigo-800/60 min-w-[44px] min-h-[44px] flex items-center justify-center transition active:scale-95 shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`hidden sm:flex w-9 h-9 rounded-xl bg-gradient-to-br ${currentPage.gradient} text-white items-center justify-center shadow-sm shrink-0`}
              >
                <ActivePageIcon className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white truncate leading-tight">
                  {headerTitle}
                </h2>
                <p className="hidden sm:block text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {currentPage.subtitle}
                </p>
              </div>
            </div>
          </div>

          {/* Kanan: Tanggal & Jam Realtime + Keranjang + Tema + Notifikasi + Profil */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <RealtimeClock />

            {/* Cart button */}
            <button
              type="button"
              onClick={() => navigate('catalog', { openCart: true })}
              aria-label="Keranjang permintaan"
              className="relative p-2.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-fuchsia-50 dark:hover:bg-fuchsia-950/40 hover:text-fuchsia-600 dark:hover:text-fuchsia-400 min-w-[44px] min-h-[44px] flex items-center justify-center transition"
            >
              <ShoppingCart className="w-5 h-5" />
              {cartCount > 0 && (
                <span className="absolute top-1.5 right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-gradient-to-r from-fuchsia-600 to-pink-600 text-white text-[10px] font-extrabold flex items-center justify-center shadow-xs">
                  {cartCount}
                </span>
              )}
            </button>

            {/* Theme toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
              className="p-2.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 hover:text-amber-600 min-w-[44px] min-h-[44px] flex items-center justify-center transition"
            >
              {theme === 'dark' ? <Sun className="w-5 h-5 text-amber-400" /> : <Moon className="w-5 h-5 text-indigo-600" />}
            </button>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  if (!notifOpen) refreshNotifications();
                }}
                aria-label="Notifikasi"
                className="relative p-2.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-600 min-w-[44px] min-h-[44px] flex items-center justify-center transition"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-gradient-to-r from-rose-600 to-pink-600 text-white text-[10px] font-extrabold flex items-center justify-center shadow-xs">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setNotifOpen(false)} />
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 max-w-[calc(100vw-2rem)] z-40 card shadow-elevated overflow-hidden">
                    <div className="px-4 py-3 bg-gradient-to-r from-indigo-600 to-violet-600 text-white flex items-center justify-between">
                      <span className="text-sm font-bold">
                        Notifikasi {unreadCount > 0 ? `(${unreadCount})` : ''}
                      </span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={handleMarkAllRead}
                          className="text-xs font-semibold text-indigo-100 hover:text-white flex items-center gap-1"
                        >
                          <CheckCheck className="w-3.5 h-3.5" /> Tandai dibaca
                        </button>
                      )}
                    </div>
                    <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                      {notifications.length === 0 ? (
                        <div className="py-8 text-center text-xs text-slate-400">Belum ada notifikasi.</div>
                      ) : (
                        notifications.map((n) => (
                          <div
                            key={n.id}
                            className={`px-4 py-3 text-xs ${
                              n.is_read ? 'opacity-70' : 'bg-indigo-50/60 dark:bg-indigo-950/35'
                            }`}
                          >
                            <div className="font-bold text-slate-900 dark:text-white">{n.judul}</div>
                            <p className="text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">{n.pesan}</p>
                            <div className="text-[10px] text-slate-400 mt-1">{formatDateTimeID(n.created_at)}</div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Profile pill */}
            <button
              type="button"
              onClick={() => navigate('profile')}
              className="hidden sm:flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-xl bg-slate-100/80 dark:bg-slate-800/80 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 border border-slate-200/70 dark:border-slate-700/70 transition"
            >
              {user?.foto_url ? (
                <img src={user.foto_url} alt="" referrerPolicy="no-referrer" className="w-8 h-8 rounded-full object-cover ring-2 ring-indigo-400/50" />
              ) : (
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500 text-white text-xs font-bold flex items-center justify-center">
                  {(user?.nama_lengkap || 'U').substring(0, 2).toUpperCase()}
                </div>
              )}
              <div className="text-left hidden xl:block">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-100 leading-tight max-w-[125px] truncate">
                  {user?.nama_lengkap}
                </div>
                <div className="text-[10px] font-semibold text-indigo-600 dark:text-indigo-400">{getRoleLabel(user?.role)}</div>
              </div>
            </button>
          </div>
        </header>

        {/* Bar Tanggal & Jam Realtime Ringkas khusus Mobile/Tablet (< lg) */}
        <div className="lg:hidden px-4 py-1.5 bg-gradient-to-r from-indigo-50/90 via-violet-50/70 to-sky-50/90 dark:from-indigo-950/40 dark:via-slate-900 dark:to-sky-950/40 border-b border-indigo-100/70 dark:border-slate-800 flex items-center justify-between text-[11px] no-print">
          <span className="font-semibold text-slate-500 dark:text-slate-400 truncate">
            {settings?.nama_perusahaan || 'Inventory Gudang GA'}
          </span>
          <MobileRealtimeClock />
        </div>

        {/* Page Container */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 md:pb-8 max-w-[1600px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Floating Action Button (FAB) */}
      <button
        type="button"
        onClick={() => navigate(isPemohon ? 'catalog' : 'stock_in', isPemohon ? { openCart: cartCount > 0 } : { openForm: true })}
        aria-label={isPemohon ? 'Buat Permintaan Barang' : 'Catat Barang Masuk'}
        className="md:hidden fixed right-4 bottom-20 z-30 w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 text-white shadow-lg shadow-indigo-500/35 flex items-center justify-center active:scale-95 transition no-print"
      >
        {isPemohon && cartCount > 0 ? (
          <div className="relative">
            <ShoppingCart className="w-6 h-6" />
            <span className="absolute -top-2 -right-2 min-w-[20px] h-5 px-1 rounded-full bg-amber-400 text-slate-950 text-[10px] font-extrabold flex items-center justify-center">
              {cartCount}
            </span>
          </div>
        ) : (
          <Plus className="w-6 h-6" />
        )}
      </button>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Navigasi Bawah Mobile"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border-t border-indigo-100 dark:border-slate-800 px-2 pt-1.5 pb-safe flex items-center justify-around no-print"
      >
        {mobileBottomNav.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              className={`relative flex flex-col items-center justify-center min-w-[56px] min-h-[48px] px-2 rounded-xl transition ${
                isActive
                  ? 'text-indigo-600 dark:text-indigo-400 bg-indigo-50/90 dark:bg-indigo-950/60'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-bold mt-0.5">{item.label}</span>
              {item.badge > 0 && (
                <span className="absolute top-1 right-2 min-w-[16px] h-4 px-1 rounded-full bg-gradient-to-r from-fuchsia-600 to-pink-600 text-white text-[9px] font-bold flex items-center justify-center">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
}

function MobileRealtimeClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const text = now.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
  const time = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });

  return (
    <span className="font-bold text-indigo-700 dark:text-indigo-300 tabular-nums shrink-0 ml-2">
      {text} • {time} WIB
    </span>
  );
}
