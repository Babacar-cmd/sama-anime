import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ArrowRight, Heart, Play, Search, Star } from 'lucide-react';
import { AnimeCard, type AnimeCardItem } from '../components/AnimeCard';
import { AnimePoster } from '../components/AnimePoster';
import { ErrorState, PosterGridSkeleton } from '../components/StatusViews';
import {
  ACTIVE_DATABASE_NAME,
  ACTIVE_SOURCE_NAME,
  formatScore,
  formatYearOrSeason,
  getAnimeGenres,
  getBestImageUrl,
  getPopularAnime,
  getSafeTrailerExternalUrl,
  getSafeYoutubeEmbedUrl,
  getTrendingAnime,
  isAbortError,
  toFavoriteSnapshot,
  translateGenre,
  translateStatus,
  translateType,
} from '../lib/jikan';
import type { Anime, FavoriteAnime, Genre } from '../types/anime';

interface HomeViewProps {
  isFavorite: (malId: number) => boolean;
  onToggleFavorite: (snapshot: FavoriteAnime) => void;
  onSelectAnime: (id: number) => void;
  onSearchSubmit: (query: string) => void;
  onOpenGenre: (genreId: number) => void;
  onOpenCatalog: (orderBy: 'score' | 'popularity') => void;
  onOpenTrailer: (payload: {
    title: string;
    embedUrl: string | null;
    externalUrl: string | null;
  }) => void;
}

