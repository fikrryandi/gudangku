import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { History, Search, Eye, CheckCircle2, XCircle, RefreshCw, Printer } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiPost } from '../services/api';
import { formatDateID, formatDateTimeID } from '../utils/format';
import { EmptyState, ErrorState, Pagination, SkeletonTable } from '../components/ui/CommonUI';
import { PODetailModal } from '../components/po/PODetailModal';
import { PODocumentPrintModal } from '../components/print/PODocumentPrintModal';

/**
 * Menu RIWAYAT APPROVAL (Read-Only untuk Dept Head):
 * Kolom tabel:
 * 1. Nomor PO, 2. Tanggal Pengajuan, 3. Nama Pemohon, 4. NIP, 5. Departemen,
 * 6. Nama Barang, 7. Keputusan, 8. Catatan, 9. Tanggal Approval
 */
export function POHistoryPage() {
  const { master, pageParams } = useApp();

  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [decisionFilter, setDecisionFilter] = useState(pageParams?.decisionFilter || 'ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);

  const [selectedPoId, setSelectedPoId] = useState('');
  const [printPo, setPrintPo] = useState(null);

  useEffect(() => {
    if (pageParams?.decisionFilter) setDecisionFilter(pageParams.decisionFilter);
  }, [pageParams]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiPost('list_pos', {
        mode: 'dept_head_history',
        dh_status: decisionFilter,
        departemen_id: deptFilter,
        start_date: startDate,
        end_date: endDate
      });
      setList(res.data || []);
    } catch (err) {
      setError(err.message || 'Gagal memuat riwayat approval.');
    } finally {
      setLoading(false);
    }
  }, [decisionFilter, deptFilter, startDate, endDate]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter((po) => {
      const itemsText = (po.items || []).map((i) => i.nama_barang).join(' ');
      return `${po.no_po} ${po.nama_pemohon} ${po.nip_pemohon} ${po.nama_departemen} ${po.dh_notes} ${itemsText}`
        .toLowerCase()
        .includes(q);
    });
  }, [list, search]);

  const pageSize = 15;
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[var(--color-text-secondary)]">
          Total <b>{filtered.length}</b> keputusan approval tersimpan permanen (read-only)
        </span>
        <button type="button" onClick={loadData} className="btn-secondary btn-sm">
          <RefreshCw className="w-4 h-4" /> Segarkan
        </button>
      </div>

      {/* Filter Bar */}
      <div className="card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Cari no PO, pemohon, catatan..."
            className="input pl-10"
          />
        </div>
        <select value={decisionFilter} onChange={(e) => { setDecisionFilter(e.target.value); setPage(1); }} className="input">
          <option value="ALL">Semua Keputusan</option>
          <option value="Disetujui">Disetujui</option>
          <option value="Ditolak">Ditolak</option>
        </select>
        <select value={deptFilter} onChange={(e) => { setDeptFilter(e.target.value); setPage(1); }} className="input">
          <option value="">Semua Departemen</option>
          {(master.departments || []).map((d) => (
            <option key={d.id} value={d.id}>{d.nama_departemen}</option>
          ))}
        </select>
        <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="input" aria-label="Dari tanggal" />
        <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="input" aria-label="Sampai tanggal" />
      </div>

      {loading ? (
        <SkeletonTable rows={6} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={History}
          title="Belum ada riwayat approval"
          description="Seluruh keputusan persetujuan atau penolakan PO yang Anda buat akan tercatat permanen di sini."
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="hidden lg:block overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr>
                  <th>Nomor PO</th>
                  <th>Tgl Pengajuan</th>
                  <th>Nama Pemohon</th>
                  <th>NIP</th>
                  <th>Departemen</th>
                  <th>Nama Barang</th>
                  <th className="text-center">Keputusan</th>
                  <th>Catatan</th>
                  <th>Tgl Approval</th>
                  <th className="text-right">Detail</th>
                </tr>
              </thead>
              <tbody>
                {paginated.map((po) => (
                  <tr key={po.id}>
                    <td className="font-extrabold text-[var(--color-primary)] whitespace-nowrap">{po.no_po}</td>
                    <td className="whitespace-nowrap">{formatDateID(po.tanggal)}</td>
                    <td className="font-bold text-[var(--color-text)]">{po.nama_pemohon}</td>
                    <td className="text-[var(--color-text-secondary)] whitespace-nowrap">{po.nip_pemohon || '-'}</td>
                    <td>{po.nama_departemen}</td>
                    <td className="font-semibold text-[var(--color-text)] max-w-[200px] truncate">{po.ringkasan_barang}</td>
                    <td className="text-center">
                      <span
                        className={`badge ${
                          po.dh_status === 'Disetujui'
                            ? 'bg-[var(--color-success-soft)] text-[var(--color-success)]'
                            : 'bg-[var(--color-danger-soft)] text-[var(--color-danger)]'
                        }`}
                      >
                        {po.dh_status === 'Disetujui' ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                        {po.dh_status}
                      </span>
                    </td>
                    <td className="max-w-[220px] truncate text-[var(--color-text-secondary)]" title={po.dh_notes || ''}>
                      {po.dh_notes || '-'}
                    </td>
                    <td className="whitespace-nowrap text-[var(--color-text-secondary)]">
                      {po.dh_approved_at ? formatDateTimeID(po.dh_approved_at) : '-'}
                    </td>
                    <td className="text-right">
                      <div className="inline-flex items-center gap-1">
                        {po.dh_status === 'Disetujui' && (
                          <button type="button" onClick={() => setPrintPo(po)} title="Cetak Bukti PO" className="btn-ghost btn-sm text-[var(--color-success)]">
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button type="button" onClick={() => setSelectedPoId(po.id)} className="btn-ghost btn-sm">
                          <Eye className="w-3.5 h-3.5" /> Detail
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="lg:hidden divide-y divide-[var(--color-border)]">
            {paginated.map((po) => (
              <div key={po.id} className="p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-extrabold text-sm text-[var(--color-primary)]">{po.no_po}</span>
                  <span
                    className={`badge text-[10px] ${
                      po.dh_status === 'Disetujui'
                        ? 'bg-[var(--color-success-soft)] text-[var(--color-success)]'
                        : 'bg-[var(--color-danger-soft)] text-[var(--color-danger)]'
                    }`}
                  >
                    {po.dh_status}
                  </span>
                </div>
                <div className="text-sm font-bold text-[var(--color-text)]">{po.ringkasan_barang}</div>
                <div className="text-xs text-[var(--color-text-secondary)]">
                  {po.nama_pemohon} (NIP: {po.nip_pemohon}) • {po.nama_departemen}
                </div>
                {po.dh_notes && <div className="text-xs text-[var(--color-text-secondary)] italic">Catatan: {po.dh_notes}</div>}
                <div className="flex items-center justify-between pt-2 border-t border-[var(--color-border)] text-[11px]">
                  <span className="text-[var(--color-text-muted)]">Diputuskan: {formatDateTimeID(po.dh_approved_at)}</span>
                  <div className="flex items-center gap-1.5">
                    {po.dh_status === 'Disetujui' && (
                      <button type="button" onClick={() => setPrintPo(po)} className="btn-success btn-sm">
                        <Printer className="w-3.5 h-3.5" /> Bukti PO
                      </button>
                    )}
                    <button type="button" onClick={() => setSelectedPoId(po.id)} className="btn-secondary btn-sm">
                      <Eye className="w-3.5 h-3.5" /> Detail
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="px-4 pb-4">
            <Pagination page={page} pageSize={pageSize} total={filtered.length} onPageChange={setPage} />
          </div>
        </div>
      )}

      <PODetailModal
        poId={selectedPoId}
        open={Boolean(selectedPoId)}
        onClose={() => setSelectedPoId('')}
      />

      <PODocumentPrintModal
        po={printPo}
        open={Boolean(printPo)}
        onClose={() => setPrintPo(null)}
      />
    </div>
  );
}
