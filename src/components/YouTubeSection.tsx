import { useEffect, useState } from 'react';
import {
  Check,
  ExternalLink,
  Image as ImageIcon,
  Link2,
  Maximize2,
  Play,
  Search,
  Video,
  WifiOff,
  X,
} from 'lucide-react';
import { resolveAssetUrl } from '../data/defaultPlan';
import {
  extractYouTubeId,
  getYouTubeEmbedUrl,
  getYouTubeSearchUrl,
  getYouTubeWatchUrl,
} from '../utils/youtube';

interface YouTubeSectionProps {
  title: string;
  image?: string;
  videoId?: string;
  searchQuery: string;
  isPlanB?: boolean;
  onSaveVideoOverride?: (videoId: string) => void;
  onOpenZoom?: (src: string, title: string) => void;
}

export function YouTubeSection({
  title,
  image,
  videoId,
  searchQuery,
  isPlanB = false,
  onSaveVideoOverride,
  onOpenZoom,
}: YouTubeSectionProps) {
  const [mode, setMode] = useState<'image' | 'video'>(image && !isPlanB ? 'image' : 'video');
  const [playerActivated, setPlayerActivated] = useState(false);
  const [editingLink, setEditingLink] = useState(false);
  const [linkInput, setLinkInput] = useState('');
  const [linkError, setLinkError] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const imageUrl = resolveAssetUrl(image);

  useEffect(() => {
    setMode(imageUrl && !isPlanB ? 'image' : 'video');
    setPlayerActivated(false);
    setEditingLink(false);
    setLinkError(null);
  }, [title, imageUrl, isPlanB]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const handleSaveLink = () => {
    const extracted = extractYouTubeId(linkInput);
    if (!extracted) {
      setLinkError('Cole um link válido do YouTube (watch, shorts ou youtu.be).');
      return;
    }
    onSaveVideoOverride?.(extracted);
    setLinkInput('');
    setLinkError(null);
    setEditingLink(false);
    setPlayerActivated(true);
  };

  return (
    <div className="space-y-2">
      {/* Mode switcher */}
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
          {imageUrl && (
            <button
              type="button"
              onClick={() => setMode('image')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                mode === 'image'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <ImageIcon className="h-3.5 w-3.5" />
              {isPlanB ? 'Ref. Principal' : 'Ilustração'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setMode('video')}
            className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              mode === 'video'
                ? 'bg-white text-red-600 shadow-xs dark:bg-slate-700 dark:text-red-400'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Video className="h-3.5 w-3.5 shrink-0" />
            Vídeo
          </button>
        </div>

        {mode === 'image' && imageUrl && onOpenZoom && (
          <button
            type="button"
            onClick={() => onOpenZoom(imageUrl, title)}
            className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-sky-700 active:bg-sky-50 dark:text-sky-300 dark:active:bg-slate-800"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            Ampliar
          </button>
        )}
      </div>

      {/* Content area */}
      {mode === 'image' && imageUrl ? (
        <button
          type="button"
          onClick={() => onOpenZoom?.(imageUrl, title)}
          className="group relative block w-full overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-700"
        >
          <img
            src={imageUrl}
            alt={title}
            loading="lazy"
            className="mx-auto max-h-60 w-full object-contain p-1.5"
          />
          <span className="absolute right-2.5 bottom-2.5 flex items-center gap-1 rounded-full bg-slate-900/70 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-xs">
            <Maximize2 className="h-3 w-3" />
            Toque p/ zoom
          </span>
        </button>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-900 text-white dark:border-slate-700">
          {!isOnline ? (
            <div className="flex flex-col items-center justify-center gap-2 px-4 py-8 text-center">
              <WifiOff className="h-7 w-7 text-amber-400" />
              <p className="text-sm font-semibold">Sem internet no momento</p>
              <p className="max-w-xs text-xs text-slate-300">
                Use a ilustração local e o passo a passo abaixo — o resto do app continua 100% offline.
              </p>
            </div>
          ) : videoId && playerActivated ? (
            <div className="aspect-video w-full bg-black">
              <iframe
                src={`${getYouTubeEmbedUrl(videoId)}&autoplay=1`}
                title={`Execução: ${title}`}
                className="h-full w-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          ) : videoId ? (
            <button
              type="button"
              onClick={() => setPlayerActivated(true)}
              className="relative flex aspect-video w-full flex-col items-center justify-center gap-3 overflow-hidden bg-slate-900 p-4 text-center"
            >
              <img
                src={`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`}
                alt={title}
                className="absolute inset-0 h-full w-full object-cover opacity-50"
              />
              <div className="relative z-10 flex h-14 w-14 items-center justify-center rounded-full bg-red-600 shadow-lg shadow-red-950/50 transition active:scale-95">
                <Play className="ml-0.5 h-7 w-7 fill-white text-white" />
              </div>
              <div className="relative z-10 rounded-full bg-black/65 px-3 py-1 text-xs font-medium text-white backdrop-blur-xs">
                Tocar vídeo aqui (não pausa sua música antes do play)
              </div>
            </button>
          ) : (
            <div className="relative flex flex-col items-center justify-center gap-3 px-4 py-6 text-center">
              {imageUrl && (
                <img
                  src={imageUrl}
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-15 blur-xs"
                />
              )}
              <div className="relative z-10 flex flex-col items-center gap-2.5">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-600/95 shadow-lg">
                  <Play className="ml-0.5 h-6 w-6 fill-white text-white" />
                </div>
                <div>
                  <p className="text-sm font-semibold">Ver execução em vídeo</p>
                  <p className="mt-0.5 text-xs text-slate-300">
                    Abre tutoriais curtos direto no app do YouTube
                  </p>
                </div>
                <a
                  href={getYouTubeSearchUrl(searchQuery)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md active:scale-95"
                >
                  <Search className="h-4 w-4" />
                  Abrir execução no YouTube
                  <ExternalLink className="h-3.5 w-3.5 opacity-80" />
                </a>
              </div>
            </div>
          )}

          {/* Footer actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-slate-950/70 px-3 py-2 text-xs">
            <div className="flex items-center gap-3">
              {videoId && (
                <a
                  href={getYouTubeWatchUrl(videoId)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-slate-300 hover:text-white"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Abrir app YouTube
                </a>
              )}
              <a
                href={getYouTubeSearchUrl(searchQuery)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-slate-300 hover:text-white"
              >
                <Search className="h-3.5 w-3.5" />
                Outros vídeos
              </a>
            </div>
            {onSaveVideoOverride && (
              <button
                type="button"
                onClick={() => {
                  setEditingLink((v) => !v);
                  setLinkError(null);
                }}
                className="inline-flex items-center gap-1 font-medium text-sky-300 hover:text-sky-200"
              >
                <Link2 className="h-3.5 w-3.5" />
                {videoId ? 'Trocar vídeo' : 'Fixar link aqui'}
              </button>
            )}
          </div>

          {editingLink && onSaveVideoOverride && (
            <div className="border-t border-white/10 bg-slate-900 p-3">
              <label className="mb-1.5 block text-[11px] font-medium text-slate-300">
                Cole o link do YouTube para embutir direto neste exercício:
              </label>
              <div className="flex gap-2">
                <input
                  type="url"
                  value={linkInput}
                  onChange={(e) => {
                    setLinkInput(e.target.value);
                    setLinkError(null);
                  }}
                  placeholder="https://youtu.be/... ou shorts/..."
                  className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleSaveLink}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-600 text-white active:scale-95"
                  aria-label="Salvar link do vídeo"
                >
                  <Check className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setEditingLink(false)}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-800 text-slate-300"
                  aria-label="Cancelar"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {linkError && <p className="mt-1.5 text-[11px] text-amber-400">{linkError}</p>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
