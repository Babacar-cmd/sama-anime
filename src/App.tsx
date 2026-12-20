import { useCallback, useEffect, useState } from 'react';
import { Header, type AppRouteName } from './components/Header';
import { TrailerModal } from './components/TrailerModal';
import { useFavorites } from './lib/favorites';
import { ACTIVE_SOURCE_NAME } from './lib/jikan';
import type { SearchFilters, SortOption } from './types/anime';
import { CatalogView } from './views/CatalogView';
import { DetailView } from './views/DetailView';
import { FavoritesView } from './views/FavoritesView';
import { HomeView } from './views/HomeView';

interface ParsedRoute {
  name: AppRouteName;
  animeId: number | null;
  filters: SearchFilters;
}

const DEFAULT_FILTERS: SearchFilters = {
  query: '',
  genreIds: [],
  orderBy: 'score',
  page: 1,
};

const VALID_SORTS = new Set<SortOption>([
  'score',
  'popularity',
  'favorites',
  'start_date',
  'title',
]);

function parseHashRoute(hash: string): ParsedRoute {
  const cleaned = hash.replace(/^#/, '') || '/';
  const [pathPart, queryPart = ''] = cleaned.split('?');

  const animeMatch = pathPart.match(/^\/anime\/(\d+)$/);
  if (animeMatch) {
    return {
      name: 'detail',
      animeId: Number(animeMatch[1]),
      filters: DEFAULT_FILTERS,
    };
  }

  if (pathPart === '/favoris' || pathPart === '/favorites') {
    return {
      name: 'favorites',
      animeId: null,
      filters: DEFAULT_FILTERS,
    };
  }

  if (pathPart === '/catalogue' || pathPart === '/catalog') {
    const params = new URLSearchParams(queryPart);
    const rawGenres = params.get('genres') ?? '';
    const genreIds = rawGenres
      .split(',')
      .map((val) => Number(val.trim()))
      .filter((num) => Number.isInteger(num) && num > 0);
    const rawSort = params.get('order_by') as SortOption | null;
    const orderBy: SortOption =
      rawSort && VALID_SORTS.has(rawSort) ? rawSort : 'score';
    const rawPage = Number(params.get('page') ?? '1');
    const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;

    return {
      name: 'catalog',
      animeId: null,
      filters: {
        query: params.get('q') ?? '',
        genreIds,
        orderBy,
        page,
      },
    };
  }

  return {
    name: 'home',
    animeId: null,
    filters: DEFAULT_FILTERS,
  };
}

function buildCatalogHash(filters: SearchFilters): string {
  const params = new URLSearchParams();
  if (filters.query.trim()) params.set('q', filters.query.trim());
  if (filters.genreIds.length > 0) params.set('genres', filters.genreIds.join(','));
  if (filters.orderBy !== 'score') params.set('order_by', filters.orderBy);
  if (filters.page > 1) params.set('page', String(filters.page));
  const qs = params.toString();
  return qs ? `#/catalogue?${qs}` : '#/catalogue';
}

interface TrailerState {
  title: string;
  embedUrl: string | null;
  externalUrl: string | null;
}

export default function App() {
  const [route, setRoute] = useState<ParsedRoute>(() =>
    parseHashRoute(window.location.hash)
  );
  const [focusSearchTrigger, setFocusSearchTrigger] = useState(0);
  const [trailer, setTrailer] = useState<TrailerState | null>(null);

  const {
    favorites,
    isFavorite,
    toggleFavorite,
    removeFavorite,
    clearFavorites,
  } = useFavorites();

  useEffect(() => {
    const handleHashChange = () => {
      setRoute(parseHashRoute(window.location.hash));
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const navigateToHash = useCallback((nextHash: string) => {
    if (window.location.hash === nextHash) {
      setRoute(parseHashRoute(nextHash));
    } else {
      window.location.hash = nextHash;
    }
  }, []);

  const handleNavigate = useCallback(
    (target: 'home' | 'catalog' | 'favorites') => {
      if (target === 'home') {
        navigateToHash('#/');
      } else if (target === 'catalog') {
        navigateToHash('#/catalogue');
      } else {
        navigateToHash('#/favoris');
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
    },
    [navigateToHash]
  );

  const handleOpenSearch = useCallback(() => {
    navigateToHash('#/catalogue');
    setFocusSearchTrigger((n) => n + 1);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [navigateToHash]);

  const handleSelectAnime = useCallback(
    (id: number) => {
      navigateToHash(`#/anime/${id}`);
    },
    [navigateToHash]
  );

  const handleSearchSubmit = useCallback(
    (query: string) => {
      navigateToHash(
        buildCatalogHash({
          query,
          genreIds: [],
          orderBy: 'score',
          page: 1,
        })
      );
      window.scrollTo({ top: 0, behavior: 'auto' });
    },
    [navigateToHash]
  );

  const handleOpenGenre = useCallback(
    (genreId: number) => {
      navigateToHash(
        buildCatalogHash({
          query: '',
          genreIds: [genreId],
          orderBy: 'score',
          page: 1,
        })
      );
      window.scrollTo({ top: 0, behavior: 'auto' });
    },
    [navigateToHash]
  );

  const handleOpenCatalogWithSort = useCallback(
    (orderBy: 'score' | 'popularity') => {
      navigateToHash(
        buildCatalogHash({
          query: '',
          genreIds: [],
          orderBy,
          page: 1,
        })
      );
      window.scrollTo({ top: 0, behavior: 'auto' });
    },
    [navigateToHash]
  );

  const handleChangeFilters = useCallback(
    (next: SearchFilters) => {
      navigateToHash(buildCatalogHash(next));
    },
    [navigateToHash]
  );

  const handleBack = useCallback(() => {
    if (window.history.length > 1) {
      window.history.back();
    } else {
      navigateToHash('#/');
    }
  }, [navigateToHash]);

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[#090C12] text-[#F1F5F9]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-[#E11D48] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Aller au contenu principal
      </a>

      <Header
        activeRoute={route.name}
        favoritesCount={favorites.length}
        onNavigate={handleNavigate}
        onOpenSearch={handleOpenSearch}
      />

      <main id="main-content" className="flex-1">
        {route.name === 'home' && (
          <HomeView
            isFavorite={isFavorite}
            onToggleFavorite={toggleFavorite}
            onSelectAnime={handleSelectAnime}
            onSearchSubmit={handleSearchSubmit}
            onOpenGenre={handleOpenGenre}
            onOpenCatalog={handleOpenCatalogWithSort}
            onOpenTrailer={setTrailer}
          />
        )}

        {route.name === 'catalog' && (
          <CatalogView
            filters={route.filters}
            focusSearchTrigger={focusSearchTrigger}
            isFavorite={isFavorite}
            onToggleFavorite={toggleFavorite}
            onSelectAnime={handleSelectAnime}
            onChangeFilters={handleChangeFilters}
          />
        )}

        {route.name === 'detail' && route.animeId !== null && (
          <DetailView
            animeId={route.animeId}
            isFavorite={isFavorite}
            onToggleFavorite={toggleFavorite}
            onBack={handleBack}
            onSelectAnime={handleSelectAnime}
            onOpenGenre={handleOpenGenre}
            onOpenTrailer={setTrailer}
          />
        )}

        {route.name === 'favorites' && (
          <FavoritesView
            favorites={favorites}
            onSelectAnime={handleSelectAnime}
            onRemoveFavorite={removeFavorite}
            onClearFavorites={clearFavorites}
            onDiscover={() => handleNavigate('home')}
          />
        )}
      </main>

      <footer className="border-t border-white/[0.08] bg-[#090C12]">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-6 sm:py-8 lg:px-8 2xl:max-w-[1440px]">
          <p>
            <span className="font-medium text-slate-300">Sama Anime</span> ·
            Catalogue et informations fournis par l’API publique {ACTIVE_SOURCE_NAME}.
          </p>
          <p>Vos favoris sont stockés localement dans votre navigateur.</p>
        </div>
      </footer>

      {trailer && (
        <TrailerModal
          title={trailer.title}
          embedUrl={trailer.embedUrl}
          externalUrl={trailer.externalUrl}
          onClose={() => setTrailer(null)}
        />
      )}
    </div>
  );
}
