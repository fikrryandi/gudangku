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
  CheckCircle2, XCircle, PackageCheck, Activity, TrendingUp, PieChart,
  Award, Building2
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
import { CATEGORY_PALETTE, getCategoryColor, getThemeTokens } from '../utils/theme';
import { EmptyState, ErrorState, SkeletonCard } from '../components/ui/CommonUI';
import { ItemPhoto } from '../components/ui/ItemPhoto';

ChartJS.register(CategoryScale, LinearScale, ArcElement, PointElement, LineElement, Tooltip, Legend, Filler);

/**
 * Kartu KPI Berwarna Profesional: gradasi biru/sky/teal/emerald/amber/navy yang hidup & elegan,
 * teks putih tajam (kontras WCAG AA), ikon glass badge, dan aksen dekoratif halus.
 */
function StatCard({ label, value, sub, icon: Icon, gradient, shadowClass = '', span = '', onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative overflow-hidden rounded-2xl p-5 text-left text-white bg-gradient-to-br ${gradient} shadow-md ${shadowClass} hover:shadow-lg hover:-translate-y-0.5 active:scale-[0.99] transition-all duration-200 group ${span}`}
    >
      {/* Dekorasi lingkaran cahaya halus */}
      <div className="pointer-events-none absolute -right-5 -top-5 w-24 h-24 rounded-full bg-white/10 transition-transform duration-300 group-hover:scale-125" />
      <div className="pointer-events-none absolute -right-2 -bottom-8 w-20 h-20 rounded-full bg-black/10" />

      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-white/90 truncate">{label}</p>
          <p className="text-2xl sm:text-3xl font-extrabold text-white mt-1.5 tracking-tight truncate drop-shadow-sm">
            {value}
          </p>
          {sub && <p className="text-[11px] font-medium text-white/80 mt-1 truncate">{sub}</p>}
        </div>
        <div className="w-11 h-11 rounded-xl bg-white/20 backdrop-blur-sm border border-white/25 text-white flex items-center justify-center shrink-0 shadow-sm transition-transform duration-200 group-hover:scale-105">
          <Icon className="w-5 h-5" />
        </div>
      </div>
    </button>
  );
}

function StockStatusIcon({ status }) {
  if (status === 'Habis') return <XCircle className="w-3.5 h-3.5 shrink-0" />;
  if (status === 'Menipis') return <AlertTriangle className="w-3.5 h-3.5 shrink-0" />;
  return <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />;
}

export function DashboardPage() {
  const { user, theme, navigate, addToCart, liveTick, liveEnabled } = useApp();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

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
  const tokens = getThemeTokens(isDark);

  /* ==================== DASHBOARD PEMOHON ==================== */
  if (data.role === 'PEMOHON') {
    const s = data.summary;
    const cards = [
      {
        label: 'Menunggu Persetujuan',
        value: formatNumber(s.menunggu),
        sub: 'Sedang ditinjau GA',
        icon: Clock,
        gradient: 'from-[#D97706] via-[#EA580C] to-[#C2410C]',
        shadowClass: 'shadow-amber-600/20',
        onClick: () => navigate('requests', { statusFilter: 'Menunggu' })
      },
      {
        label: 'Disetujui (Siap Ambil)',
        value: formatNumber(s.disetujui),
        sub: 'Silakan ambil di GA',
        icon: CheckCircle2,
        gradient: 'from-[#0284C7] via-[#0EA5E9] to-[#2563EB]',
        shadowClass: 'shadow-sky-600/20',
        onClick: () => navigate('requests', { statusFilter: 'Disetujui' })
      },
      {
        label: 'Sudah Diserahkan',
        value: formatNumber(s.diserahkan),
        sub: 'Permintaan selesai',
        icon: PackageCheck,
        gradient: 'from-[#059669] via-[#10B981] to-[#15803D]',
        shadowClass: 'shadow-emerald-600/20',
        onClick: () => navigate('requests', { statusFilter: 'Diserahkan' })
      },
      {
        label: 'Ditolak',
        value: formatNumber(s.ditolak),
        sub: 'Cek catatan admin',
        icon: XCircle,
        gradient: 'from-[#DC2626] via-[#B91C1C] to-[#991B1B]',
        shadowClass: 'shadow-red-700/20',
        onClick: () => navigate('requests', { statusFilter: 'Ditolak' })
      }
    ];

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-[var(--color-text-secondary)]">
            Tersedia <span className="font-extrabold text-[var(--color-primary)]">{formatNumber(s.katalog_tersedia)} jenis barang</span> di gudang GA hari ini.
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => navigate('po_monitoring', { openCreate: true })} className="btn-secondary btn-sm">
              <Plus className="w-4 h-4 text-[var(--color-primary)]" /> Ajukan PO (Barang Baru)
            </button>
            <button type="button" onClick={() => navigate('requests')} className="btn-secondary btn-sm">
              Riwayat Permintaan Saya
            </button>
            <button type="button" onClick={() => navigate('catalog')} className="btn-primary btn-sm">
              <Plus className="w-4 h-4" /> Buat Permintaan Baru
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {cards.map((c) => (
            <StatCard key={c.label} {...c} />
          ))}
        </div>

        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-extrabold text-[var(--color-text)]">Katalog Populer</h2>
              <p className="text-xs text-[var(--color-text-secondary)]">Barang yang paling sering diminta karyawan</p>
            </div>
            <button type="button" onClick={() => navigate('catalog')} className="text-xs font-bold text-[var(--color-primary)] hover:underline">
              Lihat Semua Katalog →
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {(data.popular_items || []).map((item, idx) => (
              <div key={item.id} className="card-hover p-4 flex flex-col justify-between gap-3">
                <div className="flex items-start gap-3">
                  <ItemPhoto src={item.foto_url} alt={item.nama_barang} className="w-16 h-16 rounded-xl" />
                  <div className="min-w-0 flex-1">
                    <span
                      className="inline-block px-2 py-0.5 rounded-md text-[10px] font-bold text-white"
                      style={{ backgroundColor: getCategoryColor(item.warna_kategori, idx) }}
                    >
                      {item.kode_kategori} • {item.kode_barang}
                    </span>
                    <h3 className="text-sm font-bold text-[var(--color-text)] line-clamp-2 mt-1">
                      {item.nama_barang}
                    </h3>
                    <p className="text-xs text-[var(--color-text-secondary)] mt-1">
                      Stok: <span className="font-bold text-[var(--color-success)]">{formatNumber(item.stok_saat_ini)} {item.nama_satuan}</span>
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

        <section className="space-y-3">
          <h2 className="text-lg font-extrabold text-[var(--color-text)]">Permintaan Terbaru Saya</h2>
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
            <div className="card divide-y divide-[var(--color-border)]">
              {data.recent_requests.map((req) => (
                <div key={req.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm text-[var(--color-text)]">{req.no_request}</span>
                      <span className={`badge ${getRequestBadgeClass(req.status)}`}>{req.status}</span>
                    </div>
                    <p className="text-xs text-[var(--color-text-secondary)] mt-1">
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
      gradient: 'from-[#2563EB] via-[#1D4ED8] to-[#1E40AF]',
      shadowClass: 'shadow-blue-600/25',
      onClick: () => navigate('items')
    },
    {
      label: 'Total Unit Stok',
      value: formatNumber(s.total_stok),
      sub: 'Akumulasi seluruh rak',
      icon: Layers,
      gradient: 'from-[#0284C7] via-[#0EA5E9] to-[#0369A1]',
      shadowClass: 'shadow-sky-500/25',
      onClick: () => navigate('items')
    },
    {
      label: 'Stok Menipis / Habis',
      value: formatNumber(s.barang_menipis),
      sub: `${s.barang_habis} barang stok habis`,
      icon: AlertTriangle,
      gradient: 'from-[#D97706] via-[#EA580C] to-[#C2410C]',
      shadowClass: 'shadow-amber-600/25',
      onClick: () => navigate('items', { stockFilter: 'Menipis' })
    },
    {
      label: 'Permintaan Menunggu',
      value: formatNumber(s.permintaan_menunggu),
      sub: 'Perlu persetujuan GA',
      icon: ClipboardList,
      gradient: 'from-[#0891B2] via-[#0D9488] to-[#0F766E]',
      shadowClass: 'shadow-teal-600/25',
      onClick: () => navigate('requests', { statusFilter: 'Menunggu' })
    },
    {
      label: 'Barang Masuk Bulan Ini',
      value: `+${formatNumber(s.masuk_bulan_ini)}`,
      sub: 'Total unit diterima',
      icon: ArrowDownToLine,
      gradient: 'from-[#059669] via-[#10B981] to-[#15803D]',
      shadowClass: 'shadow-emerald-600/25',
      onClick: () => navigate('stock_in')
    },
    {
      label: 'Barang Keluar Bulan Ini',
      value: `-${formatNumber(s.keluar_bulan_ini)}`,
      sub: 'Total unit didistribusi',
      icon: ArrowUpFromLine,
      gradient: 'from-[#334155] via-[#475569] to-[#1E293B]',
      shadowClass: 'shadow-slate-700/25',
      onClick: () => navigate('stock_out')
    },
    {
      label: 'Total Nilai Persediaan',
      value: formatRupiah(s.nilai_persediaan),
      sub: 'Estimasi aset stok aktif gudang',
      icon: Wallet,
      gradient: 'from-[#0F2A4A] via-[#1E3A8A] to-[#2563EB]',
      shadowClass: 'shadow-blue-900/30',
      span: 'sm:col-span-2',
      onClick: () => navigate('reports')
    }
  ];

  const buildWaveOptions = (showLegend = true) => ({
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: {
        display: showLegend,
        position: 'bottom',
        labels: {
          color: tokens.textSecondary,
          usePointStyle: true,
          pointStyle: 'circle',
          boxWidth: 8,
          padding: 16,
          font: { family: 'Plus Jakarta Sans', size: 11, weight: '600' }
        }
      },
      tooltip: {
        backgroundColor: tokens.surface,
        titleColor: tokens.text,
        bodyColor: tokens.textSecondary,
        borderColor: tokens.border,
        borderWidth: 1,
        padding: 12,
        cornerRadius: 12,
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
        ticks: { color: tokens.textSecondary, font: { family: 'Plus Jakarta Sans', size: 11 } }
      },
      y: {
        beginAtZero: true,
        border: { display: false, dash: [4, 4] },
        grid: { color: tokens.chartGrid },
        ticks: { color: tokens.textSecondary, font: { family: 'Plus Jakarta Sans', size: 11 }, padding: 8 }
      }
    }
  });

  // Grafik 1: Barang Masuk (#2563EB) vs Barang Keluar (#F59E0B), fill transparan 10%
  const monthlyDatasets = [];
  if (showInSeries) {
    monthlyDatasets.push({
      label: 'Barang Masuk',
      data: data.charts.monthly_flow.stock_in,
      borderColor: tokens.chartIn,
      backgroundColor: tokens.chartInFill,
      borderWidth: 3,
      tension: 0.42,
      fill: true,
      pointRadius: 4,
      pointHoverRadius: 6,
      pointBackgroundColor: tokens.chartIn,
      pointBorderColor: tokens.surface,
      pointBorderWidth: 2
    });
  }
  if (showOutSeries) {
    monthlyDatasets.push({
      label: 'Barang Keluar',
      data: data.charts.monthly_flow.stock_out,
      borderColor: tokens.chartOut,
      backgroundColor: tokens.chartOutFill,
      borderWidth: 3,
      tension: 0.42,
      fill: true,
      pointRadius: 4,
      pointHoverRadius: 6,
      pointBackgroundColor: tokens.chartOut,
      pointBorderColor: tokens.surface,
      pointBorderWidth: 2
    });
  }

  const monthlyLineData = {
    labels: data.charts.monthly_flow.labels,
    datasets: monthlyDatasets
  };

  // Grafik 2: Donut Kategori — otomatis mengambil warna berikutnya dari CATEGORY_PALETTE
  const categoryData = {
    labels: data.charts.stock_by_category.map((c) => `${c.kode} (${c.total_stok})`),
    datasets: [
      {
        data: data.charts.stock_by_category.map((c) => c.total_stok),
        backgroundColor: data.charts.stock_by_category.map((_, idx) => CATEGORY_PALETTE[idx % CATEGORY_PALETTE.length]),
        borderWidth: 2,
        borderColor: tokens.surface,
        hoverOffset: 5
      }
    ]
  };

  // Grafik 3: Top 10 Barang Diminta (Primary Blue #2563EB)
  const topItemsLineData = {
    labels: data.charts.top_requested_items.map((x) => (x.nama.length > 16 ? `${x.nama.slice(0, 16)}…` : x.nama)),
    datasets: [
      {
        label: 'Qty Diminta',
        data: data.charts.top_requested_items.map((x) => x.qty),
        borderColor: tokens.chartIn,
        backgroundColor: tokens.chartInFill,
        borderWidth: 3,
        tension: 0.42,
        fill: true,
        pointRadius: 4,
        pointHoverRadius: 6,
        pointBackgroundColor: tokens.chartIn,
        pointBorderColor: tokens.surface,
        pointBorderWidth: 2
      }
    ]
  };

  // Grafik 4: Permintaan per Departemen (Sky Blue #0EA5E9)
  const deptLineData = {
    labels: data.charts.requests_by_department.map((d) => (d.nama.length > 15 ? `${d.nama.slice(0, 15)}…` : d.nama)),
    datasets: [
      {
        label: 'Jumlah Permintaan',
        data: data.charts.requests_by_department.map((d) => d.total),
        borderColor: tokens.chartSky,
        backgroundColor: tokens.chartSkyFill,
        borderWidth: 3,
        tension: 0.42,
        fill: true,
        pointRadius: 4,
        pointHoverRadius: 6,
        pointBackgroundColor: tokens.chartSky,
        pointBorderColor: tokens.surface,
        pointBorderWidth: 2
      }
    ]
  };

  return (
    <div className="space-y-6">
      {/* Bar Aksi Cepat Ringkas */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {liveEnabled && (
            <span className="live-pill">
              <span className="w-1.5 h-1.5 rounded-full bg-[#15803D] dark:bg-[#4ADE80] animate-pulse" /> Sinkronisasi Live Aktif
            </span>
          )}
          {user?.role === 'ADMIN_GA' && Array.isArray(user.allowed_categories) && user.allowed_categories.length > 0 && (
            <span className="badge bg-[var(--color-primary-soft)] text-[var(--color-primary)] border border-[var(--color-primary-border)]">
              PIC Kategori: {user.allowed_categories.map((c) => c.kode_kategori).join(', ')}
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

      {/* KPI Grid — Kartu Gradasi Berwarna Profesional */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((c) => (
          <StatCard key={c.label} {...c} />
        ))}
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="card border-t-4 border-t-[#2563EB] p-5 sm:p-6 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#2563EB] to-[#0284C7] text-white flex items-center justify-center shadow-sm shrink-0">
                <TrendingUp className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-[var(--color-text)]">Statistik Barang Masuk & Keluar</h3>
                <p className="text-xs text-[var(--color-text-secondary)]">Tren transaksi 6 bulan terakhir</p>
              </div>
            </div>
            {/* Toggle Masuk/Keluar mengikuti warna seri grafik (#2563EB & #F59E0B) */}
            <div className="flex items-center gap-4 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setShowInSeries((v) => !v)}
                className="inline-flex items-center gap-2 text-[var(--color-text-secondary)]"
              >
                <span>Masuk</span>
                <span
                  style={{ backgroundColor: showInSeries ? tokens.chartIn : undefined }}
                  className={`w-9 h-5 rounded-full p-0.5 transition flex items-center ${
                    showInSeries ? 'justify-end' : 'bg-slate-300 dark:bg-slate-700 justify-start'
                  }`}
                >
                  <span className="w-4 h-4 rounded-full bg-white shadow-sm" />
                </span>
              </button>
              <button
                type="button"
                onClick={() => setShowOutSeries((v) => !v)}
                className="inline-flex items-center gap-2 text-[var(--color-text-secondary)]"
              >
                <span>Keluar</span>
                <span
                  style={{ backgroundColor: showOutSeries ? tokens.chartOut : undefined }}
                  className={`w-9 h-5 rounded-full p-0.5 transition flex items-center ${
                    showOutSeries ? 'justify-end' : 'bg-slate-300 dark:bg-slate-700 justify-start'
                  }`}
                >
                  <span className="w-4 h-4 rounded-full bg-white shadow-sm" />
                </span>
              </button>
            </div>
          </div>
          <div className="h-72">
            <Line data={monthlyLineData} options={buildWaveOptions(true)} />
          </div>
        </div>

        <div className="card border-t-4 border-t-[#0D9488] p-5 sm:p-6 lg:col-span-4">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#0D9488] to-[#0891B2] text-white flex items-center justify-center shadow-sm shrink-0">
              <PieChart className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-[var(--color-text)]">Komposisi Stok per Kategori</h3>
              <p className="text-xs text-[var(--color-text-secondary)]">Distribusi unit stok aktif</p>
            </div>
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
                      labels: {
                        color: tokens.textSecondary,
                        usePointStyle: true,
                        pointStyle: 'circle',
                        boxWidth: 8,
                        padding: 14,
                        font: { size: 11, weight: '600' }
                      }
                    }
                  }
                }}
              />
            ) : (
              <p className="text-xs text-[var(--color-text-secondary)]">Belum ada data stok.</p>
            )}
          </div>
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card border-t-4 border-t-[#1D4ED8] p-5 sm:p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#1D4ED8] to-[#3B82F6] text-white flex items-center justify-center shadow-sm shrink-0">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-[var(--color-text)]">Top 10 Barang Paling Sering Diminta</h3>
              <p className="text-xs text-[var(--color-text-secondary)]">Tren kuantitas permintaan terbanyak</p>
            </div>
          </div>
          <div className="h-64">
            {data.charts.top_requested_items.length > 0 ? (
              <Line data={topItemsLineData} options={buildWaveOptions(false)} />
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-[var(--color-text-secondary)]">Belum ada data permintaan barang.</div>
            )}
          </div>
        </div>
        <div className="card border-t-4 border-t-[#0EA5E9] p-5 sm:p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#0284C7] to-[#0EA5E9] text-white flex items-center justify-center shadow-sm shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-[var(--color-text)]">Permintaan per Departemen</h3>
              <p className="text-xs text-[var(--color-text-secondary)]">Distribusi frekuensi pengajuan tiap departemen</p>
            </div>
          </div>
          <div className="h-64">
            {data.charts.requests_by_department.length > 0 ? (
              <Line data={deptLineData} options={buildWaveOptions(false)} />
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-[var(--color-text-secondary)]">Belum ada data permintaan departemen.</div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Row: Low Stock Alert + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="card lg:col-span-7 overflow-hidden">
          <div className="px-5 py-4 bg-gradient-to-r from-[#FEF3C7] via-[#FFFBEB] to-[#FFFFFF] dark:from-[#451A03]/60 dark:via-[#111C2E] dark:to-[#111C2E] border-b border-[var(--color-border)] flex items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#D97706] to-[#EA580C] text-white flex items-center justify-center shadow-sm shrink-0">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-[var(--color-text)]">Daftar Stok Menipis & Habis</h3>
                <p className="text-xs text-[var(--color-text-secondary)]">Segera lakukan restock agar operasional tetap lancar</p>
              </div>
            </div>
            <span className="badge bg-[#B45309] text-white shrink-0">
              <AlertTriangle className="w-3.5 h-3.5" /> {data.low_stock_items.length} Barang
            </span>
          </div>
          {data.low_stock_items.length === 0 ? (
            <div className="p-8 text-center text-sm text-[var(--color-success)] font-bold">
              Semua stok barang dalam kondisi aman!
            </div>
          ) : (
            <div className="divide-y divide-[var(--color-border)] max-h-96 overflow-y-auto">
              {data.low_stock_items.map((item) => (
                <div key={item.id} className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[var(--color-surface-hover)] transition">
                  <div className="flex items-center gap-3 min-w-0">
                    <ItemPhoto src={item.foto_url} alt={item.nama_barang} className="w-10 h-10 rounded-xl" />
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[var(--color-text)] truncate">{item.nama_barang}</div>
                      <div className="text-xs text-[var(--color-text-secondary)] flex items-center gap-2">
                        <span>{item.kode_barang}</span>
                        <span>•</span>
                        <span>
                          Sisa <b className="text-[var(--color-text)]">{item.stok_saat_ini}</b> / Min {item.stok_minimum} {item.nama_satuan}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`badge ${getStockBadgeClass(item.stock_status)}`}>
                      <StockStatusIcon status={item.stock_status} />
                      {item.stock_status}
                    </span>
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
          <div className="px-5 py-4 bg-gradient-to-r from-[#EFF6FF] via-[#F0F9FF] to-[#FFFFFF] dark:from-[#172554]/60 dark:via-[#111C2E] dark:to-[#111C2E] border-b border-[var(--color-border)] flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#2563EB] to-[#0284C7] text-white flex items-center justify-center shadow-sm">
                <Activity className="w-4 h-4" />
              </div>
              <h3 className="text-sm font-extrabold text-[var(--color-text)]">Aktivitas Terbaru</h3>
            </div>
            {user?.role === 'SUPER_ADMIN' && (
              <button type="button" onClick={() => navigate('audit')} className="text-xs font-bold text-[var(--color-primary)] hover:underline">
                Audit Log →
              </button>
            )}
          </div>
          <div className="divide-y divide-[var(--color-border)] max-h-96 overflow-y-auto">
            {(data.recent_activities || []).length === 0 ? (
              <div className="p-8 text-center text-xs text-[var(--color-text-secondary)]">Belum ada aktivitas tercatat.</div>
            ) : (
              data.recent_activities.map((act) => (
                <div key={act.id} className="px-5 py-3 text-xs hover:bg-[var(--color-surface-hover)] transition">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[var(--color-text)]">{act.nama}</span>
                    <span className="text-[10px] text-[var(--color-text-muted)]">{formatDateTimeID(act.timestamp)}</span>
                  </div>
                  <p className="text-[var(--color-text-secondary)] mt-0.5">
                    <span className="font-bold text-[var(--color-primary)]">{act.aksi}</span> pada <b>{act.tabel}</b> ({act.record_id})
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
