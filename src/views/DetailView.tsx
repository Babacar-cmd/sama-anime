import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ExternalLink,
  Heart,
  Play,
  Star,
} from 'lucide-react';
import { AnimePoster } from '../components/AnimePoster';
import { ErrorState } from '../components/StatusViews';
import {
  ACTIVE_DATABASE_NAME,
  ACTIVE_SOURCE_NAME,
  formatScore,
  formatYearOrSeason,
  getAnimeById,
  getAnimeRecommendations,
  getBestImageUrl,
  getSafeTrailerExternalUrl,
  getSafeYoutubeEmbedUrl,
  isAbortError,
  toFavoriteSnapshot,
  translateGenre,
  translateStatus,
  translateType,
} from '../lib/jikan';
import type {
  Anime,
  AnimeRecommendation,
  FavoriteAnime,
} from '../types/anime';

interface DetailViewProps {
  animeId: number;
  isFavorite: (malId: number) => boolean;
  onToggleFavorite: (snapshot: FavoriteAnime) => void;
  onBack: () => void;
  onSelectAnime: (id: number) => void;
  onOpenGenre: (genreId: number) => void;
  onOpenTrailer: (payload: {
    title: string;
    embedUrl: string | null;
    externalUrl: string | null;
  }) => void;
}

export function DetailView({
  animeId,
  isFavorite,
  onToggleFavorite,
  onBack,
  onSelectAnime,
  onOpenGenre,
  onOpenTrailer,
}: DetailViewProps) {
  const [anime, setAnime] = useState<Anime | null>(null);
  const [recommendations, setRecommendations] = useState<AnimeRecommendation[]>(
    []
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDetail = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      setRecommendations([]);
      try {
        const data = await getAnimeById(animeId, signal);
        if (signal?.aborted) return;
        setAnime(data);

        // Fetch recommendations non-blockingly after primary data succeeds
        getAnimeRecommendations(animeId, 6, signal)
          .then((recs) => {
            if (!signal?.aborted) setRecommendations(recs);
          })
          .catch(() => {
            // Optional section
          });
      } catch (err) {
        if (signal?.aborted || isAbortError(err)) return;
        setError(
          err instanceof Error
            ? err.message
            : 'Impossible de charger la fiche de cet animé.'
        );
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [animeId]
  );

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    const controller = new AbortController();
    void loadDetail(controller.signal);
    return () => controller.abort();
  }, [loadDetail]);

  if (loading) {
    return (
      <div
        className="mx-auto max-w-7xl px-4 pb-16 pt-6 sm:px-6 sm:pb-20 sm:pt-8 lg:px-8 2xl:max-w-[1440px]"
        role="status"
        aria-label="Chargement de la fiche"
      >
        <div className="skeleton-shimmer h-9 w-28 rounded-lg" />
        <div className="mt-6 grid gap-8 sm:mt-8 md:grid-cols-[240px_1fr] lg:grid-cols-[300px_1fr] lg:gap-12">
          <div className="skeleton-shimmer mx-auto aspect-[2/3] w-full max-w-[220px] rounded-xl sm:max-w-[280px] md:max-w-none" />
          <div className="flex flex-col gap-4">
            <div className="skeleton-shimmer h-10 w-3/4 rounded-lg" />
            <div className="skeleton-shimmer h-5 w-1/2 rounded" />
            <div className="mt-4 flex gap-3">
              <div className="skeleton-shimmer h-12 w-48 rounded-lg" />
              <div className="skeleton-shimmer h-12 w-48 rounded-lg" />
            </div>
            <div className="skeleton-shimmer mt-6 h-40 w-full rounded-xl" />
          </div>
        </div>
        <span className="sr-only">Chargement...</span>
      </div>
    );
  }

  if (error || !anime) {
    return (
      <div className="mx-auto max-w-4xl px-4 pb-20 pt-8 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onBack}
          className="mb-8 inline-flex min-h-[40px] items-center gap-2 text-sm font-medium text-slate-300 transition-colors hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Retour</span>
        </button>
        <ErrorState
          title="Fiche indisponible"
          message={error ?? 'Cet animé est introuvable.'}
          onRetry={() => void loadDetail()}
        />
      </div>
    );
  }

  const imageUrl = getBestImageUrl(anime.images);
  const embedUrl = getSafeYoutubeEmbedUrl(anime.trailer);
  const externalTrailerUrl = getSafeTrailerExternalUrl(anime.trailer);
  const hasTrailer = Boolean(embedUrl || externalTrailerUrl);
  const favorited = isFavorite(anime.mal_id);

  const metaParts: string[] = [];
  const typeLabel = translateType(anime.type);
  if (typeLabel) metaParts.push(typeLabel);
  if (anime.episodes) {
    metaParts.push(
      `${anime.episodes} épisode${anime.episodes > 1 ? 's' : ''}`
    );
  }
  const periodLabel = formatYearOrSeason(anime);
  if (periodLabel) metaParts.push(periodLabel);
  const statusLabel = translateStatus(anime.status);
  if (statusLabel) metaParts.push(statusLabel);

  const details: Array<{ label: string; value: string }> = [];
  if (anime.studios && anime.studios.length > 0) {
    details.push({
      label: anime.studios.length > 1 ? 'Studios' : 'Studio',
      value: anime.studios.map((s) => s.name).join(', '),
    });
  }
  if (anime.aired?.string) {
    details.push({ label: 'Diffusion', value: anime.aired.string });
  }
  if (anime.duration && anime.duration !== 'Unknown') {
    details.push({ label: 'Durée', value: anime.duration });
  }
  if (anime.source && anime.source !== 'Unknown') {
    details.push({ label: 'Source', value: anime.source });
  }
  if (anime.rating) {
    details.push({ label: 'Classification', value: anime.rating });
  }

  return (
    <div className="mx-auto max-w-7xl px-4 pb-16 pt-6 sm:px-6 sm:pb-20 sm:pt-8 lg:px-8 2xl:max-w-[1440px]">
      <button
        type="button"
        onClick={onBack}
        className="mb-6 inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-slate-300 transition-colors hover:text-white sm:mb-8 sm:min-h-[40px]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Retour</span>
      </button>

      {/* Main sheet layout */}
      <article className="grid gap-8 md:grid-cols-[240px_minmax(0,1fr)] lg:grid-cols-[300px_minmax(0,1fr)] lg:gap-12">
        {/* Left column: Poster + key score block */}
        <div className="flex flex-col gap-4 sm:gap-5">
          <div className="mx-auto w-full max-w-[220px] overflow-hidden rounded-xl border border-white/10 bg-[#111620] sm:max-w-[260px] md:max-w-none">
            <AnimePoster
              src={imageUrl}
              alt={anime.title}
              priority
              className="rounded-xl"
            />
          </div>

          <div className="grid grid-cols-3 divide-x divide-white/[0.08] rounded-xl border border-white/[0.08] bg-[#111620] py-3 text-center sm:py-3.5">
            <div className="px-1.5 sm:px-2">
              <div className="text-[11px] text-slate-400">Score</div>
              <div className="mt-1 inline-flex items-center justify-center gap-1 font-mono text-sm font-semibold text-white tabular-nums sm:text-base">
                <Star
                  className="h-3.5 w-3.5 shrink-0 fill-[#F59E0B] text-[#F59E0B]"
                  aria-hidden="true"
                />
                {formatScore(anime.score)}
              </div>
            </div>
            <div className="px-1.5 sm:px-2">
              <div className="text-[11px] text-slate-400">
                {ACTIVE_SOURCE_NAME === 'Jikan' ? 'Rang' : 'Favoris'}
              </div>
              <div className="mt-1 font-mono text-sm font-semibold text-white tabular-nums sm:text-base">
                {ACTIVE_SOURCE_NAME === 'Jikan'
                  ? anime.rank
                    ? `#${anime.rank}`
                    : '—'
                  : anime.favorites
                    ? anime.favorites >= 1000
                      ? `${(anime.favorites / 1000).toFixed(1).replace('.', ',')} k`
                      : anime.favorites.toLocaleString('fr-FR')
                    : '—'}
              </div>
            </div>
            <div className="px-1.5 sm:px-2">
              <div className="text-[11px] text-slate-400">
                {ACTIVE_SOURCE_NAME === 'Jikan' ? 'Popularité' : 'Membres'}
              </div>
              <div className="mt-1 font-mono text-sm font-semibold text-white tabular-nums sm:text-base">
                {anime.popularity
                  ? ACTIVE_SOURCE_NAME === 'Jikan'
                    ? `#${anime.popularity}`
                    : anime.popularity >= 1000
                      ? `${Math.round(anime.popularity / 1000)} k`
                      : anime.popularity.toLocaleString('fr-FR')
                  : '—'}
              </div>
            </div>
          </div>

          {anime.scored_by ? (
            <p className="text-center text-xs text-slate-500 tabular-nums">
              Basé sur {anime.scored_by.toLocaleString('fr-FR')} évaluations sur {ACTIVE_DATABASE_NAME}
            </p>
          ) : null}
        </div>

        {/* Right column: Titles, actions, synopsis, metadata, embedded trailer */}
        <div className="flex min-w-0 flex-col gap-6">
          <div>
            <h1 className="break-words text-[clamp(1.6rem,3.5vw,2.75rem)] font-bold leading-tight tracking-tight text-white">
              {anime.title}
            </h1>
            {(anime.title_english && anime.title_english !== anime.title) ||
            anime.title_japanese ? (
              <p className="mt-1.5 text-sm text-slate-400">
                {[
                  anime.title_english && anime.title_english !== anime.title
                    ? anime.title_english
                    : null,
                  anime.title_japanese,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            ) : null}

            {metaParts.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-300 tabular-nums">
                {metaParts.map((part, idx) => (
                  <span key={`${part}-${idx}`} className="inline-flex items-center gap-2">
                    {idx > 0 && (
                      <span className="text-slate-600" aria-hidden="true">
                        ·
                      </span>
                    )}
                    <span>{part}</span>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Primary actions */}
          <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
            <button
              type="button"
              aria-pressed={favorited}
              onClick={() => onToggleFavorite(toFavoriteSnapshot(anime))}
              className={`inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border px-5 text-sm font-semibold transition-colors sm:w-auto ${
                favorited
                  ? 'border-[#E11D48] bg-[#E11D48] text-white hover:bg-[#F43F5E]'
                  : 'border-white/20 bg-white/[0.06] text-white hover:bg-white/[0.12]'
              }`}
            >
              <Heart
                className={`h-4 w-4 shrink-0 ${favorited ? 'fill-current' : ''}`}
                aria-hidden="true"
              />
              <span>
                {favorited ? 'Dans vos favoris' : 'Ajouter aux favoris'}
              </span>
            </button>

            {hasTrailer ? (
              <button
                type="button"
                onClick={() =>
                  onOpenTrailer({
                    title: anime.title,
                    embedUrl,
                    externalUrl: externalTrailerUrl,
                  })
                }
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-white/15 bg-[#111620] px-5 text-sm font-medium text-slate-100 transition-colors hover:border-white/30 hover:bg-[#171E2B] sm:w-auto"
              >
                <Play className="h-4 w-4 shrink-0 fill-current" aria-hidden="true" />
                <span>Voir la bande-annonce</span>
              </button>
            ) : (
              <span className="inline-flex min-h-[44px] items-center px-1 text-sm text-slate-500">
                Bande-annonce non disponible
              </span>
            )}

            {anime.url && (
              <a
                href={anime.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-slate-400 transition-colors hover:text-white"
              >
                <span>{ACTIVE_DATABASE_NAME}</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            )}
          </div>

          {/* Clickable genres */}
          {anime.genres && anime.genres.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {anime.genres.map((genre) => (
                <button
                  key={genre.mal_id}
                  type="button"
                  onClick={() => onOpenGenre(genre.mal_id)}
                  className="h-8 rounded-md border border-white/10 bg-[#111620] px-3 text-xs font-medium text-slate-200 transition-colors hover:border-[#E11D48]/60 hover:bg-[#E11D48]/15 hover:text-white"
                >
                  {translateGenre(genre.name)}
                </button>
              ))}
            </div>
          )}

          {/* Synopsis */}
          <section className="border-t border-white/[0.08] pt-6">
            <h2 className="text-lg font-semibold text-white">Synopsis</h2>
            {anime.synopsis ? (
              <div className="mt-3 max-w-[72ch] space-y-3 text-[15px] leading-relaxed text-slate-300">
                {anime.synopsis
                  .split(/\n+/)
                  .map((p) => p.trim())
                  .filter(Boolean)
                  .map((paragraph, i) => (
                    <p key={i}>{paragraph}</p>
                  ))}
                <p className="text-xs text-slate-500">
                  Synopsis fourni en version originale par l’API {ACTIVE_SOURCE_NAME}.
                </p>
              </div>
            ) : (
              <p className="mt-3 text-sm text-slate-400">
                Aucun synopsis n’est disponible pour cet animé.
              </p>
            )}
          </section>

          {/* Details list */}
          {details.length > 0 && (
            <section className="border-t border-white/[0.08] pt-6">
              <h2 className="text-lg font-semibold text-white">Informations</h2>
              <dl className="mt-4 grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2">
                {details.map((row) => (
                  <div
                    key={row.label}
                    className="border-b border-white/[0.06] pb-3"
                  >
                    <dt className="text-xs text-slate-400">{row.label}</dt>
                    <dd className="mt-1 text-sm font-medium text-slate-100">
                      {row.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
        </div>
      </article>

      {/* Recommendations */}
      {recommendations.length > 0 && (
        <section
          className="mt-16 border-t border-white/[0.08] pt-10"
          aria-labelledby="recommendations-heading"
        >
          <h2
            id="recommendations-heading"
            className="mb-6 text-xl font-semibold tracking-tight text-white"
          >
            À découvrir aussi
          </h2>
          <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 sm:gap-x-4 md:grid-cols-4 lg:grid-cols-6">
            {recommendations.map((rec) => {
              const recImage = getBestImageUrl(rec.entry.images);
              return (
                <button
                  key={rec.entry.mal_id}
                  type="button"
                  onClick={() => onSelectAnime(rec.entry.mal_id)}
                  className="group flex flex-col text-left"
                >
                  <div className="overflow-hidden rounded-lg border border-white/[0.06] bg-[#111620] transition-transform duration-200 group-hover:-translate-y-0.5">
                    <AnimePoster
                      src={recImage}
                      alt={rec.entry.title}
                      className="rounded-lg transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </div>
                  <span className="mt-2 line-clamp-2 text-sm font-medium text-slate-200 transition-colors group-hover:text-white">
                    {rec.entry.title}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
