import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ClipboardCheck, Plus, Loader2, Search } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { apiPost } from '../services/api';
import { formatDateID, formatNumber, todayInputDate } from '../utils/format';
import { SearchableSelect } from '../components/ui/SearchableSelect';
import { Modal } from '../components/ui/Modal';
import { EmptyState, ErrorState, Pagination, SkeletonTable } from '../components/ui/CommonUI';

export function StockOpnamePage() {
  const toast = useToast();

  const [history, setHistory] = useState([]);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [tanggal, setTanggal] = useState(todayInputDate());
  const [selectedItemId, setSelectedItemId] = useState('');
  const [stokFisik, setStokFisik] = useState('');
  const [alasan, setAlasan] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [adjRes, itemRes] = await Promise.all([
        apiPost('list_adjustments'),
        apiPost('list_items', { status: 'Aktif' })
      ]);
      setHistory(adjRes.data || []);
      setItems(itemRes.data || []);
    } catch (err) {
      setError(err.message || 'Gagal memuat data stock opname.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const selectedItem = useMemo(
    () => items.find((i) => i.id === selectedItemId),
    [items, selectedItemId]
  );

  const selisih = useMemo(() => {
    if (!selectedItem || stokFisik === '') return 0;
    return Number(stokFisik) - Number(selectedItem.stok_saat_ini || 0);
  }, [selectedItem, stokFisik]);

  const itemOptions = useMemo(
    () =>
      items.map((it) => ({
        value: it.id,
        label: `${it.kode_barang} — ${it.nama_barang}`,
        sublabel: `Stok sistem: ${it.stok_saat_ini} ${it.nama_satuan} • Lokasi: ${it.nama_lokasi}`
      })),
    [items]
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedItemId || stokFisik === '' || Number(stokFisik) < 0) {
      toast.warning('Pilih barang dan masukkan stok fisik (≥ 0).');
      return;
    }
    if (!alasan.trim()) {
      toast.warning('Alasan penyesuaian stok wajib diisi.');
      return;
    }
    setSaving(true);
    try {
      await apiPost('create_adjustment', {
        tanggal,
        item_id: selectedItemId,
        stok_fisik: Number(stokFisik),
        alasan: alasan.trim()
      });
      toast.success('Stock opname berhasil disimpan & stok sistem diperbarui.');
      setFormOpen(false);
      setSelectedItemId('');
      setStokFisik('');
      setAlasan('');
      loadData();
    } catch (err) {
      toast.error(err.message || 'Gagal menyimpan stock opname.');
    } finally {
      setSaving(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return history;
    return history.filter((r) =>
      `${r.kode_barang} ${r.nama_barang} ${r.alasan} ${r.created_by_name}`.toLowerCase().includes(q)
    );
  }, [history, search]);

  const pageSize = 15;
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="space-y-5">
      <div className="card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-l-4 border-l-[#0891B2] bg-gradient-to-r from-[#CFFAFE]/70 via-[var(--color-surface)] to-[#E0F2FE]/60 dark:from-[#164E63]/45 dark:via-[#111C2E] dark:to-[#0C4A6E]/25">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#0891B2] to-[#0284C7] text-white shadow-md shadow-cyan-600/20 flex items-center justify-center shrink-0">
            <ClipboardCheck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[var(--color-text)] tracking-tight">Stock Opname & Penyesuaian</h1>
            <p className="text-sm text-[var(--color-text-secondary)] mt-0.5">
              Cocokkan stok fisik gudang dengan stok sistem. Selisih dihitung otomatis dan tercatat di Audit Log.
            </p>
          </div>
        </div>
        <button type="button" onClick={() => setFormOpen(true)} className="btn-primary self-start sm:self-auto shrink-0">
          <Plus className="w-4 h-4" /> Input Stock Opname
        </button>
      </div>

      <div className="card p-4">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Cari barang, alasan opname, atau petugas..."
            className="input pl-10"
          />
        </div>
      </div>

      {loading ? (
        <SkeletonTable rows={6} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title="Belum ada riwayat stock opname"
          description="Lakukan stock opname berkala untuk menjaga akurasi data gudang."
          action={<button type="button" onClick={() => setFormOpen(true)} className="btn-primary">Input Stock Opname</button>}
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/90 border-b border-slate-200 dark:border-slate-700 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Tanggal & Petugas</th>
                  <th className="px-4 py-3">Barang</th>
                  <th className="px-4 py-3 text-right">Stok Sistem</th>
                  <th className="px-4 py-3 text-right">Stok Fisik</th>
                  <th className="px-4 py-3 text-right">Selisih</th>
                  <th className="px-4 py-3">Alasan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {paginated.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900 dark:text-white">{formatDateID(r.tanggal)}</div>
                      <div className="text-xs text-slate-400">{r.created_by_name}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-800 dark:text-slate-100">{r.nama_barang}</div>
                      <div className="text-xs text-slate-400">{r.kode_barang}</div>
                    </td>
                    <td className="px-4 py-3 text-right font-medium">{formatNumber(r.stok_sistem)} {r.nama_satuan}</td>
                    <td className="px-4 py-3 text-right font-bold">{formatNumber(r.stok_fisik)} {r.nama_satuan}</td>
                    <td className="px-4 py-3 text-right">
                      <span
                        className={`badge ${
                          r.selisih > 0
                            ? 'bg-[var(--color-success-soft)] text-[var(--color-success)]'
                            : r.selisih < 0
                            ? 'bg-[var(--color-danger-soft)] text-[var(--color-danger)]'
                            : 'bg-[var(--color-surface-subtle)] text-[var(--color-text-secondary)]'
                        }`}
                      >
                        {r.selisih > 0 ? `+${r.selisih}` : r.selisih}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300 max-w-xs">{r.alasan}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
            {paginated.map((r) => (
              <div key={r.id} className="p-4 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-400">{formatDateID(r.tanggal)} • {r.created_by_name}</span>
                  <span className={`badge ${r.selisih >= 0 ? 'bg-[var(--color-success-soft)] text-[var(--color-success)]' : 'bg-[var(--color-danger-soft)] text-[var(--color-danger)]'}`}>
                    Selisih: {r.selisih > 0 ? `+${r.selisih}` : r.selisih}
                  </span>
                </div>
                <div className="font-bold text-sm text-slate-900 dark:text-white">{r.nama_barang}</div>
                <div className="text-xs text-slate-500">Sistem: {r.stok_sistem} → Fisik: <b>{r.stok_fisik}</b> {r.nama_satuan}</div>
                <div className="text-xs text-slate-400">Alasan: {r.alasan}</div>
              </div>
            ))}
          </div>

          <div className="px-4 pb-4">
            <Pagination page={page} pageSize={pageSize} total={filtered.length} onPageChange={setPage} />
          </div>
        </div>
      )}

      {/* Modal Input Stock Opname */}
      <Modal
        open={formOpen}
        onClose={() => !saving && setFormOpen(false)}
        title="Input Stock Opname / Penyesuaian"
        subtitle="Stok saat ini di sistem akan langsung disesuaikan mengikuti hasil hitung fisik."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="label">Tanggal Opname *</label>
            <input type="date" required value={tanggal} onChange={(e) => setTanggal(e.target.value)} className="input" />
          </div>

          <div>
            <label className="label">Pilih Barang *</label>
            <SearchableSelect
              options={itemOptions}
              value={selectedItemId}
              onChange={(val) => {
                setSelectedItemId(val);
                const found = items.find((i) => i.id === val);
                setStokFisik(found ? String(found.stok_saat_ini) : '');
              }}
              placeholder="Cari & pilih barang..."
            />
          </div>

          {selectedItem && (
            <div className="grid grid-cols-3 gap-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-center">
              <div>
                <div className="text-[11px] text-slate-400">Stok Sistem</div>
                <div className="text-xl font-extrabold text-slate-800 dark:text-white mt-0.5">
                  {formatNumber(selectedItem.stok_saat_ini)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Stok Fisik *</div>
                <input
                  type="number"
                  min={0}
                  required
                  value={stokFisik}
                  onChange={(e) => setStokFisik(e.target.value)}
                  className="input text-center font-extrabold text-lg min-h-[40px] py-1 mt-1"
                />
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Selisih</div>
                <div
                  className={`text-xl font-extrabold mt-0.5 ${
                    selisih > 0 ? 'text-[var(--color-success)]' : selisih < 0 ? 'text-[var(--color-danger)]' : 'text-[var(--color-text-secondary)]'
                  }`}
                >
                  {selisih > 0 ? `+${selisih}` : selisih}
                </div>
              </div>
            </div>
          )}

          <div>
            <label className="label">Alasan Penyesuaian *</label>
            <textarea
              rows={3}
              required
              value={alasan}
              onChange={(e) => setAlasan(e.target.value)}
              placeholder="Contoh: Hasil opname akhir bulan, ditemukan 2 pcs kemasan rusak/bocor."
              className="input min-h-[84px]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button type="button" onClick={() => setFormOpen(false)} disabled={saving} className="btn-secondary">Batal</button>
            <button type="submit" disabled={saving || !selectedItem} className="btn-primary">
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              Simpan Penyesuaian
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
