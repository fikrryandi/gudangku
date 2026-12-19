/**
 * config.js — Konfigurasi terpusat URL Backend Google Apps Script (/exec).
 * Prioritas: Environment Variable VITE_API_URL (dari Vercel / .env),
 * dengan fallback ke URL Web App produksi agar langsung aktif tanpa edit manual.
 */
export const API_URL = (
  import.meta.env.VITE_API_URL ||
  'https://script.google.com/macros/s/AKfycbzz0KsWmiIHUwHxA43RexsshDBflsun20tXJ_799ixceb3tO_p4h95ZUUnAXtLkln7E/exec'
).trim();
