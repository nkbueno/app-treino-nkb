import { useState } from 'react';
import { RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react';

interface ImageZoomModalProps {
  src: string;
  title: string;
  subtitle?: string;
  onClose: () => void;
}

export function ImageZoomModal({ src, title, subtitle, onClose }: ImageZoomModalProps) {
  const [scale, setScale] = useState(1);

  const zoomIn = () => setScale((s) => Math.min(3, Number((s + 0.5).toFixed(1))));
  const zoomOut = () => setScale((s) => Math.max(1, Number((s - 0.5).toFixed(1))));

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-slate-950/95 text-white backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold">{title}</h3>
          {subtitle && <p className="truncate text-xs text-slate-300">{subtitle}</p>}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 text-white active:scale-95"
          aria-label="Fechar imagem"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="flex-1 overflow-auto p-4">
        <div className="flex min-h-full items-center justify-center">
          <div className="rounded-2xl bg-white p-2 shadow-2xl">
            <img
              src={src}
              alt={title}
              style={{ width: `${scale * 100}%`, maxWidth: scale === 1 ? '100%' : 'none' }}
              className="mx-auto block rounded-xl object-contain transition-[width] duration-200"
              onClick={() => setScale((s) => (s === 1 ? 2 : 1))}
            />
          </div>
        </div>
      </div>

      <div className="safe-bottom flex items-center justify-center gap-3 border-t border-white/10 bg-slate-900/80 px-4 py-3">
        <button
          type="button"
          onClick={zoomOut}
          disabled={scale <= 1}
          className="flex h-11 items-center gap-1.5 rounded-xl bg-white/10 px-4 text-sm font-medium disabled:opacity-40"
        >
          <ZoomOut className="h-4 w-4" />
          Menos
        </button>
        <span className="tabular-nums min-w-12 text-center text-sm font-semibold text-sky-300">
          {Math.round(scale * 100)}%
        </span>
        <button
          type="button"
          onClick={zoomIn}
          disabled={scale >= 3}
          className="flex h-11 items-center gap-1.5 rounded-xl bg-white/10 px-4 text-sm font-medium disabled:opacity-40"
        >
          <ZoomIn className="h-4 w-4" />
          Mais
        </button>
        {scale > 1 && (
          <button
            type="button"
            onClick={() => setScale(1)}
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10"
            aria-label="Resetar zoom"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
