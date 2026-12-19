/**
 * utils/sound.js — Suara Notifikasi Real-Time (Web Audio API + Web Speech API Bahasa Indonesia)
 * - Permintaan Baru: Chime singkat + suara ucapan "Permintaan Masuk"
 * - Stok Menipis: Nada peringatan lembut
 */

let audioCtx = null;
let cachedVoices = [];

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

function loadVoices() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  cachedVoices = window.speechSynthesis.getVoices() || [];
  return cachedVoices;
}

/**
 * Membuka izin AudioContext & memuat daftar suara SpeechSynthesis saat interaksi pertama.
 */
export function initAudioUnlock() {
  if (typeof window === 'undefined') return;

  if ('speechSynthesis' in window) {
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
  }

  const unlock = () => {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    loadVoices();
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
 * Mengucapkan teks Bahasa Indonesia secara jernih menggunakan Web Speech API.
 */
export function speakIndonesian(text) {
  try {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const synth = window.speechSynthesis;
    synth.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'id-ID';
    utterance.rate = 0.96;
    utterance.pitch = 1.05;
    utterance.volume = 1.0;

    const voices = cachedVoices.length > 0 ? cachedVoices : loadVoices();
    const idVoice =
      voices.find((v) => v.lang && v.lang.toLowerCase() === 'id-id') ||
      voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('id'));
    if (idVoice) {
      utterance.voice = idVoice;
    }

    synth.speak(utterance);
  } catch {
    // Abaikan jika browser tidak mendukung SpeechSynthesis
  }
}

/**
 * Suara notifikasi Permintaan Barang Baru:
 * Bunyi ding lembut diikuti ucapan suara "Permintaan Masuk".
 */
export function playNewRequestSound() {
  try {
    playTone(587.33, 0.0, 0.16, 'triangle', 0.18);
    playTone(880.0, 0.12, 0.24, 'sine', 0.2);
    setTimeout(() => {
      speakIndonesian('Permintaan Masuk');
    }, 260);
  } catch {
    // Abaikan jika audio diblokir browser
  }
}

/**
 * Suara peringatan Stok Menipis / Habis (nada peringatan lembut).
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
 * Suara lembut saat pembaruan status atau aktivasi suara.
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
    // Abaikan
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
