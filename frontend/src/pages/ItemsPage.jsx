import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  Plus, Search, LayoutGrid, List, Pencil, Trash2, Eye, Download,
  Upload, QrCode, ArrowUpDown, Loader2, Package, Printer, FileSpreadsheet,
  CheckCircle2, AlertTriangle, XCircle, Layers
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { apiPost } from '../services/api';
import { useDebounce } from '../hooks/useDebounce';
import { formatNumber, formatRupiah, getStockBadgeClass } from '../utils/format';
import { getCategoryColor } from '../utils/theme';
import { downloadImportTemplate, exportToCSV, exportToExcel, parseSpreadsheetFile } from '../utils/excel';
import { Modal } from '../components/ui/Modal';
import { ConfirmModal } from '../components/ui/ConfirmModal';
import { ImageUploader } from '../components/ui/ImageUploader';
import { ItemPhoto } from '../components/ui/ItemPhoto';
import { EmptyState, ErrorState, Pagination, SkeletonTable } from '../components/ui/CommonUI';

const EMPTY_ITEM = {
  id: '',
  kode_barang: '',
  nama_barang: '',
  kategori_id: '',
  satuan_id: '',
  lokasi_id: '',
  deskripsi: '',
  spesifikasi: '',
  stok_saat_ini: 0,
  stok_minimum: 5,
  harga_satuan: 0,
  status: 'Aktif',
  foto_url: ''
};

