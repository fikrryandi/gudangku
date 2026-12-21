import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Search, ShoppingCart, Plus, Minus, Trash2, Send, Loader2,
  Package, CheckCircle2, X
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { apiPost } from '../services/api';
import { useDebounce } from '../hooks/useDebounce';
import { formatNumber, getStockBadgeClass } from '../utils/format';
import { EmptyState, ErrorState, SkeletonCard } from '../components/ui/CommonUI';
import { ItemPhoto } from '../components/ui/ItemPhoto';
import { CategoryIcon } from '../components/ui/CategoryIcon';
import { Modal } from '../components/ui/Modal';

export function CatalogPage() {
  const {
    user, master, pageParams, navigate, liveTick, liveEnabled,
    cart, cartCount, addToCart, updateCartItem, removeFromCart, clearCart, refreshNotifications
  } = useApp();
  const toast = useToast();

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState(pageParams?.initialSearch || '');
  const [categoryId, setCategoryId] = useState('');
  const [cartOpen, setCartOpen] = useState(Boolean(pageParams?.openCart));
  const [keperluan, setKeperluan] = useState('');
  const [departemenId, setDepartemenId] = useState(user?.departemen_id || '');
  const [submitting, setSubmitting] = useState(false);

  const debouncedSearch = useDebounce(search, 220);

  const loadCatalog = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setError('');
    }
    try {
      const res = await apiPost('list_items', { status: 'Aktif' });
      setItems(res.data || []);
    } catch (err) {
      if (!silent) setError(err.message || 'Gagal memuat katalog barang.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCatalog(false);
  }, [loadCatalog]);

  // Sinkronisasi ketersediaan stok katalog secara live
  useEffect(() => {
    if (liveTick > 0) loadCatalog(true);
  }, [liveTick, loadCatalog]);

  useEffect(() => {
    if (pageParams?.openCart) setCartOpen(true);
    if (pageParams?.initialSearch) setSearch(pageParams.initialSearch);
  }, [pageParams]);

  const activeCategories = useMemo(
    () => (master.categories || []).filter((c) => c.status === 'Aktif'),
    [master.categories]
  );

  const filteredItems = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return items.filter((it) => {
      if (categoryId && it.kategori_id !== categoryId) return false;
      if (q) {
        const hay = `${it.kode_barang} ${it.nama_barang} ${it.nama_kategori} ${it.deskripsi} ${it.spesifikasi}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, categoryId, debouncedSearch]);

  const handleSubmitRequest = async (e) => {
    e.preventDefault();
    if (cart.length === 0) {
      toast.warning('Keranjang permintaan masih kosong.');
      return;
    }
    if (!keperluan.trim()) {
      toast.warning('Mohon isi keperluan / alasan permintaan barang.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiPost('create_request', {
        departemen_id: departemenId || user?.departemen_id || '',
        keperluan: keperluan.trim(),
        items: cart.map((c) => ({
          item_id: c.item_id,
          qty_diminta: c.qty,
          catatan: c.catatan || ''
        }))
      });
      clearCart();
      setKeperluan('');
      setCartOpen(false);
      refreshNotifications();
      toast.success(`Permintaan ${res.data.no_request} berhasil diajukan!`);
      navigate('requests');
    } catch (err) {
      toast.error(err.message || 'Gagal mengirim permintaan.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Bersih & Cute Pastel Pink */}
      <div className="card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-white via-pink-50/60 to-fuchsia-50/50 dark:from-slate-900 dark:via-slate-900 dark:to-pink-950/30">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-fuchsia-500 via-pink-500 to-rose-400 text-white flex items-center justify-center shadow-md shadow-pink-500/25 shrink-0">
            <ShoppingCart className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">Katalog Barang Gudang GA</h1>
              {liveEnabled && (
                <span className="live-pill">
                  <span className="w-1.5 h-1.5 rounded-full bg-pink-500 animate-pulse" /> Stok Live
                </span>
              )}
            </div>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Pilih barang yang dibutuhkan ke keranjang lalu ajukan permintaan dalam 1 formulir.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setCartOpen(true)}
          className="btn-primary relative self-start sm:self-auto shrink-0"
        >
          <ShoppingCart className="w-4 h-4" />
          Keranjang Permintaan
          {cartCount > 0 && (
            <span className="ml-1 px-2 py-0.5 rounded-full bg-white text-pink-600 text-xs font-extrabold">
              {cartCount}
            </span>
          )}
        </button>
      </div>

      {/* Search + Category Pills (Mobile-Friendly Horizontal Scroll) */}
      <div className="space-y-3">
        <div className="relative max-w-lg">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama barang, kode, atau spesifikasi..."
            className="input pl-10 pr-10"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Hapus pencarian"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1.5">
          <button
            type="button"
            onClick={() => setCategoryId('')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition min-h-[38px] border ${
              categoryId === ''
                ? 'bg-brand-600 text-white border-brand-600 shadow-xs'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-brand-300'
            }`}
          >
            Semua Kategori ({items.length})
          </button>
          {activeCategories.map((cat) => {
            const active = categoryId === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryId(cat.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition min-h-[38px] border ${
                  active
                    ? 'text-white border-transparent shadow-xs'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:border-slate-300'
                }`}
                style={active ? { backgroundColor: cat.warna || '#4f46e5' } : undefined}
              >
                <CategoryIcon name={cat.ikon} className="w-3.5 h-3.5" style={!active ? { color: cat.warna } : undefined} />
                {cat.nama_kategori}
              </button>
            );
          })}
        </div>
      </div>

      {/* Catalog Grid */}
      {loading ? (
        <SkeletonCard count={8} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadCatalog} />
      ) : filteredItems.length === 0 ? (
        <EmptyState
          icon={Package}
          title="Barang tidak ditemukan"
          description="Coba ubah kata kunci pencarian atau pilih kategori lain."
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredItems.map((item) => {
            const inCart = cart.find((c) => c.item_id === item.id);
            const outOfStock = item.stok_saat_ini <= 0;

            return (
              <div
                key={item.id}
                className="card overflow-hidden flex flex-col justify-between hover:border-brand-300 dark:hover:border-brand-700 transition"
              >
                <div>
                  <div className="relative aspect-[4/3] bg-slate-100 dark:bg-slate-800/70 overflow-hidden">
                    {item.foto_url ? (
                      <img
                        src={item.foto_url}
                        alt={item.nama_barang}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center text-slate-400">
                        <CategoryIcon name={item.ikon_kategori} className="w-10 h-10 opacity-40" />
                        <span className="text-[11px] mt-1.5 opacity-60">{item.kode_barang}</span>
                      </div>
                    )}
                    <span
                      className="absolute top-3 left-3 px-2.5 py-1 rounded-lg text-[10px] font-bold text-white shadow-xs"
                      style={{ backgroundColor: item.warna_kategori || '#4f46e5' }}
                    >
                      {item.kode_kategori || item.nama_kategori}
                    </span>
                    <span className={`absolute top-3 right-3 badge shadow-xs ${getStockBadgeClass(item.stock_status)}`}>
                      {outOfStock ? 'Habis' : `${formatNumber(item.stok_saat_ini)} ${item.nama_satuan}`}
                    </span>
                  </div>

                  <div className="p-4">
                    <div className="text-[11px] font-semibold text-slate-400">{item.kode_barang}</div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5 line-clamp-2">
                      {item.nama_barang}
                    </h3>
                    {(item.spesifikasi || item.deskripsi) && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                        {item.spesifikasi || item.deskripsi}
                      </p>
                    )}
                  </div>
                </div>

                <div className="px-4 pb-4">
                  {inCart ? (
                    <div className="flex items-center justify-between gap-2 p-1.5 rounded-xl bg-brand-50 dark:bg-brand-950/50 border border-brand-200 dark:border-brand-800">
                      <button
                        type="button"
                        onClick={() => (inCart.qty <= 1 ? removeFromCart(item.id) : updateCartItem(item.id, { qty: inCart.qty - 1 }))}
                        aria-label="Kurangi jumlah"
                        className="w-9 h-9 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="text-sm font-extrabold text-brand-700 dark:text-brand-300">
                        {inCart.qty} {item.nama_satuan}
                      </span>
                      <button
                        type="button"
                        disabled={inCart.qty >= item.stok_saat_ini}
                        onClick={() => updateCartItem(item.id, { qty: inCart.qty + 1 })}
                        aria-label="Tambah jumlah"
                        className="w-9 h-9 rounded-lg bg-brand-600 text-white disabled:opacity-40 flex items-center justify-center"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={outOfStock}
                      onClick={() => addToCart(item, 1)}
                      className="btn-primary w-full btn-sm min-h-[42px]"
                    >
                      <ShoppingCart className="w-4 h-4" />
                      {outOfStock ? 'Stok Kosong' : 'Tambah ke Keranjang'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal / Bottom Sheet Keranjang Permintaan */}
      <Modal
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        title={`Keranjang Permintaan (${cart.length} Jenis)`}
        subtitle="Atur jumlah sesuai kebutuhan (maksimal sebesar stok tersedia)."
        size="lg"
      >
        {cart.length === 0 ? (
          <div className="py-10 text-center">
            <ShoppingCart className="w-12 h-12 mx-auto text-slate-300 dark:text-slate-600 mb-3" />
            <p className="text-sm font-bold text-slate-700 dark:text-slate-200">Keranjang masih kosong</p>
            <p className="text-xs text-slate-400 mt-1">Pilih barang dari katalog terlebih dahulu.</p>
          </div>
        ) : (
          <form onSubmit={handleSubmitRequest} className="space-y-5">
            <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
              {cart.map((c) => (
                <div key={c.item_id} className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <ItemPhoto src={c.foto_url} alt={c.nama_barang} className="w-12 h-12 rounded-xl" />
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-slate-900 dark:text-white truncate">{c.nama_barang}</div>
                        <div className="text-xs text-slate-400">
                          {c.kode_barang} • Maks tersedia: <b>{c.stok_tersedia} {c.nama_satuan}</b>
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFromCart(c.item_id)}
                      aria-label="Hapus item dari keranjang"
                      className="p-2 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateCartItem(c.item_id, { qty: c.qty - 1 })}
                        className="w-9 h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <input
                        type="number"
                        min={1}
                        max={c.stok_tersedia}
                        value={c.qty}
                        onChange={(e) => updateCartItem(c.item_id, { qty: Number(e.target.value) || 1 })}
                        className="w-20 h-9 text-center text-sm font-bold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                      <button
                        type="button"
                        onClick={() => updateCartItem(c.item_id, { qty: c.qty + 1 })}
                        disabled={c.qty >= c.stok_tersedia}
                        className="w-9 h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 disabled:opacity-40 flex items-center justify-center"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <input
                      type="text"
                      value={c.catatan}
                      onChange={(e) => updateCartItem(c.item_id, { catatan: e.target.value })}
                      placeholder="Catatan khusus item ini (opsional)..."
                      className="input min-h-[36px] py-1.5 text-xs flex-1"
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div>
                <label className="label">Departemen Pemohon</label>
                <select
                  value={departemenId}
                  onChange={(e) => setDepartemenId(e.target.value)}
                  className="input"
                >
                  <option value="">-- Pilih Departemen --</option>
                  {(master.departments || [])
                    .filter((d) => d.status === 'Aktif')
                    .map((d) => (
                      <option key={d.id} value={d.id}>{d.nama_departemen}</option>
                    ))}
                </select>
              </div>
              <div>
                <label className="label">Keperluan / Alasan Permintaan *</label>
                <input
                  type="text"
                  required
                  value={keperluan}
                  onChange={(e) => setKeperluan(e.target.value)}
                  placeholder="Contoh: Kebutuhan rapat bulanan & operasional shift 1"
                  className="input"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button type="button" onClick={clearCart} className="btn-ghost text-rose-600">
                Kosongkan Keranjang
              </button>
              <div className="flex gap-2">
                <button type="button" onClick={() => setCartOpen(false)} className="btn-secondary">
                  Lanjut Pilih
                </button>
                <button type="submit" disabled={submitting} className="btn-primary">
                  {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  Ajukan Permintaan ({cartCount} Unit)
                </button>
              </div>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
