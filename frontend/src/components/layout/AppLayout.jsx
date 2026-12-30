import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  LayoutDashboard, Package, Tags, ArrowDownToLine, ArrowUpFromLine,
  ClipboardCheck, ClipboardList, FileBarChart2, Database, Users,
  Settings, ShieldAlert, ShoppingCart, ShoppingBag, Bell, Sun, Moon,
  Menu, X, LogOut, UserCircle, CheckCheck, Plus, CalendarClock,
  Volume2, VolumeX, Radio, AlertTriangle, BellRing, FileCheck2,
  FileSpreadsheet, History
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { apiPost } from '../../services/api';
import { formatDateTimeID, getRoleLabel } from '../../utils/format';
import { playNewRequestSound, requestBrowserNotificationPermission } from '../../utils/sound';

const PAGE_META = {
  dashboard: { title: 'Dashboard', subtitle: 'Ringkasan & Analitik Gudang', icon: LayoutDashboard, grad: 'from-[#2563EB] to-[#1D4ED8]', iconColor: 'text-[#60A5FA]' },
  catalog: { title: 'Katalog Barang', subtitle: 'Pilih Barang Stok Gudang & Keranjang Permintaan', icon: ShoppingBag, grad: 'from-[#0284C7] to-[#0EA5E9]', iconColor: 'text-[#38BDF8]' },
  po_catalog: { title: 'Katalog Barang PO', subtitle: 'Pilih Barang Pre-Order (PO) & Keranjang Pengajuan PO', icon: ShoppingCart, grad: 'from-[#0D9488] to-[#0284C7]', iconColor: 'text-[#2DD4BF]' },
  requests: { title: 'Permintaan Barang', subtitle: 'Pengajuan, Persetujuan & Tanda Terima', icon: ClipboardList, grad: 'from-[#D97706] to-[#F59E0B]', iconColor: 'text-[#FBBF24]' },
  po_approvals: { title: 'Persetujuan PO', subtitle: 'Pemeriksaan & Keputusan Approval Purchase Order', icon: FileCheck2, grad: 'from-[#EA580C] to-[#F59E0B]', iconColor: 'text-[#FBBF24]' },
  po_monitoring: { title: 'Monitoring Pengajuan PO', subtitle: 'Pengajuan, Verifikasi, Pembelian & Penyerahan PO', icon: FileSpreadsheet, grad: 'from-[#2563EB] to-[#0EA5E9]', iconColor: 'text-[#38BDF8]' },
  po_history: { title: 'Riwayat Approval', subtitle: 'Rekam Keputusan Persetujuan & Penolakan PO', icon: History, grad: 'from-[#059669] to-[#10B981]', iconColor: 'text-[#34D399]' },
  notifications: { title: 'Notifikasi', subtitle: 'Pemberitahuan & Update Status Real-Time', icon: Bell, grad: 'from-[#0369A1] to-[#2563EB]', iconColor: 'text-[#60A5FA]' },
  items: { title: 'Data Barang', subtitle: 'Inventaris, Stok & Label QR', icon: Package, grad: 'from-[#1D4ED8] to-[#2563EB]', iconColor: 'text-[#60A5FA]' },
  categories: { title: 'Kategori Barang', subtitle: 'Pengelompokan Dinamis', icon: Tags, grad: 'from-[#0D9488] to-[#14B8A6]', iconColor: 'text-[#2DD4BF]' },
  stock_in: { title: 'Barang Masuk', subtitle: 'Penerimaan & Restock Real-Time', icon: ArrowDownToLine, grad: 'from-[#059669] to-[#10B981]', iconColor: 'text-[#34D399]' },
  stock_out: { title: 'Barang Keluar', subtitle: 'Distribusi & Pengeluaran Real-Time', icon: ArrowUpFromLine, grad: 'from-[#EA580C] to-[#F97316]', iconColor: 'text-[#FB923C]' },
  opname: { title: 'Stock Opname', subtitle: 'Penyesuaian Stok Fisik vs Sistem', icon: ClipboardCheck, grad: 'from-[#0891B2] to-[#06B6D4]', iconColor: 'text-[#22D3EE]' },
  reports: { title: 'Laporan & Kartu Stok', subtitle: 'Analisis & Export Excel / PDF', icon: FileBarChart2, grad: 'from-[#1E40AF] to-[#2563EB]', iconColor: 'text-[#93C5FD]' },
  master: { title: 'Master Data', subtitle: 'Satuan, Supplier, Lokasi & Departemen', icon: Database, grad: 'from-[#0F766E] to-[#14B8A6]', iconColor: 'text-[#2DD4BF]' },
  users: { title: 'Manajemen Pengguna', subtitle: 'Akun, Role & Hak Akses', icon: Users, grad: 'from-[#0369A1] to-[#0EA5E9]', iconColor: 'text-[#38BDF8]' },
  settings: { title: 'Pengaturan Sistem', subtitle: 'Identitas Perusahaan & Preferensi', icon: Settings, grad: 'from-[#1E3A8A] to-[#334155]', iconColor: 'text-[#CBD5E1]' },
  audit: { title: 'Audit Log', subtitle: 'Rekam Jejak Aktivitas Sistem', icon: ShieldAlert, grad: 'from-[#B91C1C] to-[#DC2626]', iconColor: 'text-[#F87171]' },
  profile: { title: 'Profil Saya', subtitle: 'Informasi Akun & Keamanan', icon: UserCircle, grad: 'from-[#2563EB] to-[#0EA5E9]', iconColor: 'text-[#60A5FA]' }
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
    <div className="hidden xl:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[var(--color-surface-subtle)] border border-[var(--color-border)]">
      <CalendarClock className="w-3.5 h-3.5 text-[var(--color-text-secondary)] shrink-0" />
      <div className="flex items-center gap-1.5 text-xs whitespace-nowrap">
        <span className="font-medium text-[var(--color-text-secondary)]">{tanggal}</span>
        <span className="text-[var(--color-border-strong)]">•</span>
        <span className="font-bold tabular-nums text-[var(--color-primary)]">
          {waktu} <span className="text-[10px] font-semibold opacity-75">WIB</span>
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
    cartCount,
    poCartCount
  } = useApp();
  const toast = useToast();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [lowStockOpen, setLowStockOpen] = useState(false);
  const [lowStockPopupOpen, setLowStockPopupOpen] = useState(false);
  const prevLowStockSigRef = useRef('');

  const isSuper = user?.role === 'SUPER_ADMIN';
  const isPemohon = user?.role === 'PEMOHON';
  const isDeptHead = user?.role === 'DEPT_HEAD';
  const isInventoryAdmin = isSuper || user?.role === 'ADMIN_GA';

  useEffect(() => {
    if (!isInventoryAdmin || lowStockSummary.count === 0) return;
    const sig = lowStockSummary.items.map((i) => `${i.id}:${i.stok_saat_ini}`).join('|');
    if (sig && sig !== prevLowStockSigRef.current) {
      prevLowStockSigRef.current = sig;
      setLowStockPopupOpen(true);
    }
  }, [isInventoryAdmin, lowStockSummary]);

  const currentPage = PAGE_META[activePage] || PAGE_META.dashboard;
  const ActivePageIcon = currentPage.icon;
  const headerTitle =
    activePage === 'requests' && isPemohon
      ? 'Permintaan Saya'
      : activePage === 'po_monitoring' && isPemohon
      ? 'Pengajuan PO Saya'
      : activePage === 'po_monitoring' && isInventoryAdmin
      ? 'Purchase Order (PO)'
      : activePage === 'dashboard' && isDeptHead
      ? 'Dashboard Dept Head'
      : currentPage.title;
  const headerSubtitle =
    activePage === 'dashboard' && isDeptHead
      ? 'Ringkasan Approval & Monitoring Purchase Order'
      : currentPage.subtitle;

  const navGroups = useMemo(() => {
    if (isDeptHead) {
      return [
        {
          label: 'Menu Utama',
          items: [
            { id: 'dashboard', label: 'Dashboard' },
            { id: 'po_approvals', label: 'Persetujuan PO' },
            { id: 'po_monitoring', label: 'Monitoring Pengajuan PO' },
            { id: 'po_history', label: 'Riwayat Approval' }
          ]
        },
        {
          label: 'Menu Pendukung',
          items: [
            { id: 'notifications', label: 'Notifikasi', badge: unreadCount > 0 ? unreadCount : null },
            { id: 'profile', label: 'Profil Saya' }
          ]
        }
      ];
    }

    if (isPemohon) {
      return [
        {
          label: 'Menu Utama',
          items: [
            { id: 'dashboard', label: 'Dashboard' },
            { id: 'catalog', label: 'Katalog Barang', badge: cartCount > 0 ? cartCount : null },
            { id: 'requests', label: 'Permintaan Saya' },
            { id: 'po_catalog', label: 'Katalog Barang PO', badge: poCartCount > 0 ? poCartCount : null },
            { id: 'po_monitoring', label: 'Pengajuan PO Saya' }
          ]
        },
        {
          label: 'Akun',
          items: [
            { id: 'notifications', label: 'Notifikasi', badge: unreadCount > 0 ? unreadCount : null },
            { id: 'profile', label: 'Profil Saya' }
          ]
        }
      ];
    }

    const groups = [
      {
        label: 'Utama',
        items: [
          { id: 'dashboard', label: 'Dashboard' },
          { id: 'requests', label: 'Permintaan Barang' },
          { id: 'po_catalog', label: 'Katalog Barang PO', badge: poCartCount > 0 ? poCartCount : null },
          { id: 'po_monitoring', label: 'Purchase Order (PO)' },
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
      items: [
        { id: 'notifications', label: 'Notifikasi', badge: unreadCount > 0 ? unreadCount : null },
        { id: 'profile', label: 'Profil Saya' }
      ]
    });

    return groups;
  }, [isDeptHead, isPemohon, isSuper, cartCount, poCartCount, lowStockSummary.count, unreadCount]);

  const mobileBottomNav = useMemo(() => {
    if (isDeptHead) {
      return [
        { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { id: 'po_approvals', label: 'Approval', icon: FileCheck2 },
        { id: 'po_monitoring', label: 'Monitoring', icon: FileSpreadsheet },
        { id: 'po_history', label: 'Riwayat', icon: History },
        { id: 'notifications', label: 'Notif', icon: Bell, badge: unreadCount }
      ];
    }
    if (isPemohon) {
      return [
        { id: 'dashboard', label: 'Beranda', icon: LayoutDashboard },
        { id: 'catalog', label: 'Katalog', icon: ShoppingBag, badge: cartCount },
        { id: 'requests', label: 'Minta', icon: ClipboardList },
        { id: 'po_monitoring', label: 'PO', icon: FileSpreadsheet },
        { id: 'profile', label: 'Profil', icon: UserCircle }
      ];
    }
    return [
      { id: 'dashboard', label: 'Beranda', icon: LayoutDashboard },
      { id: 'items', label: 'Barang', icon: Package },
      { id: 'requests', label: 'Minta', icon: ClipboardList },
      { id: 'po_monitoring', label: 'PO', icon: FileSpreadsheet },
      { id: 'reports', label: 'Laporan', icon: FileBarChart2 }
    ];
  }, [isDeptHead, isPemohon, cartCount, unreadCount]);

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

  const handleOpenNotification = async (n) => {
    setNotifOpen(false);
    if (!n.is_read) {
      try {
        await apiPost('mark_notification_read', { id: n.id });
        refreshNotifications(false);
      } catch {
        // Abaikan
      }
    }
    if (n.ref_type === 'PO' && n.ref_id) {
      const targetPage = isDeptHead && /menunggu approval po/i.test(n.judul || '') ? 'po_approvals' : 'po_monitoring';
      navigate(targetPage, { openPoId: n.ref_id });
    } else if (/permintaan/i.test(n.judul || '') && !isDeptHead) {
      navigate('requests');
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
    <div className="flex flex-col h-full bg-[var(--color-sidebar-bg)] text-[var(--color-sidebar-text)] select-none">
      {/* Brand Header */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-white/10 shrink-0">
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
              className="w-9 h-9 rounded-lg object-contain bg-white p-0.5 shrink-0"
            />
          ) : (
            <div className="w-9 h-9 rounded-[10px] bg-[#2563EB] text-white font-extrabold text-sm flex items-center justify-center shrink-0">
              GA
            </div>
          )}
          <div className="min-w-0">
            <div className="text-sm font-extrabold text-white tracking-tight truncate leading-tight">
              Inventory GA
            </div>
            <div className="text-[11px] text-[#94A3B8] truncate">
              {settings?.nama_perusahaan || 'Gudang General Affairs'}
            </div>
          </div>
        </button>

        {isDrawer && (
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Tutup menu"
            className="p-2 rounded-lg text-[#CBD5E1] hover:bg-white/[0.08]"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Navigation Links — Navy Solid #0F2A4A, Active #2563EB rounded 10px */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Menu Navigasi">
        {navGroups.map((group) => (
          <div key={group.label}>
            <div className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-widest text-[var(--color-sidebar-group)]">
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
                    className={`w-full flex items-center gap-3 px-2.5 py-2 text-[13px] rounded-[10px] transition-all duration-150 min-h-[42px] ${
                      isActive
                        ? 'bg-[#2563EB] text-white font-bold shadow-sm'
                        : 'text-[#CBD5E1] hover:bg-white/[0.08] hover:text-white font-medium'
                    }`}
                  >
                    <span
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition ${
                        isActive ? 'bg-white/20 text-white' : `bg-white/[0.07] ${meta.iconColor}`
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </span>
                    <span className="truncate flex-1 text-left">{item.label}</span>
                    {item.badge ? (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          isActive ? 'bg-white/20 text-white' : 'bg-[#2563EB] text-white'
                        }`}
                      >
                        {item.badge}
                      </span>
                    ) : null}
                    {item.alertCount ? (
                      <span
                        title={`${item.alertCount} barang stok menipis/habis`}
                        className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FEF3C7] text-[#B45309]"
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

      {/* Kartu Profil Bawah: rgba(255,255,255,0.06) */}
      <div className="p-3 border-t border-white/10 shrink-0">
        <div
          className="flex items-center gap-2.5 p-2.5 rounded-[10px] border border-white/10"
          style={{ backgroundColor: 'var(--color-sidebar-profile)' }}
        >
          {user?.foto_url ? (
            <img
              src={user.foto_url}
              alt={user.nama_lengkap}
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-full object-cover shrink-0 ring-1 ring-white/25"
            />
          ) : (
            <div className="w-9 h-9 rounded-full bg-[#2563EB] text-white font-bold text-xs flex items-center justify-center shrink-0">
              {(user?.nama_lengkap || 'U').substring(0, 2).toUpperCase()}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-white truncate">{user?.nama_lengkap}</div>
            <div className="text-[11px] font-medium text-[#94A3B8] truncate">
              {getRoleLabel(user?.role)}
              {user?.role === 'ADMIN_GA' && Array.isArray(user.allowed_categories) && user.allowed_categories.length > 0
                ? ` • ${user.allowed_categories.map((c) => c.kode_kategori).join(', ')}`
                : ''}
            </div>
          </div>
          <button
            type="button"
            onClick={logout}
            title="Keluar"
            aria-label="Keluar dari aplikasi"
            className="p-2 rounded-lg text-[#CBD5E1] hover:text-white hover:bg-white/[0.08] transition"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
        <div className="mt-2 px-1 text-[10px] text-[#94A3B8]/80">
          © {new Date().getFullYear()} Inventory Gudang GA
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen w-full flex overflow-x-clip bg-[var(--color-bg)]">
      {/* Desktop & Tablet Sidebar */}
      <aside
        className={`hidden md:flex flex-col fixed inset-y-0 left-0 z-30 w-64 transition-transform duration-300 ease-in-out no-print ${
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

      {/* Main Content Area — 100% Fluid mengikuti lebar layar */}
      <div
        className={`flex-1 flex flex-col w-full min-w-0 min-h-screen transition-all duration-300 ease-in-out ${
          collapsed ? 'md:ml-0' : 'md:ml-64'
        } bg-[var(--color-bg)] overflow-x-clip`}
      >
        {/* Header Putih Bersih dengan Border Bawah Tipis */}
        <header className="sticky top-0 z-20 h-16 bg-[var(--color-surface)] border-b border-[var(--color-border)] px-4 lg:px-6 flex items-center justify-between gap-2.5 no-print">
          {/* Kiri: Garis Tiga + Ikon Primary Soft + Judul Halaman */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={handleToggleSidebar}
              aria-label="Sembunyikan atau tampilkan sidebar"
              title={collapsed ? 'Tampilkan Sidebar' : 'Sembunyikan Sidebar'}
              className="p-2.5 -ml-1 rounded-xl text-[var(--color-text-secondary)] hover:text-[var(--color-primary)] hover:bg-[var(--color-primary-soft)] border border-[var(--color-border)] min-w-[42px] min-h-[42px] flex items-center justify-center transition active:scale-95 shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2.5 min-w-0">
              <div className={`hidden sm:flex w-9 h-9 rounded-xl bg-gradient-to-br ${currentPage.grad} text-white items-center justify-center shadow-sm shrink-0`}>
                <ActivePageIcon className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-extrabold text-[var(--color-text)] truncate leading-tight">
                  {headerTitle}
                </h2>
                <p className="hidden sm:block text-[11px] text-[var(--color-text-secondary)] truncate">
                  {headerSubtitle}
                </p>
              </div>
            </div>
          </div>

          {/* Kanan: LIVE Hijau + Jam Realtime + Sound + Keranjang + Tema + Stok Menipis Amber + Bell Merah + Profil */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* LIVE Badge Hijau */}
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
                  ? 'bg-[var(--color-success-soft)] text-[var(--color-success)] border-green-600/25'
                  : 'bg-[var(--color-surface-subtle)] text-[var(--color-text-secondary)] border-[var(--color-border)]'
              }`}
            >
              <span className="relative flex h-2 w-2">
                {liveEnabled && (
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#15803D] dark:bg-[#4ADE80] opacity-75" />
                )}
                <span className={`relative inline-flex rounded-full h-2 w-2 ${liveEnabled ? 'bg-[#15803D] dark:bg-[#4ADE80]' : 'bg-slate-400'}`} />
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
                  ? 'text-[var(--color-primary)] bg-[var(--color-primary-soft)]'
                  : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)]'
              }`}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>

            {/* Cart button (tidak ditampilkan untuk Dept Head) */}
            {!isDeptHead && (
              <button
                type="button"
                onClick={() => navigate('catalog', { openCart: true })}
                aria-label="Keranjang permintaan"
                className="relative p-2 rounded-xl text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-primary)] min-w-[40px] min-h-[40px] flex items-center justify-center transition"
              >
                <ShoppingCart className="w-4 h-4" />
                {cartCount > 0 && (
                  <span className="absolute top-1 right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[var(--color-primary)] text-[var(--color-primary-fg)] text-[10px] font-bold flex items-center justify-center">
                    {cartCount}
                  </span>
                )}
              </button>
            )}

            {/* Theme toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
              className="p-2 rounded-xl text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-primary)] min-w-[40px] min-h-[40px] flex items-center justify-center transition"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-[#FBBF24]" /> : <Moon className="w-4 h-4 text-[var(--color-text-secondary)]" />}
            </button>

            {/* Low-Stock Alert Dropdown di Pojok Kanan Atas (hanya Admin GA & Super Admin) */}
            {isInventoryAdmin && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setLowStockOpen((v) => !v);
                    setNotifOpen(false);
                    setLowStockPopupOpen(false);
                  }}
                  title="Daftar Barang Stok Menipis / Habis"
                  aria-label="Notifikasi Stok Menipis"
                  className={`relative p-2 rounded-xl min-w-[40px] min-h-[40px] flex items-center justify-center transition ${
                    lowStockSummary.count > 0
                      ? 'text-[var(--color-warning)] bg-[var(--color-warning-soft)]'
                      : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)]'
                  }`}
                >
                  <AlertTriangle className="w-4 h-4" />
                  {lowStockSummary.count > 0 && (
                    <span className="absolute top-1 right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[#B45309] text-white text-[10px] font-bold flex items-center justify-center">
                      {lowStockSummary.count > 99 ? '99+' : lowStockSummary.count}
                    </span>
                  )}
                </button>

                {lowStockOpen && (
                  <>
                    <div className="fixed inset-0 z-30" onClick={() => setLowStockOpen(false)} />
                    <div className="absolute right-0 mt-2 w-80 sm:w-96 max-w-[calc(100vw-1.5rem)] z-40 card shadow-elevated overflow-hidden">
                      <div className="px-4 py-3 bg-[#B45309] text-white flex items-center justify-between gap-2">
                        <span className="text-sm font-bold flex items-center gap-1.5">
                          <AlertTriangle className="w-4 h-4" />
                          Stok Menipis / Habis ({lowStockSummary.count})
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setLowStockOpen(false);
                            navigate('items', { stockFilter: 'Menipis' });
                          }}
                          className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-white/20 hover:bg-white/30"
                        >
                          Lihat Semua
                        </button>
                      </div>
                      <div className="max-h-80 overflow-y-auto divide-y divide-[var(--color-border)]">
                        {lowStockSummary.items.length === 0 ? (
                          <div className="py-8 text-center text-xs text-[var(--color-success)] font-semibold">
                            Semua stok barang dalam kondisi aman!
                          </div>
                        ) : (
                          lowStockSummary.items.map((item) => (
                            <div key={item.id} className="px-4 py-3 flex items-center justify-between gap-2.5 text-xs hover:bg-[var(--color-surface-hover)]">
                              <div className="min-w-0 flex-1">
                                <div className="font-bold text-[var(--color-text)] truncate">{item.nama_barang}</div>
                                <div className="text-[11px] text-[var(--color-text-secondary)] flex items-center gap-1.5 mt-0.5">
                                  <span>{item.kode_barang}</span>
                                  <span>•</span>
                                  <span className={item.stok_saat_ini <= 0 ? 'font-bold text-[var(--color-danger)]' : 'font-bold text-[var(--color-warning)]'}>
                                    Sisa {item.stok_saat_ini} {item.nama_satuan}
                                  </span>
                                  <span className="opacity-75">(Min {item.stok_minimum})</span>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setLowStockOpen(false);
                                  navigate('stock_in', { openForm: true, prefillItemId: item.id });
                                }}
                                className="btn-primary btn-sm min-h-[30px] px-2.5 text-[11px] shrink-0"
                              >
                                Restock
                              </button>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Notifications Bell (Badge Merah) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setLowStockOpen(false);
                  if (!notifOpen) refreshNotifications(false);
                }}
                aria-label="Notifikasi"
                className="relative p-2 rounded-xl text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-primary)] min-w-[40px] min-h-[40px] flex items-center justify-center transition"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[#B91C1C] text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setNotifOpen(false)} />
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 max-w-[calc(100vw-2rem)] z-40 card shadow-elevated overflow-hidden">
                    <div className="px-4 py-3 bg-[#0F2A4A] text-white flex items-center justify-between gap-2">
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
                            className="text-[11px] font-semibold text-blue-200 hover:text-white flex items-center gap-1"
                          >
                            <CheckCheck className="w-3.5 h-3.5" /> Baca semua
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="max-h-80 overflow-y-auto divide-y divide-[var(--color-border)]">
                      {notifications.length === 0 ? (
                        <div className="py-8 text-center text-xs text-[var(--color-text-secondary)]">Belum ada notifikasi.</div>
                      ) : (
                        notifications.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => handleOpenNotification(n)}
                            className={`w-full text-left px-4 py-3 text-xs transition hover:bg-[var(--color-surface-hover)] ${
                              n.is_read ? 'opacity-70' : 'bg-[var(--color-primary-soft)]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-[var(--color-text)]">{n.judul}</span>
                              {n.ref_type === 'PO' && (
                                <span className="px-1.5 py-0.5 rounded bg-[var(--color-primary)] text-[var(--color-primary-fg)] text-[9px] font-bold shrink-0">
                                  Buka PO
                                </span>
                              )}
                            </div>
                            <p className="text-[var(--color-text-secondary)] mt-0.5 leading-relaxed">{n.pesan}</p>
                            <div className="text-[10px] text-[var(--color-text-muted)] mt-1">{formatDateTimeID(n.created_at)}</div>
                          </button>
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
              className="hidden sm:flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-xl bg-[var(--color-surface-subtle)] hover:bg-[var(--color-surface-hover)] border border-[var(--color-border)] transition"
            >
              {user?.foto_url ? (
                <img src={user.foto_url} alt="" referrerPolicy="no-referrer" className="w-7 h-7 rounded-full object-cover" />
              ) : (
                <div className="w-7 h-7 rounded-full bg-[var(--color-primary)] text-[var(--color-primary-fg)] text-[11px] font-bold flex items-center justify-center">
                  {(user?.nama_lengkap || 'U').substring(0, 2).toUpperCase()}
                </div>
              )}
              <div className="text-left hidden xl:block">
                <div className="text-xs font-bold text-[var(--color-text)] leading-tight max-w-[120px] truncate">
                  {user?.nama_lengkap}
                </div>
                <div className="text-[10px] font-semibold text-[var(--color-primary)]">{getRoleLabel(user?.role)}</div>
              </div>
            </button>
          </div>
        </header>

        {/* Sub-bar Mobile/Tablet: Live + Jam Realtime */}
        <div className="xl:hidden px-4 py-1.5 bg-[var(--color-surface)] border-b border-[var(--color-border)] flex items-center justify-between text-[11px] no-print">
          <button type="button" onClick={toggleLive} className="inline-flex items-center gap-1.5 font-bold text-[var(--color-success)]">
            <Radio className={`w-3.5 h-3.5 ${liveEnabled ? 'animate-pulse' : 'text-[var(--color-text-muted)]'}`} />
            {liveEnabled ? 'Live Realtime' : 'Live Dijeda'}
          </button>
          <MobileRealtimeClock />
        </div>

        {/* Floating Popup Notif Stok Menipis di Pojok Kanan Atas (hanya Admin GA & Super Admin) */}
        {isInventoryAdmin && lowStockSummary.count > 0 && lowStockPopupOpen && (
          <div className="fixed top-[72px] right-4 z-40 w-80 sm:w-96 max-w-[calc(100vw-2rem)] card shadow-elevated overflow-hidden no-print">
            <div className="px-4 py-2.5 bg-[#B45309] text-white flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-extrabold">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Stok Menipis / Habis ({lowStockSummary.count} Barang)</span>
              </div>
              <button
                type="button"
                onClick={() => setLowStockPopupOpen(false)}
                aria-label="Tutup notif stok menipis"
                className="p-1 rounded-lg hover:bg-white/20"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-60 overflow-y-auto divide-y divide-[var(--color-border)] bg-[var(--color-surface)]">
              {lowStockSummary.items.slice(0, 6).map((item) => (
                <div key={item.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0 flex-1">
                    <div className="font-bold text-[var(--color-text)] truncate">{item.nama_barang}</div>
                    <div className="text-[11px] text-[var(--color-text-secondary)]">
                      <span className={item.stok_saat_ini <= 0 ? 'font-bold text-[var(--color-danger)]' : 'font-bold text-[var(--color-warning)]'}>
                        Sisa {item.stok_saat_ini} {item.nama_satuan}
                      </span>{' '}
                      • Min {item.stok_minimum}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setLowStockPopupOpen(false);
                      navigate('stock_in', { openForm: true, prefillItemId: item.id });
                    }}
                    className="btn-primary btn-sm min-h-[30px] px-2.5 text-[11px] shrink-0"
                  >
                    Restock
                  </button>
                </div>
              ))}
            </div>
            <div className="px-3.5 py-2 bg-[var(--color-warning-soft)] border-t border-[var(--color-border)] flex items-center justify-between text-[11px]">
              <span className="text-[var(--color-warning)] font-semibold">
                {lowStockSummary.count > 6 ? `+${lowStockSummary.count - 6} barang lainnya` : 'Segera lakukan restock'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setLowStockPopupOpen(false);
                  navigate('items', { stockFilter: 'Menipis' });
                }}
                className="font-bold text-[var(--color-primary)] hover:underline"
              >
                Lihat Semua →
              </button>
            </div>
          </div>
        )}

        {/* Page Container — 100% Fluid */}
        <main className="flex-1 p-3 sm:p-5 lg:p-6 pb-24 md:pb-8 w-full min-w-0">
          {children}
        </main>
      </div>

      {/* Mobile Floating Action Button (FAB — ikon keranjang otomatis sesuai Katalog / Katalog PO) */}
      {!isDeptHead && (
        <button
          type="button"
          onClick={() => {
            if (activePage === 'po_catalog') {
              navigate('po_catalog', { openCart: true });
            } else if (activePage === 'catalog' || isPemohon) {
              navigate('catalog', { openCart: cartCount > 0 || activePage === 'catalog' });
            } else {
              navigate('stock_in', { openForm: true });
            }
          }}
          aria-label={activePage === 'po_catalog' ? 'Buka Keranjang PO' : isPemohon || activePage === 'catalog' ? 'Buka Keranjang Permintaan' : 'Catat Barang Masuk'}
          className="md:hidden fixed right-4 bottom-20 z-30 w-14 h-14 rounded-2xl bg-[var(--color-primary)] text-[var(--color-primary-fg)] shadow-elevated flex items-center justify-center active:scale-95 transition no-print"
        >
          {activePage === 'po_catalog' ? (
            <div className="relative">
              <ShoppingCart className="w-6 h-6" />
              {poCartCount > 0 && (
                <span className="absolute -top-2 -right-2 min-w-[20px] h-5 px-1 rounded-full bg-[#B45309] text-white text-[10px] font-extrabold flex items-center justify-center">
                  {poCartCount}
                </span>
              )}
            </div>
          ) : (activePage === 'catalog' || (isPemohon && cartCount > 0)) ? (
            <div className="relative">
              <ShoppingCart className="w-6 h-6" />
              {cartCount > 0 && (
                <span className="absolute -top-2 -right-2 min-w-[20px] h-5 px-1 rounded-full bg-[#B45309] text-white text-[10px] font-extrabold flex items-center justify-center">
                  {cartCount}
                </span>
              )}
            </div>
          ) : (
            <Plus className="w-6 h-6" />
          )}
        </button>
      )}

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Navigasi Bawah Mobile"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[var(--color-surface)] border-t border-[var(--color-border)] px-2 pt-1.5 pb-safe flex items-center justify-around no-print"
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
                  ? 'text-[var(--color-primary)] bg-[var(--color-primary-soft)]'
                  : 'text-[var(--color-text-secondary)]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-bold mt-0.5">{item.label}</span>
              {item.badge > 0 && (
                <span className="absolute top-1 right-2 min-w-[16px] h-4 px-1 rounded-full bg-[var(--color-primary)] text-[var(--color-primary-fg)] text-[9px] font-bold flex items-center justify-center">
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
    <span className="font-semibold text-[var(--color-text-secondary)] tabular-nums shrink-0 ml-2">
      {text} • <span className="font-bold text-[var(--color-primary)]">{time} WIB</span>
    </span>
  );
}