export function HomeView({
  isFavorite,
  onToggleFavorite,
  onSelectAnime,
  onSearchSubmit,
  onOpenGenre,
  onOpenCatalog,
  onOpenTrailer,
}: HomeViewProps) {
  const [searchInput, setSearchInput] = useState('');
  const [trending, setTrending] = useState<Anime[]>([]);
  const [popular, setPopular] = useState<Anime[]>([]);
  const [genres, setGenres] = useState<Genre[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadHomeData = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const [trendingData, popularData, genresData] = await Promise.all([
        getTrendingAnime(12, signal),
        getPopularAnime(12, signal),
        getAnimeGenres(signal),
      ]);
      if (signal?.aborted) return;
      setTrending(trendingData);
      setPopular(popularData);
      setGenres(genresData.slice(0, 10));
    } catch (err) {
      if (signal?.aborted || isAbortError(err)) return;
      setError(
        err instanceof Error
          ? err.message
          : 'Une erreur est survenue lors du chargement des tendances.'
      );
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadHomeData(controller.signal);
    return () => controller.abort();
  }, [loadHomeData]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSearchSubmit(searchInput.trim());
  };

  const spotlight = trending[0] ?? popular[0] ?? null;
  const spotlightImage = spotlight ? getBestImageUrl(spotlight.images) : null;
  const spotlightEmbed = spotlight ? getSafeYoutubeEmbedUrl(spotlight.trailer) : null;
  const spotlightExternal = spotlight
    ? getSafeTrailerExternalUrl(spotlight.trailer)
    : null;
  const hasSpotlightTrailer = Boolean(spotlightEmbed || spotlightExternal);

  const mapToCardItem = (anime: Anime): AnimeCardItem => ({
    mal_id: anime.mal_id,
    title: anime.title,
    image_url: getBestImageUrl(anime.images),
    score: anime.score ?? null,
    year: anime.year ?? null,
    season: anime.season ?? null,
    type: anime.type ?? null,
  });

  const handleCardToggle = (item: AnimeCardItem) => {
    const source =
      trending.find((a) => a.mal_id === item.mal_id) ??
      popular.find((a) => a.mal_id === item.mal_id);
    if (source) {
      onToggleFavorite(toFavoriteSnapshot(source));
      return;
    }
    onToggleFavorite({
      mal_id: item.mal_id,
      title: item.title,
      title_english: null,
      image_url: item.image_url,
      score: item.score,
      year: item.year,
      season: item.season,
      type: item.type,
      episodes: null,
      status: null,
      genres: [],
      addedAt: Date.now(),
    });
  };

  return (
    <div className="mx-auto max-w-7xl px-4 pb-16 pt-5 sm:px-6 sm:pb-20 sm:pt-8 lg:px-8 lg:pt-12 2xl:max-w-[1440px]">
      {/* Hero: Search-first editorial spotlight */}
      <section
        aria-label="Recherche et animé à la une"
        className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111620]"
      >
        {spotlightImage && (
          <div
            className="pointer-events-none absolute inset-0 overflow-hidden"
            aria-hidden="true"
          >
            <img
              src={spotlightImage}
              alt=""
              referrerPolicy="no-referrer"
              className="h-full w-full scale-110 object-cover opacity-15 blur-2xl"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#090C12]/95 via-[#090C12]/85 to-[#090C12]/60" />
          </div>
        )}

        <div className="relative grid gap-6 p-4 sm:gap-8 sm:p-8 lg:grid-cols-[minmax(0,1fr)_220px] lg:items-center lg:gap-12 lg:p-12 xl:grid-cols-[minmax(0,1fr)_250px]">
          <div className="flex min-w-0 flex-col gap-5 sm:gap-6">
            <div className="max-w-2xl">
              <h1 className="text-[clamp(1.65rem,4.2vw,3.25rem)] font-bold leading-[1.08] tracking-tight text-white">
                Explorez les animés qui marquent la saison.
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-slate-300 sm:text-base">
                Recherchez une série, filtrez par genre, consultez les scores et bandes-annonces depuis {ACTIVE_SOURCE_NAME}, et gardez vos favoris à portée de main.
              </p>
            </div>

            {/* Primary search form */}
            <form
              onSubmit={handleSubmit}
              role="search"
              aria-label="Rechercher un animé"
              className="flex w-full max-w-xl flex-col gap-2.5 sm:flex-row"
            >
              <label htmlFor="home-search-input" className="sr-only">
                Titre d’un animé
              </label>
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="home-search-input"
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Rechercher un titre (ex. Frieren, One Piece, Attack on Titan)..."
                  className="h-12 w-full rounded-lg border border-white/15 bg-[#090C12]/90 pl-10 pr-4 text-sm text-white placeholder:text-slate-500 transition-colors focus:border-[#E11D48] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="inline-flex h-12 shrink-0 items-center justify-center rounded-lg bg-[#E11D48] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#F43F5E]"
              >
                Rechercher
              </button>
            </form>

            {/* Quick genre access */}
            {genres.length > 0 && (
              <div className="no-scrollbar -mx-1 flex flex-nowrap items-center gap-2 overflow-x-auto px-1 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
                <span className="mr-1 shrink-0 text-xs font-medium text-slate-400">
                  Genres :
                </span>
                {genres.slice(0, 7).map((genre) => (
                  <button
                    key={genre.mal_id}
                    type="button"
                    onClick={() => onOpenGenre(genre.mal_id)}
                    className="h-9 shrink-0 whitespace-nowrap rounded-md border border-white/10 bg-[#090C12]/60 px-3 text-xs font-medium text-slate-200 transition-colors hover:border-[#E11D48]/60 hover:bg-[#E11D48]/15 hover:text-white sm:h-8"
                  >
                    {translateGenre(genre.name)}
                  </button>
                ))}
              </div>
            )}

            {/* Spotlight quick info */}
            {spotlight && (
              <div className="flex flex-col gap-3 border-t border-white/[0.08] pt-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400 tabular-nums">
                    <span className="font-medium text-slate-200">
                      Tendance n° 1
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{translateType(spotlight.type) ?? 'Série'}</span>
                    {formatYearOrSeason(spotlight) && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{formatYearOrSeason(spotlight)}</span>
                      </>
                    )}
                    {translateStatus(spotlight.status) && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{translateStatus(spotlight.status)}</span>
                      </>
                    )}
                    {spotlight.score !== null && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 font-mono text-slate-100">
                          <Star
                            className="h-3 w-3 fill-[#F59E0B] text-[#F59E0B]"
                            aria-hidden="true"
                          />
                          {formatScore(spotlight.score)}
                        </span>
                      </>
                    )}
                  </div>
                  <p className="mt-1 truncate text-base font-semibold text-white">
                    {spotlight.title}
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectAnime(spotlight.mal_id)}
                    className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-white/15 bg-white/[0.06] px-4 text-xs font-medium text-white transition-colors hover:bg-white/[0.12] sm:flex-none"
                  >
                    <span>Voir la fiche</span>
                  </button>
                  {hasSpotlightTrailer && (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenTrailer({
                          title: spotlight.title,
                          embedUrl: spotlightEmbed,
                          externalUrl: spotlightExternal,
                        })
                      }
                      className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-white/15 bg-[#090C12]/70 px-3.5 text-xs font-medium text-slate-200 transition-colors hover:border-white/30 hover:text-white"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                      <span>Bande-annonce</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(toFavoriteSnapshot(spotlight))}
                    aria-pressed={isFavorite(spotlight.mal_id)}
                    aria-label={
                      isFavorite(spotlight.mal_id)
                        ? `Retirer ${spotlight.title} des favoris`
                        : `Ajouter ${spotlight.title} aux favoris`
                    }
                    className={`inline-flex h-10 w-10 items-center justify-center rounded-lg border transition-colors ${
                      isFavorite(spotlight.mal_id)
                        ? 'border-[#E11D48]/60 bg-[#E11D48] text-white'
                        : 'border-white/15 bg-[#090C12]/70 text-slate-200 hover:border-white/30 hover:text-white'
                    }`}
                  >
                    <Heart
                      className={`h-4 w-4 ${
                        isFavorite(spotlight.mal_id) ? 'fill-current' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Spotlight poster on desktop */}
          {spotlight && (
            <button
              type="button"
              onClick={() => onSelectAnime(spotlight.mal_id)}
              aria-label={`Ouvrir la fiche de ${spotlight.title}`}
              className="hidden overflow-hidden rounded-xl border border-white/10 transition-transform duration-200 hover:-translate-y-1 lg:block"
            >
              <AnimePoster
                src={spotlightImage}
                alt={spotlight.title}
                priority
                className="rounded-xl"
              />
            </button>
          )}
        </div>
      </section>

      {/* Content states */}
      {error && !loading && (
        <div className="mt-12">
          <ErrorState
            message={error}
            onRetry={() => void loadHomeData()}
          />
        </div>
      )}

      {/* Tendances du moment */}
      <section className="mt-10 sm:mt-14" aria-labelledby="trending-heading">
        <div className="mb-5 flex flex-col items-start gap-2 border-b border-white/[0.08] pb-3.5 sm:mb-6 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
          <div className="min-w-0">
            <h2
              id="trending-heading"
              className="text-xl font-semibold tracking-tight text-white sm:text-2xl"
            >
              Tendances du moment
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Les séries les mieux classées actuellement en diffusion.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenCatalog('score')}
            className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap text-sm font-medium text-slate-300 transition-colors hover:text-white"
          >
            <span>Tout explorer</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {loading ? (
          <PosterGridSkeleton count={12} />
        ) : (
          !error && (
            <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 sm:gap-x-4 sm:gap-y-7 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
              {trending.map((anime, index) => (
                <AnimeCard
                  key={anime.mal_id}
                  item={mapToCardItem(anime)}
                  isFavorite={isFavorite(anime.mal_id)}
                  onSelect={onSelectAnime}
                  onToggleFavorite={handleCardToggle}
                  priority={index < 6}
                />
              ))}
            </div>
          )
        )}
      </section>

      {/* Les plus populaires */}
      <section className="mt-12 sm:mt-16" aria-labelledby="popular-heading">
        <div className="mb-5 flex flex-col items-start gap-2 border-b border-white/[0.08] pb-3.5 sm:mb-6 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
          <div className="min-w-0">
            <h2
              id="popular-heading"
              className="text-xl font-semibold tracking-tight text-white sm:text-2xl"
            >
              Les plus populaires
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Les œuvres incontournables selon la communauté {ACTIVE_DATABASE_NAME}.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenCatalog('popularity')}
            className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap text-sm font-medium text-slate-300 transition-colors hover:text-white"
          >
            <span>Voir le classement</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {loading ? (
          <PosterGridSkeleton count={12} />
        ) : (
          !error && (
            <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 sm:gap-x-4 sm:gap-y-7 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
              {popular.map((anime) => (
                <AnimeCard
                  key={anime.mal_id}
                  item={mapToCardItem(anime)}
                  isFavorite={isFavorite(anime.mal_id)}
                  onSelect={onSelectAnime}
                  onToggleFavorite={handleCardToggle}
                />
              ))}
            </div>
          )
        )}
      </section>
    </div>
  );
}
