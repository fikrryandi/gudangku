import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Search, ShoppingCart, Plus, Minus, Trash2, Send, Loader2,
  Package, X, Pencil, ExternalLink, FileSpreadsheet, User
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { apiPost } from '../services/api';
import { useDebounce } from '../hooks/useDebounce';
import { formatRupiah } from '../utils/format';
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
 * Halaman KATALOG BARANG PO:
 * - Tampilan kartu produk modern sama seperti Katalog Barang gudang, namun khusus untuk sistem Purchase Order (PO).
 * - Pemohon & Admin GA memilih barang ke Keranjang PO lalu mengirim pengajuan PO (masuk alur Verifikasi Admin GA → Approval Dept Head → Pembelian → Penyerahan → Konfirmasi Pemohon).
 * - Admin GA & Super Admin juga dapat menambah/mengedit/menghapus item di Katalog Barang PO langsung dari halaman ini.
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

  // Keranjang PO Modal
  const [cartOpen, setCartOpen] = useState(Boolean(pageParams?.openCart));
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

  const debouncedSearch = useDebounce(search, 220);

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
    if (cartOpen) {
      setClientKey(generateClientKey());
    }
  }, [cartOpen]);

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

  const cartEstimasiTotal = useMemo(
    () => poCart.reduce((sum, c) => sum + (Number(c.qty || 0) * Number(c.estimasi_harga_satuan || 0)), 0),
    [poCart]
  );

  const canAdminEditItem = (item) => {
    if (user?.role === 'SUPER_ADMIN') return true;
    if (user?.role !== 'ADMIN_GA') return false;
    if (!Array.isArray(user.allowed_category_ids) || user.allowed_category_ids.length === 0) return true;
    return !item.kategori_id || user.allowed_category_ids.includes(item.kategori_id);
  };

  /* ===== SUBMIT KERANJANG PO ===== */
  const handleSubmitPOFromCart = async (e) => {
    e.preventDefault();
    if (submittingPO) return;
    if (poCart.length === 0) {
      toast.warning('Keranjang PO masih kosong.');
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
        items: poCart.map((c) => ({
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
      clearPOCart();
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
    <div className="space-y-5">
      {/* Bar Aksi Ringkas (Judul tampil di Header atas) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {liveEnabled && (
            <span className="live-pill">
              <span className="w-1.5 h-1.5 rounded-full bg-[#15803D] dark:bg-[#4ADE80] animate-pulse" /> Katalog Sistem PO
            </span>
          )}
          <span className="hidden sm:inline text-xs font-medium text-[var(--color-text-secondary)]">
            Barang di katalog ini diproses melalui Verifikasi Admin GA → Approval Dept Head → Pembelian
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isAdmin && (
            <button type="button" onClick={openCreateItem} className="btn-secondary btn-sm">
              <Plus className="w-4 h-4 text-[var(--color-success)]" /> Tambah Barang Katalog PO
            </button>
          )}
          <button type="button" onClick={() => setCustomPoOpen(true)} className="btn-secondary btn-sm">
            <FileSpreadsheet className="w-4 h-4 text-[var(--color-primary)]" /> Ajukan Barang di Luar Katalog
          </button>
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="btn-primary btn-sm relative"
          >
            <ShoppingCart className="w-4 h-4" />
            Keranjang PO
            {poCartCount > 0 && (
              <span className="ml-1 px-2 py-0.5 rounded-full bg-white/25 text-current text-xs font-extrabold">
                {poCartCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Search + Category Pills */}
      <div className="space-y-3">
        <div className="relative max-w-lg">
          <Search className="w-4 h-4 text-[var(--color-text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari barang PO, kode, atau spesifikasi..."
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

      {/* PO Catalog Grid */}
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
              ? 'Tambahkan barang-barang yang pengadaannya dilakukan via Purchase Order (PO) ke katalog ini.'
              : 'Belum ada barang pada kategori ini. Anda tetap bisa mengajukan barang di luar katalog.'
          }
          action={
            <div className="flex flex-wrap justify-center gap-2">
              {isAdmin && (
                <button type="button" onClick={openCreateItem} className="btn-primary">
                  <Plus className="w-4 h-4" /> Tambah Barang Katalog PO
                </button>
              )}
              <button type="button" onClick={() => setCustomPoOpen(true)} className="btn-secondary">
                Ajukan PO Barang Custom
              </button>
            </div>
          }
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredItems.map((item, idx) => {
            const inCart = poCart.find((c) => c.po_catalog_id === item.id);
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
                    <span className="absolute top-3 right-3 badge shadow-sm bg-[#0F2A4A]/90 text-white">
                      Pre-Order (PO)
                    </span>
                  </div>

                  <div className="p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[var(--color-text-muted)]">{item.kode_barang}</span>
                      {canAdminEditItem(item) && (
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => openEditItem(item)}
                            title="Edit barang Katalog PO"
                            className="p-1.5 rounded-lg text-[var(--color-primary)] hover:bg-[var(--color-primary-soft)]"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            title="Hapus dari Katalog PO"
                            className="p-1.5 rounded-lg text-[var(--color-danger)] hover:bg-[var(--color-danger-soft)]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                    <h3 className="text-sm font-bold text-[var(--color-text)] mt-0.5 line-clamp-2">
                      {item.nama_barang}
                    </h3>
                    {(item.spesifikasi || item.deskripsi) && (
                      <p className="text-xs text-[var(--color-text-secondary)] mt-1 line-clamp-2">
                        {item.spesifikasi || item.deskripsi}
                      </p>
                    )}
                    <div className="mt-2.5 flex items-center justify-between text-xs">
                      <span className="font-extrabold text-[var(--color-primary)]">
                        {item.estimasi_harga > 0 ? formatRupiah(item.estimasi_harga) : 'Estimasi menyusul'}
                      </span>
                      <span className="text-[var(--color-text-secondary)]">/ {item.satuan || 'Unit'}</span>
                    </div>
                    {item.link_referensi && (
                      <a
                        href={item.link_referensi}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--color-info)] hover:underline"
                      >
                        Lihat Referensi <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>

                <div className="px-4 pb-4">
                  {inCart ? (
                    <div className="flex items-center justify-between gap-2 p-1.5 rounded-xl bg-[var(--color-primary-soft)] border border-[var(--color-primary-border)]">
                      <button
                        type="button"
                        onClick={() =>
                          inCart.qty <= 1
                            ? removeFromPOCart(item.id)
                            : updatePOCartItem(item.id, { qty: inCart.qty - 1 })
                        }
                        aria-label="Kurangi jumlah PO"
                        className="w-9 h-9 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)] flex items-center justify-center text-[var(--color-text)]"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="text-sm font-extrabold text-[var(--color-primary)]">
                        {inCart.qty} {item.satuan || 'Unit'}
                      </span>
                      <button
                        type="button"
                        onClick={() => updatePOCartItem(item.id, { qty: inCart.qty + 1 })}
                        aria-label="Tambah jumlah PO"
                        className="w-9 h-9 rounded-lg bg-[var(--color-primary)] text-[var(--color-primary-fg)] flex items-center justify-center"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => addToPOCart(item, 1)}
                      className="btn-primary w-full btn-sm min-h-[42px]"
                    >
                      <ShoppingCart className="w-4 h-4" />
                      Tambah ke Keranjang PO
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ==================== MODAL KERANJANG PO ==================== */}
      <Modal
        open={cartOpen}
        onClose={() => !submittingPO && setCartOpen(false)}
        title={`Keranjang Purchase Order (${poCart.length} Jenis)`}
        subtitle="Pengajuan akan melalui Verifikasi Admin GA lalu Approval Dept Head sebelum pembelian."
        size="lg"
      >
        {poCart.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <ShoppingCart className="w-12 h-12 mx-auto text-[var(--color-text-muted)] opacity-50" />
            <p className="text-sm font-bold text-[var(--color-text)]">Keranjang PO masih kosong</p>
            <p className="text-xs text-[var(--color-text-secondary)]">
              Pilih barang dari Katalog Barang PO atau klik tombol "Ajukan Barang di Luar Katalog".
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmitPOFromCart} className="space-y-5">
            {/* Info Pemohon Otomatis */}
            <div className="p-3.5 rounded-xl bg-[var(--color-primary-soft)] border border-[var(--color-primary-border)] text-xs">
              <div className="flex items-center gap-1.5 font-extrabold text-[var(--color-primary)] mb-1.5">
                <User className="w-3.5 h-3.5" /> Data Pemohon (Otomatis dari Profil)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div><span className="text-[var(--color-text-secondary)] block">Nama</span><b>{user?.nama_lengkap}</b></div>
                <div><span className="text-[var(--color-text-secondary)] block">NIP</span><b>{user?.nip || '-'}</b></div>
                <div><span className="text-[var(--color-text-secondary)] block">Departemen</span><b>{user?.nama_departemen || '-'}</b></div>
                <div><span className="text-[var(--color-text-secondary)] block">Jabatan</span><b>{user?.jabatan || '-'}</b></div>
              </div>
            </div>

            <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
              {poCart.map((c) => (
                <div key={c.po_catalog_id} className="p-3.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <ItemPhoto src={c.foto_url} alt={c.nama_barang} className="w-12 h-12 rounded-xl" />
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[var(--color-text)] truncate">{c.nama_barang}</div>
                        <div className="text-xs text-[var(--color-text-secondary)]">
                          {c.kode_barang} • Est: <b>{formatRupiah(c.estimasi_harga_satuan)}</b> / {c.satuan}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFromPOCart(c.po_catalog_id)}
                      aria-label="Hapus item PO"
                      className="p-2 rounded-lg text-[var(--color-danger)] hover:bg-[var(--color-danger-soft)]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2.5 items-center">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => updatePOCartItem(c.po_catalog_id, { qty: c.qty - 1 })}
                        className="w-9 h-9 rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-surface)] flex items-center justify-center"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <input
                        type="number"
                        min={1}
                        value={c.qty}
                        onChange={(e) => updatePOCartItem(c.po_catalog_id, { qty: Number(e.target.value) || 1 })}
                        className="w-20 h-9 text-center text-sm font-bold rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-surface)]"
                      />
                      <button
                        type="button"
                        onClick={() => updatePOCartItem(c.po_catalog_id, { qty: c.qty + 1 })}
                        className="w-9 h-9 rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-surface)] flex items-center justify-center"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <input
                      type="text"
                      value={c.catatan}
                      onChange={(e) => updatePOCartItem(c.po_catalog_id, { catatan: e.target.value })}
                      placeholder="Catatan spesifikasi/ukuran (misal: ukuran 42, warna biru)..."
                      className="input min-h-[36px] py-1.5 text-xs flex-1"
                    />
                    <div className="text-xs font-extrabold text-[var(--color-primary)] whitespace-nowrap">
                      {formatRupiah(Number(c.qty || 0) * Number(c.estimasi_harga_satuan || 0))}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div>
              <label className="label">Alasan / Tujuan Pengajuan PO *</label>
              <textarea
                rows={2}
                required
                value={tujuan}
                onChange={(e) => setTujuan(e.target.value)}
                placeholder="Contoh: Kebutuhan alat kerja baru untuk tim maintenance / pengadaan printer departemen..."
                className="input min-h-[70px]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--color-border)]">
              <div>
                <div className="text-[11px] text-[var(--color-text-secondary)]">Estimasi Total PO</div>
                <div className="text-lg font-extrabold text-[var(--color-primary)]">{formatRupiah(cartEstimasiTotal)}</div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={clearPOCart} className="btn-ghost btn-sm text-[var(--color-danger)]">
                  Kosongkan
                </button>
                <button type="button" onClick={() => setCartOpen(false)} className="btn-secondary btn-sm">
                  Lanjut Pilih
                </button>
                <button type="submit" disabled={submittingPO} className="btn-primary btn-sm">
                  {submittingPO ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  Ajukan PO ({poCartCount} Unit)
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
          subtitle="Barang ini akan muncul di Katalog Barang PO agar pemohon bisa memilihnya dengan mudah untuk pengajuan PO."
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
