/**
 * utils/format.js — Pemformatan Locale Indonesia (tanggal dd/MM/yyyy, Rupiah, angka, status WCAG AA)
 */

export function formatRupiah(amount) {
  const num = Number(amount || 0);
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(num);
}

export function formatNumber(num) {
  return new Intl.NumberFormat('id-ID').format(Number(num || 0));
}

export function formatDateID(dateStr) {
  if (!dateStr) return '-';
  const s = String(dateStr).substring(0, 10);
  const parts = s.split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return String(dateStr);
  return d.toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export function formatDateTimeID(isoStr) {
  if (!isoStr) return '-';
  const d = new Date(isoStr);
  if (isNaN(d.getTime())) return String(isoStr);
  const tgl = d.toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const jam = d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false });
  return `${tgl} ${jam}`;
}

export function todayInputDate() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function firstDayOfMonthInput() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}-01`;
}

export function getRoleLabel(role) {
  const map = {
    SUPER_ADMIN: 'Super Admin',
    ADMIN_GA: 'Admin GA',
    DEPT_HEAD: 'Dept Head',
    PEMOHON: 'Pemohon'
  };
  return map[role] || role;
}

export function getPOStatusBadgeClass(status) {
  const map = {
    'Menunggu Verifikasi Admin GA': 'bg-[var(--color-warning-soft)] text-[var(--color-warning)]',
    'Menunggu Approval Dept Head': 'bg-[#FFEDD5] text-[#C2410C] dark:bg-orange-950/60 dark:text-orange-300',
    'Disetujui Dept Head': 'bg-[var(--color-success-soft)] text-[var(--color-success)]',
    'Menunggu Pembelian': 'bg-[var(--color-success-soft)] text-[var(--color-success)]',
    'Proses Pembelian': 'bg-[var(--color-info-soft)] text-[var(--color-info)]',
    'Barang Siap Diserahkan': 'bg-[#CCFBF1] text-[#0F766E] dark:bg-teal-950/60 dark:text-teal-300',
    'Menunggu Konfirmasi Pemohon': 'bg-[#FFEDD5] text-[#C2410C] dark:bg-orange-950/60 dark:text-orange-300',
    Selesai: 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]',
    'Ditolak Admin GA': 'bg-[var(--color-danger-soft)] text-[var(--color-danger)]',
    'Ditolak Dept Head': 'bg-[var(--color-danger-soft)] text-[var(--color-danger)]',
    Dibatalkan: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
  };
  return map[status] || 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300';
}

export function getPOSubStatusBadgeClass(subStatus) {
  const s = String(subStatus || '');
  if (s === 'Disetujui' || s === 'Diterima' || s === 'Selesai') {
    return 'bg-[var(--color-success-soft)] text-[var(--color-success)]';
  }
  if (s === 'Ditolak' || s === 'Dihentikan') {
    return 'bg-[var(--color-danger-soft)] text-[var(--color-danger)]';
  }
  if (s === 'Menunggu' || s === 'Menunggu Pembelian' || s === 'Menunggu Konfirmasi Pemohon') {
    return 'bg-[var(--color-warning-soft)] text-[var(--color-warning)]';
  }
  if (s === 'Proses Pembelian' || s === 'Barang Siap Diserahkan') {
    return 'bg-[var(--color-info-soft)] text-[var(--color-info)]';
  }
  return 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400';
}

export function getStockBadgeClass(status) {
  if (status === 'Habis') return 'bg-[var(--color-danger-soft)] text-[var(--color-danger)]';
  if (status === 'Menipis') return 'bg-[var(--color-warning-soft)] text-[var(--color-warning)]';
  return 'bg-[var(--color-success-soft)] text-[var(--color-success)]';
}

export function getRequestBadgeClass(status) {
  const map = {
    Menunggu: 'bg-[var(--color-warning-soft)] text-[var(--color-warning)]',
    Disetujui: 'bg-[var(--color-info-soft)] text-[var(--color-info)]',
    'Disetujui Sebagian': 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]',
    Diserahkan: 'bg-[var(--color-success-soft)] text-[var(--color-success)]',
    Ditolak: 'bg-[var(--color-danger-soft)] text-[var(--color-danger)]',
    Dibatalkan: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
  };
  return map[status] || 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300';
}
