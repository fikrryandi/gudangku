import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Search, ShoppingCart, Plus, Minus, Trash2, Send, Loader2,
  Package, X, Pencil, ExternalLink, FileSpreadsheet, User,
  BadgeCheck, SlidersHorizontal, ArrowRight, Check, Info, MessageSquare, Clock
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { apiPost } from '../services/api';
import { useDebounce } from '../hooks/useDebounce';
import { formatNumber, formatRupiah } from '../utils/format';
import { getCategoryColor } from '../utils/theme';
import { EmptyState, ErrorState, SkeletonCard } from '../components/ui/CommonUI';
import { CategoryIcon } from '../components/ui/CategoryIcon';
import { ItemPhoto } from '../components/ui/ItemPhoto';
import { Modal } from '../components/ui/Modal';
import { ConfirmModal } from '../components/ui/ConfirmModal';
import { ImageUploader } from '../components/ui/ImageUploader';
import { POCreateModal } from '../components/po/POCreateModal';

const EMPTY_PO_ITEM = {
  id: '',
  kode_barang: '',
  nama_barang: '',
  kategori_id: '',
  satuan: 'Unit',
  spesifikasi: '',
  deskripsi: '',
  estimasi_harga: 0,
  link_referensi: '',
  status: 'Aktif',
  foto_url: ''
};

