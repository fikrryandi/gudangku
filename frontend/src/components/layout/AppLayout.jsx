import React, { useMemo, useState } from 'react';
import {
  LayoutDashboard, Package, Tags, ArrowDownToLine, ArrowUpFromLine,
  ClipboardCheck, ClipboardList, FileBarChart2, Database, Users,
  Settings, ShieldAlert, ShoppingCart, ShoppingBag, Bell, Sun, Moon,
  Menu, X, ChevronLeft, ChevronRight, LogOut, UserCircle, Search,
  CheckCheck, Plus
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { apiPost } from '../../services/api';
import { formatDateTimeID, getRoleLabel } from '../../utils/format';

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
  const [quickSearch, setQuickSearch] = useState('');

  const isSuper = user?.role === 'SUPER_ADMIN';
  const isAdmin = isSuper || user?.role === 'ADMIN_GA';
  const isPemohon = user?.role === 'PEMOHON';

  const navGroups = useMemo(() => {
    if (isPemohon) {
      return [
        {
          label: 'Menu Utama',
          items: [
            { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
            { id: 'catalog', label: 'Katalog Barang', icon: ShoppingBag, badge: cartCount > 0 ? cartCount : null },
            { id: 'requests', label: 'Permintaan Saya', icon: ClipboardList }
          ]
        },
        {
          label: 'Akun',
          items: [{ id: 'profile', label: 'Profil Saya', icon: UserCircle }]
        }
      ];
    }

    const groups = [
      {
        label: 'Utama',
        items: [
          { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
          { id: 'requests', label: 'Permintaan Barang', icon: ClipboardList },
          { id: 'catalog', label: 'Katalog & Buat Minta', icon: ShoppingBag, badge: cartCount > 0 ? cartCount : null }
        ]
      },
      {
        label: 'Gudang & Stok',
        items: [
          { id: 'items', label: 'Data Barang', icon: Package },
          { id: 'categories', label: 'Kategori Barang', icon: Tags },
          { id: 'stock_in', label: 'Barang Masuk', icon: ArrowDownToLine },
          { id: 'stock_out', label: 'Barang Keluar', icon: ArrowUpFromLine },
          { id: 'opname', label: 'Stock Opname', icon: ClipboardCheck }
        ]
      },
      {
        label: 'Analitik & Master',
        items: [
          { id: 'reports', label: 'Laporan & Kartu Stok', icon: FileBarChart2 },
          { id: 'master', label: 'Master Data', icon: Database }
        ]
      }
    ];

    if (isSuper) {
      groups.push({
        label: 'Administrasi',
        items: [
          { id: 'users', label: 'Manajemen Pengguna', icon: Users },
          { id: 'settings', label: 'Pengaturan Sistem', icon: Settings },
          { id: 'audit', label: 'Audit Log', icon: ShieldAlert }
        ]
      });
    }

    groups.push({
      label: 'Akun',
      items: [{ id: 'profile', label: 'Profil Saya', icon: UserCircle }]
    });

    return groups;
  }, [isPemohon, isSuper, cartCount]);

  // Menu mobile bottom navigation (4 menu paling sering dipakai)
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

  const handleMarkAllRead = async () => {
    try {
      await apiPost('mark_notification_read', { mark_all: true });
      refreshNotifications();
    } catch {
      // Abaikan
    }
  };

  const handleQuickSearchSubmit = (e) => {
    e.preventDefault();
    if (!quickSearch.trim()) return;
    navigate(isPemohon ? 'catalog' : 'items', { initialSearch: quickSearch.trim() });
    setQuickSearch('');
  };

  const renderSidebarNav = (isDrawer = false) => (
    <div className="flex flex-col h-full">
      {/* Brand Header */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 shrink-0">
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
              className="w-9 h-9 rounded-xl object-contain bg-white border border-slate-200 p-0.5 shrink-0"
            />
          ) : (
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-brand-600 to-indigo-800 text-white font-extrabold flex items-center justify-center shadow-sm shrink-0">
              GA
            </div>
          )}
          {(!collapsed || isDrawer) && (
            <div className="min-w-0">
              <div className="text-sm font-extrabold text-slate-900 dark:text-white truncate leading-tight">
                Inventory GA
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {settings?.nama_perusahaan || 'Gudang General Affairs'}
              </div>
            </div>
          )}
        </button>

        {isDrawer ? (
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Tutup menu"
            className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Perlebar sidebar' : 'Ciutkan sidebar'}
            className="hidden lg:flex p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        )}
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Menu Navigasi">
        {navGroups.map((group) => (
          <div key={group.label}>
            {(!collapsed || isDrawer) && (
              <div className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                {group.label}
              </div>
            )}
            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    title={collapsed && !isDrawer ? item.label : undefined}
                    onClick={() => handleNavClick(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition min-h-[44px] ${
                      isActive
                        ? 'bg-brand-600 text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80'
                    } ${collapsed && !isDrawer ? 'justify-center px-0' : ''}`}
                  >
                    <Icon className="w-5 h-5 shrink-0" />
                    {(!collapsed || isDrawer) && (
                      <>
                        <span className="truncate flex-1 text-left">{item.label}</span>
                        {item.badge ? (
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                              isActive ? 'bg-white/20 text-white' : 'bg-brand-100 text-brand-700 dark:bg-brand-950 dark:text-brand-300'
                            }`}
                          >
                            {item.badge}
                          </span>
                        ) : null}
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* User Footer */}
      <div className="p-3 border-t border-slate-200 dark:border-slate-800 shrink-0">
        <div
          className={`flex items-center gap-2.5 p-2 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 ${
            collapsed && !isDrawer ? 'justify-center' : ''
          }`}
        >
          {user?.foto_url ? (
            <img
              src={user.foto_url}
              alt={user.nama_lengkap}
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700"
            />
          ) : (
            <div className="w-9 h-9 rounded-full bg-brand-100 dark:bg-brand-950 text-brand-700 dark:text-brand-300 font-bold text-sm flex items-center justify-center shrink-0">
              {(user?.nama_lengkap || 'U').substring(0, 2).toUpperCase()}
            </div>
          )}
          {(!collapsed || isDrawer) && (
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-slate-900 dark:text-white truncate">{user?.nama_lengkap}</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{getRoleLabel(user?.role)}</div>
            </div>
          )}
          {(!collapsed || isDrawer) && (
            <button
              type="button"
              onClick={logout}
              title="Keluar"
              aria-label="Keluar dari aplikasi"
              className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950">
      {/* Desktop & Tablet Sidebar */}
      <aside
        className={`hidden md:flex flex-col fixed inset-y-0 left-0 z-30 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 transition-all duration-200 no-print ${
          collapsed ? 'w-[76px]' : 'w-64'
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
          <div className="w-72 max-w-[85vw] bg-white dark:bg-slate-900 h-full shadow-elevated">
            {renderSidebarNav(true)}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className={`flex-1 flex flex-col min-w-0 transition-all duration-200 ${collapsed ? 'md:pl-[76px]' : 'md:pl-64'}`}>
        {/* Topbar */}
        <header className="sticky top-0 z-20 h-16 bg-white/85 dark:bg-slate-900/85 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 px-4 lg:px-6 flex items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-2.5 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka menu navigasi"
              className="md:hidden p-2 -ml-1 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 min-w-[44px] min-h-[44px] flex items-center justify-center"
            >
              <Menu className="w-5 h-5" />
            </button>

            <form onSubmit={handleQuickSearchSubmit} className="relative flex-1 max-w-md hidden sm:block">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
                placeholder={isPemohon ? 'Cari barang di katalog...' : 'Cari kode / nama barang lalu Enter...'}
                className="w-full pl-10 pr-4 py-2 text-sm bg-slate-100/80 dark:bg-slate-800/80 border border-transparent focus:border-brand-500 focus:bg-white dark:focus:bg-slate-950 rounded-xl focus:outline-none transition"
              />
            </form>

            <div className="sm:hidden font-extrabold text-sm text-slate-900 dark:text-white truncate">
              Inventory GA
            </div>
          </div>

          {/* Right Topbar Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Cart button */}
            <button
              type="button"
              onClick={() => navigate('catalog', { openCart: true })}
              aria-label="Keranjang permintaan"
              className="relative p-2.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 min-w-[44px] min-h-[44px] flex items-center justify-center"
            >
              <ShoppingCart className="w-5 h-5" />
              {cartCount > 0 && (
                <span className="absolute top-1.5 right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-brand-600 text-white text-[10px] font-bold flex items-center justify-center">
                  {cartCount}
                </span>
              )}
            </button>

            {/* Theme toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
              className="p-2.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 min-w-[44px] min-h-[44px] flex items-center justify-center"
            >
              {theme === 'dark' ? <Sun className="w-5 h-5 text-amber-400" /> : <Moon className="w-5 h-5" />}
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
                className="relative p-2.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 min-w-[44px] min-h-[44px] flex items-center justify-center"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setNotifOpen(false)} />
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 max-w-[calc(100vw-2rem)] z-40 card shadow-elevated overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                      <span className="text-sm font-bold text-slate-900 dark:text-white">
                        Notifikasi {unreadCount > 0 ? `(${unreadCount})` : ''}
                      </span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={handleMarkAllRead}
                          className="text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline flex items-center gap-1"
                        >
                          <CheckCheck className="w-3.5 h-3.5" /> Tandai semua dibaca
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
                              n.is_read ? 'opacity-70' : 'bg-brand-50/50 dark:bg-brand-950/30'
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

            {/* Profile button */}
            <button
              type="button"
              onClick={() => navigate('profile')}
              className="hidden sm:flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              {user?.foto_url ? (
                <img src={user.foto_url} alt="" referrerPolicy="no-referrer" className="w-8 h-8 rounded-full object-cover" />
              ) : (
                <div className="w-8 h-8 rounded-full bg-brand-100 dark:bg-brand-950 text-brand-700 dark:text-brand-300 text-xs font-bold flex items-center justify-center">
                  {(user?.nama_lengkap || 'U').substring(0, 2).toUpperCase()}
                </div>
              )}
              <div className="text-left hidden lg:block">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-100 leading-tight max-w-[120px] truncate">
                  {user?.nama_lengkap}
                </div>
                <div className="text-[10px] text-slate-400">{getRoleLabel(user?.role)}</div>
              </div>
            </button>
          </div>
        </header>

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
        className="md:hidden fixed right-4 bottom-20 z-30 w-14 h-14 rounded-2xl bg-brand-600 hover:bg-brand-700 text-white shadow-elevated flex items-center justify-center active:scale-95 transition no-print"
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
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 px-2 pt-1.5 pb-safe flex items-center justify-around no-print"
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
                isActive ? 'text-brand-600 dark:text-brand-400' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-semibold mt-0.5">{item.label}</span>
              {item.badge > 0 && (
                <span className="absolute top-1 right-2 min-w-[16px] h-4 px-1 rounded-full bg-brand-600 text-white text-[9px] font-bold flex items-center justify-center">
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
