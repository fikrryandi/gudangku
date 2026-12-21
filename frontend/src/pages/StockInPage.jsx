import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, Loader2, ArrowDownToLine, Search, ExternalLink, FileSpreadsheet } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { apiPost } from '../services/api';
import { formatDateID, formatNumber, formatRupiah, todayInputDate } from '../utils/format';
import { exportToExcel } from '../utils/excel';
import { SearchableSelect } from '../components/ui/SearchableSelect';
import { ImageUploader } from '../components/ui/ImageUploader';
import { Modal } from '../components/ui/Modal';
import { EmptyState, ErrorState, Pagination, SkeletonTable } from '../components/ui/CommonUI';

export function StockInPage() {
  const { master, settings, pageParams, liveTick, liveEnabled, triggerLiveRefreshNow } = useApp();
  const toast = useToast();

  const [history, setHistory] = useState([]);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(Boolean(pageParams?.openForm));
  const [saving, setSaving] = useState(false);

  // Multi-item StockIn Form State
  const [tanggal, setTanggal] = useState(todayInputDate());
  const [supplierId, setSupplierId] = useState('');
  const [noDokumen, setNoDokumen] = useState('');
  const [keterangan, setKeterangan] = useState('');
  const [buktiUpload, setBuktiUpload] = useState(null);
  const [lines, setLines] = useState([{ item_id: '', qty: 1, harga_satuan: '' }]);

  const loadData = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setError('');
    }
    try {
      const [histRes, itemRes] = await Promise.all([
        apiPost('list_stock_in', { start_date: startDate, end_date: endDate }),
        apiPost('list_items', { status: 'Aktif' })
      ]);
      setHistory(histRes.data || []);
      setItems(itemRes.data || []);
    } catch (err) {
      if (!silent) setError(err.message || 'Gagal memuat riwayat barang masuk.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [startDate, endDate]);

  useEffect(() => {
    loadData(false);
  }, [loadData]);

  // Sinkronisasi LIVE Barang Masuk otomatis
  useEffect(() => {
    if (liveTick > 0 && !formOpen) {
      loadData(true);
    }
  }, [liveTick, formOpen, loadData]);

  useEffect(() => {
    if (pageParams?.openForm) {
      setFormOpen(true);
      if (pageParams?.prefillItemId) {
        setLines([{ item_id: pageParams.prefillItemId, qty: 10, harga_satuan: '' }]);
      }
    }
  }, [pageParams]);

  const itemOptions = useMemo(
    () =>
      items.map((it) => ({
        value: it.id,
        label: `${it.kode_barang} — ${it.nama_barang}`,
        sublabel: `Stok saat ini: ${it.stok_saat_ini} ${it.nama_satuan} • Harga terakhir: ${formatRupiah(it.harga_satuan || 0)}`
      })),
    [items]
  );

  const updateLine = (idx, patch) => {
    setLines((prev) =>
      prev.map((l, i) => {
        if (i !== idx) return l;
        const next = { ...l, ...patch };
        if (patch.item_id) {
          const found = items.find((it) => it.id === patch.item_id);
          if (found && (next.harga_satuan === '' || next.harga_satuan === 0)) {
            next.harga_satuan = found.harga_satuan || 0;
          }
        }
        return next;
      })
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validLines = lines.filter((l) => l.item_id && Number(l.qty) > 0);
    if (validLines.length === 0) {
      toast.warning('Pilih minimal 1 barang dengan jumlah > 0.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        tanggal,
        supplier_id: supplierId,
        no_dokumen: noDokumen,
        keterangan,
        items: validLines.map((l) => ({
          item_id: l.item_id,
          qty: Number(l.qty),
          harga_satuan: Number(l.harga_satuan || 0)
        }))
      };
      if (buktiUpload) {
        payload.bukti_base64 = buktiUpload.base64;
        payload.bukti_mime = buktiUpload.mime;
      }

      const res = await apiPost('create_stock_in', payload);
      toast.success(`Barang masuk ${res.data.no_transaksi} (${res.data.count} item) berhasil dicatat!`);
      setFormOpen(false);
      setLines([{ item_id: '', qty: 1, harga_satuan: '' }]);
      setNoDokumen('');
      setKeterangan('');
      setBuktiUpload(null);
      loadData(true);
      triggerLiveRefreshNow();
    } catch (err) {
      toast.error(err.message || 'Gagal mencatat barang masuk.');
    } finally {
      setSaving(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return history;
    return history.filter((r) =>
      `${r.no_transaksi} ${r.kode_barang} ${r.nama_barang} ${r.nama_supplier} ${r.no_dokumen}`.toLowerCase().includes(q)
    );
  }, [history, search]);

  const pageSize = 15;
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  const handleExportExcel = async () => {
    try {
      const rows = filtered.map((r) => ({
        'No Transaksi': r.no_transaksi,
        Tanggal: formatDateID(r.tanggal),
        'Kode Barang': r.kode_barang,
        'Nama Barang': r.nama_barang,
        Qty: r.qty,
        Satuan: r.nama_satuan,
        Supplier: r.nama_supplier,
        'No Dokumen': r.no_dokumen || '-',
        'Harga Satuan': r.harga_satuan || 0,
        'Total Nilai': r.total_nilai || 0,
        Petugas: r.created_by_name
      }));
      await exportToExcel(rows, 'Riwayat_Barang_Masuk_GA.xlsx', 'BarangMasuk', {
        companyName: settings?.nama_perusahaan || 'PT HANDAL INDONESIA MOTOR — GA',
        title: 'Riwayat Barang Masuk Gudang GA'
      });
      toast.success(`Export Excel berhasil (${rows.length} baris).`);
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-5">
      <div className="card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-l-4 border-l-[#059669] bg-gradient-to-r from-[#DCFCE7]/75 via-[var(--color-surface)] to-[#CCFBF1]/55 dark:from-[#064E3B]/45 dark:via-[#111C2E] dark:to-[#134E4A]/25">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#059669] to-[#0D9488] text-white shadow-md shadow-emerald-600/20 flex items-center justify-center shrink-0">
            <ArrowDownToLine className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-extrabold text-[var(--color-text)] tracking-tight">Barang Masuk (Restock)</h1>
              {liveEnabled && (
                <span className="live-pill">
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-success)] animate-pulse" /> Live Realtime
                </span>
              )}
            </div>
            <p className="text-sm text-[var(--color-text-secondary)] mt-0.5">
              Catat penerimaan barang dari supplier (multi-item). Stok & riwayat diperbarui secara real-time.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 self-start sm:self-auto shrink-0">
          {filtered.length > 0 && (
            <button type="button" onClick={handleExportExcel} className="btn-secondary btn-sm">
              <FileSpreadsheet className="w-4 h-4 text-[var(--color-success)]" /> Export Excel
            </button>
          )}
          <button type="button" onClick={() => setFormOpen(true)} className="btn-success btn-sm">
            <Plus className="w-4 h-4" /> Catat Barang Masuk
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="card p-4 grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="relative sm:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Cari no transaksi, barang, PO, supplier..."
            className="input pl-10"
          />
        </div>
        <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="input" aria-label="Tanggal mulai" />
        <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="input" aria-label="Tanggal akhir" />
      </div>

      {/* Riwayat */}
      {loading ? (
        <SkeletonTable rows={6} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={ArrowDownToLine}
          title="Belum ada riwayat barang masuk"
          description="Mulai catat penerimaan stok baru ke gudang GA."
          action={<button type="button" onClick={() => setFormOpen(true)} className="btn-primary">Catat Barang Masuk</button>}
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/90 border-b border-slate-200 dark:border-slate-700 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">No. Transaksi & Tgl</th>
                  <th className="px-4 py-3">Barang</th>
                  <th className="px-4 py-3">Supplier / PO</th>
                  <th className="px-4 py-3 text-right">Qty</th>
                  <th className="px-4 py-3 text-right">Total Nilai</th>
                  <th className="px-4 py-3 text-center">Bukti</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {paginated.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900 dark:text-white">{r.no_transaksi}</div>
                      <div className="text-xs text-slate-400">{formatDateID(r.tanggal)} • {r.created_by_name}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-800 dark:text-slate-100">{r.nama_barang}</div>
                      <div className="text-xs text-slate-400">{r.kode_barang}</div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div className="font-medium text-slate-700 dark:text-slate-200">{r.nama_supplier}</div>
                      <div className="text-slate-400">{r.no_dokumen || '-'}</div>
                    </td>
                    <td className="px-4 py-3 text-right font-extrabold text-[var(--color-success)]">
                      +{formatNumber(r.qty)} {r.nama_satuan}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-[var(--color-text)]">
                      {r.total_nilai > 0 ? formatRupiah(r.total_nilai) : '-'}
                    </td>
                    <td className="px-4 py-3 text-center">
                      {r.bukti_url ? (
                        <a href={r.bukti_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-primary)] hover:underline">
                          Lihat <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <span className="text-xs text-[var(--color-text-secondary)]">-</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
            {paginated.map((r) => (
              <div key={r.id} className="p-4 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500">{r.no_transaksi} • {formatDateID(r.tanggal)}</span>
                  <span className="font-extrabold text-sm text-[var(--color-success)]">+{formatNumber(r.qty)} {r.nama_satuan}</span>
                </div>
                <div className="font-bold text-sm text-slate-900 dark:text-white">{r.nama_barang}</div>
                <div className="text-xs text-slate-500">Supplier: {r.nama_supplier} • PO: {r.no_dokumen || '-'}</div>
              </div>
            ))}
          </div>

          <div className="px-4 pb-4">
            <Pagination page={page} pageSize={pageSize} total={filtered.length} onPageChange={setPage} />
          </div>
        </div>
      )}

      {/* Modal Form Multi-Item Barang Masuk */}
      <Modal
        open={formOpen}
        onClose={() => !saving && setFormOpen(false)}
        title="Catat Barang Masuk (Multi-Item)"
        subtitle="Stok barang akan langsung bertambah setelah transaksi disimpan."
        size="xl"
      >
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="label">Tanggal Masuk *</label>
              <input type="date" required value={tanggal} onChange={(e) => setTanggal(e.target.value)} className="input" />
            </div>
            <div>
              <label className="label">Supplier</label>
              <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className="input">
                <option value="">-- Pilih Supplier --</option>
                {(master.suppliers || []).filter((s) => s.status === 'Aktif').map((s) => (
                  <option key={s.id} value={s.id}>{s.nama_supplier}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">No. PO / Surat Jalan / Faktur</label>
              <input type="text" value={noDokumen} onChange={(e) => setNoDokumen(e.target.value)} placeholder="misal: PO-GA-2026-014" className="input" />
            </div>
          </div>

          {/* Daftar Baris Barang */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="label mb-0">Daftar Barang Masuk *</label>
              <button
                type="button"
                onClick={() => setLines([...lines, { item_id: '', qty: 1, harga_satuan: '' }])}
                className="btn-secondary btn-sm"
              >
                <Plus className="w-3.5 h-3.5" /> Tambah Baris
              </button>
            </div>

            {lines.map((line, idx) => (
              <div key={idx} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                <div className="sm:col-span-6">
                  <label className="label">Barang #{idx + 1}</label>
                  <SearchableSelect
                    options={itemOptions}
                    value={line.item_id}
                    onChange={(val) => updateLine(idx, { item_id: val })}
                    placeholder="Cari & pilih barang..."
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="label">Qty *</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={line.qty}
                    onChange={(e) => updateLine(idx, { qty: e.target.value })}
                    className="input font-bold"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="label">Harga Satuan (Rp)</label>
                  <input
                    type="number"
                    min={0}
                    value={line.harga_satuan}
                    onChange={(e) => updateLine(idx, { harga_satuan: e.target.value })}
                    className="input"
                  />
                </div>
                <div className="sm:col-span-1 flex justify-end">
                  <button
                    type="button"
                    disabled={lines.length <= 1}
                    onClick={() => setLines(lines.filter((_, i) => i !== idx))}
                    aria-label="Hapus baris"
                    className="p-2.5 rounded-xl text-[var(--color-danger)] hover:bg-[var(--color-danger-soft)] disabled:opacity-30"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div>
            <label className="label">Keterangan Tambahan</label>
            <input type="text" value={keterangan} onChange={(e) => setKeterangan(e.target.value)} placeholder="Catatan penerimaan barang..." className="input" />
          </div>

          <ImageUploader
            label="Foto Bukti Penerimaan / Surat Jalan (Opsional)"
            value={buktiUpload}
            onChange={setBuktiUpload}
          />

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button type="button" onClick={() => setFormOpen(false)} disabled={saving} className="btn-secondary">Batal</button>
            <button type="submit" disabled={saving} className="btn-success">
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              Simpan Barang Masuk
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
