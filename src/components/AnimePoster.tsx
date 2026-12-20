import { useState } from 'react';
import { Film } from 'lucide-react';

interface AnimePosterProps {
  src: string | null;
  alt: string;
  className?: string;
  priority?: boolean;
}

export function AnimePoster({
  src,
  alt,
  className = '',
  priority = false,
}: AnimePosterProps) {
  const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>(
    src ? 'loading' : 'error'
  );

  return (
    <div
      className={`relative aspect-[2/3] w-full overflow-hidden rounded-lg bg-[#111620] ${className}`}
    >
      {src && status === 'loading' && (
        <div
          className="skeleton-shimmer absolute inset-0"
          aria-hidden="true"
        />
      )}

      {src && status !== 'error' ? (
        <img
          src={src}
          alt={alt}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={() => setStatus('loaded')}
          onError={() => setStatus('error')}
          className={`h-full w-full object-cover transition-opacity duration-200 ${
            status === 'loaded' ? 'opacity-100' : 'opacity-0'
          }`}
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-gradient-to-br from-[#151C28] via-[#111620] to-[#0C1018] p-4 text-center">
          <Film className="h-8 w-8 text-slate-600" aria-hidden="true" />
          <span className="line-clamp-3 font-medium text-xs leading-snug text-slate-400">
            {alt}
          </span>
          <span className="text-[11px] text-slate-500">Affiche indisponible</span>
        </div>
      )}
    </div>
  );
}
