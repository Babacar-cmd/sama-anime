import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { AnimeCard, type AnimeCardItem } from '../components/AnimeCard';
import {
  EmptyState,
  ErrorState,
  PosterGridSkeleton,
} from '../components/StatusViews';
import {
  ACTIVE_SOURCE_NAME,
  getAnimeGenres,
  getBestImageUrl,
  isAbortError,
  searchAnime,
  toFavoriteSnapshot,
  translateGenre,
} from '../lib/jikan';
import type {
  Anime,
  FavoriteAnime,
  Genre,
  JikanPagination,
  SearchFilters,
  SortOption,
} from '../types/anime';

interface CatalogViewProps {
  filters: SearchFilters;
  focusSearchTrigger: number;
  isFavorite: (malId: number) => boolean;
  onToggleFavorite: (snapshot: FavoriteAnime) => void;
  onSelectAnime: (id: number) => void;
  onChangeFilters: (next: SearchFilters) => void;
}

const SORT_OPTIONS: Array<{ value: SortOption; label: string }> = [
  { value: 'score', label: 'Meilleurs scores' },
  { value: 'popularity', label: 'Popularité' },
  { value: 'favorites', label: 'Plus aimés' },
  { value: 'start_date', label: 'Plus récents' },
  { value: 'title', label: 'Titre (A–Z)' },
];

