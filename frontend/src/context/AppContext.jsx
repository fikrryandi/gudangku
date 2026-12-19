import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  apiPost,
  clearSession,
  getStoredSettings,
  getStoredToken,
  getStoredUser,
  saveSession,
  setUnauthorizedHandler,
  updateStoredSettings,
  updateStoredUser
} from '../services/api';
import { useToast } from './ToastContext';

const AppContext = createContext(null);
const THEME_KEY = 'inv_ga_theme';
const CART_KEY = 'inv_ga_cart';

export function AppProvider({ children }) {
  const toast = useToast();

  const [user, setUser] = useState(() => getStoredUser());
  const [settings, setSettings] = useState(() => getStoredSettings() || {
    nama_perusahaan: 'Sistem Inventory Gudang GA',
    logo_url: '',
    default_stok_minimum: 5,
    default_theme: 'light'
  });
  const [authLoading, setAuthLoading] = useState(Boolean(getStoredToken()));
  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  // Cache data master di memori frontend
  const [master, setMaster] = useState({
    categories: [],
    units: [],
    locations: [],
    departments: [],
    suppliers: []
  });
  const [masterLoaded, setMasterLoaded] = useState(false);

  // Notifikasi in-app
  const [notifications, setNotifications] = useState([]);

  // Keranjang permintaan barang (persisted di localStorage)
  const [cart, setCart] = useState(() => {
    try {
      const saved = localStorage.getItem(CART_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Navigasi halaman aktif & parameter lintas halaman (misal tombol Restock dari Dashboard)
  const [activePage, setActivePage] = useState('dashboard');
  const [pageParams, setPageParams] = useState({});

  const navigate = useCallback((page, params = {}) => {
    setActivePage(page);
    setPageParams(params);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Sinkronisasi kelas dark mode ke <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  // Sinkronisasi keranjang ke localStorage
  useEffect(() => {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
  }, [cart]);

  // Handler auto-logout saat sesi kadaluarsa di backend
  useEffect(() => {
    setUnauthorizedHandler((msg) => {
      setUser(null);
      setMasterLoaded(false);
      setNotifications([]);
      toast.warning(msg || 'Sesi berakhir. Silakan login kembali.');
    });
  }, [toast]);

  const refreshMaster = useCallback(async () => {
    if (!getStoredToken()) return;
    try {
      const res = await apiPost('bootstrap_master');
      setMaster(res.data);
      setMasterLoaded(true);
    } catch (err) {
      console.error('Gagal memuat data master:', err);
    }
  }, []);

  const refreshNotifications = useCallback(async () => {
    if (!getStoredToken()) return;
    try {
      const res = await apiPost('list_notifications');
      setNotifications(res.data || []);
    } catch {
      // Abaikan kegagalan background polling
    }
  }, []);

  // Verifikasi token tersimpan saat aplikasi pertama dibuka
  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setAuthLoading(false);
      return;
    }
    let mounted = true;
    (async () => {
      try {
        const res = await apiPost('me');
        if (!mounted) return;
        setUser(res.data.user);
        updateStoredUser(res.data.user);
        if (res.data.settings) {
          setSettings(res.data.settings);
          updateStoredSettings(res.data.settings);
        }
        await Promise.all([refreshMaster(), refreshNotifications()]);
      } catch {
        if (!mounted) return;
        clearSession();
        setUser(null);
      } finally {
        if (mounted) setAuthLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, [refreshMaster, refreshNotifications]);

  // Login
  const login = useCallback(async (username, password, remember = true) => {
    const res = await apiPost('login', { username, password }, { skipAuth: true });
    const { token, user: loggedUser, settings: appSettings } = res.data;
    saveSession(token, loggedUser, appSettings, remember);
    setUser(loggedUser);
    if (appSettings) {
      setSettings(appSettings);
      if (!localStorage.getItem(THEME_KEY) && appSettings.default_theme) {
        setTheme(appSettings.default_theme);
      }
    }
    setActivePage('dashboard');
    await Promise.all([refreshMaster(), refreshNotifications()]);
    return loggedUser;
  }, [refreshMaster, refreshNotifications]);

  // Logout
  const logout = useCallback(async () => {
    try {
      await apiPost('logout');
    } catch {
      // Tetap hapus sesi lokal meski jaringan error
    }
    clearSession();
    setUser(null);
    setMasterLoaded(false);
    setNotifications([]);
    setCart([]);
    setActivePage('dashboard');
    toast.info('Anda telah keluar dari sistem.');
  }, [toast]);

  // Helper Keranjang Permintaan
  const addToCart = useCallback((item, qty = 1) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.item_id === item.id);
      const maxStock = Number(item.stok_saat_ini || 0);
      if (maxStock <= 0) {
        toast.warning('Stok barang sedang habis.');
        return prev;
      }
      if (existing) {
        const nextQty = Math.min(maxStock, existing.qty + qty);
        if (nextQty === existing.qty) {
          toast.warning(`Jumlah maksimal sesuai stok tersedia (${maxStock} ${item.nama_satuan}).`);
        } else {
          toast.success(`Jumlah "${item.nama_barang}" diperbarui (${nextQty}).`);
        }
        return prev.map((c) => (c.item_id === item.id ? { ...c, qty: nextQty, stok_tersedia: maxStock } : c));
      }
      toast.success(`"${item.nama_barang}" ditambahkan ke keranjang.`);
      return [
        ...prev,
        {
          item_id: item.id,
          kode_barang: item.kode_barang,
          nama_barang: item.nama_barang,
          nama_satuan: item.nama_satuan,
          foto_url: item.foto_url || '',
          stok_tersedia: maxStock,
          qty: Math.min(maxStock, qty),
          catatan: ''
        }
      ];
    });
  }, [toast]);

  const updateCartItem = useCallback((itemId, patch) => {
    setCart((prev) =>
      prev.map((c) => {
        if (c.item_id !== itemId) return c;
        const next = { ...c, ...patch };
        if (next.qty < 1) next.qty = 1;
        if (next.qty > next.stok_tersedia) next.qty = next.stok_tersedia;
        return next;
      })
    );
  }, []);

  const removeFromCart = useCallback((itemId) => {
    setCart((prev) => prev.filter((c) => c.item_id !== itemId));
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const value = {
    user,
    setUser: (nextUser) => {
      setUser(nextUser);
      if (nextUser) updateStoredUser(nextUser);
    },
    settings,
    setSettings: (nextSettings) => {
      setSettings(nextSettings);
      if (nextSettings) updateStoredSettings(nextSettings);
    },
    authLoading,
    login,
    logout,
    theme,
    toggleTheme,
    master,
    masterLoaded,
    refreshMaster,
    notifications,
    unreadCount: notifications.filter((n) => !n.is_read).length,
    refreshNotifications,
    cart,
    cartCount: cart.reduce((sum, c) => sum + c.qty, 0),
    addToCart,
    updateCartItem,
    removeFromCart,
    clearCart,
    activePage,
    pageParams,
    navigate
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp harus dipakai di dalam AppProvider');
  return ctx;
}