export function ItemsPage() {
  const { user, master, settings, pageParams, refreshMaster, liveTick, liveEnabled } = useApp();
  const toast = useToast();

  const managedCategories = useMemo(() => {
    const all = master.categories || [];
    if (user?.role === 'ADMIN_GA' && Array.isArray(user.allowed_category_ids) && user.allowed_category_ids.length > 0) {
      return all.filter((c) => user.allowed_category_ids.includes(c.id));
    }
    return all;
  }, [master.categories, user]);

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [viewMode, setViewMode] = useState('table'); // table | card
  const [search, setSearch] = useState(pageParams?.initialSearch || '');
  const [filterCat, setFilterCat] = useState('');
  const [filterLoc, setFilterLoc] = useState('');
  const [filterStock, setFilterStock] = useState(pageParams?.stockFilter || '');
  const [filterStatus, setFilterStatus] = useState('Aktif');
  const [sortBy, setSortBy] = useState({ key: 'kode_barang', dir: 'asc' });
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const debouncedSearch = useDebounce(search, 220);

  // Modal states
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_ITEM);
  const [manualCodeEdited, setManualCodeEdited] = useState(false);
  const [photoUpload, setPhotoUpload] = useState(null);
  const [saving, setSaving] = useState(false);

  /**
   * Menghitung kode barang otomatis berikutnya berdasarkan kategori (mis. terakhir 9 -> 0010).
   */
  const computeNextItemCode = useCallback((categoryId, itemList = items) => {
    if (!categoryId) return '';
    const cat = (master.categories || []).find((c) => c.id === categoryId);
    if (!cat || !cat.kode_kategori) return '';
    const prefix = String(cat.kode_kategori).trim().toUpperCase() + '-';
    const usedCodes = new Set();
    let maxNum = 0;

    (itemList || []).forEach((it) => {
      const code = String(it.kode_barang || '').trim().toUpperCase();
      if (!code) return;
      usedCodes.add(code);
      if (code.startsWith(prefix)) {
        const suffix = code.slice(prefix.length);
        const num = parseInt(suffix, 10);
        if (!Number.isNaN(num) && num > maxNum) {
          maxNum = num;
        }
      }
    });

    let nextNum = maxNum + 1;
    let candidate = `${prefix}${String(nextNum).padStart(4, '0')}`;
    while (usedCodes.has(candidate)) {
      nextNum += 1;
      candidate = `${prefix}${String(nextNum).padStart(4, '0')}`;
    }
    return candidate;
  }, [items, master.categories]);

  const [detailItem, setDetailItem] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Bulk import state
  const [importOpen, setImportOpen] = useState(false);
  const [importRows, setImportRows] = useState([]);
  const [importing, setImporting] = useState(false);
  const importInputRef = useRef(null);

  // QR Label Print state
  const [qrItem, setQrItem] = useState(null);
  const [qrDataUrl, setQrDataUrl] = useState('');

  const loadItems = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setError('');
    }
    try {
      const res = await apiPost('list_items', { status: 'ALL' });
      setItems(res.data || []);
    } catch (err) {
      if (!silent) setError(err.message || 'Gagal memuat daftar barang.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadItems(false);
  }, [loadItems]);

  // Sinkronisasi LIVE stok barang otomatis
  useEffect(() => {
    if (liveTick > 0 && !formOpen && !importOpen) {
      loadItems(true);
    }
  }, [liveTick, formOpen, importOpen, loadItems]);

  useEffect(() => {
    if (pageParams?.initialSearch) setSearch(pageParams.initialSearch);
    if (pageParams?.stockFilter) setFilterStock(pageParams.stockFilter);
  }, [pageParams]);

  const filtered = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    const res = items.filter((it) => {
      if (filterStatus !== 'ALL' && it.status !== filterStatus) return false;
      if (filterCat && it.kategori_id !== filterCat) return false;
      if (filterLoc && it.lokasi_id !== filterLoc) return false;
      if (filterStock && it.stock_status !== filterStock) return false;
      if (q) {
        const hay = `${it.kode_barang} ${it.nama_barang} ${it.nama_kategori} ${it.nama_lokasi} ${it.spesifikasi}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    res.sort((a, b) => {
      const va = a[sortBy.key];
      const vb = b[sortBy.key];
      const cmp = typeof va === 'number' && typeof vb === 'number'
        ? va - vb
        : String(va || '').localeCompare(String(vb || ''));
      return sortBy.dir === 'asc' ? cmp : -cmp;
    });
    return res;
  }, [items, filterStatus, filterCat, filterLoc, filterStock, debouncedSearch, sortBy]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, filterCat, filterLoc, filterStock, filterStatus]);

  const paginated = useMemo(
    () => filtered.slice((page - 1) * pageSize, page * pageSize),
    [filtered, page]
  );

  const toggleSort = (key) => {
    setSortBy((prev) =>
      prev.key === key ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }
    );
  };

  const openCreate = () => {
    const defaultCatId =
      (filterCat && managedCategories.some((c) => c.id === filterCat && c.status === 'Aktif') ? filterCat : '') ||
      managedCategories.find((c) => c.status === 'Aktif')?.id ||
      '';
    const autoCode = computeNextItemCode(defaultCatId, items);
    setForm({
      ...EMPTY_ITEM,
      kode_barang: autoCode,
      stok_minimum: Number(settings?.default_stok_minimum || 5),
      kategori_id: defaultCatId,
      satuan_id: master.units?.find((u) => u.status === 'Aktif')?.id || '',
      lokasi_id: master.locations?.find((l) => l.status === 'Aktif')?.id || ''
    });
    setManualCodeEdited(false);
    setPhotoUpload(null);
    setFormOpen(true);
  };

  const openEdit = (item) => {
    setForm({
      id: item.id,
      kode_barang: item.kode_barang,
      nama_barang: item.nama_barang,
      kategori_id: item.kategori_id,
      satuan_id: item.satuan_id,
      lokasi_id: item.lokasi_id || '',
      deskripsi: item.deskripsi || '',
      spesifikasi: item.spesifikasi || '',
      stok_saat_ini: item.stok_saat_ini,
      stok_minimum: item.stok_minimum,
      harga_satuan: item.harga_satuan || 0,
      status: item.status,
      foto_url: item.foto_url || ''
    });
    setManualCodeEdited(true);
    setPhotoUpload(null);
    setFormOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form };
      // Saat tambah baru & pakai mode otomatis, serahkan ke backend (LockService) agar selalu aman dari bentrok kode
      if (!form.id && !manualCodeEdited) {
        payload.kode_barang = '';
      }
      if (photoUpload) {
        payload.foto_base64 = photoUpload.base64;
        payload.foto_mime = photoUpload.mime;
      }
      const action = form.id ? 'update_item' : 'create_item';
      const res = await apiPost(action, payload);
      const savedCode = res?.data?.kode_barang ? ` (${res.data.kode_barang})` : '';
      toast.success(
        form.id
          ? `Data barang${savedCode} berhasil diperbarui.`
          : `Barang baru${savedCode} berhasil ditambahkan.`
      );
      setFormOpen(false);
      await Promise.all([loadItems(), refreshMaster()]);
    } catch (err) {
      toast.error(err.message || 'Gagal menyimpan barang.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await apiPost('delete_item', { id: deleteTarget.id });
      toast.success(res.message || 'Barang berhasil diproses.');
      setDeleteTarget(null);
      await Promise.all([loadItems(), refreshMaster()]);
    } catch (err) {
      toast.error(err.message || 'Gagal menghapus barang.');
    } finally {
      setDeleting(false);
    }
  };

  const handleExport = async (type) => {
    try {
      const rows = filtered.map((it) => ({
        'Kode Barang': it.kode_barang,
        'Nama Barang': it.nama_barang,
        Kategori: it.nama_kategori,
        Satuan: it.nama_satuan,
        Lokasi: it.nama_lokasi,
        'Stok Saat Ini': it.stok_saat_ini,
        'Stok Minimum': it.stok_minimum,
        'Status Stok': it.stock_status,
        'Harga Satuan': it.harga_satuan || 0,
        'Nilai Stok': (it.stok_saat_ini || 0) * (it.harga_satuan || 0),
        Spesifikasi: it.spesifikasi || '',
        Status: it.status
      }));
      if (type === 'xlsx') {
        await exportToExcel(rows, 'Daftar_Barang_Gudang_GA.xlsx', 'DataBarang', {
          companyName: settings?.nama_perusahaan || 'INVENTORY GUDANG GA',
          title: 'Daftar Inventaris Barang Gudang GA'
        });
      } else {
        exportToCSV(rows, 'Daftar_Barang_Gudang_GA.csv');
      }
      toast.success(`Data berhasil di-export (${rows.length} baris).`);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleParseImportFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const parsed = await parseSpreadsheetFile(file);
      if (parsed.length === 0) {
        toast.warning('File kosong atau header tidak terbaca.');
        return;
      }
      setImportRows(parsed);
      toast.info(`Terbaca ${parsed.length} baris dari "${file.name}". Periksa preview lalu klik Mulai Import.`);
    } catch (err) {
      toast.error('Gagal membaca file CSV/Excel: ' + err.message);
    }
  };

  const handleExecuteImport = async () => {
    if (importRows.length === 0) return;
    setImporting(true);
    try {
      const res = await apiPost('bulk_import_items', { items: importRows });
      toast.success(res.message);
      if (res.data?.errors?.length > 0) {
        toast.warning(`Catatan error: ${res.data.errors.slice(0, 3).join(' | ')}`);
      }
      setImportRows([]);
      setImportOpen(false);
      await Promise.all([loadItems(), refreshMaster()]);
    } catch (err) {
      toast.error(err.message || 'Gagal import massal.');
    } finally {
      setImporting(false);
    }
  };

  const openQrLabel = async (item) => {
    setQrItem(item);
    try {
      const qrPayload = `${item.kode_barang} | ${item.nama_barang} | ${item.nama_lokasi}`;
      const url = await QRCode.toDataURL(qrPayload, { width: 220, margin: 1 });
      setQrDataUrl(url);
    } catch {
      toast.error('Gagal membuat QR Code.');
    }
  };

  return (
    <div className="space-y-5">
      {/* Bar Aksi Ringkas (Judul sudah tampil di Header atas) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          {liveEnabled && (
            <span className="live-pill">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-success)] animate-pulse" /> Stok Live
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setImportOpen(true)} className="btn-secondary btn-sm">
            <Upload className="w-4 h-4 text-[var(--color-primary)]" /> Import Excel/CSV
          </button>
          <button type="button" onClick={() => handleExport('xlsx')} className="btn-secondary btn-sm">
            <FileSpreadsheet className="w-4 h-4 text-[var(--color-success)]" /> Export Excel
          </button>
          <button type="button" onClick={() => handleExport('csv')} className="btn-secondary btn-sm">
            <Download className="w-4 h-4 text-[var(--color-info)]" /> CSV
          </button>
          <button type="button" onClick={openCreate} className="btn-primary btn-sm">
            <Plus className="w-4 h-4" /> Tambah Barang
          </button>
        </div>
      </div>

      {/* Ringkasan Mini Stok — Kartu Gradasi Berwarna */}
      {!loading && !error && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          {[
            {
              label: 'Total Barang Aktif',
              val: items.filter((i) => i.status === 'Aktif').length,
              icon: Layers,
              grad: 'from-[#2563EB] to-[#1D4ED8]',
              shadow: 'shadow-blue-600/20',
              active: filterStock === '',
              click: () => setFilterStock('')
            },
            {
              label: 'Stok Aman',
              val: items.filter((i) => i.status === 'Aktif' && i.stock_status === 'Aman').length,
              icon: CheckCircle2,
              grad: 'from-[#059669] to-[#15803D]',
              shadow: 'shadow-emerald-600/20',
              active: filterStock === 'Aman',
              click: () => setFilterStock('Aman')
            },
            {
              label: 'Stok Menipis',
              val: items.filter((i) => i.status === 'Aktif' && i.stock_status === 'Menipis').length,
              icon: AlertTriangle,
              grad: 'from-[#D97706] to-[#EA580C]',
              shadow: 'shadow-amber-600/20',
              active: filterStock === 'Menipis',
              click: () => setFilterStock('Menipis')
            },
            {
              label: 'Stok Habis',
              val: items.filter((i) => i.status === 'Aktif' && i.stock_status === 'Habis').length,
              icon: XCircle,
              grad: 'from-[#DC2626] to-[#B91C1C]',
              shadow: 'shadow-red-600/20',
              active: filterStock === 'Habis',
              click: () => setFilterStock('Habis')
            }
          ].map((s) => {
            const Icon = s.icon;
            return (
              <button
                key={s.label}
                type="button"
                onClick={s.click}
                className={`relative overflow-hidden rounded-2xl p-4 bg-gradient-to-br ${s.grad} text-white shadow-md ${s.shadow} flex items-center justify-between gap-3 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg ${
                  s.active ? 'ring-2 ring-offset-2 ring-[#2563EB] dark:ring-[#60A5FA] dark:ring-offset-[#0B1220]' : ''
                }`}
              >
                <div className="pointer-events-none absolute -right-4 -top-4 w-16 h-16 rounded-full bg-white/10" />
                <div className="relative">
                  <div className="text-xs font-semibold text-white/90">{s.label}</div>
                  <div className="text-2xl font-extrabold text-white mt-0.5">{formatNumber(s.val)}</div>
                </div>
                <div className="relative w-10 h-10 rounded-xl bg-white/20 border border-white/25 text-white flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Filter Bar */}
      <div className="card p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
          <div className="relative lg:col-span-4">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kode, nama barang, spesifikasi..."
              className="input pl-10"
            />
          </div>
          <select value={filterCat} onChange={(e) => setFilterCat(e.target.value)} className="input lg:col-span-2">
            <option value="">Semua Kategori</option>
            {managedCategories.map((c) => (
              <option key={c.id} value={c.id}>{c.kode_kategori} - {c.nama_kategori}</option>
            ))}
          </select>
          <select value={filterLoc} onChange={(e) => setFilterLoc(e.target.value)} className="input lg:col-span-2">
            <option value="">Semua Lokasi</option>
            {(master.locations || []).map((l) => (
              <option key={l.id} value={l.id}>{l.nama_lokasi}</option>
            ))}
          </select>
          <select value={filterStock} onChange={(e) => setFilterStock(e.target.value)} className="input lg:col-span-2">
            <option value="">Semua Status Stok</option>
            <option value="Aman">Stok Aman</option>
            <option value="Menipis">Stok Menipis</option>
            <option value="Habis">Stok Habis</option>
          </select>
          <div className="flex items-center gap-2 lg:col-span-2 justify-between">
            <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="input flex-1">
              <option value="Aktif">Aktif</option>
              <option value="Nonaktif">Nonaktif</option>
              <option value="ALL">Semua</option>
            </select>
            <div className="hidden md:flex rounded-xl border border-[var(--color-border)] overflow-hidden shrink-0">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                aria-label="Tampilan Tabel"
                className={`p-2.5 transition ${viewMode === 'table' ? 'bg-[var(--color-primary)] text-[var(--color-primary-fg)]' : 'bg-[var(--color-surface)] text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-subtle)]'}`}
              >
                <List className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('card')}
                aria-label="Tampilan Kartu"
                className={`p-2.5 transition ${viewMode === 'card' ? 'bg-[var(--color-primary)] text-[var(--color-primary-fg)]' : 'bg-[var(--color-surface)] text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-subtle)]'}`}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <SkeletonTable rows={8} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadItems} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Package}
          title="Data barang kosong"
          description="Tidak ada barang yang cocok dengan filter pencarian Anda."
          action={
            <button type="button" onClick={openCreate} className="btn-primary">
              <Plus className="w-4 h-4" /> Tambah Barang Pertama
            </button>
          }
        />
      ) : (
        <>
          {/* Desktop Table View */}
          {viewMode === 'table' && (
            <div className="hidden md:block card overflow-hidden">
              <div className="overflow-x-auto max-h-[65vh]">
                <table className="w-full text-sm text-left">
                  <thead className="sticky top-0 z-10 bg-[var(--color-table-head)] border-b border-[var(--color-border)] text-xs uppercase text-[var(--color-text-secondary)]">
                    <tr>
                      <th className="px-4 py-3.5 cursor-pointer select-none" onClick={() => toggleSort('kode_barang')}>
                        <span className="inline-flex items-center gap-1">Barang <ArrowUpDown className="w-3 h-3" /></span>
                      </th>
                      <th className="px-4 py-3.5 cursor-pointer select-none" onClick={() => toggleSort('nama_kategori')}>
                        <span className="inline-flex items-center gap-1">Kategori <ArrowUpDown className="w-3 h-3" /></span>
                      </th>
                      <th className="px-4 py-3.5">Lokasi</th>
                      <th className="px-4 py-3.5 text-right cursor-pointer select-none" onClick={() => toggleSort('stok_saat_ini')}>
                        <span className="inline-flex items-center gap-1">Stok <ArrowUpDown className="w-3 h-3" /></span>
                      </th>
                      <th className="px-4 py-3.5 text-right cursor-pointer select-none" onClick={() => toggleSort('harga_satuan')}>
                        <span className="inline-flex items-center gap-1">Harga Satuan <ArrowUpDown className="w-3 h-3" /></span>
                      </th>
                      <th className="px-4 py-3.5 text-center">Status Stok</th>
                      <th className="px-4 py-3.5 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)]">
                    {paginated.map((it, idx) => (
                      <tr key={it.id} className="hover:bg-[var(--color-table-hover)] transition">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <ItemPhoto src={it.foto_url} alt={it.nama_barang} className="w-11 h-11 rounded-xl" />
                            <div className="min-w-0">
                              <div className="font-bold text-[var(--color-text)] truncate max-w-[260px]">{it.nama_barang}</div>
                              <div className="text-xs text-[var(--color-text-secondary)]">{it.kode_barang} {it.status === 'Nonaktif' ? '• (Nonaktif)' : ''}</div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className="badge text-white"
                            style={{ backgroundColor: getCategoryColor(it.warna_kategori, idx) }}
                          >
                            {it.kode_kategori || it.nama_kategori}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-[var(--color-text-secondary)]">{it.nama_lokasi}</td>
                        <td className="px-4 py-3 text-right">
                          <div className="font-extrabold text-[var(--color-text)]">
                            {formatNumber(it.stok_saat_ini)} <span className="text-xs font-normal text-[var(--color-text-secondary)]">{it.nama_satuan}</span>
                          </div>
                          <div className="text-[11px] text-[var(--color-text-secondary)]">Min: {it.stok_minimum}</div>
                        </td>
                        <td className="px-4 py-3 text-right font-medium text-[var(--color-text)]">
                          {it.harga_satuan > 0 ? formatRupiah(it.harga_satuan) : '-'}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span className={`badge ${getStockBadgeClass(it.stock_status)}`}>
                            {it.stock_status === 'Aman' && <CheckCircle2 className="w-3 h-3" />}
                            {it.stock_status === 'Menipis' && <AlertTriangle className="w-3 h-3" />}
                            {it.stock_status === 'Habis' && <XCircle className="w-3 h-3" />}
                            {it.stock_status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button type="button" onClick={() => setDetailItem(it)} title="Detail" className="p-2 rounded-lg text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-subtle)]">
                              <Eye className="w-4 h-4" />
                            </button>
                            <button type="button" onClick={() => openQrLabel(it)} title="Cetak Label QR" className="p-2 rounded-lg text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-subtle)]">
                              <QrCode className="w-4 h-4" />
                            </button>
                            <button type="button" onClick={() => openEdit(it)} title="Edit" className="p-2 rounded-lg text-[var(--color-primary)] hover:bg-[var(--color-primary-soft)]">
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button type="button" onClick={() => setDeleteTarget(it)} title="Nonaktifkan / Hapus" className="p-2 rounded-lg text-[var(--color-danger)] hover:bg-[var(--color-danger-soft)]">
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="px-4 pb-4">
                <Pagination page={page} pageSize={pageSize} total={filtered.length} onPageChange={setPage} />
              </div>
            </div>
          )}

          {/* Card View (Always shown on Mobile, and optional on Desktop) */}
          <div className={viewMode === 'card' ? 'block' : 'md:hidden'}>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {paginated.map((it) => (
                <div key={it.id} className="card p-4 flex flex-col justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <ItemPhoto src={it.foto_url} alt={it.nama_barang} className="w-16 h-16 rounded-xl" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] font-bold text-slate-400">{it.kode_barang}</span>
                        <span className={`badge ${getStockBadgeClass(it.stock_status)}`}>{it.stock_status}</span>
                      </div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5 line-clamp-2">{it.nama_barang}</h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{it.nama_kategori} • {it.nama_lokasi}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 text-xs">
                    <div>
                      <span className="text-slate-400 block">Stok / Min</span>
                      <span className="font-extrabold text-slate-900 dark:text-white">
                        {formatNumber(it.stok_saat_ini)} / {it.stok_minimum} {it.nama_satuan}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-slate-400 block">Harga</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        {it.harga_satuan > 0 ? formatRupiah(it.harga_satuan) : '-'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-1 pt-1 border-t border-[var(--color-border)]">
                    <button type="button" onClick={() => setDetailItem(it)} className="btn-ghost btn-sm"><Eye className="w-3.5 h-3.5" /></button>
                    <button type="button" onClick={() => openQrLabel(it)} className="btn-ghost btn-sm"><QrCode className="w-3.5 h-3.5" /></button>
                    <button type="button" onClick={() => openEdit(it)} className="btn-ghost btn-sm text-[var(--color-primary)]"><Pencil className="w-3.5 h-3.5" /> Edit</button>
                    <button type="button" onClick={() => setDeleteTarget(it)} className="btn-ghost btn-sm text-[var(--color-danger)]"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4">
              <Pagination page={page} pageSize={pageSize} total={filtered.length} onPageChange={setPage} />
            </div>
          </div>
        </>
      )}

      {/* Modal Tambah / Edit Barang */}
      <Modal
        open={formOpen}
        onClose={() => !saving && setFormOpen(false)}
        title={form.id ? `Edit Barang (${form.kode_barang})` : 'Tambah Barang Baru'}
        subtitle={
          form.id
            ? 'Untuk mengubah jumlah stok, gunakan menu Barang Masuk, Barang Keluar, atau Stock Opname.'
            : 'Kode barang terisi otomatis melanjutkan nomor terakhir yang belum dipakai sesuai kategori.'
        }
        size="lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <div className="flex items-center justify-between gap-1 mb-1">
                <label className="label mb-0">Kode Barang</label>
                {!form.id && (
                  manualCodeEdited ? (
                    <button
                      type="button"
                      onClick={() => {
                        setManualCodeEdited(false);
                        setForm((prev) => ({ ...prev, kode_barang: computeNextItemCode(prev.kategori_id, items) }));
                      }}
                      className="text-[11px] font-bold text-[var(--color-primary)] hover:underline"
                    >
                      Gunakan Auto
                    </button>
                  ) : (
                    <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
                      Otomatis
                    </span>
                  )
                )}
              </div>
              <input
                type="text"
                value={form.kode_barang}
                onChange={(e) => {
                  setManualCodeEdited(true);
                  setForm({ ...form, kode_barang: e.target.value.toUpperCase() });
                }}
                placeholder={computeNextItemCode(form.kategori_id, items) || 'Otomatis sesuai kategori'}
                className="input uppercase font-bold tracking-wide"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="label">Nama Barang *</label>
              <input
                type="text"
                required
                value={form.nama_barang}
                onChange={(e) => setForm({ ...form, nama_barang: e.target.value })}
                placeholder="Contoh: Kertas HVS A4 80gsm Sinar Dunia"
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
                onChange={(e) => {
                  const newCatId = e.target.value;
                  setForm((prev) => ({
                    ...prev,
                    kategori_id: newCatId,
                    kode_barang: !prev.id && !manualCodeEdited
                      ? computeNextItemCode(newCatId, items)
                      : prev.kode_barang
                  }));
                }}
                className="input"
              >
                <option value="">-- Pilih Kategori --</option>
                {managedCategories.filter((c) => c.status === 'Aktif' || c.id === form.kategori_id).map((c) => (
                  <option key={c.id} value={c.id}>{c.kode_kategori} - {c.nama_kategori}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Satuan *</label>
              <select
                required
                value={form.satuan_id}
                onChange={(e) => setForm({ ...form, satuan_id: e.target.value })}
                className="input"
              >
                <option value="">-- Pilih Satuan --</option>
                {(master.units || []).filter((u) => u.status === 'Aktif' || u.id === form.satuan_id).map((u) => (
                  <option key={u.id} value={u.id}>{u.nama_satuan}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Lokasi / Rak</label>
              <select
                value={form.lokasi_id}
                onChange={(e) => setForm({ ...form, lokasi_id: e.target.value })}
                className="input"
              >
                <option value="">-- Pilih Lokasi --</option>
                {(master.locations || []).filter((l) => l.status === 'Aktif' || l.id === form.lokasi_id).map((l) => (
                  <option key={l.id} value={l.id}>{l.nama_lokasi}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="label">{form.id ? 'Stok Saat Ini (Read-only)' : 'Stok Awal'}</label>
              <input
                type="number"
                min={0}
                disabled={Boolean(form.id)}
                value={form.stok_saat_ini}
                onChange={(e) => setForm({ ...form, stok_saat_ini: Number(e.target.value) })}
                className="input disabled:opacity-60"
              />
            </div>
            <div>
              <label className="label">Batas Stok Minimum *</label>
              <input
                type="number"
                min={0}
                required
                value={form.stok_minimum}
                onChange={(e) => setForm({ ...form, stok_minimum: Number(e.target.value) })}
                className="input"
              />
            </div>
            <div>
              <label className="label">Harga Satuan (Rp, Opsional)</label>
              <input
                type="number"
                min={0}
                value={form.harga_satuan}
                onChange={(e) => setForm({ ...form, harga_satuan: Number(e.target.value) })}
                className="input"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Deskripsi Singkat</label>
              <textarea
                rows={2}
                value={form.deskripsi}
                onChange={(e) => setForm({ ...form, deskripsi: e.target.value })}
                className="input min-h-[72px]"
              />
            </div>
            <div>
              <label className="label">Spesifikasi Teknis</label>
              <textarea
                rows={2}
                value={form.spesifikasi}
                onChange={(e) => setForm({ ...form, spesifikasi: e.target.value })}
                placeholder="Ukuran, merk, isi per pack, warna..."
                className="input min-h-[72px]"
              />
            </div>
          </div>

          {form.id && (
            <div>
              <label className="label">Status Barang</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="input max-w-xs">
                <option value="Aktif">Aktif</option>
                <option value="Nonaktif">Nonaktif</option>
              </select>
            </div>
          )}

          <ImageUploader
            label="Foto Barang (Google Drive)"
            currentUrl={form.foto_url}
            value={photoUpload}
            onChange={setPhotoUpload}
          />

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button type="button" onClick={() => setFormOpen(false)} disabled={saving} className="btn-secondary">
              Batal
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              {form.id ? 'Simpan Perubahan' : 'Tambah Barang'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Detail Barang */}
      <Modal
        open={Boolean(detailItem)}
        onClose={() => setDetailItem(null)}
        title={detailItem?.nama_barang || 'Detail Barang'}
        subtitle={detailItem?.kode_barang}
      >
        {detailItem && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-4">
              <ItemPhoto src={detailItem.foto_url} alt={detailItem.nama_barang} className="w-full sm:w-40 h-44 rounded-2xl" />
              <div className="flex-1 space-y-2 text-sm">
                <div className="flex items-center gap-2">
                  <span className="badge text-white" style={{ backgroundColor: getCategoryColor(detailItem.warna_kategori, 0) }}>{detailItem.nama_kategori}</span>
                  <span className={`badge ${getStockBadgeClass(detailItem.stock_status)}`}>{detailItem.stock_status}</span>
                </div>
                <p><span className="text-slate-400">Lokasi:</span> <b>{detailItem.nama_lokasi}</b></p>
                <p><span className="text-slate-400">Stok Saat Ini:</span> <b>{formatNumber(detailItem.stok_saat_ini)} {detailItem.nama_satuan}</b> (Min: {detailItem.stok_minimum})</p>
                <p><span className="text-slate-400">Harga Satuan:</span> <b>{formatRupiah(detailItem.harga_satuan || 0)}</b></p>
                <p><span className="text-slate-400">Total Nilai Stok:</span> <b>{formatRupiah((detailItem.stok_saat_ini || 0) * (detailItem.harga_satuan || 0))}</b></p>
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 text-xs space-y-1.5">
              <div><span className="font-bold text-slate-600 dark:text-slate-300">Deskripsi:</span> {detailItem.deskripsi || '-'}</div>
              <div><span className="font-bold text-slate-600 dark:text-slate-300">Spesifikasi:</span> {detailItem.spesifikasi || '-'}</div>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal Import Massal CSV/Excel */}
      <Modal
        open={importOpen}
        onClose={() => !importing && setImportOpen(false)}
        title="Import Massal Barang (Excel / CSV)"
        subtitle="Unduh template berdesain lengkap dengan Sheet Panduan Pengisian, isi data (maks 200 baris), lalu unggah."
        size="xl"
      >
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-[var(--color-primary-soft)] border border-[var(--color-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-[var(--color-text-secondary)] space-y-0.5">
              <div className="font-bold text-[var(--color-primary)]">Template Excel Rapi + Panduan Kolom</div>
              <div>Berisi header terformat otomatis & Sheet 2 berisi daftar kode kategori/satuan aktif Anda.</div>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await downloadImportTemplate(managedCategories, master.units, master.locations);
                    toast.success('Template Excel berdesain berhasil diunduh.');
                  } catch (err) {
                    toast.error(err.message);
                  }
                }}
                className="btn-secondary btn-sm"
              >
                <Download className="w-4 h-4" /> Unduh Template (.xlsx)
              </button>
              <input
                ref={importInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={handleParseImportFile}
              />
              <button type="button" onClick={() => importInputRef.current?.click()} className="btn-primary btn-sm">
                <Upload className="w-4 h-4" /> Pilih File Excel / CSV
              </button>
            </div>
          </div>

          {importRows.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  Preview Data Siap Import ({importRows.length} baris — menampilkan hingga 10 baris pertama):
                </p>
                <span className="badge bg-[var(--color-success-soft)] text-[var(--color-success)]">
                  {importRows.length} Baris Valid Terbaca
                </span>
              </div>
              <div className="overflow-x-auto border border-[var(--color-border)] rounded-2xl max-h-72">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr>
                      <th>Kode</th>
                      <th>Nama Barang</th>
                      <th>Kategori</th>
                      <th>Satuan</th>
                      <th>Lokasi</th>
                      <th className="text-right">Stok</th>
                      <th className="text-right">Min</th>
                      <th className="text-right">Harga</th>
                    </tr>
                  </thead>
                  <tbody>
                    {importRows.slice(0, 10).map((r, i) => (
                      <tr key={i}>
                        <td className="text-[var(--color-text-secondary)]">{r.kode_barang || '(Auto)'}</td>
                        <td className="font-bold text-[var(--color-text)]">{r.nama_barang}</td>
                        <td>
                          <span className="badge bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
                            {r.kategori || '-'}
                          </span>
                        </td>
                        <td>{r.satuan || 'Pcs'}</td>
                        <td className="text-slate-500">{r.lokasi || '-'}</td>
                        <td className="text-right font-semibold">{formatNumber(r.stok_saat_ini || 0)}</td>
                        <td className="text-right">{formatNumber(r.stok_minimum || 5)}</td>
                        <td className="text-right">{r.harga_satuan ? formatRupiah(r.harga_satuan) : '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setImportRows([])} className="btn-secondary">Reset</button>
                <button type="button" onClick={handleExecuteImport} disabled={importing} className="btn-primary">
                  {importing && <Loader2 className="w-4 h-4 animate-spin" />}
                  Mulai Import {importRows.length} Barang
                </button>
              </div>
            </div>
          )}
        </div>
      </Modal>

      {/* Modal Cetak Label QR */}
      <Modal
        open={Boolean(qrItem)}
        onClose={() => setQrItem(null)}
        title="Label QR Barang"
        subtitle="Tempel pada rak atau box penyimpanan untuk identifikasi cepat."
        size="sm"
        footer={
          <>
            <button type="button" onClick={() => setQrItem(null)} className="btn-secondary">Tutup</button>
            <button type="button" onClick={() => window.print()} className="btn-primary">
              <Printer className="w-4 h-4" /> Cetak Label
            </button>
          </>
        }
      >
        {qrItem && (
          <div className="p-5 border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-2xl text-center space-y-2 bg-white text-slate-900">
            <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500">
              {settings?.nama_perusahaan || 'INVENTORY GUDANG GA'}
            </div>
            {qrDataUrl && <img src={qrDataUrl} alt="QR Code" className="w-44 h-44 mx-auto" />}
            <div className="text-lg font-extrabold tracking-wide">{qrItem.kode_barang}</div>
            <div className="text-sm font-bold leading-snug">{qrItem.nama_barang}</div>
            <div className="text-xs text-slate-600">{qrItem.nama_lokasi} • Satuan: {qrItem.nama_satuan}</div>
          </div>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Hapus / Nonaktifkan Barang?"
        description={`Barang "${deleteTarget?.nama_barang}" akan dinonaktifkan otomatis (soft delete) jika sudah pernah dipakai dalam transaksi.`}
        confirmText="Ya, Lanjutkan"
      />
    </div>
  );
}
