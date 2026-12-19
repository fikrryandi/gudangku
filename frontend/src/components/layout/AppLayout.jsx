import React, { useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard, Package, Tags, ArrowDownToLine, ArrowUpFromLine,
  ClipboardCheck, ClipboardList, FileBarChart2, Database, Users,
  Settings, ShieldAlert, ShoppingCart, ShoppingBag, Bell, Sun, Moon,
  Menu, X, LogOut, UserCircle, CheckCheck, Plus, CalendarClock,
  Volume2, VolumeX, Radio, AlertTriangle, BellRing
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { apiPost } from '../../services/api';
import { formatDateTimeID, getRoleLabel } from '../../utils/format';
import { playNewRequestSound, requestBrowserNotificationPermission } from '../../utils/sound';

const PAGE_META = {
  dashboard: {
    title: 'Dashboard',
    subtitle: 'Ringkasan & Analitik Gudang',
    icon: LayoutDashboard,
    gradient: 'from-indigo-500 to-violet-600',
    softBg: 'bg-indigo-50 dark:bg-indigo-950/50',
    iconColor: 'text-indigo-600 dark:text-indigo-400'
  },
  catalog: {
    title: 'Katalog Barang',
    subtitle: 'Pilih Barang & Keranjang Permintaan',
    icon: ShoppingBag,
    gradient: 'from-violet-500 to-fuchsia-600',
    softBg: 'bg-fuchsia-50 dark:bg-fuchsia-950/50',
    iconColor: 'text-fuchsia-600 dark:text-fuchsia-400'
  },
  requests: {
    title: 'Permintaan Barang',
    subtitle: 'Pengajuan, Persetujuan & Serah Terima',
    icon: ClipboardList,
    gradient: 'from-amber-500 to-orange-500',
    softBg: 'bg-amber-50 dark:bg-amber-950/50',
    iconColor: 'text-amber-600 dark:text-amber-400'
  },
  items: {
    title: 'Data Barang',
    subtitle: 'Inventaris, Stok & Label QR',
    icon: Package,
    gradient: 'from-sky-500 to-blue-600',
    softBg: 'bg-sky-50 dark:bg-sky-950/50',
    iconColor: 'text-sky-600 dark:text-sky-400'
  },
  categories: {
    title: 'Kategori Barang',
    subtitle: 'Pengelompokan Dinamis',
    icon: Tags,
    gradient: 'from-purple-500 to-indigo-600',
    softBg: 'bg-purple-50 dark:bg-purple-950/50',
    iconColor: 'text-purple-600 dark:text-purple-400'
  },
  stock_in: {
    title: 'Barang Masuk',
    subtitle: 'Penerimaan & Restock Real-Time',
    icon: ArrowDownToLine,
    gradient: 'from-emerald-500 to-teal-600',
    softBg: 'bg-emerald-50 dark:bg-emerald-950/50',
    iconColor: 'text-emerald-600 dark:text-emerald-400'
  },
  stock_out: {
    title: 'Barang Keluar',
    subtitle: 'Distribusi & Pengeluaran Real-Time',
    icon: ArrowUpFromLine,
    gradient: 'from-rose-500 to-pink-600',
    softBg: 'bg-rose-50 dark:bg-rose-950/50',
    iconColor: 'text-rose-600 dark:text-rose-400'
  },
  opname: {
    title: 'Stock Opname',
    subtitle: 'Penyesuaian Stok Fisik vs Sistem',
    icon: ClipboardCheck,
    gradient: 'from-cyan-500 to-teal-600',
    softBg: 'bg-cyan-50 dark:bg-cyan-950/50',
    iconColor: 'text-cyan-600 dark:text-cyan-400'
  },
  reports: {
    title: 'Laporan & Kartu Stok',
    subtitle: 'Analisis & Export Excel / PDF',
    icon: FileBarChart2,
    gradient: 'from-blue-500 to-indigo-600',
    softBg: 'bg-blue-50 dark:bg-blue-950/50',
    iconColor: 'text-blue-600 dark:text-blue-400'
  },
  master: {
    title: 'Master Data',
    subtitle: 'Satuan, Supplier, Lokasi & Departemen',
    icon: Database,
    gradient: 'from-teal-500 to-emerald-600',
    softBg: 'bg-teal-50 dark:bg-teal-950/50',
    iconColor: 'text-teal-600 dark:text-teal-400'
  },
  users: {
    title: 'Manajemen Pengguna',
    subtitle: 'Akun, Role & Hak Akses',
    icon: Users,
    gradient: 'from-violet-500 to-purple-600',
    softBg: 'bg-violet-50 dark:bg-violet-950/50',
    iconColor: 'text-violet-600 dark:text-violet-400'
  },
  settings: {
    title: 'Pengaturan Sistem',
    subtitle: 'Identitas Perusahaan & Preferensi',
    icon: Settings,
    gradient: 'from-slate-600 to-indigo-600',
    softBg: 'bg-slate-100 dark:bg-slate-800',
    iconColor: 'text-slate-600 dark:text-slate-300'
  },
  audit: {
    title: 'Audit Log',
    subtitle: 'Rekam Jejak Aktivitas Sistem',
    icon: ShieldAlert,
    gradient: 'from-rose-500 to-red-600',
    softBg: 'bg-rose-50 dark:bg-rose-950/50',
    iconColor: 'text-rose-600 dark:text-rose-400'
  },
  profile: {
    title: 'Profil Saya',
    subtitle: 'Informasi Akun & Keamanan',
    icon: UserCircle,
    gradient: 'from-indigo-500 to-sky-600',
    softBg: 'bg-indigo-50 dark:bg-indigo-950/50',
    iconColor: 'text-indigo-600 dark:text-indigo-400'
  }
};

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
    <div className="hidden xl:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50/90 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80">
      <CalendarClock className="w-3.5 h-3.5 text-indigo-500 dark:text-indigo-400 shrink-0" />
      <div className="flex items-center gap-1.5 text-xs whitespace-nowrap">
        <span className="font-medium text-slate-600 dark:text-slate-300">{tanggal}</span>
        <span className="text-slate-300 dark:text-slate-600">•</span>
        <span className="font-bold tabular-nums text-indigo-600 dark:text-indigo-300">
          {waktu} <span className="text-[10px] font-semibold opacity-70">WIB</span>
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
    liveEnabled,
    toggleLive,
    soundEnabled,
    toggleSound,
    lastSyncedAt,
    lowStockSummary,
    activePage,
    navigate,
    notifications,
    unreadCount,
    refreshNotifications,
    cartCount
  } = useApp();
  const toast = useToast();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [lowStockDismissed, setLowStockDismissed] = useState(false);

  const isSuper = user?.role === 'SUPER_ADMIN';
  const isPemohon = user?.role === 'PEMOHON';

  const currentPage = PAGE_META[activePage] || PAGE_META.dashboard;
  const ActivePageIcon = currentPage.icon;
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
          { id: 'items', label: 'Data Barang', alertCount: lowStockSummary.count > 0 ? lowStockSummary.count : null },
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
  }, [isPemohon, isSuper, cartCount, lowStockSummary.count]);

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
      refreshNotifications(false);
    } catch {
      // Abaikan
    }
  };

  const handleEnableBrowserNotif = async () => {
    const perm = await requestBrowserNotificationPermission();
    playNewRequestSound();
    if (perm === 'granted') {
      toast.success('Suara & notifikasi browser aktif!');
    } else if (perm === 'denied') {
      toast.warning('Notifikasi browser diblokir, namun suara & notifikasi in-app tetap aktif.');
    } else {
      toast.info('Suara notifikasi telah diuji.');
    }
  };

  const renderSidebarNav = (isDrawer = false) => (
    <div className="flex flex-col h-full bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl">
      {/* Brand Header */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-slate-100 dark:border-slate-800/80 shrink-0">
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
              className="w-9 h-9 rounded-xl object-contain bg-white border border-slate-200 p-0.5 shadow-sm shrink-0"
            />
          ) : (
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white font-extrabold text-sm flex items-center justify-center shadow-sm shadow-indigo-500/25 shrink-0">
              GA
            </div>
          )}
          <div className="min-w-0">
            <div className="text-sm font-extrabold text-slate-900 dark:text-white truncate leading-tight">
              Inventory GA
            </div>
            <div className="text-[11px] text-slate-400 dark:text-slate-400 truncate">
              {settings?.nama_perusahaan || 'Gudang General Affairs'}
            </div>
          </div>
        </button>

        {isDrawer && (
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Tutup menu"
            className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Menu Navigasi">
        {navGroups.map((group) => (
          <div key={group.label}>
            <div className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500">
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
                    className={`w-full flex items-center gap-3 px-2.5 py-2 rounded-xl text-[13px] font-semibold transition-all duration-150 min-h-[42px] ${
                      isActive
                        ? `bg-gradient-to-r ${meta.gradient} text-white shadow-sm shadow-indigo-500/20`
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <span
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition ${
                        isActive ? 'bg-white/20 text-white' : meta.softBg
                      }`}
                    >
                      <Icon className={`w-4 h-4 ${isActive ? 'text-white' : meta.iconColor}`} />
                    </span>
                    <span className="truncate flex-1 text-left">{item.label}</span>
                    {item.badge ? (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          isActive ? 'bg-white/25 text-white' : 'bg-fuchsia-100 text-fuchsia-700 dark:bg-fuchsia-950 dark:text-fuchsia-300'
                        }`}
                      >
                        {item.badge}
                      </span>
                    ) : null}
                    {item.alertCount ? (
                      <span
                        title={`${item.alertCount} barang stok menipis/habis`}
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          isActive ? 'bg-white/25 text-white' : 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                        }`}
                      >
                        {item.alertCount}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Clean User Footer */}
      <div className="p-3 border-t border-slate-100 dark:border-slate-800/80 shrink-0">
        <div className="flex items-center gap-2.5 p-2 rounded-2xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60">
          {user?.foto_url ? (
            <img
              src={user.foto_url}
              alt={user.nama_lengkap}
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-full object-cover shrink-0 ring-2 ring-indigo-500/25"
            />
          ) : (
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-white font-bold text-xs flex items-center justify-center shrink-0">
              {(user?.nama_lengkap || 'U').substring(0, 2).toUpperCase()}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-slate-900 dark:text-white truncate">{user?.nama_lengkap}</div>
            <div className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400 truncate">
              {getRoleLabel(user?.role)}
            </div>
          </div>
          <button
            type="button"
            onClick={logout}
            title="Keluar"
            aria-label="Keluar dari aplikasi"
            className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex">
      {/* Desktop & Tablet Sidebar */}
      <aside
        className={`hidden md:flex flex-col fixed inset-y-0 left-0 z-30 w-64 border-r border-slate-200/80 dark:border-slate-800/80 transition-transform duration-300 ease-in-out no-print ${
          collapsed ? '-translate-x-full' : 'translate-x-0'
        }`}
      >
        {renderSidebarNav(false)}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 md:hidden flex bg-slate-950/50 backdrop-blur-xs no-print"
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
        {/* Ultra-Clean Topbar */}
        <header className="sticky top-0 z-20 h-16 bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl border-b border-slate-200/75 dark:border-slate-800/80 px-4 lg:px-6 flex items-center justify-between gap-2.5 no-print">
          {/* Kiri: Garis Tiga + Nama Menu Aktif */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={handleToggleSidebar}
              aria-label="Sembunyikan atau tampilkan sidebar"
              title={collapsed ? 'Tampilkan Sidebar' : 'Sembunyikan Sidebar'}
              className="p-2.5 -ml-1 rounded-xl text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50/80 dark:hover:bg-slate-800 border border-slate-200/70 dark:border-slate-700/70 min-w-[42px] min-h-[42px] flex items-center justify-center transition active:scale-95 shrink-0"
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
                <p className="hidden sm:block text-[11px] text-slate-400 dark:text-slate-400 truncate">
                  {currentPage.subtitle}
                </p>
              </div>
            </div>
          </div>

          {/* Kanan: LIVE Badge + Sound + Jam Realtime + Keranjang + Tema + Notif + Profil */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* LIVE Realtime Status Pill */}
            <button
              type="button"
              onClick={toggleLive}
              title={
                liveEnabled
                  ? `Sinkronisasi LIVE aktif${lastSyncedAt ? ` (terakhir ${lastSyncedAt.toLocaleTimeString('id-ID')})` : ''}. Klik untuk jeda.`
                  : 'Mode Live dijeda. Klik untuk aktifkan kembali.'
              }
              className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition ${
                liveEnabled
                  ? 'bg-emerald-50/90 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60'
                  : 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'
              }`}
            >
              <span className="relative flex h-2 w-2">
                {liveEnabled && (
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                )}
                <span className={`relative inline-flex rounded-full h-2 w-2 ${liveEnabled ? 'bg-emerald-500' : 'bg-slate-400'}`} />
              </span>
              <span>{liveEnabled ? 'LIVE' : 'Jeda'}</span>
            </button>

            <RealtimeClock />

            {/* Sound Alert Toggle */}
            <button
              type="button"
              onClick={toggleSound}
              title={soundEnabled ? 'Suara Notifikasi Aktif (Klik untuk bisukan)' : 'Suara Notifikasi Mati (Klik untuk aktifkan)'}
              aria-label="Toggle suara notifikasi"
              className={`p-2 rounded-xl min-w-[40px] min-h-[40px] flex items-center justify-center transition ${
                soundEnabled
                  ? 'text-indigo-600 dark:text-indigo-400 bg-indigo-50/70 dark:bg-indigo-950/40 hover:bg-indigo-100/80'
                  : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>

            {/* Cart button */}
            <button
              type="button"
              onClick={() => navigate('catalog', { openCart: true })}
              aria-label="Keranjang permintaan"
              className="relative p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 min-w-[40px] min-h-[40px] flex items-center justify-center transition"
            >
              <ShoppingCart className="w-4 h-4" />
              {cartCount > 0 && (
                <span className="absolute top-1 right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-gradient-to-r from-indigo-600 to-fuchsia-600 text-white text-[10px] font-bold flex items-center justify-center">
                  {cartCount}
                </span>
              )}
            </button>

            {/* Theme toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
              className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 min-w-[40px] min-h-[40px] flex items-center justify-center transition"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-indigo-600" />}
            </button>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  if (!notifOpen) refreshNotifications(false);
                }}
                aria-label="Notifikasi"
                className="relative p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 min-w-[40px] min-h-[40px] flex items-center justify-center transition"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center animate-bounce">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setNotifOpen(false)} />
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 max-w-[calc(100vw-2rem)] z-40 card shadow-elevated overflow-hidden">
                    <div className="px-4 py-3 bg-gradient-to-r from-indigo-600 to-violet-600 text-white flex items-center justify-between gap-2">
                      <span className="text-sm font-bold">
                        Notifikasi {unreadCount > 0 ? `(${unreadCount})` : ''}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleEnableBrowserNotif}
                          title="Tes Suara & Izinkan Notifikasi"
                          className="text-[11px] font-semibold px-2 py-1 rounded-lg bg-white/15 hover:bg-white/25 flex items-center gap-1"
                        >
                          <BellRing className="w-3 h-3" /> Tes Suara
                        </button>
                        {unreadCount > 0 && (
                          <button
                            type="button"
                            onClick={handleMarkAllRead}
                            className="text-[11px] font-semibold text-indigo-100 hover:text-white flex items-center gap-1"
                          >
                            <CheckCheck className="w-3.5 h-3.5" /> Baca semua
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                      {notifications.length === 0 ? (
                        <div className="py-8 text-center text-xs text-slate-400">Belum ada notifikasi.</div>
                      ) : (
                        notifications.map((n) => (
                          <div
                            key={n.id}
                            className={`px-4 py-3 text-xs ${
                              n.is_read ? 'opacity-70' : 'bg-indigo-50/50 dark:bg-indigo-950/30'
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
              className="hidden sm:flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-xl bg-slate-50 dark:bg-slate-800/80 hover:bg-indigo-50/70 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-700/70 transition"
            >
              {user?.foto_url ? (
                <img src={user.foto_url} alt="" referrerPolicy="no-referrer" className="w-7 h-7 rounded-full object-cover" />
              ) : (
                <div className="w-7 h-7 rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-white text-[11px] font-bold flex items-center justify-center">
                  {(user?.nama_lengkap || 'U').substring(0, 2).toUpperCase()}
                </div>
              )}
              <div className="text-left hidden xl:block">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-100 leading-tight max-w-[120px] truncate">
                  {user?.nama_lengkap}
                </div>
                <div className="text-[10px] font-medium text-indigo-600 dark:text-indigo-400">{getRoleLabel(user?.role)}</div>
              </div>
            </button>
          </div>
        </header>

        {/* Sub-bar Mobile/Tablet: Live + Jam Realtime */}
        <div className="xl:hidden px-4 py-1.5 bg-white/70 dark:bg-slate-900/70 backdrop-blur-md border-b border-slate-200/70 dark:border-slate-800 flex items-center justify-between text-[11px] no-print">
          <button type="button" onClick={toggleLive} className="inline-flex items-center gap-1.5 font-bold text-emerald-700 dark:text-emerald-400">
            <Radio className={`w-3.5 h-3.5 ${liveEnabled ? 'animate-pulse text-emerald-500' : 'text-slate-400'}`} />
            {liveEnabled ? 'Live Realtime' : 'Live Dijeda'}
          </button>
          <MobileRealtimeClock />
        </div>

        {/* Live Low-Stock Alert Strip untuk Admin GA & Super Admin */}
        {!isPemohon && lowStockSummary.count > 0 && !lowStockDismissed && (
          <div className="px-4 sm:px-6 lg:px-8 pt-4 max-w-[1600px] w-full mx-auto no-print">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-amber-50 via-orange-50/80 to-rose-50/70 dark:from-amber-950/50 dark:via-orange-950/35 dark:to-rose-950/35 border border-amber-200/80 dark:border-amber-800/60 text-xs">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="p-1.5 rounded-xl bg-amber-500 text-white shrink-0">
                  <AlertTriangle className="w-4 h-4" />
                </span>
                <p className="text-amber-950 dark:text-amber-200 truncate">
                  <b>Peringatan Stok Live:</b> Ada <b>{lowStockSummary.count} barang</b> stok menipis/habis (
                  {lowStockSummary.items.slice(0, 3).map((i) => `${i.nama_barang}: ${i.stok_saat_ini}`).join(', ')}
                  {lowStockSummary.count > 3 ? ', dll.' : ''}).
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                <button
                  type="button"
                  onClick={() => navigate('items', { stockFilter: 'Menipis' })}
                  className="px-3 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold transition"
                >
                  Cek Stok
                </button>
                <button
                  type="button"
                  onClick={() => setLowStockDismissed(true)}
                  aria-label="Sembunyikan peringatan sementara"
                  className="p-1 rounded-lg text-amber-700 dark:text-amber-300 hover:bg-amber-200/50 dark:hover:bg-amber-900/50"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Page Container */}
        <main className="flex-1 p-4 sm:p-6 lg:p-7 pb-24 md:pb-8 max-w-[1600px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Floating Action Button (FAB) */}
      <button
        type="button"
        onClick={() => navigate(isPemohon ? 'catalog' : 'stock_in', isPemohon ? { openCart: cartCount > 0 } : { openForm: true })}
        aria-label={isPemohon ? 'Buat Permintaan Barang' : 'Catat Barang Masuk'}
        className="md:hidden fixed right-4 bottom-20 z-30 w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-500/35 flex items-center justify-center active:scale-95 transition no-print"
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
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border-t border-slate-200/80 dark:border-slate-800 px-2 pt-1.5 pb-safe flex items-center justify-around no-print"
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
                  ? 'text-indigo-600 dark:text-indigo-400 bg-indigo-50/80 dark:bg-indigo-950/50'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-bold mt-0.5">{item.label}</span>
              {item.badge > 0 && (
                <span className="absolute top-1 right-2 min-w-[16px] h-4 px-1 rounded-full bg-indigo-600 text-white text-[9px] font-bold flex items-center justify-center">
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
    <span className="font-bold text-slate-700 dark:text-slate-200 tabular-nums shrink-0 ml-2">
      {text} • <span className="text-indigo-600 dark:text-indigo-400">{time} WIB</span>
    </span>
  );
}
