import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FileSpreadsheet, Download, Printer, RefreshCw, FileBarChart2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { apiPost } from '../services/api';
import {
  firstDayOfMonthInput,
  formatDateID,
  formatNumber,
  formatRupiah,
  getRequestBadgeClass,
  getStockBadgeClass,
  todayInputDate
} from '../utils/format';
import { exportToCSV, exportToExcel } from '../utils/excel';
import { getCategoryColor } from '../utils/theme';
import { SearchableSelect } from '../components/ui/SearchableSelect';
import { EmptyState, ErrorState, SkeletonTable } from '../components/ui/CommonUI';

const TABS = [
  { id: 'current_stock', label: 'Stok Saat Ini' },
  { id: 'stock_card', label: 'Kartu Stok per Barang' },
  { id: 'stock_in', label: 'Barang Masuk' },
  { id: 'stock_out', label: 'Barang Keluar' },
  { id: 'requests', label: 'Permintaan' },
  { id: 'by_dept', label: 'Pemakaian / Departemen' },
  { id: 'by_cat', label: 'Pemakaian / Kategori' }
];

export function ReportsPage() {
  const { settings } = useApp();
  const toast = useToast();

  const [tab, setTab] = useState('current_stock');
  const [startDate, setStartDate] = useState(firstDayOfMonthInput());
  const [endDate, setEndDate] = useState(todayInputDate());
  const [selectedItemId, setSelectedItemId] = useState('');

  const [items, setItems] = useState([]);
  const [stockIn, setStockIn] = useState([]);
  const [stockOut, setStockOut] = useState([]);
  const [requests, setRequests] = useState([]);
  const [usage, setUsage] = useState({ by_department: [], by_category: [] });
  const [stockCard, setStockCard] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadTab = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      if (tab === 'current_stock' || items.length === 0) {
        const res = await apiPost('list_items', { status: 'Aktif' });
        setItems(res.data || []);
        if (!selectedItemId && res.data?.length > 0) {
          setSelectedItemId(res.data[0].id);
        }
      }
      if (tab === 'stock_in') {
        const res = await apiPost('list_stock_in', { start_date: startDate, end_date: endDate });
        setStockIn(res.data || []);
      } else if (tab === 'stock_out') {
        const res = await apiPost('list_stock_out', { start_date: startDate, end_date: endDate });
        setStockOut(res.data || []);
      } else if (tab === 'requests') {
        const res = await apiPost('list_requests', { start_date: startDate, end_date: endDate });
        setRequests(res.data || []);
      } else if (tab === 'by_dept' || tab === 'by_cat') {
        const res = await apiPost('report_usage', { start_date: startDate, end_date: endDate });
        setUsage(res.data || { by_department: [], by_category: [] });
      } else if (tab === 'stock_card' && selectedItemId) {
        const res = await apiPost('report_stock_card', {
          item_id: selectedItemId,
          start_date: startDate,
          end_date: endDate
        });
        setStockCard(res.data);
      }
    } catch (err) {
      setError(err.message || 'Gagal memuat laporan.');
    } finally {
      setLoading(false);
    }
  }, [tab, startDate, endDate, selectedItemId, items.length]);

  useEffect(() => {
    loadTab();
  }, [loadTab]);

  const itemOptions = useMemo(
    () => items.map((i) => ({ value: i.id, label: `${i.kode_barang} — ${i.nama_barang}`, sublabel: `Stok: ${i.stok_saat_ini} ${i.nama_satuan}` })),
    [items]
  );

  // Bangun baris datar untuk Export Excel / CSV sesuai tab aktif
  const buildExportRows = () => {
    if (tab === 'current_stock') {
      return items.map((i) => ({
        Kode: i.kode_barang,
        'Nama Barang': i.nama_barang,
        Kategori: i.nama_kategori,
        Lokasi: i.nama_lokasi,
        Stok: i.stok_saat_ini,
        Minimum: i.stok_minimum,
        Satuan: i.nama_satuan,
        Status: i.stock_status,
        'Harga Satuan': i.harga_satuan || 0,
        'Nilai Persediaan': (i.stok_saat_ini || 0) * (i.harga_satuan || 0)
      }));
    }
    if (tab === 'stock_card') {
      return (stockCard?.movements || []).map((m) => ({
        Tanggal: formatDateID(m.tanggal),
        Jenis: m.jenis,
        Referensi: m.no_referensi,
        Keterangan: m.keterangan,
        Masuk: m.masuk,
        Keluar: m.keluar,
        Saldo: m.saldo,
        Petugas: m.petugas
      }));
    }
    if (tab === 'stock_in') {
      return stockIn.map((r) => ({
        'No Transaksi': r.no_transaksi,
        Tanggal: formatDateID(r.tanggal),
        Kode: r.kode_barang,
        Barang: r.nama_barang,
        Qty: r.qty,
        Satuan: r.nama_satuan,
        Supplier: r.nama_supplier,
        'No Dokumen': r.no_dokumen,
        'Harga Satuan': r.harga_satuan,
        Total: r.total_nilai
      }));
    }
    if (tab === 'stock_out') {
      return stockOut.map((r) => ({
        'No Transaksi': r.no_transaksi,
        Tanggal: formatDateID(r.tanggal),
        Kode: r.kode_barang,
        Barang: r.nama_barang,
        Qty: r.qty,
        Satuan: r.nama_satuan,
        Penerima: r.penerima,
        Departemen: r.nama_departemen,
        Sumber: r.sumber
      }));
    }
    if (tab === 'requests') {
      return requests.map((r) => ({
        'No Request': r.no_request,
        Tanggal: formatDateID(r.tanggal),
        Pemohon: r.nama_pemohon,
        Departemen: r.nama_departemen,
        'Jumlah Jenis': r.total_item,
        'Qty Diminta': r.total_qty_diminta,
        'Qty Disetujui': r.total_qty_disetujui,
        Status: r.status,
        Keperluan: r.keperluan
      }));
    }
    if (tab === 'by_dept') {
      return (usage.by_department || []).map((d) => ({
        Departemen: d.nama_departemen,
        'Jumlah Transaksi': d.jumlah_transaksi,
        'Total Unit Keluar': d.total_qty,
        'Estimasi Nilai (Rp)': d.estimasi_nilai
      }));
    }
    return (usage.by_category || []).map((c) => ({
      Kode: c.kode_kategori,
      Kategori: c.nama_kategori,
      'Jumlah Transaksi': c.jumlah_transaksi,
      'Total Unit Keluar': c.total_qty,
      'Estimasi Nilai (Rp)': c.estimasi_nilai
    }));
  };

  const handleExport = async (type) => {
    try {
      const rows = buildExportRows();
      const tabLabel = TABS.find((t) => t.id === tab)?.label || tab;
      const name = `Laporan_${tab}_${startDate}_sd_${endDate}`;
      if (type === 'xlsx') {
        await exportToExcel(rows, `${name}.xlsx`, tabLabel, {
          companyName: settings?.nama_perusahaan || 'INVENTORY GUDANG GA',
          title: `Laporan ${tabLabel}${tab === 'stock_card' && stockCard?.item ? ` — ${stockCard.item.kode_barang} ${stockCard.item.nama_barang}` : ''}`,
          period: tab === 'current_stock' ? 'Posisi Stok Terkini' : `${formatDateID(startDate)} s/d ${formatDateID(endDate)}`
        });
      } else {
        exportToCSV(rows, `${name}.csv`);
      }
      toast.success(`Laporan berhasil di-export (${rows.length} baris).`);
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-5">
      <div className="card p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-l-4 border-l-[#1E40AF] bg-gradient-to-r from-[#DBEAFE]/75 via-[var(--color-surface)] to-[#E0F2FE]/60 dark:from-[#1E3A8A]/45 dark:via-[#111C2E] dark:to-[#0C4A6E]/25 no-print">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#1E3A8A] to-[#2563EB] text-white shadow-md shadow-blue-700/25 flex items-center justify-center shrink-0">
            <FileBarChart2 className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[var(--color-text)] tracking-tight">Laporan & Kartu Stok</h1>
            <p className="text-sm text-[var(--color-text-secondary)] mt-0.5">
              Analisis pergerakan stok, pemakaian departemen/kategori, dan export ke Excel berdesain, CSV, atau PDF cetak.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <button type="button" onClick={loadTab} className="btn-secondary btn-sm">
            <RefreshCw className="w-4 h-4" /> Muat Ulang
          </button>
          <button type="button" onClick={() => handleExport('xlsx')} className="btn-secondary btn-sm">
            <FileSpreadsheet className="w-4 h-4 text-[var(--color-success)]" /> Excel
          </button>
          <button type="button" onClick={() => handleExport('csv')} className="btn-secondary btn-sm">
            <Download className="w-4 h-4 text-[var(--color-info)]" /> CSV
          </button>
          <button type="button" onClick={() => window.print()} className="btn-primary btn-sm">
            <Printer className="w-4 h-4" /> Cetak / PDF
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-print">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition min-h-[40px] border ${
              tab === t.id
                ? 'bg-[var(--color-primary)] text-[var(--color-primary-fg)] border-[var(--color-primary)] shadow-sm'
                : 'bg-[var(--color-surface)] text-[var(--color-text-secondary)] border-[var(--color-border)] hover:border-[var(--color-primary)]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Period & Item Filter */}
      {tab !== 'current_stock' && (
        <div className="card p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 no-print">
          {tab === 'stock_card' && (
            <div>
              <label className="label">Pilih Barang</label>
              <SearchableSelect
                options={itemOptions}
                value={selectedItemId}
                onChange={setSelectedItemId}
                placeholder="Pilih barang untuk kartu stok..."
              />
            </div>
          )}
          <div>
            <label className="label">Dari Tanggal</label>
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="input" />
          </div>
          <div>
            <label className="label">Sampai Tanggal</label>
            <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="input" />
          </div>
        </div>
      )}

      {/* Print Header */}
      <div className="hidden print-only mb-4 border-b-2 border-slate-900 pb-3">
        <h2 className="text-lg font-extrabold">{settings?.nama_perusahaan || 'INVENTORY GUDANG GA'}</h2>
        <p className="text-xs">
          Laporan: <b>{TABS.find((t) => t.id === tab)?.label}</b> • Periode: {formatDateID(startDate)} s/d {formatDateID(endDate)}
        </p>
      </div>

      {/* Report Content */}
      {loading ? (
        <SkeletonTable rows={8} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadTab} />
      ) : (
        <div className="card overflow-hidden">
          {/* 1. STOK SAAT INI */}
          {tab === 'current_stock' && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm text-left">
                <thead className="bg-slate-50 dark:bg-slate-800/90 border-b border-slate-200 dark:border-slate-700 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Kode & Barang</th>
                    <th className="px-4 py-3">Kategori</th>
                    <th className="px-4 py-3">Lokasi</th>
                    <th className="px-4 py-3 text-right">Stok</th>
                    <th className="px-4 py-3 text-right">Min</th>
                    <th className="px-4 py-3 text-center">Status</th>
                    <th className="px-4 py-3 text-right">Nilai Persediaan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {items.map((it) => (
                    <tr key={it.id}>
                      <td className="px-4 py-2.5"><div className="font-bold">{it.nama_barang}</div><div className="text-xs text-slate-400">{it.kode_barang}</div></td>
                      <td className="px-4 py-2.5">{it.nama_kategori}</td>
                      <td className="px-4 py-2.5">{it.nama_lokasi}</td>
                      <td className="px-4 py-2.5 text-right font-bold">{formatNumber(it.stok_saat_ini)} {it.nama_satuan}</td>
                      <td className="px-4 py-2.5 text-right">{it.stok_minimum}</td>
                      <td className="px-4 py-2.5 text-center"><span className={`badge ${getStockBadgeClass(it.stock_status)}`}>{it.stock_status}</span></td>
                      <td className="px-4 py-2.5 text-right font-semibold">{formatRupiah((it.stok_saat_ini || 0) * (it.harga_satuan || 0))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* 2. KARTU STOK PER BARANG */}
          {tab === 'stock_card' && stockCard && (
            <div className="p-4 sm:p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                <div>
                  <div className="text-xs text-slate-400">Barang</div>
                  <div className="font-extrabold text-sm">{stockCard.item.kode_barang} — {stockCard.item.nama_barang}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-400">Lokasi / Kategori</div>
                  <div className="font-semibold text-sm">{stockCard.item.nama_lokasi} • {stockCard.item.nama_kategori}</div>
                </div>
                <div className="sm:text-right">
                  <div className="text-xs text-[var(--color-text-secondary)]">Saldo Akhir Saat Ini</div>
                  <div className="font-extrabold text-lg text-[var(--color-primary)]">
                    {formatNumber(stockCard.saldo_akhir)} {stockCard.item.nama_satuan}
                  </div>
                </div>
              </div>

              {stockCard.movements.length === 0 ? (
                <EmptyState icon={FileBarChart2} title="Belum ada mutasi pada periode ini" description="Ubah rentang tanggal untuk melihat histori lengkap." />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs sm:text-sm text-left">
                    <thead className="bg-slate-50 dark:bg-slate-800 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="px-3 py-2.5">Tanggal</th>
                        <th className="px-3 py-2.5">Jenis & Ref</th>
                        <th className="px-3 py-2.5">Keterangan</th>
                        <th className="px-3 py-2.5 text-right">Masuk</th>
                        <th className="px-3 py-2.5 text-right">Keluar</th>
                        <th className="px-3 py-2.5 text-right">Saldo</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {stockCard.movements.map((m, i) => (
                        <tr key={i}>
                          <td className="px-3 py-2.5 whitespace-nowrap">{formatDateID(m.tanggal)}</td>
                          <td className="px-3 py-2.5"><div className="font-bold">{m.jenis}</div><div className="text-[11px] text-slate-400">{m.no_referensi}</div></td>
                          <td className="px-3 py-2.5 text-xs">{m.keterangan}</td>
                          <td className="px-3 py-2.5 text-right font-bold text-[var(--color-success)]">{m.masuk > 0 ? `+${formatNumber(m.masuk)}` : '-'}</td>
                          <td className="px-3 py-2.5 text-right font-bold text-[var(--color-danger)]">{m.keluar > 0 ? `-${formatNumber(m.keluar)}` : '-'}</td>
                          <td className="px-3 py-2.5 text-right font-extrabold">{formatNumber(m.saldo)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* 3. BARANG MASUK */}
          {tab === 'stock_in' && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm text-left">
                <thead className="bg-slate-50 dark:bg-slate-800 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Tgl & No. Trx</th>
                    <th className="px-4 py-3">Barang</th>
                    <th className="px-4 py-3">Supplier / PO</th>
                    <th className="px-4 py-3 text-right">Qty</th>
                    <th className="px-4 py-3 text-right">Total Nilai</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {stockIn.length === 0 ? (
                    <tr><td colSpan={5} className="p-8 text-center text-slate-400">Tidak ada data barang masuk pada periode ini.</td></tr>
                  ) : stockIn.map((r) => (
                    <tr key={r.id}>
                      <td className="px-4 py-2.5"><div className="font-bold">{r.no_transaksi}</div><div className="text-xs text-slate-400">{formatDateID(r.tanggal)}</div></td>
                      <td className="px-4 py-2.5 font-semibold">{r.kode_barang} — {r.nama_barang}</td>
                      <td className="px-4 py-2.5 text-xs">{r.nama_supplier} ({r.no_dokumen || '-'})</td>
                      <td className="px-4 py-2.5 text-right font-bold text-[var(--color-success)]">+{formatNumber(r.qty)} {r.nama_satuan}</td>
                      <td className="px-4 py-2.5 text-right font-semibold">{formatRupiah(r.total_nilai)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* 4. BARANG KELUAR */}
          {tab === 'stock_out' && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm text-left">
                <thead className="bg-slate-50 dark:bg-slate-800 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Tgl & No. Trx</th>
                    <th className="px-4 py-3">Barang</th>
                    <th className="px-4 py-3">Penerima & Departemen</th>
                    <th className="px-4 py-3">Sumber</th>
                    <th className="px-4 py-3 text-right">Qty</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {stockOut.length === 0 ? (
                    <tr><td colSpan={5} className="p-8 text-center text-slate-400">Tidak ada data barang keluar pada periode ini.</td></tr>
                  ) : stockOut.map((r) => (
                    <tr key={r.id}>
                      <td className="px-4 py-2.5"><div className="font-bold">{r.no_transaksi}</div><div className="text-xs text-slate-400">{formatDateID(r.tanggal)}</div></td>
                      <td className="px-4 py-2.5 font-semibold">{r.kode_barang} — {r.nama_barang}</td>
                      <td className="px-4 py-2.5 text-xs">{r.penerima} ({r.nama_departemen})</td>
                      <td className="px-4 py-2.5 text-xs">{r.sumber}</td>
                      <td className="px-4 py-2.5 text-right font-bold text-[var(--color-danger)]">-{formatNumber(r.qty)} {r.nama_satuan}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* 5. PERMINTAAN */}
          {tab === 'requests' && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm text-left">
                <thead className="bg-slate-50 dark:bg-slate-800 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">No. Request & Tgl</th>
                    <th className="px-4 py-3">Pemohon & Departemen</th>
                    <th className="px-4 py-3 text-center">Jenis / Qty</th>
                    <th className="px-4 py-3 text-center">Status</th>
                    <th className="px-4 py-3">Keperluan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {requests.length === 0 ? (
                    <tr><td colSpan={5} className="p-8 text-center text-slate-400">Tidak ada permintaan pada periode ini.</td></tr>
                  ) : requests.map((r) => (
                    <tr key={r.id}>
                      <td className="px-4 py-2.5"><div className="font-bold">{r.no_request}</div><div className="text-xs text-slate-400">{formatDateID(r.tanggal)}</div></td>
                      <td className="px-4 py-2.5"><div className="font-semibold">{r.nama_pemohon}</div><div className="text-xs text-slate-400">{r.nama_departemen}</div></td>
                      <td className="px-4 py-2.5 text-center">{r.total_item} jenis / {r.total_qty_diminta} unit</td>
                      <td className="px-4 py-2.5 text-center"><span className={`badge ${getRequestBadgeClass(r.status)}`}>{r.status}</span></td>
                      <td className="px-4 py-2.5 text-xs max-w-xs">{r.keperluan}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* 6. PEMAKAIAN PER DEPARTEMEN */}
          {tab === 'by_dept' && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm text-left">
                <thead className="bg-slate-50 dark:bg-slate-800 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Departemen</th>
                    <th className="px-4 py-3 text-right">Jumlah Transaksi</th>
                    <th className="px-4 py-3 text-right">Total Unit Keluar</th>
                    <th className="px-4 py-3 text-right">Estimasi Nilai Pemakaian</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(usage.by_department || []).length === 0 ? (
                    <tr><td colSpan={4} className="p-8 text-center text-slate-400">Belum ada data pemakaian pada periode ini.</td></tr>
                  ) : usage.by_department.map((d) => (
                    <tr key={d.departemen_id}>
                      <td className="px-4 py-3 font-bold">{d.nama_departemen}</td>
                      <td className="px-4 py-3 text-right">{formatNumber(d.jumlah_transaksi)}</td>
                      <td className="px-4 py-3 text-right font-extrabold">{formatNumber(d.total_qty)}</td>
                      <td className="px-4 py-3 text-right font-semibold">{formatRupiah(d.estimasi_nilai)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* 7. PEMAKAIAN PER KATEGORI */}
          {tab === 'by_cat' && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm text-left">
                <thead className="bg-slate-50 dark:bg-slate-800 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Kategori</th>
                    <th className="px-4 py-3 text-right">Jumlah Transaksi</th>
                    <th className="px-4 py-3 text-right">Total Unit Keluar</th>
                    <th className="px-4 py-3 text-right">Estimasi Nilai Pemakaian</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(usage.by_category || []).length === 0 ? (
                    <tr><td colSpan={4} className="p-8 text-center text-slate-400">Belum ada data pemakaian pada periode ini.</td></tr>
                  ) : usage.by_category.map((c, idx) => (
                    <tr key={c.kategori_id}>
                      <td className="px-4 py-3 font-bold">
                        <span className="inline-block w-2.5 h-2.5 rounded-full mr-2" style={{ backgroundColor: getCategoryColor(c.warna, idx) }} />
                        {c.kode_kategori} — {c.nama_kategori}
                      </td>
                      <td className="px-4 py-3 text-right">{formatNumber(c.jumlah_transaksi)}</td>
                      <td className="px-4 py-3 text-right font-extrabold">{formatNumber(c.total_qty)}</td>
                      <td className="px-4 py-3 text-right font-semibold">{formatRupiah(c.estimasi_nilai)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
