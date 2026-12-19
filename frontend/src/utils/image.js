/**
 * utils/image.js — Kompresi & Resize Gambar Sisi Klien sebelum Upload ke Google Drive
 * Target: maks dimensi 1280px, kualitas 0.8, maksimal ukuran 2 MB.
 */

const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
const MAX_DIMENSION = 1280;
const MAX_OUTPUT_BYTES = 2 * 1024 * 1024; // 2 MB

export async function compressImageFile(file) {
  if (!file) throw new Error('Tidak ada file dipilih.');
  if (!ALLOWED_TYPES.includes(file.type.toLowerCase())) {
    throw new Error('Format file tidak didukung. Gunakan gambar JPG, PNG, atau WEBP.');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Ukuran file asli terlalu besar (maksimal 15 MB sebelum kompresi).');
  }

  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('File bukan gambar yang valid.'));
    el.src = dataUrl;
  });

  let { width, height } = img;
  if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
    const ratio = Math.min(MAX_DIMENSION / width, MAX_DIMENSION / height);
    width = Math.round(width * ratio);
    height = Math.round(height * ratio);
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, width, height);

  // Pertahankan PNG hanya jika gambar PNG asli (misal logo transparan); selain itu kompres ke JPEG 0.8
  const outputMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
  let quality = 0.8;
  let resultDataUrl = canvas.toDataURL(outputMime, quality);

  // Turunkan kualitas bertahap bila masih melebihi 2 MB
  const estimateBytes = (uri) => Math.ceil(((uri.split(',')[1] || '').length * 3) / 4);
  if (estimateBytes(resultDataUrl) > MAX_OUTPUT_BYTES) {
    let q = 0.72;
    while (q >= 0.45 && estimateBytes(resultDataUrl) > MAX_OUTPUT_BYTES) {
      resultDataUrl = canvas.toDataURL('image/jpeg', q);
      q -= 0.1;
    }
  }

  const finalBytes = estimateBytes(resultDataUrl);
  if (finalBytes > MAX_OUTPUT_BYTES) {
    throw new Error('Ukuran gambar setelah kompresi masih melebihi 2 MB. Pilih gambar dengan resolusi lebih kecil.');
  }

  const actualMime = resultDataUrl.startsWith('data:image/png') ? 'image/png' : 'image/jpeg';
  return {
    base64: resultDataUrl,
    mime: actualMime,
    sizeKB: Math.round(finalBytes / 1024),
    width,
    height
  };
}
