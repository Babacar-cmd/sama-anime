import { useEffect } from 'react';
import { ExternalLink, X } from 'lucide-react';

interface TrailerModalProps {
  title: string;
  embedUrl: string | null;
  externalUrl: string | null;
  onClose: () => void;
}

export function TrailerModal({
  title,
  embedUrl,
  externalUrl,
  onClose,
}: TrailerModalProps) {
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#090C12]/85 p-3 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="trailer-modal-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90dvh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-white/10 bg-[#111620]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] px-3.5 py-3 sm:gap-4 sm:px-5 sm:py-3.5">
          <h2
            id="trailer-modal-title"
            className="min-w-0 truncate text-sm font-semibold text-white sm:text-base"
          >
            Bande-annonce — {title}
          </h2>
          <div className="flex shrink-0 items-center gap-2">
            {externalUrl && (
              <a
                href={externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Ouvrir la bande-annonce sur YouTube"
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-white/10 px-2.5 text-xs font-medium text-slate-200 transition-colors hover:bg-white/5 hover:text-white sm:h-9 sm:px-3"
              >
                <span className="hidden min-[420px]:inline">YouTube</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer la bande-annonce"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 text-slate-200 transition-colors hover:bg-white/10 hover:text-white sm:h-9 sm:w-9"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="relative aspect-video w-full bg-black">
          {embedUrl ? (
            <iframe
              src={embedUrl}
              title={`Bande-annonce de ${title}`}
              className="h-full w-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
              <p className="text-sm text-slate-300">
                La lecture intégrée n’est pas disponible pour cette bande-annonce.
              </p>
              {externalUrl && (
                <a
                  href={externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#E11D48] px-5 text-sm font-medium text-white transition-colors hover:bg-[#F43F5E]"
                >
                  <span>Regarder sur YouTube</span>
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
