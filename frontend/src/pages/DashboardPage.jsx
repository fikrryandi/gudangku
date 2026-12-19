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

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, PointElement, LineElement, Tooltip, Legend, Filler);

export function DashboardPage() {
  const { user, theme, navigate, addToCart } = useApp();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiPost('dashboard');
      setData(res.data);
    } catch (err) {
      setError(err.message || 'Gagal memuat data dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-56 rounded-xl skeleton" />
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
  const gridColor = isDark ? 'rgba(148, 163, 184, 0.12)' : 'rgba(148, 163, 184, 0.2)';
  const textColor = isDark ? '#cbd5e1' : '#475569';

  /* ==================== DASHBOARD PEMOHON ==================== */
  if (data.role === 'PEMOHON') {
    const s = data.summary;
    const cards = [
      { label: 'Menunggu Persetujuan', value: s.menunggu, icon: Clock, color: 'text-amber-600 bg-amber-100 dark:bg-amber-950/60 dark:text-amber-400' },
      { label: 'Disetujui (Siap Ambil)', value: s.disetujui, icon: CheckCircle2, color: 'text-sky-600 bg-sky-100 dark:bg-sky-950/60 dark:text-sky-400' },
      { label: 'Sudah Diserahkan', value: s.diserahkan, icon: PackageCheck, color: 'text-emerald-600 bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-400' },
      { label: 'Ditolak', value: s.ditolak, icon: XCircle, color: 'text-rose-600 bg-rose-100 dark:bg-rose-950/60 dark:text-rose-400' }
    ];

    return (
      <div className="space-y-6">
        {/* Hero Banner Pemohon */}
        <div className="card p-6 bg-gradient-to-r from-brand-600 via-indigo-600 to-violet-600 text-white border-0 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-indigo-100 uppercase tracking-wider">Portal Karyawan</p>
            <h1 className="text-2xl font-extrabold mt-1">Halo, {user?.nama_lengkap}</h1>
            <p className="text-sm text-indigo-100/90 mt-1">
              Ada <span className="font-bold text-white">{formatNumber(s.katalog_tersedia)} jenis barang</span> tersedia di gudang GA hari ini.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => navigate('catalog')}
              className="btn bg-white text-brand-700 hover:bg-indigo-50 shadow-sm"
            >
              <Plus className="w-4 h-4" /> Buat Permintaan Baru
            </button>
            <button
              type="button"
              onClick={() => navigate('requests')}
              className="btn bg-white/15 hover:bg-white/25 text-white border border-white/20"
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
              <div key={c.label} className="card p-5 flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">{c.label}</p>
                  <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-1.5">
                    {formatNumber(c.value)}
                  </p>
                </div>
                <div className={`p-2.5 rounded-2xl shrink-0 ${c.color}`}>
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
            <button type="button" onClick={() => navigate('catalog')} className="text-xs font-bold text-brand-600 dark:text-brand-400 hover:underline">
              Lihat Semua Katalog →
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {(data.popular_items || []).map((item) => (
              <div key={item.id} className="card p-4 flex flex-col justify-between gap-3 hover:border-brand-300 dark:hover:border-brand-700 transition">
                <div className="flex items-start gap-3">
                  <ItemPhoto src={item.foto_url} alt={item.nama_barang} className="w-16 h-16 rounded-xl" />
                  <div className="min-w-0 flex-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-brand-600 dark:text-brand-400">
                      {item.kode_kategori} • {item.kode_barang}
                    </span>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white line-clamp-2 mt-0.5">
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
                  className="btn-secondary btn-sm w-full"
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
                  <button type="button" onClick={() => navigate('requests')} className="btn-ghost btn-sm self-start sm:self-center">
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
    { label: 'Total Jenis Barang', value: formatNumber(s.total_jenis_barang), sub: 'Item aktif terdaftar', icon: Package, color: 'text-brand-600 bg-brand-100 dark:bg-brand-950/60 dark:text-brand-400', onClick: () => navigate('items') },
    { label: 'Total Unit Stok', value: formatNumber(s.total_stok), sub: 'Akumulasi seluruh rak', icon: Layers, color: 'text-indigo-600 bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-400', onClick: () => navigate('items') },
    { label: 'Stok Menipis / Habis', value: formatNumber(s.barang_menipis), sub: `${s.barang_habis} barang stok habis`, icon: AlertTriangle, color: 'text-amber-600 bg-amber-100 dark:bg-amber-950/60 dark:text-amber-400', onClick: () => navigate('items', { stockFilter: 'Menipis' }) },
    { label: 'Permintaan Menunggu', value: formatNumber(s.permintaan_menunggu), sub: 'Perlu persetujuan GA', icon: ClipboardList, color: 'text-rose-600 bg-rose-100 dark:bg-rose-950/60 dark:text-rose-400', onClick: () => navigate('requests', { statusFilter: 'Menunggu' }) },
    { label: 'Barang Masuk Bulan Ini', value: `+${formatNumber(s.masuk_bulan_ini)}`, sub: 'Total unit diterima', icon: ArrowDownToLine, color: 'text-emerald-600 bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-400', onClick: () => navigate('stock_in') },
    { label: 'Barang Keluar Bulan Ini', value: `-${formatNumber(s.keluar_bulan_ini)}`, sub: 'Total unit didistribusi', icon: ArrowUpFromLine, color: 'text-sky-600 bg-sky-100 dark:bg-sky-950/60 dark:text-sky-400', onClick: () => navigate('stock_out') },
    { label: 'Nilai Persediaan', value: formatRupiah(s.nilai_persediaan), sub: 'Berdasarkan harga satuan', icon: Wallet, color: 'text-violet-600 bg-violet-100 dark:bg-violet-950/60 dark:text-violet-400', span: 'sm:col-span-2', onClick: () => navigate('reports') }
  ];

  const monthlyData = {
    labels: data.charts.monthly_flow.labels,
    datasets: [
      {
        label: 'Barang Masuk',
        data: data.charts.monthly_flow.stock_in,
        backgroundColor: '#10b981',
        borderRadius: 6
      },
      {
        label: 'Barang Keluar',
        data: data.charts.monthly_flow.stock_out,
        backgroundColor: '#4f46e5',
        borderRadius: 6
      }
    ]
  };

  const categoryData = {
    labels: data.charts.stock_by_category.map((c) => `${c.kode} (${c.total_stok})`),
    datasets: [
      {
        data: data.charts.stock_by_category.map((c) => c.total_stok),
        backgroundColor: data.charts.stock_by_category.map((c) => c.warna || '#4f46e5'),
        borderWidth: 0
      }
    ]
  };

  const topItemsData = {
    labels: data.charts.top_requested_items.map((x) => (x.nama.length > 22 ? `${x.nama.slice(0, 22)}…` : x.nama)),
    datasets: [
      {
        label: 'Qty Diminta',
        data: data.charts.top_requested_items.map((x) => x.qty),
        backgroundColor: '#6366f1',
        borderRadius: 6
      }
    ]
  };

  const deptData = {
    labels: data.charts.requests_by_department.map((d) => d.nama),
    datasets: [
      {
        label: 'Jumlah Permintaan',
        data: data.charts.requests_by_department.map((d) => d.total),
        backgroundColor: '#0ea5e9',
        borderRadius: 6
      }
    ]
  };

  const baseBarOpts = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { labels: { color: textColor, font: { family: 'Plus Jakarta Sans', size: 11 } } } },
    scales: {
      x: { grid: { display: false }, ticks: { color: textColor, font: { size: 11 } } },
      y: { grid: { color: gridColor }, ticks: { color: textColor, font: { size: 11 } } }
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">Dashboard Gudang GA</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">Ringkasan stok real-time, permintaan karyawan, dan analitik pemakaian.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={loadDashboard} className="btn-secondary btn-sm">
            <RefreshCw className="w-4 h-4" /> Segarkan
          </button>
          <button type="button" onClick={() => navigate('stock_in', { openForm: true })} className="btn-primary btn-sm">
            <ArrowDownToLine className="w-4 h-4" /> Barang Masuk
          </button>
          <button type="button" onClick={() => navigate('stock_out', { openForm: true })} className="btn-secondary btn-sm">
            <ArrowUpFromLine className="w-4 h-4" /> Barang Keluar
          </button>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((c) => {
          const Icon = c.icon;
          return (
            <button
              key={c.label}
              type="button"
              onClick={c.onClick}
              className={`card p-5 text-left hover:border-brand-300 dark:hover:border-brand-700 transition group ${c.span || ''}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">{c.label}</p>
                  <p className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1.5 truncate">{c.value}</p>
                  <p className="text-[11px] text-slate-400 mt-1">{c.sub}</p>
                </div>
                <div className={`p-2.5 rounded-2xl shrink-0 group-hover:scale-105 transition ${c.color}`}>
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
          <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4">Arus Barang Masuk vs Keluar (6 Bulan Terakhir)</h3>
          <div className="h-72">
            <Bar data={monthlyData} options={baseBarOpts} />
          </div>
        </div>
        <div className="card p-5 lg:col-span-4">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4">Komposisi Stok per Kategori</h3>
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
          <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4">Top 10 Barang Paling Sering Diminta</h3>
          <div className="h-64">
            {data.charts.top_requested_items.length > 0 ? (
              <Bar data={topItemsData} options={{ ...baseBarOpts, indexAxis: 'y' }} />
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">Belum ada data permintaan barang.</div>
            )}
          </div>
        </div>
        <div className="card p-5">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4">Permintaan per Departemen</h3>
          <div className="h-64">
            {data.charts.requests_by_department.length > 0 ? (
              <Bar data={deptData} options={baseBarOpts} />
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">Belum ada data permintaan departemen.</div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Row: Low Stock Alert + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="card lg:col-span-7 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Daftar Stok Menipis & Habis</h3>
              <p className="text-xs text-slate-400">Segera lakukan restock agar operasional tidak terganggu</p>
            </div>
            <span className="badge bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
              {data.low_stock_items.length} Barang
            </span>
          </div>
          {data.low_stock_items.length === 0 ? (
            <div className="p-8 text-center text-sm text-emerald-600 dark:text-emerald-400 font-medium">
              Semua stok barang dalam kondisi aman!
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-96 overflow-y-auto">
              {data.low_stock_items.map((item) => (
                <div key={item.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <ItemPhoto src={item.foto_url} alt={item.nama_barang} className="w-10 h-10 rounded-xl" />
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900 dark:text-white truncate">{item.nama_barang}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
                        <span>{item.kode_barang}</span>
                        <span>•</span>
                        <span>
                          Sisa <b className="text-slate-800 dark:text-slate-100">{item.stok_saat_ini}</b> / Min {item.stok_minimum} {item.nama_satuan}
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
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-brand-600" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Aktivitas Terbaru</h3>
            </div>
            {user?.role === 'SUPER_ADMIN' && (
              <button type="button" onClick={() => navigate('audit')} className="text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline">
                Audit Log →
              </button>
            )}
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-96 overflow-y-auto">
            {(data.recent_activities || []).length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">Belum ada aktivitas tercatat.</div>
            ) : (
              data.recent_activities.map((act) => (
                <div key={act.id} className="px-5 py-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-800 dark:text-slate-100">{act.nama}</span>
                    <span className="text-[10px] text-slate-400">{formatDateTimeID(act.timestamp)}</span>
                  </div>
                  <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                    <span className="font-semibold text-brand-600 dark:text-brand-400">{act.aksi}</span> pada tabel <b>{act.tabel}</b> ({act.record_id})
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
