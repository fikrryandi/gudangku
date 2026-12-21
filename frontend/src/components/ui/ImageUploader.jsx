import React, { useRef, useState } from 'react';
import { Camera, Upload, Trash2, Loader2, Image as ImageIcon } from 'lucide-react';
import { compressImageFile } from '../../utils/image';
import { useToast } from '../../context/ToastContext';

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
        className={`relative rounded-xl border-2 border-dashed p-4 transition ${
          dragging
            ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)]'
            : 'border-[var(--color-border-strong)] bg-[var(--color-surface-subtle)]'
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
          <div className="py-8 flex flex-col items-center justify-center gap-2 text-[var(--color-text-secondary)]">
            <Loader2 className="w-7 h-7 animate-spin text-[var(--color-primary)]" />
            <span className="text-xs font-medium">Mengompres gambar...</span>
          </div>
        ) : previewSrc ? (
          <div className="flex flex-col sm:flex-row items-center gap-4">
            <img
              src={previewSrc}
              alt="Preview"
              className="w-28 h-28 object-cover rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] shrink-0"
            />
            <div className="flex-1 text-center sm:text-left">
              <p className="text-xs font-semibold text-[var(--color-text)]">
                {value ? `Siap upload (${value.sizeKB} KB)` : 'Gambar tersimpan'}
              </p>
              <p className="text-[11px] text-[var(--color-text-secondary)] mt-0.5">{helperText}</p>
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
                    className="btn-ghost btn-sm text-[var(--color-danger)]"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Batal
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="py-4 flex flex-col items-center text-center">
            <div className="w-11 h-11 rounded-xl bg-[var(--color-primary-soft)] text-[var(--color-primary)] flex items-center justify-center mb-2.5">
              <ImageIcon className="w-5 h-5" />
            </div>
            <p className="text-sm font-medium text-[var(--color-text)]">
              Tarik & lepas gambar di sini, atau pilih tombol di bawah
            </p>
            <p className="text-xs text-[var(--color-text-secondary)] mt-1">{helperText}</p>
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
