import React, { useCallback, useEffect, useState } from 'react';
import {
  Clock, CheckCircle2, XCircle, PackageCheck, RefreshCw, Eye,
  AlertTriangle, Activity, FileCheck2, ArrowRight
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiPost } from '../services/api';
import {
  formatDateID,
  formatDateTimeID,
  formatNumber,
  formatRupiah,
  getPOStatusBadgeClass
} from '../utils/format';
import { EmptyState, ErrorState, SkeletonCard } from '../components/ui/CommonUI';
import { PODetailModal } from '../components/po/PODetailModal';

/**
 * Dashboard Khusus Role DEPT HEAD:
 * - 4 Kartu Statistik Utama (Menunggu Approval, Disetujui, Ditolak, Selesai Diproses)
 * - Bagian Menunggu Tindakan Saya (highlight jelas)
 * - Bagian Pengajuan PO Terbaru
 * - Bagian Aktivitas Approval Terbaru
 */
export function DeptHeadDashboardPage() {
  const { user, navigate, liveTick, liveEnabled } = useApp();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedPoId, setSelectedPoId] = useState('');

  const loadDashboard = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setError('');
    }
    try {
      const res = await apiPost('po_dashboard');
      setData(res.data);
      if (silent) setError('');
    } catch (err) {
      if (!silent) setError(err.message || 'Gagal memuat dashboard Dept Head.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard(false);
  }, [loadDashboard]);

  useEffect(() => {
    if (liveTick > 0 && !selectedPoId) {
      loadDashboard(true);
    }
  }, [liveTick, selectedPoId, loadDashboard]);

  if (loading) {
    return (
      <div className="space-y-6">
        <SkeletonCard count={4} />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="card h-72 skeleton" />
          <div className="card h-72 skeleton" />
        </div>
      </div>
    );
  }

  if (error) {
    return <ErrorState message={error} onRetry={() => loadDashboard(false)} />;
  }

  if (!data) return null;

  const s = data.summary || {};
  const cards = [
    {
      label: 'Menunggu Approval',
      value: formatNumber(s.menunggu_approval),
      sub: 'Sudah diverifikasi Admin GA',
      icon: Clock,
      gradient: 'from-[#D97706] via-[#EA580C] to-[#C2410C]',
      shadow: 'shadow-amber-600/25',
      onClick: () => navigate('po_approvals', { statusFilter: 'Menunggu Approval Dept Head' })
    },
    {
      label: 'Disetujui',
      value: formatNumber(s.disetujui),
      sub: 'Total PO telah disetujui',
      icon: CheckCircle2,
      gradient: 'from-[#059669] via-[#10B981] to-[#15803D]',
      shadow: 'shadow-emerald-600/25',
      onClick: () => navigate('po_history', { decisionFilter: 'Disetujui' })
    },
    {
      label: 'Ditolak',
      value: formatNumber(s.ditolak),
      sub: 'Total PO yang ditolak',
      icon: XCircle,
      gradient: 'from-[#DC2626] via-[#B91C1C] to-[#991B1B]',
      shadow: 'shadow-red-700/25',
      onClick: () => navigate('po_history', { decisionFilter: 'Ditolak' })
    },
    {
      label: 'Selesai Diproses',
      value: formatNumber(s.selesai),
      sub: 'Dibeli & diterima pemohon',
      icon: PackageCheck,
      gradient: 'from-[#2563EB] via-[#1D4ED8] to-[#1E40AF]',
      shadow: 'shadow-blue-600/25',
      onClick: () => navigate('po_monitoring', { statusFilter: 'Selesai' })
    }
  ];

  const deptScopeLabel =
    Array.isArray(user?.allowed_departments) && user.allowed_departments.length > 0
      ? user.allowed_departments.map((d) => d.nama_departemen).join(', ')
      : user?.nama_departemen || 'Semua Departemen';

  return (
    <div className="space-y-6">
      {/* Bar Info Ringkas */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {liveEnabled && (
            <span className="live-pill">
              <span className="w-1.5 h-1.5 rounded-full bg-[#15803D] dark:bg-[#4ADE80] animate-pulse" /> Sinkronisasi Live Aktif
            </span>
          )}
          <span className="badge bg-[var(--color-primary-soft)] text-[var(--color-primary)] border border-[var(--color-primary-border)]">
            Lingkup Approval: {deptScopeLabel}
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => loadDashboard(false)} className="btn-secondary btn-sm">
            <RefreshCw className="w-4 h-4" /> Segarkan
          </button>
          <button type="button" onClick={() => navigate('po_approvals')} className="btn-primary btn-sm">
            <FileCheck2 className="w-4 h-4" /> Buka Persetujuan PO
          </button>
        </div>
      </div>

      {/* 4 Kartu Statistik Utama */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <button
              key={c.label}
              type="button"
              onClick={c.onClick}
              className={`relative overflow-hidden rounded-2xl p-5 text-left text-white bg-gradient-to-br ${c.gradient} shadow-md ${c.shadow} hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 group`}
            >
              <div className="pointer-events-none absolute -right-5 -top-5 w-24 h-24 rounded-full bg-white/10 transition-transform duration-300 group-hover:scale-125" />
              <div className="relative flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white/90 truncate">{c.label}</p>
                  <p className="text-3xl font-extrabold text-white mt-1.5 tracking-tight">{c.value}</p>
                  <p className="text-[11px] font-medium text-white/80 mt-1 truncate">{c.sub}</p>
                </div>
                <div className="w-11 h-11 rounded-xl bg-white/20 border border-white/25 text-white flex items-center justify-center shrink-0 shadow-sm">
                  <Icon className="w-5 h-5" />
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Bagian 1: MENUNGGU TINDAKAN SAYA (Highlight Oranye) */}
      <section className="card overflow-hidden border-l-4 border-l-[#EA580C]">
        <div className="px-5 py-4 bg-gradient-to-r from-[#FFEDD5] via-[#FFF7ED] to-[#FFFFFF] dark:from-[#431407]/55 dark:via-[#111C2E] dark:to-[#111C2E] border-b border-[var(--color-border)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#EA580C] to-[#D97706] text-white flex items-center justify-center shadow-sm shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-[var(--color-text)]">
                Menunggu Tindakan Saya
              </h3>
              <p className="text-xs text-[var(--color-text-secondary)]">
                Pengajuan PO yang sudah lolos verifikasi Admin GA dan menunggu persetujuan Dept Head
              </p>
            </div>
          </div>
          <span className="badge bg-[#EA580C] text-white">
            <Clock className="w-3.5 h-3.5" /> {(data.pending_my_action || []).length} Perlu Keputusan
          </span>
        </div>

        {(data.pending_my_action || []).length === 0 ? (
          <div className="p-8 text-center text-sm text-[var(--color-success)] font-bold">
            Tidak ada pengajuan PO yang menunggu keputusan Anda saat ini.
          </div>
        ) : (
          <div className="divide-y divide-[var(--color-border)]">
            {data.pending_my_action.map((po) => (
              <div
                key={po.id}
                className="px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-[var(--color-surface-hover)] transition"
              >
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-extrabold text-[var(--color-primary)]">{po.no_po}</span>
                    <span className="badge bg-[#FFEDD5] text-[#C2410C] dark:bg-orange-950/60 dark:text-orange-300">
                      Menunggu Approval
                    </span>
                    <span className="text-xs text-[var(--color-text-secondary)]">{formatDateID(po.tanggal)}</span>
                  </div>
                  <div className="text-sm font-bold text-[var(--color-text)] truncate">{po.ringkasan_barang}</div>
                  <div className="text-xs text-[var(--color-text-secondary)]">
                    Pemohon: <b className="text-[var(--color-text)]">{po.nama_pemohon}</b> (NIP: {po.nip_pemohon}) • {po.nama_departemen} • Estimasi: <b className="text-[var(--color-primary)]">{formatRupiah(po.estimasi_total)}</b>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedPoId(po.id)}
                  className="btn-primary btn-sm self-start md:self-center shrink-0"
                >
                  <Eye className="w-4 h-4" /> Periksa & Putuskan
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Bottom Row: Pengajuan PO Terbaru + Aktivitas Approval Terbaru */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="card lg:col-span-7 overflow-hidden">
          <div className="px-5 py-4 bg-[var(--color-table-head)] border-b border-[var(--color-border)] flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-[var(--color-text)]">Pengajuan PO Terbaru</h3>
              <p className="text-xs text-[var(--color-text-secondary)]">Perkembangan pengajuan PO di lingkup kewenangan Anda</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('po_monitoring')}
              className="text-xs font-bold text-[var(--color-primary)] hover:underline inline-flex items-center gap-1"
            >
              Monitoring Semua <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {(data.recent_pos || []).length === 0 ? (
            <div className="p-8">
              <EmptyState title="Belum ada pengajuan PO" description="Pengajuan Purchase Order dari karyawan akan muncul di sini." />
            </div>
          ) : (
            <div className="divide-y divide-[var(--color-border)] max-h-96 overflow-y-auto">
              {data.recent_pos.map((po) => (
                <div key={po.id} className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[var(--color-surface-hover)] transition">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-extrabold text-[var(--color-text)]">{po.no_po}</span>
                      <span className={`badge text-[10px] ${getPOStatusBadgeClass(po.status)}`}>{po.status}</span>
                    </div>
                    <div className="text-xs font-bold text-[var(--color-text)] mt-1 truncate">{po.ringkasan_barang}</div>
                    <div className="text-[11px] text-[var(--color-text-secondary)] mt-0.5">
                      {po.nama_pemohon} • {po.nama_departemen} • {formatDateID(po.tanggal)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedPoId(po.id)}
                    className="btn-secondary btn-sm shrink-0"
                  >
                    <Eye className="w-3.5 h-3.5" /> Lihat Detail
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card lg:col-span-5 overflow-hidden">
          <div className="px-5 py-4 bg-gradient-to-r from-[#EFF6FF] via-[#F0F9FF] to-[#FFFFFF] dark:from-[#172554]/60 dark:via-[#111C2E] dark:to-[#111C2E] border-b border-[var(--color-border)] flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#2563EB] to-[#0284C7] text-white flex items-center justify-center shadow-sm">
                <Activity className="w-4 h-4" />
              </div>
              <h3 className="text-sm font-extrabold text-[var(--color-text)]">Aktivitas Approval Terbaru</h3>
            </div>
            <button
              type="button"
              onClick={() => navigate('po_history')}
              className="text-xs font-bold text-[var(--color-primary)] hover:underline"
            >
              Riwayat →
            </button>
          </div>
          <div className="divide-y divide-[var(--color-border)] max-h-96 overflow-y-auto">
            {(data.recent_activities || []).length === 0 ? (
              <div className="p-8 text-center text-xs text-[var(--color-text-secondary)]">Belum ada aktivitas PO tercatat.</div>
            ) : (
              data.recent_activities.map((act) => (
                <button
                  key={act.id}
                  type="button"
                  onClick={() => setSelectedPoId(act.po_id)}
                  className="w-full text-left px-5 py-3 text-xs hover:bg-[var(--color-surface-hover)] transition"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-[var(--color-primary)]">{act.no_po}</span>
                    <span className="text-[10px] text-[var(--color-text-muted)]">{formatDateTimeID(act.created_at)}</span>
                  </div>
                  <div className="font-bold text-[var(--color-text)] mt-0.5">{act.step_label}</div>
                  <p className="text-[var(--color-text-secondary)] mt-0.5 line-clamp-2">
                    Oleh <b>{act.actor_name}</b> {act.notes ? `— ${act.notes}` : ''}
                  </p>
                </button>
              ))
            )}
          </div>
        </section>
      </div>

      <PODetailModal
        poId={selectedPoId}
        open={Boolean(selectedPoId)}
        onClose={() => setSelectedPoId('')}
        onUpdated={() => loadDashboard(true)}
      />
    </div>
  );
}
