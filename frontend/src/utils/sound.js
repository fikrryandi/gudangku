/**
 * utils/sound.js — Sintesis Suara Notifikasi Real-Time menggunakan Web Audio API
 * Tidak memerlukan file MP3 eksternal, ringan, jernih, dan langsung bekerja di desktop & HP.
 */

let audioCtx = null;

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

/**
 * Membuka izin AudioContext pada interaksi klik/sentuh pertama pengguna (aturan autoplay browser).
 */
export function initAudioUnlock() {
  if (typeof window === 'undefined') return;
  const unlock = () => {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
  };
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock, { passive: true });
}

function playTone(freq, startOffset, duration, type = 'sine', volume = 0.16) {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration + 0.02);
}

/**
 * Suara notifikasi Permintaan Barang Baru (chime 3 nada ceria naik: C5 -> E5 -> G5).
 */
export function playNewRequestSound() {
  try {
    playTone(523.25, 0.0, 0.22, 'triangle', 0.2);
    playTone(659.25, 0.14, 0.24, 'triangle', 0.2);
    playTone(783.99, 0.28, 0.42, 'sine', 0.22);
  } catch {
    // Abaikan jika audio diblokir browser
  }
}

/**
 * Suara peringatan Stok Menipis / Habis (2 nada lembut peringatan: A4 -> F4 -> A4).
 */
export function playLowStockSound() {
  try {
    playTone(440.0, 0.0, 0.2, 'sine', 0.18);
    playTone(349.23, 0.18, 0.25, 'sine', 0.18);
    playTone(440.0, 0.4, 0.3, 'triangle', 0.16);
  } catch {
    // Abaikan
  }
}

/**
 * Suara lembut saat pembaruan status atau uji suara aktif.
 */
export function playSoftPing() {
  try {
    playTone(587.33, 0.0, 0.16, 'sine', 0.14);
    playTone(880.0, 0.12, 0.24, 'sine', 0.14);
  } catch {
    // Abaikan
  }
}

/**
 * Menampilkan Browser Desktop/Mobile Notification (jika pengguna memberi izin).
 */
export function showBrowserNotification(title, body) {
  try {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission === 'granted') {
      new Notification(title, {
        body,
        icon: '/icon.svg',
        badge: '/icon.svg'
      });
    }
  } catch {
    // Abaikan jika tidak didukung
  }
}

export async function requestBrowserNotificationPermission() {
  try {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    if (Notification.permission === 'granted') return 'granted';
    if (Notification.permission === 'denied') return 'denied';
    return await Notification.requestPermission();
  } catch {
    return 'denied';
  }
}
