import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Search, ShoppingCart, Plus, Minus, Trash2, Send, Loader2,
  Package, X, MapPin, CheckCircle2, BadgeCheck, SlidersHorizontal,
  ArrowRight, ShoppingBag, Check, Info, MessageSquare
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

/**
 * Katalog Barang Gudang GA — Gaya Marketplace (Shopee / Tokopedia):
 * - Search bar besar + urutkan + strip kategori ikon horizontal
 * - Grid kartu produk padat (2 kolom mobile, 3-5 kolom desktop) + Quick View Detail Produk
 * - Floating bottom checkout bar ala marketplace saat keranjang terisi
 * - Keranjang 2-kolom ala Shopee/Tokopedia dengan Checkbox Pilih Semua, Catatan per item, & Ringkasan Pengajuan
 */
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
  const [sortBy, setSortBy] = useState('available'); // available | name_asc | stock_desc

  // Quick View Product Modal
  const [previewItem, setPreviewItem] = useState(null);
  const [previewQty, setPreviewQty] = useState(1);

  // Marketplace Cart Modal
  const [cartOpen, setCartOpen] = useState(Boolean(pageParams?.openCart));
  const [selectedIds, setSelectedIds] = useState([]);
  const [keperluan, setKeperluan] = useState('');
  const [departemenId, setDepartemenId] = useState(user?.departemen_id || '');
  const [submitting, setSubmitting] = useState(false);

  const debouncedSearch = useDebounce(search, 200);

  const loadCatalog = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setError('');
    }
    try {
      const res = await apiPost('list_items', { status: 'Aktif', scope: 'catalog' });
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
    if (liveTick > 0 && !cartOpen) loadCatalog(true);
  }, [liveTick, cartOpen, loadCatalog]);

  useEffect(() => {
    if (pageParams?.openCart) setCartOpen(true);
    if (pageParams?.initialSearch) setSearch(pageParams.initialSearch);
  }, [pageParams]);

  // Sinkronkan checkbox item terpilih saat keranjang dibuka atau item baru ditambahkan
  useEffect(() => {
    setSelectedIds((prev) => {
      const validIds = cart.map((c) => c.item_id);
      if (prev.length === 0 && validIds.length > 0) return validIds;
      const kept = prev.filter((id) => validIds.includes(id));
      const newlyAdded = validIds.filter((id) => !prev.includes(id));
      return [...kept, ...newlyAdded];
    });
  }, [cart]);

  const activeCategories = useMemo(
    () => (master.categories || []).filter((c) => c.status === 'Aktif'),
    [master.categories]
  );

  const filteredItems = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    const list = items.filter((it) => {
      if (categoryId && it.kategori_id !== categoryId) return false;
      if (q) {
        const hay = `${it.kode_barang} ${it.nama_barang} ${it.nama_kategori} ${it.deskripsi} ${it.spesifikasi} ${it.nama_lokasi}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'name_asc') {
      list.sort((a, b) => String(a.nama_barang).localeCompare(String(b.nama_barang)));
    } else if (sortBy === 'stock_desc') {
      list.sort((a, b) => Number(b.stok_saat_ini || 0) - Number(a.stok_saat_ini || 0));
    } else {
      // Tersedia di atas, stok habis di bawah
      list.sort((a, b) => {
        const aAvail = a.stok_saat_ini > 0 ? 1 : 0;
        const bAvail = b.stok_saat_ini > 0 ? 1 : 0;
        if (bAvail !== aAvail) return bAvail - aAvail;
        return String(a.nama_barang).localeCompare(String(b.nama_barang));
      });
    }
    return list;
  }, [items, categoryId, debouncedSearch, sortBy]);

  const selectedCartItems = useMemo(
    () => cart.filter((c) => selectedIds.includes(c.item_id)),
    [cart, selectedIds]
  );

  const selectedTotalQty = useMemo(
    () => selectedCartItems.reduce((sum, c) => sum + Number(c.qty || 0), 0),
    [selectedCartItems]
  );

  const allSelected = cart.length > 0 && selectedIds.length === cart.length;

  const toggleSelectAll = () => {
    if (allSelected) setSelectedIds([]);
    else setSelectedIds(cart.map((c) => c.item_id));
  };

  const toggleSelectItem = (itemId) => {
    setSelectedIds((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId]
    );
  };

  const handleRemoveSelected = () => {
    selectedIds.forEach((id) => removeFromCart(id));
    setSelectedIds([]);
  };

  const openPreview = (item) => {
    setPreviewItem(item);
    setPreviewQty(1);
  };

  const handleSubmitRequest = async (e) => {
    e.preventDefault();
    if (selectedCartItems.length === 0) {
      toast.warning('Centang minimal 1 barang di keranjang untuk diajukan.');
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
        items: selectedCartItems.map((c) => ({
          item_id: c.item_id,
          qty_diminta: c.qty,
          catatan: c.catatan || ''
        }))
      });

      // Hapus hanya item yang di-checkout (mirip Shopee/Tokopedia!)
      if (selectedCartItems.length === cart.length) {
        clearCart();
      } else {
        selectedCartItems.forEach((c) => removeFromCart(c.item_id));
      }

      setKeperluan('');
      setCartOpen(false);
      refreshNotifications();
      if (res.data?.split_count > 1 && Array.isArray(res.data.created_requests)) {
        const reqNumbers = res.data.created_requests.map((r) => r.no_request).join(', ');
        toast.success(`Permintaan otomatis dipisah ke ${res.data.split_count} PIC kategori: ${reqNumbers}`);
      } else {
        toast.success(`Permintaan ${res.data.no_request} berhasil diajukan!`);
      }
      navigate('requests');
    } catch (err) {
      toast.error(err.message || 'Gagal mengirim permintaan.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={`space-y-4 ${cartCount > 0 ? 'pb-20' : ''}`}>
      {/* ==================== MARKETPLACE TOP SEARCH & SWITCH BAR ==================== */}
      <div className="card p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          {/* Search Bar Besar ala Tokopedia/Shopee */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[var(--color-primary)] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari barang stok gudang (misal: kertas HVS, helm safety, baterai)..."
              className="input pl-10 pr-10 bg-[var(--color-surface-subtle)] border-[var(--color-primary-border)] focus:bg-[var(--color-surface)]"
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

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Sort Select */}
            <div className="relative flex items-center">
              <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--color-text-secondary)] absolute left-3 pointer-events-none" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                aria-label="Urutkan katalog"
                className="input pl-8 pr-3 min-h-[38px] py-1.5 text-xs font-semibold w-auto"
              >
                <option value="available">Urutkan: Stok Tersedia</option>
                <option value="stock_desc">Stok Terbanyak</option>
                <option value="name_asc">Nama A - Z</option>
              </select>
            </div>

            {/* Switch ke Katalog PO */}
            <button
              type="button"
              onClick={() => navigate('po_catalog')}
              className="btn-secondary btn-sm"
            >
              <ShoppingBag className="w-4 h-4 text-[var(--color-primary)]" /> Katalog PO
            </button>

            {/* Tombol Keranjang */}
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="btn-primary btn-sm relative"
            >
              <ShoppingCart className="w-4 h-4" />
              <span>Keranjang</span>
              {cartCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-white text-[#2563EB] text-[11px] font-extrabold leading-none">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Strip Kategori Horizontal ala Shopee/Tokopedia */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-0.5">
          <button
            type="button"
            onClick={() => setCategoryId('')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition border shrink-0 ${
              categoryId === ''
                ? 'bg-[var(--color-primary)] text-[var(--color-primary-fg)] border-[var(--color-primary)] shadow-sm'
                : 'bg-[var(--color-surface-subtle)] text-[var(--color-text-secondary)] border-[var(--color-border)] hover:border-[var(--color-primary-border)]'
            }`}
          >
            <Package className="w-3.5 h-3.5" />
            <span>Semua ({items.length})</span>
          </button>
          {activeCategories.map((cat, idx) => {
            const active = categoryId === cat.id;
            const catColor = getCategoryColor(cat.warna, idx);
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryId(cat.id)}
                className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition border shrink-0 ${
                  active
                    ? 'text-white border-transparent shadow-sm'
                    : 'bg-[var(--color-surface-subtle)] text-[var(--color-text)] border-[var(--color-border)] hover:border-[var(--color-primary-border)]'
                }`}
                style={active ? { backgroundColor: catColor } : undefined}
              >
                <span
                  className="w-5 h-5 rounded-md flex items-center justify-center shrink-0"
                  style={active ? { backgroundColor: 'rgba(255,255,255,0.2)' } : { backgroundColor: `${catColor}18`, color: catColor }}
                >
                  <CategoryIcon name={cat.ikon} className="w-3.5 h-3.5" />
                </span>
                <span>{cat.nama_kategori}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Info Strip Ringkas */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[var(--color-text-secondary)]">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 font-bold text-[var(--color-primary)]">
            <BadgeCheck className="w-4 h-4" /> Official Stok Gudang GA
          </span>
          <span>•</span>
          <span>Menampilkan <b>{filteredItems.length}</b> produk</span>
          {liveEnabled && (
            <span className="hidden sm:inline-flex items-center gap-1 text-[var(--color-success)] font-semibold">
              • <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-success)] animate-pulse" /> Stok Real-Time
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => navigate('po_catalog')}
          className="text-xs font-bold text-[var(--color-primary)] hover:underline"
        >
          Barang tidak ada di gudang? Buka Katalog PO →
        </button>
      </div>

      {/* ==================== PRODUCT GRID (2 KOLOM MOBILE, 3-5 KOLOM DESKTOP) ==================== */}
      {loading ? (
        <SkeletonCard count={8} />
      ) : error ? (
        <ErrorState message={error} onRetry={() => loadCatalog(false)} />
      ) : filteredItems.length === 0 ? (
        <EmptyState
          icon={Package}
          title="Barang tidak ditemukan di stok gudang"
          description="Coba kata kunci lain, atau ajukan pembelian baru melalui Katalog Barang PO."
          action={
            <button type="button" onClick={() => navigate('po_catalog')} className="btn-primary">
              <ShoppingBag className="w-4 h-4" /> Buka Katalog Barang PO
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
          {filteredItems.map((item, idx) => {
            const inCart = cart.find((c) => c.item_id === item.id);
            const outOfStock = item.stok_saat_ini <= 0;
            const catColor = getCategoryColor(item.warna_kategori, idx);

            return (
              <div
                key={item.id}
                className={`card overflow-hidden flex flex-col justify-between group transition-all duration-200 hover:shadow-elevated hover:border-[var(--color-primary-border)] ${
                  outOfStock ? 'opacity-75' : ''
                }`}
              >
                {/* Klik Gambar/Info -> Quick Preview Detail Produk */}
                <div className="cursor-pointer" onClick={() => openPreview(item)}>
                  <div className="relative aspect-square bg-[var(--color-surface-subtle)] overflow-hidden">
                    {item.foto_url ? (
                      <img
                        src={item.foto_url}
                        alt={item.nama_barang}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center text-[var(--color-text-muted)]">
                        <CategoryIcon name={item.ikon_kategori} className="w-10 h-10 opacity-35" />
                        <span className="text-[10px] font-semibold mt-1.5 opacity-60">{item.kode_barang}</span>
                      </div>
                    )}

                    {/* Badge Kategori (kiri atas ala mall tag) */}
                    <span
                      className="absolute top-2 left-2 px-2 py-0.5 rounded-md text-[10px] font-extrabold text-white shadow-sm"
                      style={{ backgroundColor: catColor }}
                    >
                      {item.kode_kategori || 'GA'}
                    </span>

                    {/* Overlay Habis */}
                    {outOfStock && (
                      <div className="absolute inset-0 bg-slate-900/50 flex items-center justify-center">
                        <span className="px-3 py-1 rounded-full bg-slate-900/90 text-white text-xs font-extrabold tracking-wide">
                          STOK HABIS
                        </span>
                      </div>
                    )}

                    {/* Badge sudah di keranjang */}
                    {inCart && (
                      <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-full bg-[var(--color-primary)] text-[var(--color-primary-fg)] text-[10px] font-extrabold shadow-sm">
                        Di Keranjang: {inCart.qty}
                      </span>
                    )}
                  </div>

                  {/* Body Kartu Produk ala Tokopedia/Shopee */}
                  <div className="p-2.5 sm:p-3 space-y-1.5">
                    <h3 className="text-xs sm:text-[13px] font-semibold text-[var(--color-text)] line-clamp-2 leading-snug min-h-[34px]">
                      {item.nama_barang}
                    </h3>

                    {/* Baris Highlight Stok (pengganti harga di katalog stok gudang) */}
                    <div className="flex items-baseline justify-between gap-1">
                      <span
                        className={`text-sm sm:text-[15px] font-extrabold tracking-tight ${
                          outOfStock
                            ? 'text-[var(--color-danger)]'
                            : item.stock_status === 'Menipis'
                            ? 'text-[var(--color-warning)]'
                            : 'text-[var(--color-primary)]'
                        }`}
                      >
                        {outOfStock ? 'Habis' : `${formatNumber(item.stok_saat_ini)} ${item.nama_satuan}`}
                      </span>
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${getStockBadgeClass(item.stock_status)}`}>
                        {item.stock_status}
                      </span>
                    </div>

                    {/* Baris Lokasi Rak (ala kota toko di Tokopedia) */}
                    <div className="flex items-center gap-1 text-[11px] text-[var(--color-text-secondary)] truncate">
                      <MapPin className="w-3 h-3 shrink-0 text-[var(--color-text-muted)]" />
                      <span className="truncate">{item.nama_lokasi || 'Gudang GA'}</span>
                    </div>
                  </div>
                </div>

                {/* Tombol Aksi Keranjang Bawah */}
                <div className="px-2.5 sm:px-3 pb-2.5 sm:pb-3 pt-1">
                  {inCart ? (
                    <div className="flex items-center justify-between border border-[var(--color-primary)] rounded-lg overflow-hidden bg-[var(--color-primary-soft)]">
                      <button
                        type="button"
                        onClick={() => (inCart.qty <= 1 ? removeFromCart(item.id) : updateCartItem(item.id, { qty: inCart.qty - 1 }))}
                        aria-label="Kurangi jumlah"
                        className="w-8 h-8 flex items-center justify-center text-[var(--color-primary)] hover:bg-[var(--color-primary)] hover:text-white transition"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="text-xs font-extrabold text-[var(--color-primary)] tabular-nums">
                        {inCart.qty}
                      </span>
                      <button
                        type="button"
                        disabled={inCart.qty >= item.stok_saat_ini}
                        onClick={() => updateCartItem(item.id, { qty: inCart.qty + 1 })}
                        aria-label="Tambah jumlah"
                        className="w-8 h-8 flex items-center justify-center text-[var(--color-primary)] hover:bg-[var(--color-primary)] hover:text-white disabled:opacity-35 transition"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={outOfStock}
                      onClick={() => addToCart(item, 1)}
                      className="w-full h-8 rounded-lg text-xs font-bold flex items-center justify-center gap-1 transition bg-[var(--color-primary-soft)] text-[var(--color-primary)] border border-[var(--color-primary-border)] hover:bg-[var(--color-primary)] hover:text-[var(--color-primary-fg)] disabled:opacity-45 disabled:pointer-events-none"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      {outOfStock ? 'Stok Kosong' : 'Keranjang'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ==================== STICKY FLOATING CHECKOUT BAR ALA SHOPEE / TOKOPEDIA ==================== */}
      {cartCount > 0 && !cartOpen && (
        <div className="fixed bottom-16 md:bottom-4 left-3 right-3 md:left-auto md:right-6 md:w-[420px] z-30 no-print">
          <div className="rounded-2xl bg-[#0F2A4A] text-white shadow-elevated border border-white/15 px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative w-10 h-10 rounded-xl bg-[#2563EB] flex items-center justify-center shrink-0">
                <ShoppingCart className="w-5 h-5" />
                <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-[#F59E0B] text-white text-[10px] font-extrabold flex items-center justify-center">
                  {cartCount}
                </span>
              </div>
              <div className="min-w-0">
                <div className="text-xs font-extrabold truncate">{cart.length} Jenis Barang Dipilih</div>
                <div className="text-[11px] text-blue-200 truncate">Total {cartCount} unit di Keranjang Gudang</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 transition shadow-sm"
            >
              Checkout <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* ==================== QUICK VIEW DETAIL PRODUK ALA TOKOPEDIA ==================== */}
      <Modal
        open={Boolean(previewItem)}
        onClose={() => setPreviewItem(null)}
        title={previewItem?.nama_barang || 'Detail Produk'}
        subtitle={`${previewItem?.kode_barang || ''} • ${previewItem?.nama_kategori || ''}`}
        size="md"
      >
        {previewItem && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
              <div className="sm:col-span-5 aspect-square rounded-2xl overflow-hidden bg-[var(--color-surface-subtle)] border border-[var(--color-border)]">
                {previewItem.foto_url ? (
                  <img
                    src={previewItem.foto_url}
                    alt={previewItem.nama_barang}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center text-[var(--color-text-muted)]">
                    <CategoryIcon name={previewItem.ikon_kategori} className="w-12 h-12 opacity-40" />
                  </div>
                )}
              </div>
              <div className="sm:col-span-7 flex flex-col justify-between gap-3">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="badge bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
                      <BadgeCheck className="w-3.5 h-3.5" /> Stok Gudang GA
                    </span>
                    <span className={`badge ${getStockBadgeClass(previewItem.stock_status)}`}>
                      Stok: {formatNumber(previewItem.stok_saat_ini)} {previewItem.nama_satuan}
                    </span>
                  </div>
                  <div className="text-xs text-[var(--color-text-secondary)] flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[var(--color-primary)]" />
                    Lokasi Penyimpanan: <b className="text-[var(--color-text)]">{previewItem.nama_lokasi || 'Gudang GA'}</b>
                  </div>
                  <div className="p-3 rounded-xl bg-[var(--color-surface-subtle)] border border-[var(--color-border)] text-xs space-y-1">
                    <div><span className="font-bold text-[var(--color-text)]">Spesifikasi:</span> {previewItem.spesifikasi || '-'}</div>
                    <div><span className="font-bold text-[var(--color-text)]">Deskripsi:</span> {previewItem.deskripsi || '-'}</div>
                  </div>
                </div>

                {previewItem.stok_saat_ini > 0 ? (
                  <div className="flex items-center gap-2.5 pt-2">
                    <div className="flex items-center border border-[var(--color-border-strong)] rounded-xl overflow-hidden bg-[var(--color-surface)]">
                      <button
                        type="button"
                        onClick={() => setPreviewQty((q) => Math.max(1, q - 1))}
                        className="w-9 h-10 flex items-center justify-center hover:bg-[var(--color-surface-hover)]"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <input
                        type="number"
                        min={1}
                        max={previewItem.stok_saat_ini}
                        value={previewQty}
                        onChange={(e) => setPreviewQty(Math.min(previewItem.stok_saat_ini, Math.max(1, Number(e.target.value) || 1)))}
                        className="w-12 h-10 text-center text-sm font-extrabold bg-transparent focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setPreviewQty((q) => Math.min(previewItem.stok_saat_ini, q + 1))}
                        className="w-9 h-10 flex items-center justify-center hover:bg-[var(--color-surface-hover)]"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        addToCart(previewItem, previewQty);
                        setPreviewItem(null);
                      }}
                      className="btn-primary flex-1"
                    >
                      <ShoppingCart className="w-4 h-4" /> + Keranjang
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <p className="text-xs text-[var(--color-danger)] font-semibold">Stok sedang habis di gudang.</p>
                    <button
                      type="button"
                      onClick={() => { setPreviewItem(null); navigate('po_catalog'); }}
                      className="btn-secondary w-full btn-sm"
                    >
                      Cari / Ajukan di Katalog PO →
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* ==================== MODAL KERANJANG & CHECKOUT 2-KOLOM ALA SHOPEE / TOKOPEDIA ==================== */}
      <Modal
        open={cartOpen}
        onClose={() => !submitting && setCartOpen(false)}
        title="Keranjang Permintaan Barang"
        subtitle="Pilih barang yang ingin diajukan, atur jumlah, lalu selesaikan pengajuan."
        size="xl"
      >
        {cart.length === 0 ? (
          <div className="py-12 text-center space-y-3">
            <div className="w-16 h-16 rounded-2xl bg-[var(--color-primary-soft)] text-[var(--color-primary)] mx-auto flex items-center justify-center">
              <ShoppingCart className="w-8 h-8" />
            </div>
            <p className="text-base font-extrabold text-[var(--color-text)]">Wah, keranjangmu masih kosong!</p>
            <p className="text-xs text-[var(--color-text-secondary)]">Yuk pilih barang kebutuhan operasional dari katalog gudang GA.</p>
            <button type="button" onClick={() => setCartOpen(false)} className="btn-primary btn-sm">
              Mulai Pilih Barang
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmitRequest} className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* KOLOM KIRI (7 cols): Daftar Produk + Checkbox Pilih Semua ala Shopee/Tokopedia */}
            <div className="lg:col-span-7 space-y-3">
              {/* Bar Pilih Semua */}
              <div className="px-4 py-3 rounded-xl bg-[var(--color-surface-subtle)] border border-[var(--color-border)] flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={toggleSelectAll}
                  className="inline-flex items-center gap-2.5 text-xs font-extrabold text-[var(--color-text)]"
                >
                  <span
                    className={`w-5 h-5 rounded-md flex items-center justify-center border transition ${
                      allSelected
                        ? 'bg-[var(--color-primary)] border-[var(--color-primary)] text-[var(--color-primary-fg)]'
                        : 'border-[var(--color-border-strong)] bg-[var(--color-surface)]'
                    }`}
                  >
                    {allSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </span>
                  <span>Pilih Semua ({cart.length})</span>
                </button>
                {selectedIds.length > 0 && (
                  <button
                    type="button"
                    onClick={handleRemoveSelected}
                    className="text-xs font-bold text-[var(--color-danger)] hover:underline"
                  >
                    Hapus ({selectedIds.length})
                  </button>
                )}
              </div>

              {/* Kartu Grup Gudang (ala nama toko di Tokopedia/Shopee) */}
              <div className="rounded-2xl border border-[var(--color-border)] overflow-hidden bg-[var(--color-surface)]">
                <div className="px-4 py-2.5 bg-[var(--color-table-head)] border-b border-[var(--color-border)] flex items-center gap-2 text-xs font-extrabold text-[var(--color-table-head-text)]">
                  <BadgeCheck className="w-4 h-4 text-[var(--color-primary)]" />
                  <span>Gudang General Affairs — Stok Tersedia</span>
                </div>

                <div className="divide-y divide-[var(--color-border)] max-h-[420px] overflow-y-auto">
                  {cart.map((c) => {
                    const checked = selectedIds.includes(c.item_id);
                    return (
                      <div key={c.item_id} className={`p-3.5 sm:p-4 transition ${checked ? '' : 'opacity-60'}`}>
                        <div className="flex items-start gap-3">
                          {/* Checkbox item */}
                          <button
                            type="button"
                            onClick={() => toggleSelectItem(c.item_id)}
                            aria-label={`Pilih ${c.nama_barang}`}
                            className={`mt-1 w-5 h-5 rounded-md flex items-center justify-center border shrink-0 transition ${
                              checked
                                ? 'bg-[var(--color-primary)] border-[var(--color-primary)] text-[var(--color-primary-fg)]'
                                : 'border-[var(--color-border-strong)] bg-[var(--color-surface)]'
                            }`}
                          >
                            {checked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                          </button>

                          {/* Foto Produk */}
                          <ItemPhoto src={c.foto_url} alt={c.nama_barang} className="w-16 h-16 sm:w-18 sm:h-18 rounded-xl shrink-0" />

                          {/* Info & Stepper */}
                          <div className="flex-1 min-w-0 space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="text-xs sm:text-sm font-bold text-[var(--color-text)] line-clamp-2 leading-snug">
                                  {c.nama_barang}
                                </div>
                                <div className="text-[11px] text-[var(--color-text-secondary)] mt-0.5">
                                  {c.kode_barang} • Sisa stok: <b className="text-[var(--color-success)]">{c.stok_tersedia} {c.nama_satuan}</b>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => removeFromCart(c.item_id)}
                                aria-label="Hapus item"
                                className="p-1.5 rounded-lg text-[var(--color-text-muted)] hover:text-[var(--color-danger)] hover:bg-[var(--color-danger-soft)] transition shrink-0"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>

                            {/* Bar Catatan + Quantity Stepper ala Tokopedia */}
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                              <div className="relative flex-1">
                                <MessageSquare className="w-3.5 h-3.5 text-[var(--color-text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
                                <input
                                  type="text"
                                  value={c.catatan}
                                  onChange={(e) => updateCartItem(c.item_id, { catatan: e.target.value })}
                                  placeholder="Tulis catatan barang..."
                                  className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-subtle)] focus:bg-[var(--color-surface)] focus:border-[var(--color-primary)] focus:outline-none"
                                />
                              </div>

                              <div className="inline-flex items-center self-end sm:self-auto border border-[var(--color-border-strong)] rounded-lg overflow-hidden bg-[var(--color-surface)] shrink-0">
                                <button
                                  type="button"
                                  onClick={() => updateCartItem(c.item_id, { qty: c.qty - 1 })}
                                  className="w-8 h-8 flex items-center justify-center text-[var(--color-text)] hover:bg-[var(--color-surface-hover)]"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <input
                                  type="number"
                                  min={1}
                                  max={c.stok_tersedia}
                                  value={c.qty}
                                  onChange={(e) => updateCartItem(c.item_id, { qty: Number(e.target.value) || 1 })}
                                  className="w-12 h-8 text-center text-xs font-extrabold bg-transparent focus:outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() => updateCartItem(c.item_id, { qty: c.qty + 1 })}
                                  disabled={c.qty >= c.stok_tersedia}
                                  className="w-8 h-8 flex items-center justify-center text-[var(--color-primary)] hover:bg-[var(--color-primary-soft)] disabled:opacity-35"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* KOLOM KANAN (5 cols): Ringkasan Pengajuan & Checkout ala Tokopedia/Shopee */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-4 sm:p-5 space-y-4 sticky top-0">
                <h3 className="text-sm font-extrabold text-[var(--color-text)]">Ringkasan Permintaan</h3>

                <div className="space-y-2 text-xs pb-3 border-b border-[var(--color-border)]">
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--color-text-secondary)]">Jenis Barang Dipilih</span>
                    <span className="font-bold text-[var(--color-text)]">{selectedCartItems.length} jenis</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--color-text-secondary)]">Total Kuantitas</span>
                    <span className="text-sm font-extrabold text-[var(--color-primary)]">{formatNumber(selectedTotalQty)} unit</span>
                  </div>
                </div>

                <div className="space-y-3">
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
                    <textarea
                      rows={3}
                      required
                      value={keperluan}
                      onChange={(e) => setKeperluan(e.target.value)}
                      placeholder="Contoh: Kebutuhan operasional harian departemen & rapat bulanan..."
                      className="input min-h-[76px]"
                    />
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-[var(--color-primary-soft)] border border-[var(--color-primary-border)] text-[11px] text-[var(--color-primary)] flex items-start gap-2">
                  <Info className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>Permintaan stok akan langsung masuk ke Admin GA PIC kategori terkait untuk disetujui & disiapkan.</span>
                </div>

                <button
                  type="submit"
                  disabled={submitting || selectedCartItems.length === 0}
                  className="btn-primary w-full py-3 text-sm font-extrabold shadow-md"
                >
                  {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  Ajukan Permintaan ({selectedTotalQty})
                </button>
              </div>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
