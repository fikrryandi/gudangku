import React, { useCallback, useEffect, useState } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  ArcElement,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
  Filler
} from 'chart.js';
import { Line, Doughnut } from 'react-chartjs-2';
import {
  Package, Layers, AlertTriangle, ClipboardList, ArrowDownToLine,
  ArrowUpFromLine, Wallet, RefreshCw, Plus, ShoppingCart, Clock,
  CheckCircle2, XCircle, PackageCheck, Activity
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiPost } from '../services/api';
import {
  formatDateID,
  formatDateTimeID,
  formatNumber,
  formatRupiah,
  getRequestBadgeClass,
  getStockBadgeClass
} from '../utils/format';
import { EmptyState, ErrorState, SkeletonCard } from '../components/ui/CommonUI';
import { ItemPhoto } from '../components/ui/ItemPhoto';

ChartJS.register(CategoryScale, LinearScale, ArcElement, PointElement, LineElement, Tooltip, Legend, Filler);

/**
 * Kartu KPI Full-Color bergaya modern (seperti referensi Jobie):
 * latar belakang gradasi penuh berwarna, ikon kaca transparan di kiri, angka putih tebal di kanan.
 */
function SolidKpiCard({ label, value, sub, icon: Icon, gradient, shadowColor, span = '', onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative overflow-hidden rounded-3xl p-5 text-left text-white bg-gradient-to-br ${gradient} shadow-lg ${shadowColor} hover:-translate-y-1 hover:shadow-xl transition-all duration-200 group ${span}`}
    >
      {/* Dekorasi gelembung cahaya halus */}
      <div className="absolute -right-6 -top-6 w-24 h-24 rounded-full bg-white/15 pointer-events-none group-hover:scale-110 transition-transform" />
      <div className="absolute -right-2 -bottom-8 w-20 h-20 rounded-full bg-white/10 pointer-events-none" />

      <div className="relative z-10 flex items-center justify-between gap-4">
        <div className="w-14 h-14 rounded-2xl bg-white/20 backdrop-blur-sm border border-white/25 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
          <Icon className="w-7 h-7 text-white" />
        </div>
        <div className="min-w-0 text-right flex-1">
          <p className="text-xs font-semibold text-white/90 truncate">{label}</p>
          <p className="text-2xl sm:text-3xl font-extrabold text-white mt-1 tracking-tight truncate">{value}</p>
          {sub && <p className="text-[11px] font-medium text-white/80 mt-0.5 truncate">{sub}</p>}
        </div>
      </div>
    </button>
  );
}

export function DashboardPage() {
  const { user, theme, navigate, addToCart, liveTick, liveEnabled } = useApp();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Toggle interaktif seri garis grafik utama (seperti switch di referensi Jobie)
  const [showInSeries, setShowInSeries] = useState(true);
  const [showOutSeries, setShowOutSeries] = useState(true);

  const loadDashboard = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setError('');
    }
    try {
      const res = await apiPost('dashboard');
      setData(res.data);
      if (silent) setError('');
    } catch (err) {
      if (!silent) setError(err.message || 'Gagal memuat data dashboard.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard(false);
  }, [loadDashboard]);

  useEffect(() => {
    if (liveTick > 0) loadDashboard(true);
  }, [liveTick, loadDashboard]);

  if (loading) {
    return (
      <div className="space-y-6">
        <SkeletonCard count={4} />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="card h-80 skeleton" />
          <div className="card h-80 skeleton" />
        </div>
      </div>
    );
  }

  if (error) {
    return <ErrorState message={error} onRetry={() => loadDashboard(false)} />;
  }

  if (!data) return null;

  const isDark = theme === 'dark';
  const gridColor = isDark ? 'rgba(244, 114, 182, 0.12)' : 'rgba(236, 72, 153, 0.10)';
  const textColor = isDark ? '#f5d0fe' : '#64748b';

  /* ==================== DASHBOARD PEMOHON ==================== */
  if (data.role === 'PEMOHON') {
    const s = data.summary;
    const cards = [
      {
        label: 'Menunggu Persetujuan',
        value: formatNumber(s.menunggu),
        sub: 'Sedang ditinjau GA',
        icon: Clock,
        gradient: 'from-amber-400 via-orange-400 to-rose-400',
        shadowColor: 'shadow-orange-400/25',
        onClick: () => navigate('requests', { statusFilter: 'Menunggu' })
      },
      {
        label: 'Disetujui (Siap Ambil)',
        value: formatNumber(s.disetujui),
        sub: 'Silakan ambil di GA',
        icon: CheckCircle2,
        gradient: 'from-sky-400 via-blue-500 to-indigo-500',
        shadowColor: 'shadow-sky-500/25',
        onClick: () => navigate('requests', { statusFilter: 'Disetujui' })
      },
      {
        label: 'Sudah Diserahkan',
        value: formatNumber(s.diserahkan),
        sub: 'Permintaan selesai',
        icon: PackageCheck,
        gradient: 'from-emerald-400 via-emerald-500 to-teal-500',
        shadowColor: 'shadow-emerald-500/25',
        onClick: () => navigate('requests', { statusFilter: 'Diserahkan' })
      },
      {
        label: 'Ditolak',
        value: formatNumber(s.ditolak),
        sub: 'Cek catatan admin',
        icon: XCircle,
        gradient: 'from-pink-500 via-rose-500 to-red-500',
        shadowColor: 'shadow-rose-500/25',
        onClick: () => navigate('requests', { statusFilter: 'Ditolak' })
      }
    ];

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Tersedia <span className="font-extrabold text-pink-600 dark:text-pink-400">{formatNumber(s.katalog_tersedia)} jenis barang</span> di gudang GA hari ini.
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => navigate('requests')} className="btn-secondary btn-sm">
              Riwayat Permintaan Saya
            </button>
            <button type="button" onClick={() => navigate('catalog')} className="btn-primary btn-sm">
              <Plus className="w-4 h-4" /> Buat Permintaan Baru
            </button>
          </div>
        </div>

        {/* Kartu Ringkasan Full-Color */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {cards.map((c) => (
            <SolidKpiCard key={c.label} {...c} />
          ))}
        </div>

        {/* Katalog Populer */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">Katalog Populer</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Barang yang paling sering diminta karyawan</p>
            </div>
            <button type="button" onClick={() => navigate('catalog')} className="text-xs font-bold text-pink-600 dark:text-pink-400 hover:underline">
              Lihat Semua Katalog →
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {(data.popular_items || []).map((item) => (
              <div key={item.id} className="card-hover p-4 flex flex-col justify-between gap-3">
                <div className="flex items-start gap-3">
                  <ItemPhoto src={item.foto_url} alt={item.nama_barang} className="w-16 h-16 rounded-2xl" />
                  <div className="min-w-0 flex-1">
                    <span
                      className="inline-block px-2 py-0.5 rounded-lg text-[10px] font-bold text-white"
                      style={{ backgroundColor: item.warna_kategori || '#ec4899' }}
                    >
                      {item.kode_kategori} • {item.kode_barang}
                    </span>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white line-clamp-2 mt-1">
                      {item.nama_barang}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Stok: <span className="font-bold text-emerald-600 dark:text-emerald-400">{formatNumber(item.stok_saat_ini)} {item.nama_satuan}</span>
                    </p>
                  </div>
                </div>
                <button type="button" onClick={() => addToCart(item, 1)} className="btn-primary btn-sm w-full">
                  <ShoppingCart className="w-3.5 h-3.5" /> Tambah ke Keranjang
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Permintaan Terbaru Saya */}
        <section className="space-y-3">
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">Permintaan Terbaru Saya</h2>
          {(data.recent_requests || []).length === 0 ? (
            <EmptyState
              title="Belum ada permintaan"
              description="Anda belum pernah mengajukan permintaan barang. Mulai jelajahi katalog sekarang."
              action={
                <button type="button" onClick={() => navigate('catalog')} className="btn-primary">
                  Buka Katalog Barang
                </button>
              }
            />
          ) : (
            <div className="card divide-y divide-pink-100/70 dark:divide-pink-950/50">
              {data.recent_requests.map((req) => (
                <div key={req.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm text-slate-900 dark:text-white">{req.no_request}</span>
                      <span className={`badge ${getRequestBadgeClass(req.status)}`}>{req.status}</span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {formatDateID(req.tanggal)} • {req.total_item} jenis barang • {req.keperluan}
                    </p>
                  </div>
                  <button type="button" onClick={() => navigate('requests')} className="btn-secondary btn-sm self-start sm:self-center">
                    Lihat Detail
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    );
  }

  /* ==================== DASHBOARD SUPER ADMIN / ADMIN GA ==================== */
  const s = data.summary;
  const kpiCards = [
    {
      label: 'Total Jenis Barang',
      value: formatNumber(s.total_jenis_barang),
      sub: 'Item aktif terdaftar',
      icon: Package,
      gradient: 'from-violet-500 via-purple-500 to-fuchsia-600',
      shadowColor: 'shadow-purple-500/25',
      onClick: () => navigate('items')
    },
    {
      label: 'Total Unit Stok',
      value: formatNumber(s.total_stok),
      sub: 'Akumulasi seluruh rak',
      icon: Layers,
      gradient: 'from-sky-400 via-blue-500 to-indigo-500',
      shadowColor: 'shadow-sky-500/25',
      onClick: () => navigate('items')
    },
    {
      label: 'Stok Menipis / Habis',
      value: formatNumber(s.barang_menipis),
      sub: `${s.barang_habis} barang stok habis`,
      icon: AlertTriangle,
      gradient: 'from-amber-400 via-orange-500 to-rose-500',
      shadowColor: 'shadow-orange-500/25',
      onClick: () => navigate('items', { stockFilter: 'Menipis' })
    },
    {
      label: 'Permintaan Menunggu',
      value: formatNumber(s.permintaan_menunggu),
      sub: 'Perlu persetujuan GA',
      icon: ClipboardList,
      gradient: 'from-pink-500 via-rose-500 to-fuchsia-600',
      shadowColor: 'shadow-pink-500/25',
      onClick: () => navigate('requests', { statusFilter: 'Menunggu' })
    },
    {
      label: 'Barang Masuk Bulan Ini',
      value: `+${formatNumber(s.masuk_bulan_ini)}`,
      sub: 'Total unit diterima',
      icon: ArrowDownToLine,
      gradient: 'from-emerald-400 via-emerald-500 to-teal-500',
      shadowColor: 'shadow-emerald-500/25',
      onClick: () => navigate('stock_in')
    },
    {
      label: 'Barang Keluar Bulan Ini',
      value: `-${formatNumber(s.keluar_bulan_ini)}`,
      sub: 'Total unit didistribusi',
      icon: ArrowUpFromLine,
      gradient: 'from-lime-400 via-green-500 to-emerald-500',
      shadowColor: 'shadow-lime-500/25',
      onClick: () => navigate('stock_out')
    },
    {
      label: 'Total Nilai Persediaan',
      value: formatRupiah(s.nilai_persediaan),
      sub: 'Estimasi aset stok aktif gudang',
      icon: Wallet,
      gradient: 'from-fuchsia-500 via-pink-500 to-rose-500',
      shadowColor: 'shadow-fuchsia-500/25',
      span: 'sm:col-span-2',
      onClick: () => navigate('reports')
    }
  ];

  // Opsi grafik gelombang garis mulus (Smooth Wavy Spline Line Chart gaya Jobie!)
  const buildWaveOptions = (showLegend = true) => ({
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: {
        display: showLegend,
        position: 'bottom',
        labels: {
          color: textColor,
          usePointStyle: true,
          pointStyle: 'circle',
          boxWidth: 8,
          padding: 16,
          font: { family: 'Plus Jakarta Sans', size: 11, weight: '600' }
        }
      },
      tooltip: {
        backgroundColor: isDark ? '#1e1028' : '#ffffff',
        titleColor: isDark ? '#ffffff' : '#0f172a',
        bodyColor: isDark ? '#f5d0fe' : '#334155',
        borderColor: isDark ? '#831843' : '#fbcfe8',
        borderWidth: 1,
        padding: 12,
        cornerRadius: 14,
        usePointStyle: true,
        boxPadding: 5,
        titleFont: { family: 'Plus Jakarta Sans', size: 12, weight: '700' },
        bodyFont: { family: 'Plus Jakarta Sans', size: 12, weight: '600' }
      }
    },
    scales: {
      x: {
        grid: { display: false },
        border: { display: false },
        ticks: { color: textColor, font: { family: 'Plus Jakarta Sans', size: 11 } }
      },
      y: {
        beginAtZero: true,
        border: { display: false, dash: [4, 4] },
        grid: { color: gridColor },
        ticks: { color: textColor, font: { family: 'Plus Jakarta Sans', size: 11 }, padding: 8 }
      }
    }
  });

  // Grafik 1: Arus Barang Masuk vs Keluar (Smooth Wavy Line!)
  const monthlyDatasets = [];
  if (showInSeries) {
    monthlyDatasets.push({
      label: 'Barang Masuk',
      data: data.charts.monthly_flow.stock_in,
      borderColor: '#10b981',
      backgroundColor: 'rgba(16, 185, 129, 0.14)',
      borderWidth: 3.5,
      tension: 0.45,
      fill: true,
      pointRadius: 4,
      pointHoverRadius: 7,
      pointBackgroundColor: '#10b981',
      pointBorderColor: '#ffffff',
      pointBorderWidth: 2.5
    });
  }
  if (showOutSeries) {
    monthlyDatasets.push({
      label: 'Barang Keluar',
      data: data.charts.monthly_flow.stock_out,
      borderColor: '#ec4899',
      backgroundColor: 'rgba(236, 72, 153, 0.14)',
      borderWidth: 3.5,
      tension: 0.45,
      fill: true,
      pointRadius: 4,
      pointHoverRadius: 7,
      pointBackgroundColor: '#ec4899',
      pointBorderColor: '#ffffff',
      pointBorderWidth: 2.5
    });
  }

  const monthlyLineData = {
    labels: data.charts.monthly_flow.labels,
    datasets: monthlyDatasets
  };

  // Grafik 2: Komposisi Stok per Kategori (Doughnut)
  const categoryData = {
    labels: data.charts.stock_by_category.map((c) => `${c.kode} (${c.total_stok})`),
    datasets: [
      {
        data: data.charts.stock_by_category.map((c) => c.total_stok),
        backgroundColor: ['#ec4899', '#8b5cf6', '#38bdf8', '#10b981', '#fb923c', '#f43f5e', '#a855f7'],
        borderWidth: 3,
        borderColor: isDark ? '#160d1d' : '#ffffff',
        hoverOffset: 6
      }
    ]
  };

  // Grafik 3: Top Barang Paling Sering Diminta (Smooth Wavy Area Line!)
  const topItemsLineData = {
    labels: data.charts.top_requested_items.map((x) => (x.nama.length > 16 ? `${x.nama.slice(0, 16)}…` : x.nama)),
    datasets: [
      {
        label: 'Qty Diminta',
        data: data.charts.top_requested_items.map((x) => x.qty),
        borderColor: '#a855f7',
        backgroundColor: 'rgba(168, 85, 247, 0.16)',
        borderWidth: 3.5,
        tension: 0.45,
        fill: true,
        pointRadius: 4.5,
        pointHoverRadius: 7,
        pointBackgroundColor: '#ec4899',
        pointBorderColor: '#ffffff',
        pointBorderWidth: 2.5
      }
    ]
  };

  // Grafik 4: Permintaan per Departemen (Smooth Wavy Area Line!)
  const deptLineData = {
    labels: data.charts.requests_by_department.map((d) => (d.nama.length > 15 ? `${d.nama.slice(0, 15)}…` : d.nama)),
    datasets: [
      {
        label: 'Jumlah Permintaan',
        data: data.charts.requests_by_department.map((d) => d.total),
        borderColor: '#38bdf8',
        backgroundColor: 'rgba(56, 189, 248, 0.16)',
        borderWidth: 3.5,
        tension: 0.45,
        fill: true,
        pointRadius: 4.5,
        pointHoverRadius: 7,
        pointBackgroundColor: '#0ea5e9',
        pointBorderColor: '#ffffff',
        pointBorderWidth: 2.5
      }
    ]
  };

  return (
    <div className="space-y-6">
      {/* Bar Aksi Cepat Ringkas */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {liveEnabled && (
            <span className="live-pill">
              <span className="w-1.5 h-1.5 rounded-full bg-pink-500 animate-pulse" /> Sinkronisasi Live Aktif
            </span>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => loadDashboard(false)} className="btn-secondary btn-sm">
            <RefreshCw className="w-4 h-4" /> Segarkan
          </button>
          <button type="button" onClick={() => navigate('stock_in', { openForm: true })} className="btn-success btn-sm">
            <ArrowDownToLine className="w-4 h-4" /> Barang Masuk
          </button>
          <button type="button" onClick={() => navigate('stock_out', { openForm: true })} className="btn-primary btn-sm">
            <ArrowUpFromLine className="w-4 h-4" /> Barang Keluar
          </button>
        </div>
      </div>

      {/* KPI Grid Full-Color Berwarna Penuh */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((c) => (
          <SolidKpiCard key={c.label} {...c} />
        ))}
      </div>

      {/* Charts Row 1: Smooth Wavy Line Chart + Doughnut */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="card p-5 sm:p-6 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">Statistik Barang Masuk & Keluar</h3>
              <p className="text-xs text-slate-400">Tren gelombang transaksi 6 bulan terakhir</p>
            </div>
            {/* Switch Toggle Interaktif Gaya Jobie */}
            <div className="flex items-center gap-4 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setShowInSeries((v) => !v)}
                className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-300"
              >
                <span>Masuk</span>
                <span className={`w-9 h-5 rounded-full p-0.5 transition flex items-center ${showInSeries ? 'bg-emerald-500 justify-end' : 'bg-slate-300 dark:bg-slate-700 justify-start'}`}>
                  <span className="w-4 h-4 rounded-full bg-white shadow-sm" />
                </span>
              </button>
              <button
                type="button"
                onClick={() => setShowOutSeries((v) => !v)}
                className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-300"
              >
                <span>Keluar</span>
                <span className={`w-9 h-5 rounded-full p-0.5 transition flex items-center ${showOutSeries ? 'bg-pink-500 justify-end' : 'bg-slate-300 dark:bg-slate-700 justify-start'}`}>
                  <span className="w-4 h-4 rounded-full bg-white shadow-sm" />
                </span>
              </button>
            </div>
          </div>
          <div className="h-72">
            <Line data={monthlyLineData} options={buildWaveOptions(true)} />
          </div>
        </div>

        <div className="card p-5 sm:p-6 lg:col-span-4">
          <div className="mb-4">
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">Komposisi Stok per Kategori</h3>
            <p className="text-xs text-slate-400">Distribusi unit stok aktif</p>
          </div>
          <div className="h-72 flex items-center justify-center">
            {data.charts.stock_by_category.some((c) => c.total_stok > 0) ? (
              <Doughnut
                data={categoryData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  cutout: '66%',
                  plugins: {
                    legend: {
                      position: 'bottom',
                      labels: { color: textColor, usePointStyle: true, pointStyle: 'circle', boxWidth: 8, padding: 14, font: { size: 11, weight: '600' } }
                    }
                  }
                }}
              />
            ) : (
              <p className="text-xs text-slate-400">Belum ada data stok.</p>
            )}
          </div>
        </div>
      </div>

      {/* Charts Row 2: Smooth Wavy Line Charts (Bukan Grafik Batang!) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card p-5 sm:p-6">
          <div className="mb-4">
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">Top 10 Barang Paling Sering Diminta</h3>
            <p className="text-xs text-slate-400">Grafik tren kuantitas permintaan terbanyak</p>
          </div>
          <div className="h-64">
            {data.charts.top_requested_items.length > 0 ? (
              <Line data={topItemsLineData} options={buildWaveOptions(false)} />
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">Belum ada data permintaan barang.</div>
            )}
          </div>
        </div>
        <div className="card p-5 sm:p-6">
          <div className="mb-4">
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">Permintaan per Departemen</h3>
            <p className="text-xs text-slate-400">Distribusi frekuensi pengajuan tiap departemen</p>
          </div>
          <div className="h-64">
            {data.charts.requests_by_department.length > 0 ? (
              <Line data={deptLineData} options={buildWaveOptions(false)} />
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">Belum ada data permintaan departemen.</div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Row: Low Stock Alert + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="card lg:col-span-7 overflow-hidden">
          <div className="px-5 py-4 bg-gradient-to-r from-amber-50/90 to-rose-50/70 dark:from-amber-950/35 dark:to-rose-950/25 border-b border-amber-200/70 dark:border-amber-800/40 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">Daftar Stok Menipis & Habis</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Segera lakukan restock agar operasional tetap lancar</p>
            </div>
            <span className="badge bg-gradient-to-r from-amber-500 to-rose-500 text-white shadow-sm">
              {data.low_stock_items.length} Barang
            </span>
          </div>
          {data.low_stock_items.length === 0 ? (
            <div className="p-8 text-center text-sm text-emerald-600 dark:text-emerald-400 font-bold">
              Semua stok barang dalam kondisi aman!
            </div>
          ) : (
            <div className="divide-y divide-pink-100/70 dark:divide-pink-950/50 max-h-96 overflow-y-auto">
              {data.low_stock_items.map((item) => (
                <div key={item.id} className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-pink-50/40 dark:hover:bg-pink-950/20 transition">
                  <div className="flex items-center gap-3 min-w-0">
                    <ItemPhoto src={item.foto_url} alt={item.nama_barang} className="w-10 h-10 rounded-xl" />
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900 dark:text-white truncate">{item.nama_barang}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
                        <span>{item.kode_barang}</span>
                        <span>•</span>
                        <span>
                          Sisa <b className="text-slate-900 dark:text-slate-100">{item.stok_saat_ini}</b> / Min {item.stok_minimum} {item.nama_satuan}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`badge ${getStockBadgeClass(item.stock_status)}`}>{item.stock_status}</span>
                    <button
                      type="button"
                      onClick={() => navigate('stock_in', { openForm: true, prefillItemId: item.id })}
                      className="btn-primary btn-sm"
                    >
                      Restock
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card lg:col-span-5 overflow-hidden">
          <div className="px-5 py-4 bg-gradient-to-r from-pink-50/90 to-purple-50/75 dark:from-pink-950/35 dark:to-purple-950/25 border-b border-pink-200/70 dark:border-pink-800/40 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-xl bg-gradient-to-br from-pink-500 to-purple-500 text-white">
                <Activity className="w-4 h-4" />
              </div>
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">Aktivitas Terbaru</h3>
            </div>
            {user?.role === 'SUPER_ADMIN' && (
              <button type="button" onClick={() => navigate('audit')} className="text-xs font-bold text-pink-600 dark:text-pink-400 hover:underline">
                Audit Log →
              </button>
            )}
          </div>
          <div className="divide-y divide-pink-100/70 dark:divide-pink-950/50 max-h-96 overflow-y-auto">
            {(data.recent_activities || []).length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">Belum ada aktivitas tercatat.</div>
            ) : (
              data.recent_activities.map((act) => (
                <div key={act.id} className="px-5 py-3 text-xs hover:bg-pink-50/35 dark:hover:bg-pink-950/20 transition">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-800 dark:text-slate-100">{act.nama}</span>
                    <span className="text-[10px] text-slate-400">{formatDateTimeID(act.timestamp)}</span>
                  </div>
                  <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                    <span className="font-bold text-pink-600 dark:text-pink-400">{act.aksi}</span> pada <b>{act.tabel}</b> ({act.record_id})
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
