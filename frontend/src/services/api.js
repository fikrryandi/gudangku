/**
 * services/api.js — Klien HTTP terpusat untuk Google Apps Script Web App
 *
 * Penanganan CORS Apps Script:
 * - Semua request POST dikirim menggunakan Content-Type "text/plain;charset=utf-8"
 *   dengan body JSON string. Ini termasuk "simple request" browser sehingga
 *   TIDAK memicu preflight OPTIONS (yang tidak didukung Google Apps Script).
 * - URL API diambil dari environment variable VITE_API_URL (atau override localStorage saat dev).
 */

const TOKEN_KEY = 'inv_ga_token';
const USER_KEY = 'inv_ga_user';
const SETTINGS_KEY = 'inv_ga_settings';
const STORAGE_MODE_KEY = 'inv_ga_remember';

export function getApiUrl() {
  const envUrl = import.meta.env.VITE_API_URL || '';
  return envUrl.trim();
}

export function isApiConfigured() {
  const url = getApiUrl();
  return Boolean(url && url.startsWith('https://') && !url.includes('GANTI_DENGAN'));
}

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY) || '';
}

export function saveSession(token, user, settings, remember = true) {
  clearSession();
  const store = remember ? localStorage : sessionStorage;
  store.setItem(TOKEN_KEY, token);
  store.setItem(USER_KEY, JSON.stringify(user));
  if (settings) {
    store.setItem(SETTINGS_KEY, JSON.stringify(settings));
  }
  localStorage.setItem(STORAGE_MODE_KEY, remember ? '1' : '0');
}

export function updateStoredUser(user) {
  const remember = localStorage.getItem(STORAGE_MODE_KEY) !== '0';
  const store = remember ? localStorage : sessionStorage;
  store.setItem(USER_KEY, JSON.stringify(user));
}

export function updateStoredSettings(settings) {
  const remember = localStorage.getItem(STORAGE_MODE_KEY) !== '0';
  const store = remember ? localStorage : sessionStorage;
  store.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY) || sessionStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function getStoredSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY) || sessionStorage.getItem(SETTINGS_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearSession() {
  [localStorage, sessionStorage].forEach((store) => {
    store.removeItem(TOKEN_KEY);
    store.removeItem(USER_KEY);
    store.removeItem(SETTINGS_KEY);
  });
}

let unauthorizedCallback = null;
export function setUnauthorizedHandler(fn) {
  unauthorizedCallback = fn;
}

/**
 * Pemanggilan POST utama ke Google Apps Script Web App.
 * Otomatis menangani timeout, error jaringan, dan auto-logout bila token expired/invalid.
 */
export async function apiPost(action, payload = {}, options = {}) {
  const url = getApiUrl();
  if (!isApiConfigured()) {
    throw new Error(
      'URL backend Apps Script (VITE_API_URL) belum dikonfigurasi. Atur file .env atau Environment Variable di Vercel.'
    );
  }

  const token = options.skipAuth ? '' : getStoredToken();
  const controller = new AbortController();
  const timeoutMs = options.timeoutMs || 45000;
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8'
      },
      body: JSON.stringify({
        action,
        token,
        payload
      }),
      redirect: 'follow',
      signal: controller.signal
    });

    clearTimeout(timer);

    if (!response.ok) {
      throw new Error(`Server mengembalikan status HTTP ${response.status}. Pastikan Web App di-deploy dengan akses "Anyone".`);
    }

    const text = await response.text();
    let json;
    try {
      json = JSON.parse(text);
    } catch {
      throw new Error('Respons server bukan JSON valid. Periksa izin deployment Google Apps Script Anda.');
    }

    if (!json.success) {
      const authErrorCodes = ['UNAUTHORIZED', 'SESSION_INVALID', 'SESSION_EXPIRED', 'ACCOUNT_INACTIVE'];
      if (!options.skipAuth && authErrorCodes.includes(json.code)) {
        clearSession();
        if (typeof unauthorizedCallback === 'function') {
          unauthorizedCallback(json.message || 'Sesi berakhir. Silakan login kembali.');
        }
      }
      const err = new Error(json.message || 'Permintaan gagal diproses.');
      err.code = json.code || 'API_ERROR';
      throw err;
    }

    return json;
  } catch (err) {
    clearTimeout(timer);
    if (err.name === 'AbortError') {
      throw new Error('Waktu koneksi habis (timeout). Periksa internet Anda lalu coba lagi.');
    }
    if (err instanceof TypeError && err.message.toLowerCase().includes('fetch')) {
      throw new Error('Gagal terhubung ke server Apps Script. Periksa koneksi internet atau URL VITE_API_URL.');
    }
    throw err;
  }
}

/**
 * Pemanggilan GET ringan (contoh: healthcheck & public_branding).
 */
export async function apiGet(action, params = {}) {
  const url = getApiUrl();
  if (!isApiConfigured()) {
    throw new Error('VITE_API_URL belum dikonfigurasi.');
  }
  const query = new URLSearchParams({ action, ...params }).toString();
  const response = await fetch(`${url}?${query}`, { method: 'GET', redirect: 'follow' });
  const json = await response.json();
  if (!json.success) {
    throw new Error(json.message || 'Gagal memuat data.');
  }
  return json;
}
