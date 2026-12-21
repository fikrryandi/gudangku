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
    PEMOHON: 'Pemohon'
  };
  return map[role] || role;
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