function generateClientKey() {
  return `POCAT-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Katalog Barang PO — Gaya Marketplace (Shopee / Tokopedia):
 * - Search bar besar + urutkan (Nama / Harga Terendah / Harga Tertinggi) + strip kategori ikon
 * - Grid kartu produk padat (2 kolom mobile, 3-5 kolom desktop) + badge Pre-Order (PO) + Quick Preview Detail
 * - Floating bottom Checkout PO bar saat keranjang PO terisi
 * - Keranjang PO 2-kolom ala Shopee/Tokopedia dengan Checkbox Pilih Semua, Catatan per item, Subtotal, & Ringkasan Pengajuan PO
 * - Admin GA & Super Admin bisa langsung Tambah/Edit/Hapus barang Katalog PO
 */
export function POCatalogPage() {
  const {
    user, master, pageParams, navigate, liveTick, liveEnabled,
    poCart, poCartCount, addToPOCart, updatePOCartItem, removeFromPOCart, clearPOCart,
    refreshNotifications, triggerLiveRefreshNow
  } = useApp();
  const toast = useToast();

  const isAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN_GA';

  const managedCategories = useMemo(() => {
    const all = (master.categories || []).filter((c) => c.status === 'Aktif');
    if (user?.role === 'ADMIN_GA' && Array.isArray(user.allowed_category_ids) && user.allowed_category_ids.length > 0) {
      return all.filter((c) => user.allowed_category_ids.includes(c.id));
    }
    return all;
  }, [master.categories, user]);

  const activeCategories = useMemo(
    () => (master.categories || []).filter((c) => c.status === 'Aktif'),
    [master.categories]
  );

  const unitNames = useMemo(
    () => (master.units || []).filter((u) => u.status === 'Aktif').map((u) => u.nama_satuan),
    [master.units]
  );

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState(pageParams?.initialSearch || '');
  const [categoryId, setCategoryId] = useState('');
  const [sortBy, setSortBy] = useState('name_asc'); // name_asc | price_asc | price_desc

  // Quick Preview Produk PO
  const [previewItem, setPreviewItem] = useState(null);
  const [previewQty, setPreviewQty] = useState(1);

  // Keranjang PO Marketplace Modal
  const [cartOpen, setCartOpen] = useState(Boolean(pageParams?.openCart));
  const [selectedIds, setSelectedIds] = useState([]);
  const [tujuan, setTujuan] = useState('');
  const [clientKey, setClientKey] = useState(generateClientKey);
  const [submittingPO, setSubmittingPO] = useState(false);

  // Custom PO Modal (untuk barang di luar katalog)
  const [customPoOpen, setCustomPoOpen] = useState(false);

  // Admin CRUD Katalog PO Modal
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_PO_ITEM);
  const [photoUpload, setPhotoUpload] = useState(null);
  const [savingItem, setSavingItem] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const debouncedSearch = useDebounce(search, 200);

  const loadCatalog = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setError('');
    }
    try {
      const res = await apiPost('list_po_catalog', { scope: 'catalog' });
      setItems(res.data || []);
    } catch (err) {
      if (!silent) setError(err.message || 'Gagal memuat Katalog Barang PO.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCatalog(false);
  }, [loadCatalog]);

  useEffect(() => {
    if (liveTick > 0 && !formOpen && !cartOpen) {
      loadCatalog(true);
    }
  }, [liveTick, formOpen, cartOpen, loadCatalog]);

  useEffect(() => {
    if (pageParams?.openCart) setCartOpen(true);
  }, [pageParams]);

  useEffect(() => {
    if (cartOpen) setClientKey(generateClientKey());
  }, [cartOpen]);

  // Sinkronkan checkbox pilihan item di keranjang PO
  useEffect(() => {
    setSelectedIds((prev) => {
      const validIds = poCart.map((c) => c.po_catalog_id);
      if (prev.length === 0 && validIds.length > 0) return validIds;
      const kept = prev.filter((id) => validIds.includes(id));
      const newlyAdded = validIds.filter((id) => !prev.includes(id));
      return [...kept, ...newlyAdded];
    });
  }, [poCart]);

  const filteredItems = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    const list = items.filter((it) => {
      if (categoryId && it.kategori_id !== categoryId) return false;
      if (q) {
        const hay = `${it.kode_barang} ${it.nama_barang} ${it.nama_kategori} ${it.deskripsi} ${it.spesifikasi}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'price_asc') {
      list.sort((a, b) => Number(a.estimasi_harga || 0) - Number(b.estimasi_harga || 0));
    } else if (sortBy === 'price_desc') {
      list.sort((a, b) => Number(b.estimasi_harga || 0) - Number(a.estimasi_harga || 0));
    } else {
      list.sort((a, b) => String(a.nama_barang).localeCompare(String(b.nama_barang)));
    }
    return list;
  }, [items, categoryId, debouncedSearch, sortBy]);

  const selectedPOItems = useMemo(
    () => poCart.filter((c) => selectedIds.includes(c.po_catalog_id)),
    [poCart, selectedIds]
  );

  const selectedTotalQty = useMemo(
    () => selectedPOItems.reduce((sum, c) => sum + Number(c.qty || 0), 0),
    [selectedPOItems]
  );

  const selectedEstimasiTotal = useMemo(
    () => selectedPOItems.reduce((sum, c) => sum + (Number(c.qty || 0) * Number(c.estimasi_harga_satuan || 0)), 0),
    [selectedPOItems]
  );

  const fullCartEstimasiTotal = useMemo(
    () => poCart.reduce((sum, c) => sum + (Number(c.qty || 0) * Number(c.estimasi_harga_satuan || 0)), 0),
    [poCart]
  );

  const allSelected = poCart.length > 0 && selectedIds.length === poCart.length;

  const toggleSelectAll = () => {
    if (allSelected) setSelectedIds([]);
    else setSelectedIds(poCart.map((c) => c.po_catalog_id));
  };

  const toggleSelectItem = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleRemoveSelected = () => {
    selectedIds.forEach((id) => removeFromPOCart(id));
    setSelectedIds([]);
  };

  const canAdminEditItem = (item) => {
    if (user?.role === 'SUPER_ADMIN') return true;
    if (user?.role !== 'ADMIN_GA') return false;
    if (!Array.isArray(user.allowed_category_ids) || user.allowed_category_ids.length === 0) return true;
    return !item.kategori_id || user.allowed_category_ids.includes(item.kategori_id);
  };

  const openPreview = (item) => {
    setPreviewItem(item);
    setPreviewQty(1);
  };

  /* ===== SUBMIT KERANJANG PO ===== */
  const handleSubmitPOFromCart = async (e) => {
    e.preventDefault();
    if (submittingPO) return;
    if (selectedPOItems.length === 0) {
      toast.warning('Centang minimal 1 barang di Keranjang PO untuk diajukan.');
      return;
    }
    if (!tujuan.trim()) {
      toast.warning('Mohon isi alasan / tujuan pengajuan Purchase Order.');
      return;
    }

    setSubmittingPO(true);
    try {
      const res = await apiPost('create_po', {
        tujuan_keperluan: tujuan.trim(),
        client_request_key: clientKey,
        items: selectedPOItems.map((c) => ({
          nama_barang: c.nama_barang,
          kategori_id: c.kategori_id,
          spesifikasi: c.spesifikasi,
          qty: Number(c.qty),
          satuan: c.satuan || 'Unit',
          estimasi_harga_satuan: Number(c.estimasi_harga_satuan || 0),
          foto_url: c.foto_url || '',
          link_pendukung: c.link_pendukung || '',
          catatan: c.catatan || ''
        }))
      });

      // Hapus hanya item yang di-checkout
      if (selectedPOItems.length === poCart.length) {
        clearPOCart();
      } else {
        selectedPOItems.forEach((c) => removeFromPOCart(c.po_catalog_id));
      }

      setTujuan('');
      setCartOpen(false);
      refreshNotifications();
      triggerLiveRefreshNow();
      toast.success(`Pengajuan PO ${res.data.no_po} berhasil dikirim untuk verifikasi Admin GA!`);
      navigate('po_monitoring', { openPoId: res.data.id });
    } catch (err) {
      toast.error(err.message || 'Gagal mengirim pengajuan PO.');
    } finally {
      setSubmittingPO(false);
    }
  };

  /* ===== ADMIN CRUD KATALOG PO ===== */
  const openCreateItem = () => {
    setForm({
      ...EMPTY_PO_ITEM,
      kategori_id: managedCategories[0]?.id || '',
      satuan: unitNames[0] || 'Unit'
    });
    setPhotoUpload(null);
    setFormOpen(true);
  };

  const openEditItem = (item) => {
    setForm({
      id: item.id,
      kode_barang: item.kode_barang || '',
      nama_barang: item.nama_barang || '',
      kategori_id: item.kategori_id || '',
      satuan: item.satuan || 'Unit',
      spesifikasi: item.spesifikasi || '',
      deskripsi: item.deskripsi || '',
      estimasi_harga: item.estimasi_harga || 0,
      link_referensi: item.link_referensi || '',
      status: item.status || 'Aktif',
      foto_url: item.foto_url || ''
    });
    setPhotoUpload(null);
    setFormOpen(true);
  };

  const handleSaveItem = async (e) => {
    e.preventDefault();
    setSavingItem(true);
    try {
      const payload = { ...form };
      if (photoUpload) {
        payload.foto_base64 = photoUpload.base64;
        payload.foto_mime = photoUpload.mime;
      }
      const action = form.id ? 'update_po_catalog_item' : 'create_po_catalog_item';
      await apiPost(action, payload);
      toast.success(form.id ? 'Barang Katalog PO diperbarui.' : 'Barang baru ditambahkan ke Katalog PO.');
      setFormOpen(false);
      loadCatalog(false);
    } catch (err) {
      toast.error(err.message || 'Gagal menyimpan barang Katalog PO.');
    } finally {
      setSavingItem(false);
    }
  };

  const handleDeleteItem = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiPost('delete_po_catalog_item', { id: deleteTarget.id });
      toast.success(`Barang "${deleteTarget.nama_barang}" dihapus dari Katalog PO.`);
      setDeleteTarget(null);
      loadCatalog(false);
    } catch (err) {
      toast.error(err.message || 'Gagal menghapus barang Katalog PO.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className={`space-y-4 ${poCartCount > 0 ? 'pb-20' : ''}`}>
      {/* ==================== MARKETPLACE TOP SEARCH & ACTION BAR ==================== */}
      <div className="card p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          {/* Search Bar Besar ala Tokopedia/Shopee */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[var(--color-primary)] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari barang Purchase Order (misal: impact wrench, printer, sepatu safety)..."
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
                aria-label="Urutkan katalog PO"
                className="input pl-8 pr-3 min-h-[38px] py-1.5 text-xs font-semibold w-auto"
              >
                <option value="name_asc">Urutkan: Nama A - Z</option>
                <option value="price_asc">Harga Terendah</option>
                <option value="price_desc">Harga Tertinggi</option>
              </select>
            </div>

            {isAdmin && (
              <button type="button" onClick={openCreateItem} className="btn-secondary btn-sm">
                <Plus className="w-4 h-4 text-[var(--color-success)]" /> Tambah Katalog
              </button>
            )}

            <button type="button" onClick={() => setCustomPoOpen(true)} className="btn-secondary btn-sm">
              <FileSpreadsheet className="w-4 h-4 text-[var(--color-primary)]" /> PO Custom
            </button>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="btn-primary btn-sm relative"
            >
              <ShoppingCart className="w-4 h-4" />
              <span>Keranjang PO</span>
              {poCartCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-white text-[#2563EB] text-[11px] font-extrabold leading-none">
                  {poCartCount}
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
        <div className="flex items-center gap-2 flex-wrap">
          <span className="inline-flex items-center gap-1 font-bold text-[#0F2A4A] dark:text-[#60A5FA]">
            <Clock className="w-4 h-4 text-[#D97706]" /> Katalog Pre-Order (PO)
          </span>
          <span>•</span>
          <span>Alur: <b>Verifikasi GA → Approval Dept Head → Pembelian</b></span>
          {liveEnabled && (
            <span className="hidden sm:inline-flex items-center gap-1 text-[var(--color-success)] font-semibold">
              • <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-success)] animate-pulse" /> Live
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => navigate('catalog')}
          className="text-xs font-bold text-[var(--color-primary)] hover:underline"
        >
          ← Lihat Katalog Stok Gudang
        </button>
      </div>

      {/* ==================== PRODUCT GRID ALA SHOPEE / TOKOPEDIA (2 KOLOM MOBILE, 3-5 KOLOM DESKTOP) ==================== */}
      {loading ? (
        <SkeletonCard count={8} />
      ) : error ? (
        <ErrorState message={error} onRetry={() => loadCatalog(false)} />
      ) : filteredItems.length === 0 ? (
        <EmptyState
          icon={Package}
          title="Katalog Barang PO masih kosong"
          description={
            isAdmin
              ? 'Tambahkan barang-barang pengadaan PO agar pemohon bisa memilihnya semudah belanja di marketplace.'
              : 'Belum ada barang pada kategori ini. Anda tetap bisa mengajukan barang di luar katalog via tombol PO Custom.'
          }
          action={
            <div className="flex flex-wrap justify-center gap-2">
              {isAdmin && (
                <button type="button" onClick={openCreateItem} className="btn-primary">
                  <Plus className="w-4 h-4" /> Tambah Barang Katalog PO
                </button>
              )}
              <button type="button" onClick={() => setCustomPoOpen(true)} className="btn-secondary">
                Ajukan PO Custom
              </button>
            </div>
          }
        />
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
          {filteredItems.map((item, idx) => {
            const inCart = poCart.find((c) => c.po_catalog_id === item.id);
            const catColor = getCategoryColor(item.warna_kategori, idx);

            return (
              <div
                key={item.id}
                className="card overflow-hidden flex flex-col justify-between group transition-all duration-200 hover:shadow-elevated hover:border-[var(--color-primary-border)]"
              >
                {/* Klik Gambar/Info -> Quick View Detail */}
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

                    {/* Badge Kategori (kiri atas) */}
                    <span
                      className="absolute top-2 left-2 px-2 py-0.5 rounded-md text-[10px] font-extrabold text-white shadow-sm"
                      style={{ backgroundColor: catColor }}
                    >
                      {item.kode_kategori || 'PO'}
                    </span>

                    {/* Badge Pre-Order PO (kanan atas) */}
                    <span className="absolute top-2 right-2 px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-[#0F2A4A]/90 text-white shadow-sm">
                      PO
                    </span>

                    {/* Badge sudah di keranjang PO */}
                    {inCart && (
                      <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-full bg-[var(--color-primary)] text-[var(--color-primary-fg)] text-[10px] font-extrabold shadow-sm">
                        Di Keranjang: {inCart.qty}
                      </span>
                    )}
                  </div>

                  {/* Body Kartu Produk ala Tokopedia/Shopee */}
                  <div className="p-2.5 sm:p-3 space-y-1.5">
                    <div className="flex items-start justify-between gap-1">
                      <h3 className="text-xs sm:text-[13px] font-semibold text-[var(--color-text)] line-clamp-2 leading-snug min-h-[34px] flex-1">
                        {item.nama_barang}
                      </h3>
                      {canAdminEditItem(item) && (
                        <div className="flex items-center shrink-0" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => openEditItem(item)}
                            title="Edit barang PO"
                            className="p-1 rounded text-[var(--color-primary)] hover:bg-[var(--color-primary-soft)]"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            title="Hapus barang PO"
                            className="p-1 rounded text-[var(--color-danger)] hover:bg-[var(--color-danger-soft)]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Baris Estimasi Harga (prominent bold ala Shopee/Tokopedia) */}
                    <div className="flex items-baseline justify-between gap-1">
                      <span className="text-sm sm:text-[15px] font-extrabold text-[var(--color-primary)] tracking-tight truncate">
                        {item.estimasi_harga > 0 ? formatRupiah(item.estimasi_harga) : 'Estimasi PO'}
                      </span>
                      <span className="text-[10px] font-semibold text-[var(--color-text-secondary)] shrink-0">
                        / {item.satuan || 'Unit'}
                      </span>
                    </div>

                    {/* Baris Info Pengadaan */}
                    <div className="flex items-center gap-1 text-[11px] text-[var(--color-text-secondary)] truncate">
                      <BadgeCheck className="w-3 h-3 shrink-0 text-[#D97706]" />
                      <span className="truncate">{item.spesifikasi || item.kode_barang}</span>
                    </div>
                  </div>
                </div>

                {/* Tombol Aksi Keranjang PO */}
                <div className="px-2.5 sm:px-3 pb-2.5 sm:pb-3 pt-1">
                  {inCart ? (
                    <div className="flex items-center justify-between border border-[var(--color-primary)] rounded-lg overflow-hidden bg-[var(--color-primary-soft)]">
                      <button
                        type="button"
                        onClick={() =>
                          inCart.qty <= 1
                            ? removeFromPOCart(item.id)
                            : updatePOCartItem(item.id, { qty: inCart.qty - 1 })
                        }
                        aria-label="Kurangi jumlah PO"
                        className="w-8 h-8 flex items-center justify-center text-[var(--color-primary)] hover:bg-[var(--color-primary)] hover:text-white transition"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="text-xs font-extrabold text-[var(--color-primary)] tabular-nums">
                        {inCart.qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => updatePOCartItem(item.id, { qty: inCart.qty + 1 })}
                        aria-label="Tambah jumlah PO"
                        className="w-8 h-8 flex items-center justify-center text-[var(--color-primary)] hover:bg-[var(--color-primary)] hover:text-white transition"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => addToPOCart(item, 1)}
                      className="w-full h-8 rounded-lg text-xs font-bold flex items-center justify-center gap-1 transition bg-[var(--color-primary-soft)] text-[var(--color-primary)] border border-[var(--color-primary-border)] hover:bg-[var(--color-primary)] hover:text-[var(--color-primary-fg)]"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Keranjang PO
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ==================== STICKY FLOATING CHECKOUT PO BAR ALA SHOPEE / TOKOPEDIA ==================== */}
      {poCartCount > 0 && !cartOpen && (
        <div className="fixed bottom-16 md:bottom-4 left-3 right-3 md:left-auto md:right-6 md:w-[440px] z-30 no-print">
          <div className="rounded-2xl bg-[#0F2A4A] text-white shadow-elevated border border-white/15 px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative w-10 h-10 rounded-xl bg-[#2563EB] flex items-center justify-center shrink-0">
                <ShoppingCart className="w-5 h-5" />
                <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-[#F59E0B] text-white text-[10px] font-extrabold flex items-center justify-center">
                  {poCartCount}
                </span>
              </div>
              <div className="min-w-0">
                <div className="text-xs font-extrabold truncate">Keranjang PO ({poCart.length} jenis)</div>
                <div className="text-[11px] text-blue-200 truncate">
                  Est. Total: <b className="text-white">{formatRupiah(fullCartEstimasiTotal)}</b>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 transition shadow-sm"
            >
              Checkout PO <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* ==================== QUICK VIEW DETAIL PRODUK PO ALA TOKOPEDIA ==================== */}
      <Modal
        open={Boolean(previewItem)}
        onClose={() => setPreviewItem(null)}
        title={previewItem?.nama_barang || 'Detail Produk PO'}
        subtitle={`${previewItem?.kode_barang || ''} • ${previewItem?.nama_kategori || ''}`}
        size="md"
      >
        {previewItem && (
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
                  <span className="badge bg-[#0F2A4A] text-white">Pre-Order (PO)</span>
                  <span className="badge bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
                    {previewItem.nama_kategori}
                  </span>
                </div>
                <div className="text-xl font-extrabold text-[var(--color-primary)]">
                  {previewItem.estimasi_harga > 0 ? formatRupiah(previewItem.estimasi_harga) : 'Estimasi menyusul'}{' '}
                  <span className="text-xs font-semibold text-[var(--color-text-secondary)]">/ {previewItem.satuan || 'Unit'}</span>
                </div>
                <div className="p-3 rounded-xl bg-[var(--color-surface-subtle)] border border-[var(--color-border)] text-xs space-y-1">
                  <div><span className="font-bold text-[var(--color-text)]">Spesifikasi:</span> {previewItem.spesifikasi || '-'}</div>
                  <div><span className="font-bold text-[var(--color-text)]">Deskripsi:</span> {previewItem.deskripsi || '-'}</div>
                  {previewItem.link_referensi && (
                    <div>
                      <a href={previewItem.link_referensi} target="_blank" rel="noreferrer" className="text-[var(--color-info)] font-bold hover:underline inline-flex items-center gap-1">
                        Link Referensi Produk <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  )}
                </div>
              </div>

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
                    value={previewQty}
                    onChange={(e) => setPreviewQty(Math.max(1, Number(e.target.value) || 1))}
                    className="w-12 h-10 text-center text-sm font-extrabold bg-transparent focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setPreviewQty((q) => q + 1)}
                    className="w-9 h-10 flex items-center justify-center hover:bg-[var(--color-surface-hover)]"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    addToPOCart(previewItem, previewQty);
                    setPreviewItem(null);
                  }}
                  className="btn-primary flex-1"
                >
                  <ShoppingCart className="w-4 h-4" /> + Keranjang PO
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* ==================== MODAL KERANJANG & CHECKOUT PO 2-KOLOM ALA SHOPEE / TOKOPEDIA ==================== */}
      <Modal
        open={cartOpen}
        onClose={() => !submittingPO && setCartOpen(false)}
        title="Keranjang Purchase Order (PO)"
        subtitle="Pilih barang yang ingin diajukan pembelian, lalu kirim ke tahap Verifikasi Admin GA & Approval Dept Head."
        size="xl"
      >
        {poCart.length === 0 ? (
          <div className="py-12 text-center space-y-3">
            <div className="w-16 h-16 rounded-2xl bg-[var(--color-primary-soft)] text-[var(--color-primary)] mx-auto flex items-center justify-center">
              <ShoppingCart className="w-8 h-8" />
            </div>
            <p className="text-base font-extrabold text-[var(--color-text)]">Keranjang PO masih kosong</p>
            <p className="text-xs text-[var(--color-text-secondary)]">
              Pilih barang dari Katalog Barang PO atau ajukan barang custom di luar katalog.
            </p>
            <div className="flex justify-center gap-2">
              <button type="button" onClick={() => setCartOpen(false)} className="btn-primary btn-sm">
                Jelajahi Katalog PO
              </button>
              <button
                type="button"
                onClick={() => { setCartOpen(false); setCustomPoOpen(true); }}
                className="btn-secondary btn-sm"
              >
                Ajukan PO Custom
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmitPOFromCart} className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* KOLOM KIRI (7 cols): Daftar Produk PO + Checkbox Pilih Semua */}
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
                  <span>Pilih Semua ({poCart.length})</span>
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

              {/* Kartu Grup Pengadaan PO */}
              <div className="rounded-2xl border border-[var(--color-border)] overflow-hidden bg-[var(--color-surface)]">
                <div className="px-4 py-2.5 bg-[var(--color-table-head)] border-b border-[var(--color-border)] flex items-center justify-between gap-2 text-xs font-extrabold text-[var(--color-table-head-text)]">
                  <span className="inline-flex items-center gap-2">
                    <BadgeCheck className="w-4 h-4 text-[#D97706]" />
                    Pengadaan Purchase Order (PO) — GA PT HIM
                  </span>
                  <span className="badge bg-[#0F2A4A] text-white text-[10px]">Pre-Order</span>
                </div>

                <div className="divide-y divide-[var(--color-border)] max-h-[420px] overflow-y-auto">
                  {poCart.map((c) => {
                    const checked = selectedIds.includes(c.po_catalog_id);
                    const subtotal = Number(c.qty || 0) * Number(c.estimasi_harga_satuan || 0);
                    return (
                      <div key={c.po_catalog_id} className={`p-3.5 sm:p-4 transition ${checked ? '' : 'opacity-60'}`}>
                        <div className="flex items-start gap-3">
                          <button
                            type="button"
                            onClick={() => toggleSelectItem(c.po_catalog_id)}
                            aria-label={`Pilih ${c.nama_barang}`}
                            className={`mt-1 w-5 h-5 rounded-md flex items-center justify-center border shrink-0 transition ${
                              checked
                                ? 'bg-[var(--color-primary)] border-[var(--color-primary)] text-[var(--color-primary-fg)]'
                                : 'border-[var(--color-border-strong)] bg-[var(--color-surface)]'
                            }`}
                          >
                            {checked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                          </button>

                          <ItemPhoto src={c.foto_url} alt={c.nama_barang} className="w-16 h-16 rounded-xl shrink-0" />

                          <div className="flex-1 min-w-0 space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="text-xs sm:text-sm font-bold text-[var(--color-text)] line-clamp-2 leading-snug">
                                  {c.nama_barang}
                                </div>
                                <div className="text-[11px] text-[var(--color-text-secondary)] mt-0.5 flex items-center gap-2 flex-wrap">
                                  <span>{c.kode_barang}</span>
                                  <span>•</span>
                                  <span className="font-bold text-[var(--color-primary)]">
                                    {formatRupiah(c.estimasi_harga_satuan)} / {c.satuan}
                                  </span>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => removeFromPOCart(c.po_catalog_id)}
                                aria-label="Hapus item PO"
                                className="p-1.5 rounded-lg text-[var(--color-text-muted)] hover:text-[var(--color-danger)] hover:bg-[var(--color-danger-soft)] transition shrink-0"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>

                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                              <div className="relative flex-1">
                                <MessageSquare className="w-3.5 h-3.5 text-[var(--color-text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
                                <input
                                  type="text"
                                  value={c.catatan}
                                  onChange={(e) => updatePOCartItem(c.po_catalog_id, { catatan: e.target.value })}
                                  placeholder="Tulis catatan (ukuran, warna, tipe)..."
                                  className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-subtle)] focus:bg-[var(--color-surface)] focus:border-[var(--color-primary)] focus:outline-none"
                                />
                              </div>

                              <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
                                <span className="text-xs font-extrabold text-[var(--color-text)] tabular-nums">
                                  {formatRupiah(subtotal)}
                                </span>
                                <div className="inline-flex items-center border border-[var(--color-border-strong)] rounded-lg overflow-hidden bg-[var(--color-surface)]">
                                  <button
                                    type="button"
                                    onClick={() => updatePOCartItem(c.po_catalog_id, { qty: c.qty - 1 })}
                                    className="w-8 h-8 flex items-center justify-center hover:bg-[var(--color-surface-hover)]"
                                  >
                                    <Minus className="w-3 h-3" />
                                  </button>
                                  <input
                                    type="number"
                                    min={1}
                                    value={c.qty}
                                    onChange={(e) => updatePOCartItem(c.po_catalog_id, { qty: Number(e.target.value) || 1 })}
                                    className="w-12 h-8 text-center text-xs font-extrabold bg-transparent focus:outline-none"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => updatePOCartItem(c.po_catalog_id, { qty: c.qty + 1 })}
                                    className="w-8 h-8 flex items-center justify-center text-[var(--color-primary)] hover:bg-[var(--color-primary-soft)]"
                                  >
                                    <Plus className="w-3 h-3" />
                                  </button>
                                </div>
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

            {/* KOLOM KANAN (5 cols): Ringkasan Pengajuan PO ala Checkout Tokopedia/Shopee */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-4 sm:p-5 space-y-4 sticky top-0">
                <h3 className="text-sm font-extrabold text-[var(--color-text)]">Ringkasan Pengajuan PO</h3>

                {/* Data Pemohon Otomatis */}
                <div className="p-3 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] text-[11px] space-y-1">
                  <div className="flex items-center gap-1.5 font-extrabold text-[var(--color-primary)]">
                    <User className="w-3.5 h-3.5" /> Pemohon (Otomatis)
                  </div>
                  <div className="font-bold text-[var(--color-text)]">{user?.nama_lengkap} {user?.nip ? `(${user.nip})` : ''}</div>
                  <div className="text-[var(--color-text-secondary)]">{user?.nama_departemen || '-'} {user?.jabatan ? `• ${user.jabatan}` : ''}</div>
                </div>

                {/* Rincian Total */}
                <div className="space-y-2 text-xs pb-3 border-b border-[var(--color-border)]">
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--color-text-secondary)]">Total Produk Dipilih</span>
                    <span className="font-bold text-[var(--color-text)]">
                      {selectedPOItems.length} jenis ({formatNumber(selectedTotalQty)} unit)
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="font-bold text-[var(--color-text)]">Total Estimasi PO</span>
                    <span className="text-base font-extrabold text-[var(--color-primary)]">
                      {formatRupiah(selectedEstimasiTotal)}
                    </span>
                  </div>
                </div>

                <div>
                  <label className="label">Alasan / Tujuan Pengajuan PO *</label>
                  <textarea
                    rows={3}
                    required
                    value={tujuan}
                    onChange={(e) => setTujuan(e.target.value)}
                    placeholder="Contoh: Kebutuhan alat kerja baru untuk tim maintenance / pengadaan printer..."
                    className="input min-h-[76px]"
                  />
                </div>

                <div className="p-2.5 rounded-xl bg-[var(--color-warning-soft)] border border-[#D97706]/30 text-[11px] text-[var(--color-warning)] flex items-start gap-2">
                  <Info className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>Pengajuan PO melalui 2 tahap persetujuan: <b>Verifikasi Admin GA</b> → <b>Approval Dept Head</b> sebelum dibeli.</span>
                </div>

                <button
                  type="submit"
                  disabled={submittingPO || selectedPOItems.length === 0}
                  className="btn-primary w-full py-3 text-sm font-extrabold shadow-md"
                >
                  {submittingPO ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  Ajukan PO ({selectedTotalQty})
                </button>
              </div>
            </div>
          </form>
        )}
      </Modal>

      {/* ==================== MODAL TAMBAH / EDIT BARANG KATALOG PO (ADMIN GA) ==================== */}
      {isAdmin && (
        <Modal
          open={formOpen}
          onClose={() => !savingItem && setFormOpen(false)}
          title={form.id ? `Edit Barang Katalog PO (${form.kode_barang})` : 'Tambah Barang Katalog PO'}
          subtitle="Barang ini akan muncul di Katalog Barang PO agar pemohon bisa memilihnya semudah belanja marketplace."
          size="lg"
        >
          <form onSubmit={handleSaveItem} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="label">Kode Barang PO (Auto)</label>
                <input
                  type="text"
                  value={form.kode_barang}
                  onChange={(e) => setForm({ ...form, kode_barang: e.target.value.toUpperCase() })}
                  placeholder="Otomatis, mis. PO-ELK-0001"
                  className="input uppercase font-semibold"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="label">Nama Barang PO *</label>
                <input
                  type="text"
                  required
                  value={form.nama_barang}
                  onChange={(e) => setForm({ ...form, nama_barang: e.target.value })}
                  placeholder="Contoh: Printer Epson EcoTank L3250 WiFi"
                  className="input"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="label">Kategori *</label>
                <select
                  required
                  value={form.kategori_id}
                  onChange={(e) => setForm({ ...form, kategori_id: e.target.value })}
                  className="input"
                >
                  <option value="">-- Pilih Kategori --</option>
                  {managedCategories.map((c) => (
                    <option key={c.id} value={c.id}>{c.kode_kategori} - {c.nama_kategori}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Satuan *</label>
                <input
                  type="text"
                  list="po-cat-units-list"
                  required
                  value={form.satuan}
                  onChange={(e) => setForm({ ...form, satuan: e.target.value })}
                  className="input"
                />
                <datalist id="po-cat-units-list">
                  {unitNames.map((u) => <option key={u} value={u} />)}
                </datalist>
              </div>
              <div>
                <label className="label">Estimasi Harga Satuan (Rp)</label>
                <input
                  type="number"
                  min={0}
                  value={form.estimasi_harga}
                  onChange={(e) => setForm({ ...form, estimasi_harga: Number(e.target.value) })}
                  className="input"
                />
              </div>
            </div>

            <div>
              <label className="label">Spesifikasi Teknis</label>
              <textarea
                rows={2}
                value={form.spesifikasi}
                onChange={(e) => setForm({ ...form, spesifikasi: e.target.value })}
                placeholder="Merk, tipe, ukuran, daya, kelengkapan..."
                className="input min-h-[70px]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label">Deskripsi Singkat</label>
                <input
                  type="text"
                  value={form.deskripsi}
                  onChange={(e) => setForm({ ...form, deskripsi: e.target.value })}
                  placeholder="Kegunaan / catatan umum barang..."
                  className="input"
                />
              </div>
              <div>
                <label className="label">Link Referensi (Opsional)</label>
                <input
                  type="url"
                  value={form.link_referensi}
                  onChange={(e) => setForm({ ...form, link_referensi: e.target.value })}
                  placeholder="https://..."
                  className="input"
                />
              </div>
            </div>

            <ImageUploader
              label="Foto Barang PO (Google Drive)"
              currentUrl={form.foto_url}
              value={photoUpload}
              onChange={setPhotoUpload}
            />

            <div className="flex justify-end gap-2 pt-3 border-t border-[var(--color-border)]">
              <button type="button" onClick={() => setFormOpen(false)} disabled={savingItem} className="btn-secondary">
                Batal
              </button>
              <button type="submit" disabled={savingItem} className="btn-primary">
                {savingItem && <Loader2 className="w-4 h-4 animate-spin" />}
                {form.id ? 'Simpan Perubahan' : 'Simpan ke Katalog PO'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Modal Ajukan PO Barang di Luar Katalog */}
      <POCreateModal
        open={customPoOpen}
        onClose={() => setCustomPoOpen(false)}
        onCreated={(created) => navigate('po_monitoring', { openPoId: created.id })}
      />

      <ConfirmModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteItem}
        loading={deleting}
        title="Hapus Barang dari Katalog PO?"
        description={`Barang "${deleteTarget?.nama_barang}" akan dihapus dari Katalog Barang PO (riwayat PO lama tetap aman).`}
        confirmText="Ya, Hapus"
      />
    </div>
  );
}