export function CatalogView({
  filters,
  focusSearchTrigger,
  isFavorite,
  onToggleFavorite,
  onSelectAnime,
  onChangeFilters,
}: CatalogViewProps) {
  const [queryDraft, setQueryDraft] = useState(filters.query);
  const [genres, setGenres] = useState<Genre[]>([]);
  const [results, setResults] = useState<Anime[]>([]);
  const [pagination, setPagination] = useState<JikanPagination | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setQueryDraft(filters.query);
  }, [filters.query]);

  useEffect(() => {
    if (focusSearchTrigger > 0) {
      searchInputRef.current?.focus();
    }
  }, [focusSearchTrigger]);

  useEffect(() => {
    const controller = new AbortController();
    getAnimeGenres(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setGenres(data);
        }
      })
      .catch(() => {
        // Non-blocking: results can still load without genre names
      });
    return () => controller.abort();
  }, []);

  const loadResults = useCallback(
    async (activeFilters: SearchFilters, signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const res = await searchAnime(
          {
            query: activeFilters.query,
            genreIds: activeFilters.genreIds,
            orderBy: activeFilters.orderBy,
            page: activeFilters.page,
            limit: 18,
          },
          signal
        );
        if (signal?.aborted) return;
        setResults(res.data);
        setPagination(res.pagination);
      } catch (err) {
        if (signal?.aborted || isAbortError(err)) return;
        setError(
          err instanceof Error
            ? err.message
            : `Erreur lors de la recherche auprès de ${ACTIVE_SOURCE_NAME}.`
        );
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadResults(filters, controller.signal);
    return () => controller.abort();
  }, [filters, loadResults]);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    onChangeFilters({
      ...filters,
      query: queryDraft.trim(),
      page: 1,
    });
  };

  const toggleGenre = (genreId: number) => {
    const exists = filters.genreIds.includes(genreId);
    const nextIds = exists
      ? filters.genreIds.filter((id) => id !== genreId)
      : [...filters.genreIds, genreId];
    onChangeFilters({
      ...filters,
      genreIds: nextIds,
      page: 1,
    });
  };

  const handleResetFilters = () => {
    setQueryDraft('');
    onChangeFilters({
      query: '',
      genreIds: [],
      orderBy: 'score',
      page: 1,
    });
  };

  const hasActiveFilters =
    filters.query.trim().length > 0 || filters.genreIds.length > 0;

  const selectedGenreNames = filters.genreIds
    .map((id) => genres.find((g) => g.mal_id === id))
    .filter((g): g is Genre => Boolean(g))
    .map((g) => translateGenre(g.name));

  const handleCardToggle = (item: AnimeCardItem) => {
    const source = results.find((a) => a.mal_id === item.mal_id);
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
    <div className="mx-auto max-w-7xl px-4 pb-16 pt-6 sm:px-6 sm:pb-20 sm:pt-8 lg:px-8 2xl:max-w-[1440px]">
      {/* Page header & search toolbar */}
      <div className="border-b border-white/[0.08] pb-6">
        <div className="flex flex-col gap-1.5">
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Catalogue
          </h1>
          <p className="text-sm text-slate-400">
            Parcourez les animés par titre, genre ou classement.
          </p>
        </div>

        <div className="mt-5 flex flex-col gap-3 lg:flex-row lg:items-center">
          <form
            onSubmit={handleSearchSubmit}
            role="search"
            aria-label="Filtrer par titre"
            className="flex min-w-0 flex-1 flex-col gap-2 min-[380px]:flex-row"
          >
            <label htmlFor="catalog-search-input" className="sr-only">
              Rechercher un animé
            </label>
            <div className="relative min-w-0 flex-1">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                id="catalog-search-input"
                type="search"
                value={queryDraft}
                onChange={(e) => setQueryDraft(e.target.value)}
                placeholder="Rechercher un animé par titre..."
                className="h-11 w-full min-w-0 rounded-lg border border-white/15 bg-[#111620] pl-10 pr-9 text-sm text-white placeholder:text-slate-500 transition-colors focus:border-[#E11D48] focus:outline-none"
              />
              {queryDraft && (
                <button
                  type="button"
                  onClick={() => {
                    setQueryDraft('');
                    onChangeFilters({ ...filters, query: '', page: 1 });
                  }}
                  aria-label="Effacer la recherche"
                  className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-slate-400 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
            <button
              type="submit"
              className="inline-flex h-11 shrink-0 items-center justify-center rounded-lg bg-[#E11D48] px-5 text-sm font-medium text-white transition-colors hover:bg-[#F43F5E]"
            >
              Chercher
            </button>
          </form>

          <div className="flex flex-col gap-2 min-[360px]:flex-row min-[360px]:items-center">
            {/* Mobile filter toggle */}
            <button
              type="button"
              onClick={() => setMobileFiltersOpen((prev) => !prev)}
              aria-expanded={mobileFiltersOpen}
              className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-lg border border-white/15 bg-[#111620] px-4 text-sm font-medium text-slate-200 transition-colors hover:bg-white/[0.06] lg:hidden"
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              <span>
                Genres
                {filters.genreIds.length > 0
                  ? ` (${filters.genreIds.length})`
                  : ''}
              </span>
            </button>

            {/* Sort control */}
            <div className="flex flex-1 items-center gap-2 lg:flex-none">
              <label
                htmlFor="catalog-sort"
                className="hidden whitespace-nowrap text-xs font-medium text-slate-400 sm:inline"
              >
                Trier par
              </label>
              <select
                id="catalog-sort"
                value={filters.orderBy}
                onChange={(e) =>
                  onChangeFilters({
                    ...filters,
                    orderBy: e.target.value as SortOption,
                    page: 1,
                  })
                }
                className="h-11 w-full rounded-lg border border-white/15 bg-[#111620] px-3 text-sm text-slate-100 transition-colors focus:border-[#E11D48] focus:outline-none sm:w-auto"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value} className="bg-[#111620]">
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Active filter summary */}
        {hasActiveFilters && (
          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-slate-300">
            <span>
              Filtres actifs :{' '}
              {[
                filters.query ? `« ${filters.query} »` : null,
                ...selectedGenreNames,
              ]
                .filter(Boolean)
                .join(' · ')}
            </span>
            <button
              type="button"
              onClick={handleResetFilters}
              className="font-medium text-[#F43F5E] underline-offset-4 hover:underline"
            >
              Réinitialiser
            </button>
          </div>
        )}
      </div>

      {/* Main layout: Sidebar genres + results grid */}
      <div className="mt-8 grid gap-8 lg:grid-cols-[230px_1fr]">
        {/* Mobile collapsible genre panel */}
        {mobileFiltersOpen && (
          <div
            role="region"
            aria-label="Filtres par genre"
            className="rounded-xl border border-white/10 bg-[#111620] p-4 lg:hidden"
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">
                Filtrer par genre
              </h2>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                aria-label="Fermer les filtres"
                className="flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="flex max-h-[55dvh] flex-wrap gap-2 overflow-y-auto pr-1">
              {genres.map((genre) => {
                const active = filters.genreIds.includes(genre.mal_id);
                return (
                  <button
                    key={genre.mal_id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleGenre(genre.mal_id)}
                    className={`min-h-[40px] rounded-lg border px-3 text-xs font-medium transition-colors ${
                      active
                        ? 'border-[#E11D48] bg-[#E11D48] text-white'
                        : 'border-white/10 bg-[#090C12] text-slate-300 hover:border-white/25 hover:text-white'
                    }`}
                  >
                    {translateGenre(genre.name)}
                  </button>
                );
              })}
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-white/[0.08] pt-3">
              {filters.genreIds.length > 0 ? (
                <button
                  type="button"
                  onClick={() =>
                    onChangeFilters({ ...filters, genreIds: [], page: 1 })
                  }
                  className="text-xs font-medium text-slate-400 hover:text-white"
                >
                  Effacer les genres
                </button>
              ) : (
                <span />
              )}
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="h-9 rounded-lg bg-white/10 px-4 text-xs font-medium text-white hover:bg-white/15"
              >
                Appliquer
              </button>
            </div>
          </div>
        )}

        {/* Desktop genre sidebar */}
        <aside
          aria-label="Filtres par genre"
          className="hidden lg:block"
        >
          <div className="sticky top-24">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">Genres</h2>
              {filters.genreIds.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    onChangeFilters({ ...filters, genreIds: [], page: 1 })
                  }
                  className="text-xs font-medium text-[#F43F5E] hover:underline"
                >
                  Effacer
                </button>
              )}
            </div>

            {genres.length === 0 ? (
              <p className="text-xs text-slate-500">Chargement des genres...</p>
            ) : (
              <div className="flex flex-col gap-1">
                {genres.map((genre) => {
                  const active = filters.genreIds.includes(genre.mal_id);
                  return (
                    <button
                      key={genre.mal_id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleGenre(genre.mal_id)}
                      className={`flex min-h-[38px] w-full items-center justify-between rounded-lg px-3 text-left text-sm transition-colors ${
                        active
                          ? 'bg-[#E11D48] font-medium text-white'
                          : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
                      }`}
                    >
                      <span className="truncate">{translateGenre(genre.name)}</span>
                      {typeof genre.count === 'number' && genre.count > 0 && (
                        <span
                          className={`ml-2 font-mono text-[11px] tabular-nums ${
                            active ? 'text-white/80' : 'text-slate-500'
                          }`}
                        >
                          {genre.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </aside>

        {/* Results area */}
        <section aria-label="Résultats de recherche">
          {pagination && !loading && !error && (
            <div className="mb-4 flex items-center justify-between text-xs text-slate-400 tabular-nums">
              <span>
                {pagination.items.total > 0
                  ? `${pagination.items.total.toLocaleString('fr-FR')} résultat${
                      pagination.items.total > 1 ? 's' : ''
                    } trouvé${pagination.items.total > 1 ? 's' : ''}`
                  : 'Aucun résultat'}
              </span>
              {pagination.last_visible_page > 1 && (
                <span>
                  Page {pagination.current_page} sur{' '}
                  {pagination.last_visible_page}
                </span>
              )}
            </div>
          )}

          {loading ? (
            <PosterGridSkeleton count={12} />
          ) : error ? (
            <ErrorState
              message={error}
              onRetry={() => void loadResults(filters)}
            />
          ) : results.length === 0 ? (
            <EmptyState
              icon={<Search className="h-9 w-9" />}
              title="Aucun animé trouvé"
              description="Essayez un autre titre ou retirez un ou plusieurs filtres de genre pour élargir votre recherche."
              action={
                hasActiveFilters && (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="inline-flex min-h-[44px] items-center rounded-lg bg-[#E11D48] px-5 text-sm font-medium text-white transition-colors hover:bg-[#F43F5E]"
                  >
                    Réinitialiser les filtres
                  </button>
                )
              }
            />
          ) : (
            <>
              <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 sm:gap-x-4 sm:gap-y-7 md:grid-cols-4 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
                {results.map((anime, index) => (
                  <AnimeCard
                    key={anime.mal_id}
                    item={{
                      mal_id: anime.mal_id,
                      title: anime.title,
                      image_url: getBestImageUrl(anime.images),
                      score: anime.score ?? null,
                      year: anime.year ?? null,
                      season: anime.season ?? null,
                      type: anime.type ?? null,
                    }}
                    isFavorite={isFavorite(anime.mal_id)}
                    onSelect={onSelectAnime}
                    onToggleFavorite={handleCardToggle}
                    priority={index < 5}
                  />
                ))}
              </div>

              {/* Pagination */}
              {pagination && pagination.last_visible_page > 1 && (
                <nav
                  aria-label="Pagination des résultats"
                  className="mt-10 flex flex-wrap items-center justify-center gap-2 border-t border-white/[0.08] pt-6 sm:mt-12 sm:gap-3"
                >
                  <button
                    type="button"
                    disabled={filters.page <= 1}
                    onClick={() => {
                      onChangeFilters({ ...filters, page: filters.page - 1 });
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="inline-flex h-11 items-center gap-1 rounded-lg border border-white/15 bg-[#111620] px-3 text-sm font-medium text-slate-200 transition-colors hover:bg-white/[0.06] disabled:cursor-not-allowed disabled:opacity-40 sm:h-10 sm:gap-1.5 sm:px-4"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    <span className="hidden min-[380px]:inline">Précédent</span>
                  </button>

                  <span className="min-w-[84px] text-center font-mono text-xs text-slate-300 tabular-nums sm:min-w-[96px]">
                    Page {pagination.current_page} / {pagination.last_visible_page}
                  </span>

                  <button
                    type="button"
                    disabled={!pagination.has_next_page}
                    onClick={() => {
                      onChangeFilters({ ...filters, page: filters.page + 1 });
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="inline-flex h-11 items-center gap-1 rounded-lg border border-white/15 bg-[#111620] px-3 text-sm font-medium text-slate-200 transition-colors hover:bg-white/[0.06] disabled:cursor-not-allowed disabled:opacity-40 sm:h-10 sm:gap-1.5 sm:px-4"
                  >
                    <span className="hidden min-[380px]:inline">Suivant</span>
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </nav>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
