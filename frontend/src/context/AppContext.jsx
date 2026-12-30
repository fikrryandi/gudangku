import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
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
import {
  initAudioUnlock,
  playLowStockSound,
  playNewRequestSound,
  playSoftPing,
  showBrowserNotification
} from '../utils/sound';

const AppContext = createContext(null);
const THEME_KEY = 'inv_ga_theme';
const CART_KEY = 'inv_ga_cart';
const PO_CART_KEY = 'inv_ga_po_cart';
const SOUND_KEY = 'inv_ga_sound_enabled';
const LIVE_KEY = 'inv_ga_live_enabled';
const LIVE_INTERVAL_MS = 12000; // Sinkronisasi realtime tiap 12 detik saat tab aktif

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
    return 'light';
  });

  // Pengaturan Live Realtime & Suara Notifikasi
  const [liveEnabled, setLiveEnabled] = useState(() => localStorage.getItem(LIVE_KEY) !== '0');
  const [soundEnabled, setSoundEnabled] = useState(() => localStorage.getItem(SOUND_KEY) !== '0');
  const [liveTick, setLiveTick] = useState(0);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const [lowStockSummary, setLowStockSummary] = useState({ count: 0, items: [] });

  // Refs untuk mendeteksi item/notifikasi BARU secara akurat tanpa duplikasi bunyi
  const seenNotifIdsRef = useRef(new Set());
  const notifInitializedRef = useRef(false);
  const seenLowStockIdsRef = useRef(new Set());
  const lowStockInitializedRef = useRef(false);
  const soundEnabledRef = useRef(soundEnabled);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
    localStorage.setItem(SOUND_KEY, soundEnabled ? '1' : '0');
  }, [soundEnabled]);

  useEffect(() => {
    localStorage.setItem(LIVE_KEY, liveEnabled ? '1' : '0');
  }, [liveEnabled]);

  useEffect(() => {
    initAudioUnlock();
  }, []);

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

  // Keranjang permintaan barang (stok gudang)
  const [cart, setCart] = useState(() => {
    try {
      const saved = localStorage.getItem(CART_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Keranjang pengajuan PO (Katalog Barang PO)
  const [poCart, setPoCart] = useState(() => {
    try {
      const saved = localStorage.getItem(PO_CART_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [activePage, setActivePage] = useState('dashboard');
  const [pageParams, setPageParams] = useState({});

  const navigate = useCallback((page, params = {}) => {
    setActivePage(page);
    setPageParams(params);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      if (next) {
        playSoftPing();
        toast.success('Suara notifikasi diaktifkan.');
      } else {
        toast.info('Suara notifikasi dibisukan.');
      }
      return next;
    });
  }, [toast]);

  const toggleLive = useCallback(() => {
    setLiveEnabled((prev) => {
      const next = !prev;
      toast.info(next ? 'Mode Live Realtime aktif (update otomatis).' : 'Mode Live Realtime dijeda.');
      return next;
    });
  }, [toast]);

  useEffect(() => {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    localStorage.setItem(PO_CART_KEY, JSON.stringify(poCart));
  }, [poCart]);

  useEffect(() => {
    setUnauthorizedHandler((msg) => {
      setUser(null);
      setMasterLoaded(false);
      setNotifications([]);
      notifInitializedRef.current = false;
      seenNotifIdsRef.current.clear();
      lowStockInitializedRef.current = false;
      seenLowStockIdsRef.current.clear();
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

  /**
   * Memuat notifikasi dan otomatis membunyikan suara + toast + browser notification
   * bila muncul permintaan baru, peringatan stok menipis, atau update status.
   */
  const refreshNotifications = useCallback(async (isLivePoll = false) => {
    if (!getStoredToken()) return;
    try {
      const res = await apiPost('list_notifications', {}, { timeoutMs: 25000 });
      const list = res.data || [];
      setNotifications(list);

      if (!notifInitializedRef.current) {
        list.forEach((n) => seenNotifIdsRef.current.add(n.id));
        notifInitializedRef.current = true;
        return;
      }

      const freshUnread = list.filter((n) => !n.is_read && !seenNotifIdsRef.current.has(n.id));
      if (freshUnread.length > 0) {
        freshUnread.forEach((n) => seenNotifIdsRef.current.add(n.id));

        const hasNewRequest = freshUnread.some((n) => /permintaan baru|pengajuan po baru|menunggu approval po/i.test(n.judul || ''));
        const hasLowStock = freshUnread.some((n) => /stok menipis|stok habis/i.test(n.judul || ''));

        if (soundEnabledRef.current) {
          if (hasNewRequest) playNewRequestSound();
          else if (hasLowStock) playLowStockSound();
          else playSoftPing();
        }

        // Tampilkan toast & notifikasi desktop untuk maksimal 2 notifikasi terbaru
        freshUnread.slice(0, 2).forEach((n) => {
          if (/stok menipis|stok habis/i.test(n.judul || '')) {
            toast.warning(`${n.judul}: ${n.pesan}`);
          } else if (/permintaan baru|pengajuan po baru|menunggu approval po/i.test(n.judul || '')) {
            toast.info(`🔔 ${n.judul} — ${n.pesan}`);
          } else {
            toast.success(`${n.judul} — ${n.pesan}`);
          }
          showBrowserNotification(n.judul, n.pesan);
        });
      }

      if (isLivePoll) {
        setLastSyncedAt(new Date());
      }
    } catch {
      // Abaikan kegagalan polling latar belakang
    }
  }, [toast]);

  /**
   * Memeriksa kondisi stok menipis/habis secara realtime untuk Admin GA & Super Admin.
   */
  const checkLowStockLive = useCallback(async (isLivePoll = false) => {
    if (!getStoredToken()) return;
    const currentUser = getStoredUser();
    if (!currentUser || currentUser.role === 'PEMOHON' || currentUser.role === 'DEPT_HEAD') return;

    try {
      const res = await apiPost('list_items', { status: 'Aktif' }, { timeoutMs: 25000 });
      const allItems = res.data || [];
      const critical = allItems.filter((it) => it.stock_status === 'Menipis' || it.stock_status === 'Habis');
      setLowStockSummary({ count: critical.length, items: critical });

      if (!lowStockInitializedRef.current) {
        critical.forEach((it) => seenLowStockIdsRef.current.add(`${it.id}:${it.stok_saat_ini}`));
        lowStockInitializedRef.current = true;
        return;
      }

      // Deteksi barang baru yang turun ke kondisi menipis/habis
      const newlyCritical = critical.filter((it) => !seenLowStockIdsRef.current.has(`${it.id}:${it.stok_saat_ini}`));
      if (newlyCritical.length > 0) {
        newlyCritical.forEach((it) => seenLowStockIdsRef.current.add(`${it.id}:${it.stok_saat_ini}`));
        if (soundEnabledRef.current) {
          playLowStockSound();
        }
        const names = newlyCritical.slice(0, 2).map((i) => `${i.nama_barang} (sisa ${i.stok_saat_ini})`).join(', ');
        toast.warning(`⚠️ Stok Menipis! ${names}`);
        showBrowserNotification('Peringatan Stok Menipis', `${names} perlu segera di-restock.`);
      }
    } catch {
      // Abaikan error polling latar belakang
    }
  }, [toast]);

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
        setLastSyncedAt(new Date());
        await Promise.all([refreshMaster(), refreshNotifications(false), checkLowStockLive(false)]);
      } catch {
        if (!mounted) return;
        clearSession();
        setUser(null);
      } finally {
        if (mounted) setAuthLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, [refreshMaster, refreshNotifications, checkLowStockLive]);

  // Mesin Live Polling Realtime (otomatis jeda saat tab tidak aktif)
  useEffect(() => {
    if (!user || user.must_change_password || !liveEnabled) return;

    const runSync = async () => {
      if (document.visibilityState !== 'visible') return;
      await refreshNotifications(true);
      setLiveTick((t) => t + 1);
      setLastSyncedAt(new Date());
      // Cek stok menipis hanya untuk Admin GA & Super Admin
      if (user.role === 'SUPER_ADMIN' || user.role === 'ADMIN_GA') {
        checkLowStockLive(true);
      }
    };

    const intervalId = setInterval(runSync, LIVE_INTERVAL_MS);
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        runSync();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [user, liveEnabled, refreshNotifications, checkLowStockLive]);

  const triggerLiveRefreshNow = useCallback(async () => {
    await refreshNotifications(true);
    if (user && (user.role === 'SUPER_ADMIN' || user.role === 'ADMIN_GA')) {
      await checkLowStockLive(true);
    }
    setLiveTick((t) => t + 1);
    setLastSyncedAt(new Date());
  }, [user, refreshNotifications, checkLowStockLive]);

  const login = useCallback(async (username, password, remember = true) => {
    const res = await apiPost('login', { username, password }, { skipAuth: true });
    const { token, user: loggedUser, settings: appSettings } = res.data;
    saveSession(token, loggedUser, appSettings, remember);
    notifInitializedRef.current = false;
    seenNotifIdsRef.current.clear();
    lowStockInitializedRef.current = false;
    seenLowStockIdsRef.current.clear();
    setUser(loggedUser);
    if (appSettings) {
      setSettings(appSettings);
      if (!localStorage.getItem(THEME_KEY) && appSettings.default_theme) {
        setTheme(appSettings.default_theme);
      }
    }
    setActivePage('dashboard');
    setLastSyncedAt(new Date());
    await Promise.all([refreshMaster(), refreshNotifications(false), checkLowStockLive(false)]);
    return loggedUser;
  }, [refreshMaster, refreshNotifications, checkLowStockLive]);

  const logout = useCallback(async () => {
    try {
      await apiPost('logout');
    } catch {
      // Tetap hapus sesi lokal
    }
    clearSession();
    setUser(null);
    setMasterLoaded(false);
    setNotifications([]);
    setLowStockSummary({ count: 0, items: [] });
    notifInitializedRef.current = false;
    seenNotifIdsRef.current.clear();
    lowStockInitializedRef.current = false;
    seenLowStockIdsRef.current.clear();
    setCart([]);
    setPoCart([]);
    setActivePage('dashboard');
    toast.info('Anda telah keluar dari sistem.');
  }, [toast]);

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

  const addToPOCart = useCallback((item, qty = 1) => {
    setPoCart((prev) => {
      const existing = prev.find((c) => c.po_catalog_id === item.id);
      if (existing) {
        const nextQty = existing.qty + qty;
        toast.success(`Jumlah "${item.nama_barang}" di Keranjang PO diperbarui (${nextQty}).`);
        return prev.map((c) => (c.po_catalog_id === item.id ? { ...c, qty: nextQty } : c));
      }
      toast.success(`"${item.nama_barang}" ditambahkan ke Keranjang PO.`);
      return [
        ...prev,
        {
          po_catalog_id: item.id,
          kode_barang: item.kode_barang || '',
          nama_barang: item.nama_barang,
          kategori_id: item.kategori_id || '',
          nama_kategori: item.nama_kategori || 'Umum',
          spesifikasi: item.spesifikasi || '',
          satuan: item.satuan || 'Pcs',
          estimasi_harga_satuan: Number(item.estimasi_harga || 0),
          foto_url: item.foto_url || '',
          link_pendukung: item.link_referensi || '',
          qty: Math.max(1, qty),
          catatan: ''
        }
      ];
    });
  }, [toast]);

  const updatePOCartItem = useCallback((catalogId, patch) => {
    setPoCart((prev) =>
      prev.map((c) => {
        if (c.po_catalog_id !== catalogId) return c;
        const next = { ...c, ...patch };
        if (next.qty < 1) next.qty = 1;
        return next;
      })
    );
  }, []);

  const removeFromPOCart = useCallback((catalogId) => {
    setPoCart((prev) => prev.filter((c) => c.po_catalog_id !== catalogId));
  }, []);

  const clearPOCart = useCallback(() => setPoCart([]), []);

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
    liveEnabled,
    toggleLive,
    soundEnabled,
    toggleSound,
    liveTick,
    lastSyncedAt,
    triggerLiveRefreshNow,
    lowStockSummary,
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
    poCart,
    poCartCount: poCart.reduce((sum, c) => sum + c.qty, 0),
    addToPOCart,
    updatePOCartItem,
    removeFromPOCart,
    clearPOCart,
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
