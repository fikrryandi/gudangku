import React, { useCallback, useEffect, useState } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
  Filler
} from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';
import {
  Package, Layers, AlertTriangle, ClipboardList, ArrowDownToLine,
  ArrowUpFromLine, Wallet, RefreshCw, Plus, ShoppingCart, Clock,
  CheckCircle2, XCircle, PackageCheck, Activity, Sparkles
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

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, PointElement, LineElement, Tooltip, Legend, Filler);

export function DashboardPage() {
  const { user, theme, navigate, addToCart, liveTick, liveEnabled } = useApp();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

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

  // Sinkronisasi LIVE otomatis tanpa flicker loading
  useEffect(() => {
    if (liveTick > 0) {
      loadDashboard(true);
    }
  }, [liveTick, loadDashboard]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-32 w-full rounded-3xl skeleton" />
        <SkeletonCard count={4} />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="card h-80 skeleton" />
          <div className="card h-80 skeleton" />
        </div>
      </div>
    );
  }

  if (error) {
    return <ErrorState message={error} onRetry={loadDashboard} />;
  }

  if (!data) return null;

  const isDark = theme === 'dark';
  const gridColor = isDark ? 'rgba(148, 163, 184, 0.12)' : 'rgba(99, 102, 241, 0.1)';
  const textColor = isDark ? '#cbd5e1' : '#475569';

  /* ==================== DASHBOARD PEMOHON ==================== */
  if (data.role === 'PEMOHON') {
    const s = data.summary;
    const cards = [
      {
        label: 'Menunggu Persetujuan',
        value: s.menunggu,
        icon: Clock,
        gradient: 'from-amber-500 to-orange-500',
        tint: 'from-amber-50/90 to-orange-50/60 dark:from-amber-950/40 dark:to-orange-950/20 border-amber-200/70 dark:border-amber-800/50'
      },
      {
        label: 'Disetujui (Siap Ambil)',
        value: s.disetujui,
        icon: CheckCircle2,
        gradient: 'from-sky-500 to-blue-600',
        tint: 'from-sky-50/90 to-blue-50/60 dark:from-sky-950/40 dark:to-blue-950/20 border-sky-200/70 dark:border-sky-800/50'
      },
      {
        label: 'Sudah Diserahkan',
        value: s.diserahkan,
        icon: PackageCheck,
        gradient: 'from-emerald-500 to-teal-600',
        tint: 'from-emerald-50/90 to-teal-50/60 dark:from-emerald-950/40 dark:to-teal-950/20 border-emerald-200/70 dark:border-emerald-800/50'
      },
      {
        label: 'Ditolak',
        value: s.ditolak,
        icon: XCircle,
        gradient: 'from-rose-500 to-pink-600',
        tint: 'from-rose-50/90 to-pink-50/60 dark:from-rose-950/40 dark:to-pink-950/20 border-rose-200/70 dark:border-rose-800/50'
      }
    ];

    return (
      <div className="space-y-6">
        {/* Hero Banner Pemohon */}
        <div className="relative overflow-hidden rounded-3xl p-6 sm:p-8 bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 text-white shadow-lg shadow-indigo-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="absolute -top-16 -right-16 w-64 h-64 rounded-full bg-white/15 blur-2xl pointer-events-none" />
          <div className="absolute -bottom-20 left-1/3 w-56 h-56 rounded-full bg-sky-400/20 blur-2xl pointer-events-none" />
          <div className="relative z-10">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-[11px] font-bold tracking-wide">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" /> Portal Karyawan
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold mt-2">Halo, {user?.nama_lengkap}</h1>
            <p className="text-sm text-indigo-100/95 mt-1">
              Ada <span className="font-extrabold text-white">{formatNumber(s.katalog_tersedia)} jenis barang</span> tersedia di gudang GA hari ini.
            </p>
          </div>
          <div className="relative z-10 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => navigate('catalog')}
              className="btn bg-white text-indigo-700 hover:bg-indigo-50 shadow-md"
            >
              <Plus className="w-4 h-4" /> Buat Permintaan Baru
            </button>
            <button
              type="button"
              onClick={() => navigate('requests')}
              className="btn bg-white/15 hover:bg-white/25 text-white border border-white/25"
            >
              Lihat Riwayat Saya
            </button>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {cards.map((c) => {
            const Icon = c.icon;
            return (
              <div key={c.label} className={`rounded-2xl border p-5 bg-gradient-to-br shadow-soft flex items-start justify-between gap-3 ${c.tint}`}>
                <div>
                  <p className="text-xs font-bold text-slate-600 dark:text-slate-300">{c.label}</p>
                  <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-1.5">
                    {formatNumber(c.value)}
                  </p>
                </div>
                <div className={`p-3 rounded-2xl bg-gradient-to-br ${c.gradient} text-white shadow-md shrink-0`}>
                  <Icon className="w-5 h-5" />
                </div>
              </div>
            );
          })}
        </div>

        {/* Katalog Populer */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">Katalog Populer</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Barang yang paling sering diminta karyawan</p>
            </div>
            <button type="button" onClick={() => navigate('catalog')} className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline">
              Lihat Semua Katalog →
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {(data.popular_items || []).map((item) => (
              <div key={item.id} className="card-hover p-4 flex flex-col justify-between gap-3">
                <div className="flex items-start gap-3">
                  <ItemPhoto src={item.foto_url} alt={item.nama_barang} className="w-16 h-16 rounded-xl" />
                  <div className="min-w-0 flex-1">
                    <span
                      className="inline-block px-2 py-0.5 rounded-md text-[10px] font-bold text-white"
                      style={{ backgroundColor: item.warna_kategori || '#4f46e5' }}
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
                <button
                  type="button"
                  onClick={() => addToCart(item, 1)}
                  className="btn-primary btn-sm w-full"
                >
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
            <div className="card divide-y divide-slate-100 dark:divide-slate-800">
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
      gradient: 'from-blue-500 to-indigo-600',
      tint: 'from-blue-50/90 to-indigo-50/70 dark:from-blue-950/40 dark:to-indigo-950/25 border-blue-200/70 dark:border-blue-800/50',
      onClick: () => navigate('items')
    },
    {
      label: 'Total Unit Stok',
      value: formatNumber(s.total_stok),
      sub: 'Akumulasi seluruh rak',
      icon: Layers,
      gradient: 'from-violet-500 to-purple-600',
      tint: 'from-violet-50/90 to-purple-50/70 dark:from-violet-950/40 dark:to-purple-950/25 border-violet-200/70 dark:border-violet-800/50',
      onClick: () => navigate('items')
    },
    {
      label: 'Stok Menipis / Habis',
      value: formatNumber(s.barang_menipis),
      sub: `${s.barang_habis} barang stok habis`,
      icon: AlertTriangle,
      gradient: 'from-amber-500 to-orange-600',
      tint: 'from-amber-50/95 to-orange-50/70 dark:from-amber-950/40 dark:to-orange-950/25 border-amber-200/70 dark:border-amber-800/50',
      onClick: () => navigate('items', { stockFilter: 'Menipis' })
    },
    {
      label: 'Permintaan Menunggu',
      value: formatNumber(s.permintaan_menunggu),
      sub: 'Perlu persetujuan GA',
      icon: ClipboardList,
      gradient: 'from-rose-500 to-pink-600',
      tint: 'from-rose-50/95 to-pink-50/70 dark:from-rose-950/40 dark:to-pink-950/25 border-rose-200/70 dark:border-rose-800/50',
      onClick: () => navigate('requests', { statusFilter: 'Menunggu' })
    },
    {
      label: 'Barang Masuk Bulan Ini',
      value: `+${formatNumber(s.masuk_bulan_ini)}`,
      sub: 'Total unit diterima',
      icon: ArrowDownToLine,
      gradient: 'from-emerald-500 to-teal-600',
      tint: 'from-emerald-50/95 to-teal-50/70 dark:from-emerald-950/40 dark:to-teal-950/25 border-emerald-200/70 dark:border-emerald-800/50',
      onClick: () => navigate('stock_in')
    },
    {
      label: 'Barang Keluar Bulan Ini',
      value: `-${formatNumber(s.keluar_bulan_ini)}`,
      sub: 'Total unit didistribusi',
      icon: ArrowUpFromLine,
      gradient: 'from-sky-500 to-cyan-600',
      tint: 'from-sky-50/95 to-cyan-50/70 dark:from-sky-950/40 dark:to-cyan-950/25 border-sky-200/70 dark:border-sky-800/50',
      onClick: () => navigate('stock_out')
    },
    {
      label: 'Total Nilai Persediaan',
      value: formatRupiah(s.nilai_persediaan),
      sub: 'Estimasi aset stok aktif gudang',
      icon: Wallet,
      gradient: 'from-fuchsia-500 via-purple-600 to-indigo-600',
      tint: 'from-fuchsia-50/90 via-purple-50/75 to-indigo-50/80 dark:from-fuchsia-950/35 dark:to-indigo-950/35 border-fuchsia-200/70 dark:border-fuchsia-800/50',
      span: 'sm:col-span-2',
      onClick: () => navigate('reports')
    }
  ];

  const monthlyData = {
    labels: data.charts.monthly_flow.labels,
    datasets: [
      {
        label: 'Barang Masuk',
        data: data.charts.monthly_flow.stock_in,
        backgroundColor: '#10b981',
        borderRadius: 8
      },
      {
        label: 'Barang Keluar',
        data: data.charts.monthly_flow.stock_out,
        backgroundColor: '#8b5cf6',
        borderRadius: 8
      }
    ]
  };

  const categoryData = {
    labels: data.charts.stock_by_category.map((c) => `${c.kode} (${c.total_stok})`),
    datasets: [
      {
        data: data.charts.stock_by_category.map((c) => c.total_stok),
        backgroundColor: data.charts.stock_by_category.map((c) => c.warna || '#6366f1'),
        borderWidth: 2,
        borderColor: isDark ? '#0f172a' : '#ffffff'
      }
    ]
  };

  const topItemsData = {
    labels: data.charts.top_requested_items.map((x) => (x.nama.length > 22 ? `${x.nama.slice(0, 22)}…` : x.nama)),
    datasets: [
      {
        label: 'Qty Diminta',
        data: data.charts.top_requested_items.map((x) => x.qty),
        backgroundColor: ['#6366f1', '#8b5cf6', '#a855f7', '#d946ef', '#ec4899', '#0ea5e9', '#14b8a6', '#10b981', '#f59e0b', '#f97316'],
        borderRadius: 8
      }
    ]
  };

  const deptData = {
    labels: data.charts.requests_by_department.map((d) => d.nama),
    datasets: [
      {
        label: 'Jumlah Permintaan',
        data: data.charts.requests_by_department.map((d) => d.total),
        backgroundColor: ['#0ea5e9', '#6366f1', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#14b8a6'],
        borderRadius: 8
      }
    ]
  };

  const baseBarOpts = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { labels: { color: textColor, font: { family: 'Plus Jakarta Sans', size: 11, weight: '600' } } } },
    scales: {
      x: { grid: { display: false }, ticks: { color: textColor, font: { size: 11 } } },
      y: { grid: { color: gridColor }, ticks: { color: textColor, font: { size: 11 } } }
    }
  };

  return (
    <div className="space-y-6">
      {/* Welcome Banner Estetik Bersih & Modern */}
      <div className="relative overflow-hidden rounded-3xl p-6 sm:p-7 bg-gradient-to-br from-slate-900 via-indigo-950 to-violet-950 dark:from-indigo-950 dark:via-slate-900 dark:to-violet-950 text-white shadow-elevated border border-indigo-500/20">
        <div className="absolute -top-24 -right-20 w-72 h-72 rounded-full bg-indigo-500/25 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 left-1/3 w-72 h-72 rounded-full bg-sky-400/20 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-semibold text-indigo-100">
                <Sparkles className="w-3.5 h-3.5 text-amber-300" /> Panel {user?.role === 'SUPER_ADMIN' ? 'Super Admin' : 'Admin GA'}
              </span>
              {liveEnabled && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-[11px] font-bold text-emerald-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                  Live Update Aktif
                </span>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-2.5">
              Halo, {user?.nama_lengkap}
            </h1>
            <p className="text-sm text-indigo-200/90 mt-1">
              Pantau stok kritis, proses permintaan karyawan, dan kendalikan keluar-masuk gudang secara real-time.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => loadDashboard(false)}
              className="btn btn-sm bg-white/10 hover:bg-white/20 text-white border border-white/15"
            >
              <RefreshCw className="w-4 h-4" /> Segarkan
            </button>
            <button
              type="button"
              onClick={() => navigate('stock_in', { openForm: true })}
              className="btn btn-sm bg-emerald-500 hover:bg-emerald-400 text-white font-bold shadow-sm"
            >
              <ArrowDownToLine className="w-4 h-4" /> Barang Masuk
            </button>
            <button
              type="button"
              onClick={() => navigate('stock_out', { openForm: true })}
              className="btn btn-sm bg-white text-slate-900 hover:bg-indigo-50 font-bold shadow-sm"
            >
              <ArrowUpFromLine className="w-4 h-4" /> Barang Keluar
            </button>
          </div>
        </div>
      </div>

      {/* KPI Grid Berwarna */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((c) => {
          const Icon = c.icon;
          return (
            <button
              key={c.label}
              type="button"
              onClick={c.onClick}
              className={`rounded-2xl border p-5 text-left bg-gradient-to-br shadow-soft hover:shadow-elevated hover:-translate-y-0.5 transition-all duration-200 group ${c.tint} ${c.span || ''}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-600 dark:text-slate-300">{c.label}</p>
                  <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-1.5 truncate">{c.value}</p>
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-1">{c.sub}</p>
                </div>
                <div className={`p-3 rounded-2xl bg-gradient-to-br ${c.gradient} text-white shadow-md shrink-0 group-hover:scale-110 transition-transform`}>
                  <Icon className="w-5 h-5" />
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="card p-5 lg:col-span-8">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">Arus Barang Masuk vs Keluar</h3>
              <p className="text-[11px] text-slate-400">Perbandingan volume transaksi 6 bulan terakhir</p>
            </div>
            <span className="badge bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">6 Bulan</span>
          </div>
          <div className="h-72">
            <Bar data={monthlyData} options={baseBarOpts} />
          </div>
        </div>
        <div className="card p-5 lg:col-span-4">
          <div className="mb-4">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">Komposisi Stok per Kategori</h3>
            <p className="text-[11px] text-slate-400">Distribusi unit stok aktif</p>
          </div>
          <div className="h-72 flex items-center justify-center">
            {data.charts.stock_by_category.some((c) => c.total_stok > 0) ? (
              <Doughnut
                data={categoryData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  cutout: '62%',
                  plugins: { legend: { position: 'bottom', labels: { color: textColor, boxWidth: 12, font: { size: 11 } } } }
                }}
              />
            ) : (
              <p className="text-xs text-slate-400">Belum ada data stok.</p>
            )}
          </div>
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card p-5">
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white mb-4">Top 10 Barang Paling Sering Diminta</h3>
          <div className="h-64">
            {data.charts.top_requested_items.length > 0 ? (
              <Bar data={topItemsData} options={{ ...baseBarOpts, indexAxis: 'y', plugins: { legend: { display: false } } }} />
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">Belum ada data permintaan barang.</div>
            )}
          </div>
        </div>
        <div className="card p-5">
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white mb-4">Permintaan per Departemen</h3>
          <div className="h-64">
            {data.charts.requests_by_department.length > 0 ? (
              <Bar data={deptData} options={{ ...baseBarOpts, plugins: { legend: { display: false } } }} />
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
            <span className="badge bg-gradient-to-r from-amber-500 to-rose-500 text-white shadow-xs">
              {data.low_stock_items.length} Barang
            </span>
          </div>
          {data.low_stock_items.length === 0 ? (
            <div className="p-8 text-center text-sm text-emerald-600 dark:text-emerald-400 font-bold">
              Semua stok barang dalam kondisi aman!
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-96 overflow-y-auto">
              {data.low_stock_items.map((item) => (
                <div key={item.id} className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-indigo-50/40 dark:hover:bg-slate-800/40 transition">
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
          <div className="px-5 py-4 bg-gradient-to-r from-indigo-50/90 to-sky-50/70 dark:from-indigo-950/35 dark:to-sky-950/25 border-b border-indigo-200/70 dark:border-indigo-800/40 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-gradient-to-br from-indigo-500 to-sky-500 text-white">
                <Activity className="w-4 h-4" />
              </div>
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">Aktivitas Terbaru</h3>
            </div>
            {user?.role === 'SUPER_ADMIN' && (
              <button type="button" onClick={() => navigate('audit')} className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline">
                Audit Log →
              </button>
            )}
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-96 overflow-y-auto">
            {(data.recent_activities || []).length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">Belum ada aktivitas tercatat.</div>
            ) : (
              data.recent_activities.map((act) => (
                <div key={act.id} className="px-5 py-3 text-xs hover:bg-indigo-50/35 dark:hover:bg-slate-800/40 transition">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-800 dark:text-slate-100">{act.nama}</span>
                    <span className="text-[10px] text-slate-400">{formatDateTimeID(act.timestamp)}</span>
                  </div>
                  <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                    <span className="font-bold text-indigo-600 dark:text-indigo-400">{act.aksi}</span> pada <b>{act.tabel}</b> ({act.record_id})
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
