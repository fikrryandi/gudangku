import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, Loader2, ArrowUpFromLine, Search, ExternalLink, AlertCircle, FileSpreadsheet } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { apiPost } from '../services/api';
import { formatDateID, formatNumber, todayInputDate } from '../utils/format';
import { exportToExcel } from '../utils/excel';
import { SearchableSelect } from '../components/ui/SearchableSelect';
import { ImageUploader } from '../components/ui/ImageUploader';
import { Modal } from '../components/ui/Modal';
import { EmptyState, ErrorState, Pagination, SkeletonTable } from '../components/ui/CommonUI';

export function StockOutPage() {
  const { master, settings, pageParams, liveTick, liveEnabled, triggerLiveRefreshNow } = useApp();
  const toast = useToast();

  const [history, setHistory] = useState([]);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(Boolean(pageParams?.openForm));
  const [saving, setSaving] = useState(false);

  const [tanggal, setTanggal] = useState(todayInputDate());
  const [departemenId, setDepartemenId] = useState('');
  const [penerima, setPenerima] = useState('');
  const [keterangan, setKeterangan] = useState('');
  const [buktiUpload, setBuktiUpload] = useState(null);
  const [lines, setLines] = useState([{ item_id: '', qty: 1 }]);

  const loadData = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setError('');
    }
    try {
      const [histRes, itemRes] = await Promise.all([
        apiPost('list_stock_out', { start_date: startDate, end_date: endDate, departemen_id: deptFilter }),
        apiPost('list_items', { status: 'Aktif' })
      ]);
      setHistory(histRes.data || []);
      setItems(itemRes.data || []);
    } catch (err) {
      if (!silent) setError(err.message || 'Gagal memuat riwayat barang keluar.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [startDate, endDate, deptFilter]);

  useEffect(() => {
    loadData(false);
  }, [loadData]);

  // Sinkronisasi LIVE Barang Keluar otomatis
  useEffect(() => {
    if (liveTick > 0 && !formOpen) {
      loadData(true);
    }
  }, [liveTick, formOpen, loadData]);

  useEffect(() => {
    if (pageParams?.openForm) setFormOpen(true);
  }, [pageParams]);

  const itemById = useMemo(() => {
    const map = {};
    items.forEach((it) => { map[it.id] = it; });
    return map;
  }, [items]);

  const itemOptions = useMemo(
    () =>
      items.map((it) => ({
        value: it.id,
        label: `${it.kode_barang} — ${it.nama_barang}`,
        sublabel: `Tersedia: ${it.stok_saat_ini} ${it.nama_satuan}`,
        disabled: it.stok_saat_ini <= 0
      })),
    [items]
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!penerima.trim()) {
      toast.warning('Nama penerima barang wajib diisi.');
      return;
    }
    const validLines = lines.filter((l) => l.item_id && Number(l.qty) > 0);
    if (validLines.length === 0) {
      toast.warning('Pilih minimal 1 barang.');
      return;
    }

    // Validasi stok sisi klien sebelum kirim
    for (const line of validLines) {
      const it = itemById[line.item_id];
      if (!it || Number(line.qty) > it.stok_saat_ini) {
        toast.error(`Stok "${it?.nama_barang || 'barang'}" tidak cukup! Maksimal ${it?.stok_saat_ini || 0}.`);
        return;
      }
    }

    setSaving(true);
    try {
      const payload = {
        tanggal,
        departemen_id: departemenId,
        penerima: penerima.trim(),
        keterangan,
        items: validLines.map((l) => ({ item_id: l.item_id, qty: Number(l.qty) }))
      };
      if (buktiUpload) {
        payload.bukti_base64 = buktiUpload.base64;
        payload.bukti_mime = buktiUpload.mime;
      }
      const res = await apiPost('create_stock_out', payload);
      toast.success(`Barang keluar ${res.data.no_transaksi} berhasil dicatat!`);
      setFormOpen(false);
      setLines([{ item_id: '', qty: 1 }]);
      setPenerima('');
      setKeterangan('');
      setBuktiUpload(null);
      loadData(true);
      triggerLiveRefreshNow();
    } catch (err) {
      toast.error(err.message || 'Gagal mencatat barang keluar.');
    } finally {
      setSaving(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return history;
    return history.filter((r) =>
      `${r.no_transaksi} ${r.kode_barang} ${r.nama_barang} ${r.penerima} ${r.nama_departemen}`.toLowerCase().includes(q)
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
        Penerima: r.penerima,
        Departemen: r.nama_departemen,
        Sumber: r.sumber,
        Petugas: r.created_by_name
      }));
      await exportToExcel(rows, 'Riwayat_Barang_Keluar_GA.xlsx', 'BarangKeluar', {
        companyName: settings?.nama_perusahaan || 'PT HANDAL INDONESIA MOTOR — GA',
        title: 'Riwayat Barang Keluar Gudang GA'
      });
      toast.success(`Export Excel berhasil (${rows.length} baris).`);
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-5">
      <div className="card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-l-4 border-l-[#EA580C] bg-gradient-to-r from-[#FFEDD5]/80 via-[var(--color-surface)] to-[#FEF3C7]/55 dark:from-[#431407]/45 dark:via-[#111C2E] dark:to-[#451A03]/25">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#EA580C] to-[#D97706] text-white shadow-md shadow-orange-600/20 flex items-center justify-center shrink-0">
            <ArrowUpFromLine className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-extrabold text-[var(--color-text)] tracking-tight">Barang Keluar</h1>
              {liveEnabled && (
                <span className="live-pill">
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-success)] animate-pulse" /> Live Realtime
                </span>
              )}
            </div>
            <p className="text-sm text-[var(--color-text-secondary)] mt-0.5">
              Catat pengeluaran langsung dan pantau serah terima permintaan secara real-time dengan peringatan stok otomatis.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 self-start sm:self-auto shrink-0">
          {filtered.length > 0 && (
            <button type="button" onClick={handleExportExcel} className="btn-secondary btn-sm">
              <FileSpreadsheet className="w-4 h-4 text-[var(--color-success)]" /> Export Excel
            </button>
          )}
          <button type="button" onClick={() => setFormOpen(true)} className="btn-primary btn-sm">
            <Plus className="w-4 h-4" /> Catat Barang Keluar
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Cari no transaksi, barang, penerima..."
            className="input pl-10"
          />
        </div>
        <select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} className="input">
          <option value="">Semua Departemen</option>
          {(master.departments || []).map((d) => (
            <option key={d.id} value={d.id}>{d.nama_departemen}</option>
          ))}
        </select>
        <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="input" aria-label="Dari tanggal" />
        <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="input" aria-label="Sampai tanggal" />
      </div>

      {/* Riwayat */}
      {loading ? (
        <SkeletonTable rows={6} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={ArrowUpFromLine}
          title="Belum ada riwayat barang keluar"
          description="Catat pengeluaran barang langsung atau serahkan permintaan karyawan dari menu Permintaan Barang."
          action={<button type="button" onClick={() => setFormOpen(true)} className="btn-primary">Catat Barang Keluar</button>}
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/90 border-b border-slate-200 dark:border-slate-700 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">No. Transaksi & Tgl</th>
                  <th className="px-4 py-3">Barang</th>
                  <th className="px-4 py-3">Penerima & Departemen</th>
                  <th className="px-4 py-3 text-center">Sumber</th>
                  <th className="px-4 py-3 text-right">Qty</th>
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
                      <div className="font-semibold text-slate-800 dark:text-slate-100">{r.penerima}</div>
                      <div className="text-slate-400">{r.nama_departemen}</div>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span
                        className={`badge ${
                          r.sumber === 'Permintaan'
                            ? 'bg-[var(--color-info-soft)] text-[var(--color-info)]'
                            : 'bg-[var(--color-surface-subtle)] text-[var(--color-text-secondary)] border border-[var(--color-border)]'
                        }`}
                      >
                        {r.sumber}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-extrabold text-[var(--color-danger)]">
                      -{formatNumber(r.qty)} {r.nama_satuan}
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

          <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
            {paginated.map((r) => (
              <div key={r.id} className="p-4 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500">{r.no_transaksi} • {formatDateID(r.tanggal)}</span>
                  <span className="font-extrabold text-sm text-[var(--color-danger)]">-{formatNumber(r.qty)} {r.nama_satuan}</span>
                </div>
                <div className="font-bold text-sm text-slate-900 dark:text-white">{r.nama_barang}</div>
                <div className="text-xs text-slate-500">Penerima: {r.penerima} ({r.nama_departemen}) • {r.sumber}</div>
              </div>
            ))}
          </div>

          <div className="px-4 pb-4">
            <Pagination page={page} pageSize={pageSize} total={filtered.length} onPageChange={setPage} />
          </div>
        </div>
      )}

      {/* Modal Form Barang Keluar Langsung */}
      <Modal
        open={formOpen}
        onClose={() => !saving && setFormOpen(false)}
        title="Catat Barang Keluar Langsung"
        subtitle="Sistem memvalidasi ketersediaan stok secara otomatis (stok tidak boleh negatif)."
        size="xl"
      >
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="label">Tanggal Keluar *</label>
              <input type="date" required value={tanggal} onChange={(e) => setTanggal(e.target.value)} className="input" />
            </div>
            <div>
              <label className="label">Departemen Tujuan</label>
              <select value={departemenId} onChange={(e) => setDepartemenId(e.target.value)} className="input">
                <option value="">-- Pilih Departemen --</option>
                {(master.departments || []).filter((d) => d.status === 'Aktif').map((d) => (
                  <option key={d.id} value={d.id}>{d.nama_departemen}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Nama Penerima *</label>
              <input
                type="text"
                required
                value={penerima}
                onChange={(e) => setPenerima(e.target.value)}
                placeholder="Nama karyawan penerima"
                className="input"
              />
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="label mb-0">Daftar Barang Keluar *</label>
              <button
                type="button"
                onClick={() => setLines([...lines, { item_id: '', qty: 1 }])}
                className="btn-secondary btn-sm"
              >
                <Plus className="w-3.5 h-3.5" /> Tambah Baris
              </button>
            </div>

            {lines.map((line, idx) => {
              const selectedItem = itemById[line.item_id];
              const overStock = selectedItem && Number(line.qty) > selectedItem.stok_saat_ini;
              return (
                <div key={idx} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                    <div className="sm:col-span-8">
                      <label className="label">Barang #{idx + 1}</label>
                      <SearchableSelect
                        options={itemOptions}
                        value={line.item_id}
                        onChange={(val) => setLines(lines.map((l, i) => (i === idx ? { ...l, item_id: val } : l)))}
                        placeholder="Cari & pilih barang..."
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="label">
                        Qty {selectedItem ? `(Maks ${selectedItem.stok_saat_ini})` : ''} *
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={selectedItem ? selectedItem.stok_saat_ini : undefined}
                        required
                        value={line.qty}
                        onChange={(e) => setLines(lines.map((l, i) => (i === idx ? { ...l, qty: e.target.value } : l)))}
                        className={`input font-bold ${overStock ? 'border-[var(--color-danger)] ring-1 ring-[var(--color-danger)]' : ''}`}
                      />
                    </div>
                    <div className="sm:col-span-1 flex justify-end">
                      <button
                        type="button"
                        disabled={lines.length <= 1}
                        onClick={() => setLines(lines.filter((_, i) => i !== idx))}
                        className="p-2.5 rounded-xl text-[var(--color-danger)] hover:bg-[var(--color-danger-soft)] disabled:opacity-30"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  {overStock && (
                    <p className="text-xs text-[var(--color-danger)] flex items-center gap-1 font-semibold">
                      <AlertCircle className="w-3.5 h-3.5" /> Jumlah melebihi stok tersedia ({selectedItem.stok_saat_ini} {selectedItem.nama_satuan}).
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          <div>
            <label className="label">Keterangan / Keperluan</label>
            <input type="text" value={keterangan} onChange={(e) => setKeterangan(e.target.value)} placeholder="Contoh: Pengambilan langsung untuk tamu rapat" className="input" />
          </div>

          <ImageUploader label="Foto Bukti Serah Terima (Opsional)" value={buktiUpload} onChange={setBuktiUpload} />

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button type="button" onClick={() => setFormOpen(false)} disabled={saving} className="btn-secondary">Batal</button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              Simpan Barang Keluar
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
