import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Search, ShoppingCart, Plus, Minus, Trash2, Send, Loader2,
  Package, X, ShoppingBag
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { apiPost } from '../services/api';
import { useDebounce } from '../hooks/useDebounce';
import { formatNumber, getStockBadgeClass } from '../utils/format';
import { getCategoryColor } from '../utils/theme';
import { EmptyState, ErrorState, SkeletonCard } from '../components/ui/CommonUI';
import { CategoryIcon } from '../components/ui/CategoryIcon';
import { ItemPhoto } from '../components/ui/ItemPhoto';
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
      <div className="card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-l-4 border-l-[#0284C7] bg-gradient-to-r from-[#E0F2FE]/80 via-[var(--color-surface)] to-[#EFF6FF]/70 dark:from-[#0C4A6E]/45 dark:via-[#111C2E] dark:to-[#172554]/30">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#0284C7] to-[#2563EB] text-white shadow-md shadow-sky-600/20 flex items-center justify-center shrink-0">
            <ShoppingBag className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-extrabold text-[var(--color-text)] tracking-tight">Katalog Barang Gudang GA</h1>
              {liveEnabled && (
                <span className="live-pill">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#15803D] dark:bg-[#4ADE80] animate-pulse" /> Stok Live
                </span>
              )}
            </div>
            <p className="text-sm text-[var(--color-text-secondary)] mt-0.5">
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
            <span className="ml-1 px-2 py-0.5 rounded-full bg-white/25 text-current text-xs font-extrabold">
              {cartCount}
            </span>
          )}
        </button>
      </div>

      {/* Search + Category Pills */}
      <div className="space-y-3">
        <div className="relative max-w-lg">
          <Search className="w-4 h-4 text-[var(--color-text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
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
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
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
                ? 'bg-[var(--color-primary)] text-[var(--color-primary-fg)] border-[var(--color-primary)]'
                : 'bg-[var(--color-surface)] text-[var(--color-text-secondary)] border-[var(--color-border)] hover:border-[var(--color-primary-border)]'
            }`}
          >
            Semua Kategori ({items.length})
          </button>
          {activeCategories.map((cat, idx) => {
            const active = categoryId === cat.id;
            const catColor = getCategoryColor(cat.warna, idx);
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryId(cat.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition min-h-[38px] border ${
                  active
                    ? 'text-white border-transparent'
                    : 'bg-[var(--color-surface)] text-[var(--color-text)] border-[var(--color-border)] hover:border-[var(--color-primary-border)]'
                }`}
                style={active ? { backgroundColor: catColor } : undefined}
              >
                <CategoryIcon name={cat.ikon} className="w-3.5 h-3.5" style={!active ? { color: catColor } : undefined} />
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
        <ErrorState message={error} onRetry={() => loadCatalog(false)} />
      ) : filteredItems.length === 0 ? (
        <EmptyState
          icon={Package}
          title="Barang tidak ditemukan"
          description="Coba ubah kata kunci pencarian atau pilih kategori lain."
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredItems.map((item, idx) => {
            const inCart = cart.find((c) => c.item_id === item.id);
            const outOfStock = item.stok_saat_ini <= 0;
            const catColor = getCategoryColor(item.warna_kategori, idx);

            return (
              <div
                key={item.id}
                className="card-hover overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="relative aspect-[4/3] bg-[var(--color-surface-subtle)] overflow-hidden">
                    {item.foto_url ? (
                      <img
                        src={item.foto_url}
                        alt={item.nama_barang}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center text-[var(--color-text-muted)]">
                        <CategoryIcon name={item.ikon_kategori} className="w-10 h-10 opacity-40" />
                        <span className="text-[11px] mt-1.5 opacity-60">{item.kode_barang}</span>
                      </div>
                    )}
                    <span
                      className="absolute top-3 left-3 px-2.5 py-1 rounded-lg text-[10px] font-bold text-white shadow-sm"
                      style={{ backgroundColor: catColor }}
                    >
                      {item.kode_kategori || item.nama_kategori}
                    </span>
                    <span className={`absolute top-3 right-3 badge shadow-sm ${getStockBadgeClass(item.stock_status)}`}>
                      {outOfStock ? 'Habis' : `${formatNumber(item.stok_saat_ini)} ${item.nama_satuan}`}
                    </span>
                  </div>

                  <div className="p-4">
                    <div className="text-[11px] font-semibold text-[var(--color-text-muted)]">{item.kode_barang}</div>
                    <h3 className="text-sm font-bold text-[var(--color-text)] mt-0.5 line-clamp-2">
                      {item.nama_barang}
                    </h3>
                    {(item.spesifikasi || item.deskripsi) && (
                      <p className="text-xs text-[var(--color-text-secondary)] mt-1 line-clamp-2">
                        {item.spesifikasi || item.deskripsi}
                      </p>
                    )}
                  </div>
                </div>

                <div className="px-4 pb-4">
                  {inCart ? (
                    <div className="flex items-center justify-between gap-2 p-1.5 rounded-xl bg-[var(--color-primary-soft)] border border-[var(--color-primary-border)]">
                      <button
                        type="button"
                        onClick={() => (inCart.qty <= 1 ? removeFromCart(item.id) : updateCartItem(item.id, { qty: inCart.qty - 1 }))}
                        aria-label="Kurangi jumlah"
                        className="w-9 h-9 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)] flex items-center justify-center text-[var(--color-text)]"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="text-sm font-extrabold text-[var(--color-primary)]">
                        {inCart.qty} {item.nama_satuan}
                      </span>
                      <button
                        type="button"
                        disabled={inCart.qty >= item.stok_saat_ini}
                        onClick={() => updateCartItem(item.id, { qty: inCart.qty + 1 })}
                        aria-label="Tambah jumlah"
                        className="w-9 h-9 rounded-lg bg-[var(--color-primary)] text-[var(--color-primary-fg)] disabled:opacity-40 flex items-center justify-center"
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

      {/* Modal Keranjang Permintaan */}
      <Modal
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        title={`Keranjang Permintaan (${cart.length} Jenis)`}
        subtitle="Atur jumlah sesuai kebutuhan (maksimal sebesar stok tersedia)."
        size="lg"
      >
        {cart.length === 0 ? (
          <div className="py-10 text-center">
            <ShoppingCart className="w-12 h-12 mx-auto text-[var(--color-text-muted)] opacity-50 mb-3" />
            <p className="text-sm font-bold text-[var(--color-text)]">Keranjang masih kosong</p>
            <p className="text-xs text-[var(--color-text-secondary)] mt-1">Pilih barang dari katalog terlebih dahulu.</p>
          </div>
        ) : (
          <form onSubmit={handleSubmitRequest} className="space-y-5">
            <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
              {cart.map((c) => (
                <div key={c.item_id} className="p-3.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <ItemPhoto src={c.foto_url} alt={c.nama_barang} className="w-12 h-12 rounded-xl" />
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[var(--color-text)] truncate">{c.nama_barang}</div>
                        <div className="text-xs text-[var(--color-text-secondary)]">
                          {c.kode_barang} • Maks tersedia: <b>{c.stok_tersedia} {c.nama_satuan}</b>
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFromCart(c.item_id)}
                      aria-label="Hapus item dari keranjang"
                      className="p-2 rounded-lg text-[var(--color-danger)] hover:bg-[var(--color-danger-soft)]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateCartItem(c.item_id, { qty: c.qty - 1 })}
                        className="w-9 h-9 rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-surface)] flex items-center justify-center text-[var(--color-text)]"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <input
                        type="number"
                        min={1}
                        max={c.stok_tersedia}
                        value={c.qty}
                        onChange={(e) => updateCartItem(c.item_id, { qty: Number(e.target.value) || 1 })}
                        className="w-20 h-9 text-center text-sm font-bold rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-surface)] text-[var(--color-text)]"
                      />
                      <button
                        type="button"
                        onClick={() => updateCartItem(c.item_id, { qty: c.qty + 1 })}
                        disabled={c.qty >= c.stok_tersedia}
                        className="w-9 h-9 rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-surface)] disabled:opacity-40 flex items-center justify-center text-[var(--color-text)]"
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[var(--color-border)]">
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
              <button type="button" onClick={clearCart} className="btn-ghost text-[var(--color-danger)]">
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
