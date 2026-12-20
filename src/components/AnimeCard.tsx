import { Heart, Star } from 'lucide-react';
import { AnimePoster } from './AnimePoster';
import {
  formatScore,
  formatYearOrSeason,
  translateType,
} from '../lib/jikan';

export interface AnimeCardItem {
  mal_id: number;
  title: string;
  image_url: string | null;
  score: number | null;
  year: number | null;
  season: string | null;
  type: string | null;
}

interface AnimeCardProps {
  item: AnimeCardItem;
  isFavorite: boolean;
  onSelect: (id: number) => void;
  onToggleFavorite: (item: AnimeCardItem) => void;
  priority?: boolean;
}

export function AnimeCard({
  item,
  isFavorite,
  onSelect,
  onToggleFavorite,
  priority = false,
}: AnimeCardProps) {
  const yearOrSeason = formatYearOrSeason(item);
  const typeLabel = translateType(item.type);
  const scoreLabel = item.score !== null ? formatScore(item.score) : null;

  return (
    <article className="group relative flex min-w-0 flex-col">
      <div className="relative overflow-hidden rounded-lg border border-white/[0.06] bg-[#111620] transition-transform duration-200 group-hover:-translate-y-0.5">
        <button
          type="button"
          onClick={() => onSelect(item.mal_id)}
          className="block w-full text-left focus-visible:outline-offset-0"
          aria-label={`Voir la fiche de ${item.title}`}
        >
          <AnimePoster
            src={item.image_url}
            alt={item.title}
            priority={priority}
            className="rounded-lg transition-transform duration-300 group-hover:scale-[1.03]"
          />
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#090C12]/80 via-[#090C12]/25 to-transparent opacity-0 transition-opacity duration-200 group-hover:opacity-100"
            aria-hidden="true"
          />
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(item);
          }}
          aria-label={
            isFavorite
              ? `Retirer ${item.title} des favoris`
              : `Ajouter ${item.title} aux favoris`
          }
          aria-pressed={isFavorite}
          className={`absolute right-1.5 top-1.5 flex h-9 w-9 items-center justify-center rounded-lg border transition-colors sm:right-2 sm:top-2 sm:h-10 sm:w-10 ${
            isFavorite
              ? 'border-[#E11D48]/60 bg-[#E11D48] text-white'
              : 'border-white/15 bg-[#090C12]/75 text-slate-200 backdrop-blur-sm hover:border-white/30 hover:bg-[#090C12]/90 hover:text-white'
          }`}
        >
          <Heart
            className={`h-4 w-4 ${isFavorite ? 'fill-current' : ''}`}
            aria-hidden="true"
          />
        </button>
      </div>

      <div className="mt-2 flex min-w-0 flex-col gap-1 px-0.5 sm:mt-2.5">
        <button
          type="button"
          onClick={() => onSelect(item.mal_id)}
          className="line-clamp-2 break-words text-left text-[13px] font-semibold leading-snug tracking-[0.01em] text-slate-100 transition-colors hover:text-white group-hover:text-white sm:text-sm"
        >
          {item.title}
        </button>

        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-400 tabular-nums sm:text-xs">
          {yearOrSeason && <span>{yearOrSeason}</span>}
          {!yearOrSeason && typeLabel && <span>{typeLabel}</span>}
          {yearOrSeason && typeLabel && (
            <>
              <span aria-hidden="true">·</span>
              <span>{typeLabel}</span>
            </>
          )}
          {scoreLabel && (
            <>
              {(yearOrSeason || typeLabel) && <span aria-hidden="true">·</span>}
              <span className="inline-flex items-center gap-1 font-mono text-slate-200">
                <Star
                  className="h-3 w-3 fill-[#F59E0B] text-[#F59E0B]"
                  aria-hidden="true"
                />
                {scoreLabel}
              </span>
            </>
          )}
        </div>
      </div>
    </article>
  );
}
