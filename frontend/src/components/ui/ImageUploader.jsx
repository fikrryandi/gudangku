import React, { useRef, useState } from 'react';
import { Camera, Upload, Trash2, Loader2, Image as ImageIcon } from 'lucide-react';
import { compressImageFile } from '../../utils/image';
import { useToast } from '../../context/ToastContext';

/**
 * Komponen Upload Gambar dengan:
 * - Drag & Drop
 * - Ambil foto langsung dari kamera HP (capture="environment")
 * - Kompresi otomatis sisi klien (maks 1280px, kualitas 0.8, <= 2MB)
 * - Preview sebelum upload
 */
export function ImageUploader({
  label = 'Upload Gambar',
  currentUrl = '',
  value,
  onChange,
  helperText = 'Format JPG, PNG, WEBP. Otomatis dikompres maks 1280px (≤ 2 MB).'
}) {
  const toast = useToast();
  const fileRef = useRef(null);
  const cameraRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [processing, setProcessing] = useState(false);

  const previewSrc = value?.base64 || currentUrl || '';

  const processFile = async (file) => {
    if (!file) return;
    setProcessing(true);
    try {
      const compressed = await compressImageFile(file);
      onChange?.(compressed);
      toast.success(`Gambar siap diupload (${compressed.sizeKB} KB, ${compressed.width}×${compressed.height}px).`);
    } catch (err) {
      toast.error(err.message || 'Gagal memproses gambar.');
    } finally {
      setProcessing(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) processFile(file);
  };

  return (
    <div>
      {label && <label className="label">{label}</label>}
      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`relative rounded-2xl border-2 border-dashed p-4 transition ${
          dragging
            ? 'border-brand-500 bg-brand-50/70 dark:bg-brand-950/30'
            : 'border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-950/50'
        }`}
      >
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => {
            processFile(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            processFile(e.target.files?.[0]);
            e.target.value = '';
          }}
        />

        {processing ? (
          <div className="py-8 flex flex-col items-center justify-center gap-2 text-slate-500">
            <Loader2 className="w-7 h-7 animate-spin text-brand-600" />
            <span className="text-xs font-medium">Mengompres gambar...</span>
          </div>
        ) : previewSrc ? (
          <div className="flex flex-col sm:flex-row items-center gap-4">
            <img
              src={previewSrc}
              alt="Preview"
              className="w-28 h-28 object-cover rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shrink-0"
            />
            <div className="flex-1 text-center sm:text-left">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                {value ? `Siap upload (${value.sizeKB} KB)` : 'Gambar tersimpan'}
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">{helperText}</p>
              <div className="flex flex-wrap justify-center sm:justify-start gap-2 mt-3">
                <button type="button" onClick={() => fileRef.current?.click()} className="btn-secondary btn-sm">
                  <Upload className="w-3.5 h-3.5" /> Ganti File
                </button>
                <button type="button" onClick={() => cameraRef.current?.click()} className="btn-secondary btn-sm">
                  <Camera className="w-3.5 h-3.5" /> Kamera
                </button>
                {value && (
                  <button
                    type="button"
                    onClick={() => onChange?.(null)}
                    className="btn-ghost btn-sm text-rose-600 hover:text-rose-700"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Batal
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="py-4 flex flex-col items-center text-center">
            <div className="w-11 h-11 rounded-2xl bg-brand-50 dark:bg-brand-950/60 text-brand-600 dark:text-brand-400 flex items-center justify-center mb-2.5">
              <ImageIcon className="w-5 h-5" />
            </div>
            <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
              Tarik & lepas gambar di sini, atau pilih tombol di bawah
            </p>
            <p className="text-xs text-slate-400 mt-1">{helperText}</p>
            <div className="flex flex-wrap justify-center gap-2 mt-3.5">
              <button type="button" onClick={() => fileRef.current?.click()} className="btn-secondary btn-sm">
                <Upload className="w-3.5 h-3.5" /> Pilih Galeri / File
              </button>
              <button type="button" onClick={() => cameraRef.current?.click()} className="btn-primary btn-sm">
                <Camera className="w-3.5 h-3.5" /> Ambil Foto Kamera
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
