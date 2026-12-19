import React from 'react';
import { Package } from 'lucide-react';

/**
 * Gambar barang dengan lazy loading & placeholder elegan jika belum ada foto atau gagal muat.
 */
export function ItemPhoto({ src, alt = 'Foto Barang', className = 'w-12 h-12 rounded-xl' }) {
  const [failed, setFailed] = React.useState(false);

  React.useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className={`${className} bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-center text-slate-400 shrink-0`}
        aria-label={alt}
      >
        <Package className="w-1/2 h-1/2 max-w-[28px] max-h-[28px]" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${className} object-cover border border-slate-200/80 dark:border-slate-700/80 bg-slate-100 dark:bg-slate-800 shrink-0`}
    />
  );
}
