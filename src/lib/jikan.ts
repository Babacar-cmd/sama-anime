import type {
  Anime,
  AnimeRecommendation,
  FavoriteAnime,
  Genre,
  JikanListResponse,
  JikanSingleResponse,
  SortOption,
} from '../types/anime';

/**
 * L'instance publique api.jikan.moe a été officiellement arrêtée le 1er octobre 2026.
 * Si une instance Jikan auto-hébergée est renseignée via VITE_JIKAN_API_URL, elle est utilisée
 * en priorité. Sinon, Sama Anime utilise directement l'API publique AniList (GraphQL v2),
 * gratuite, sans clé API et compatible CORS.
 */
const CUSTOM_JIKAN_URL = (
  (import.meta.env.VITE_JIKAN_API_URL as string | undefined) ?? ''
)
  .trim()
  .replace(/\/+$/, '');

const ANILIST_ENDPOINT = 'https://graphql.anilist.co';
const CACHE_TTL_MS = 5 * 60 * 1000;
const MIN_REQUEST_INTERVAL_MS = 380;

export const ACTIVE_SOURCE_NAME = CUSTOM_JIKAN_URL ? 'Jikan' : 'AniList';
export const ACTIVE_DATABASE_NAME = CUSTOM_JIKAN_URL ? 'MyAnimeList' : 'AniList';

interface CacheEntry {
  data: unknown;
  expiresAt: number;
}

const cache = new Map<string, CacheEntry>();
const inFlight = new Map<string, Promise<unknown>>();
let nextAllowedTime = 0;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function isAbortError(err: unknown): boolean {
  if (!err) return false;
  if (err instanceof DOMException && err.name === 'AbortError') return true;
  if (err instanceof Error && err.name === 'AbortError') return true;
  return false;
}

function withCallerSignal<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) {
    return Promise.reject(
      signal.reason instanceof Error
        ? signal.reason
        : new DOMException('La requête a été annulée.', 'AbortError')
    );
  }

  return new Promise<T>((resolve, reject) => {
    const onAbort = () => {
      reject(
        signal.reason instanceof Error
          ? signal.reason
          : new DOMException('La requête a été annulée.', 'AbortError')
      );
    };
    signal.addEventListener('abort', onAbort, { once: true });

    promise.then(
      (value) => {
        signal.removeEventListener('abort', onAbort);
        resolve(value);
      },
      (error) => {
        signal.removeEventListener('abort', onAbort);
        reject(error);
      }
    );
  });
}

async function scheduleCachedTask<T>(
  cacheKey: string,
  executor: () => Promise<T>,
  signal?: AbortSignal
): Promise<T> {
  const now = Date.now();
  const cached = cache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return cached.data as T;
  }

  let sharedTask = inFlight.get(cacheKey) as Promise<T> | undefined;
  if (!sharedTask) {
    sharedTask = (async () => {
      if (CUSTOM_JIKAN_URL) {
        const startWait = Math.max(0, nextAllowedTime - Date.now());
        nextAllowedTime = Math.max(nextAllowedTime, Date.now()) + MIN_REQUEST_INTERVAL_MS;
        if (startWait > 0) await sleep(startWait);
      }
      const result = await executor();
      cache.set(cacheKey, { data: result, expiresAt: Date.now() + CACHE_TTL_MS });
      return result;
    })().finally(() => {
      inFlight.delete(cacheKey);
    });
    inFlight.set(cacheKey, sharedTask);
  }

  return withCallerSignal(sharedTask, signal);
}

async function fetchJsonWithRetry<T>(
  url: string,
  init?: RequestInit,
  serviceLabel = ACTIVE_SOURCE_NAME
): Promise<T> {
  let attempt = 0;
  const maxAttempts = 2;

  while (attempt <= maxAttempts) {
    let response: Response;
    try {
      response = await fetch(url, init);
    } catch {
      if (attempt < maxAttempts) {
        attempt += 1;
        await sleep(500 * attempt);
        continue;
      }
      throw new Error(
        `Connexion impossible à l’API ${serviceLabel}. Vérifiez votre connexion internet puis réessayez.`
      );
    }

    if (response.status === 429 && attempt < maxAttempts) {
      attempt += 1;
      await sleep(1000 * attempt);
      continue;
    }

    if (!response.ok) {
      if (response.status === 404) {
        throw new Error(`Contenu introuvable sur ${serviceLabel}.`);
      }
      if (response.status === 429) {
        throw new Error(
          `Trop de requêtes envoyées à ${serviceLabel}. Veuillez patienter quelques secondes puis réessayer.`
        );
      }
      throw new Error(
        `Impossible de contacter ${serviceLabel} pour le moment (code ${response.status}).`
      );
    }

    return (await response.json()) as T;
  }

  throw new Error(`La requête vers ${serviceLabel} a échoué. Veuillez réessayer.`);
}

// ============================================================================
// AniList GraphQL Adapter (live public API replacement for discontinued Jikan)
// ============================================================================

const GENRE_LIST_ORDERED: Array<{ id: number; name: string }> = [
  { id: 1, name: 'Action' },
  { id: 2, name: 'Adventure' },
  { id: 4, name: 'Comedy' },
  { id: 8, name: 'Drama' },
  { id: 10, name: 'Fantasy' },
  { id: 14, name: 'Horror' },
  { id: 66, name: 'Mahou Shoujo' },
  { id: 18, name: 'Mecha' },
  { id: 19, name: 'Music' },
  { id: 7, name: 'Mystery' },
  { id: 40, name: 'Psychological' },
  { id: 22, name: 'Romance' },
  { id: 24, name: 'Sci-Fi' },
  { id: 36, name: 'Slice of Life' },
  { id: 30, name: 'Sports' },
  { id: 37, name: 'Supernatural' },
  { id: 41, name: 'Thriller' },
];

const GENRE_ID_BY_NAME = new Map<string, number>(
  GENRE_LIST_ORDERED.map((g) => [g.name, g.id])
);
const GENRE_NAME_BY_ID = new Map<number, string>(
  GENRE_LIST_ORDERED.map((g) => [g.id, g.name])
);

function getGenreId(name: string): number {
  const known = GENRE_ID_BY_NAME.get(name);
  if (known) return known;
  // Deterministic fallback ID for unexpected genres
  let hash = 1000;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) % 90000;
  }
  return 1000 + hash;
}

interface AniListDate {
  year: number | null;
  month: number | null;
  day: number | null;
}

interface AniListMedia {
  id: number;
  idMal: number | null;
  siteUrl: string | null;
  title: {
    romaji: string | null;
    english: string | null;
    native: string | null;
  };
  coverImage: {
    extraLarge: string | null;
    large: string | null;
  } | null;
  bannerImage?: string | null;
  format: string | null;
  status: string | null;
  episodes: number | null;
  duration: number | null;
  season: string | null;
  seasonYear: number | null;
  startDate: AniListDate | null;
  endDate?: AniListDate | null;
  averageScore: number | null;
  meanScore?: number | null;
  popularity: number | null;
  favourites: number | null;
  source: string | null;
  description: string | null;
  genres: string[];
  studios?: {
    nodes: Array<{ id: number; name: string }>;
  } | null;
  trailer?: {
    id: string | null;
    site: string | null;
  } | null;
  recommendations?: {
    nodes: Array<{
      rating: number;
      mediaRecommendation: {
        id: number;
        title: { romaji: string | null; english: string | null };
        coverImage: { extraLarge: string | null; large: string | null } | null;
        siteUrl: string | null;
      } | null;
    }>;
  } | null;
}

interface AniListGraphQLResponse<T> {
  data?: T;
  errors?: Array<{ message: string }>;
}

const ANILIST_MEDIA_FIELDS = `
  id
  idMal
  siteUrl
  title { romaji english native }
  coverImage { extraLarge large }
  format
  status
  episodes
  duration
  season
  seasonYear
  startDate { year month day }
  endDate { year month day }
  averageScore
  popularity
  favourites
  source(version: 3)
  description(asHtml: false)
  genres
  studios(isMain: true) { nodes { id name } }
  trailer { id site }
`;

async function queryAniList<T>(
  query: string,
  variables: Record<string, unknown> = {}
): Promise<T> {
  const key = `anilist:${query.replace(/\s+/g, ' ').trim()}:${JSON.stringify(variables)}`;
  return scheduleCachedTask<T>(key, async () => {
    const json = await fetchJsonWithRetry<AniListGraphQLResponse<T>>(
      ANILIST_ENDPOINT,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({ query, variables }),
      },
      'AniList'
    );

    if (json.errors && json.errors.length > 0 && !json.data) {
      throw new Error(json.errors[0].message || 'Erreur API AniList.');
    }
    if (!json.data) {
      throw new Error('Réponse vide reçue depuis AniList.');
    }
    return json.data;
  });
}

function stripHtmlDescription(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const normalized = raw
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return normalized || null;
}

const ANILIST_FORMAT_MAP: Record<string, string> = {
  TV: 'TV',
  TV_SHORT: 'TV',
  MOVIE: 'Movie',
  OVA: 'OVA',
  ONA: 'ONA',
  SPECIAL: 'Special',
  MUSIC: 'Music',
};

const ANILIST_STATUS_MAP: Record<string, string> = {
  RELEASING: 'Currently Airing',
  FINISHED: 'Finished Airing',
  NOT_YET_RELEASED: 'Not yet aired',
  CANCELLED: 'Finished Airing',
  HIATUS: 'Currently Airing',
};

const ANILIST_SOURCE_FR: Record<string, string> = {
  ORIGINAL: 'Œuvre originale',
  MANGA: 'Manga',
  LIGHT_NOVEL: 'Light Novel',
  VISUAL_NOVEL: 'Visual Novel',
  VIDEO_GAME: 'Jeu vidéo',
  OTHER: 'Autre',
  NOVEL: 'Roman',
  DOUJINSHI: 'Doujinshi',
  ANIME: 'Anime',
  WEB_NOVEL: 'Web Novel',
  LIVE_ACTION: 'Live Action',
  GAME: 'Jeu',
  COMIC: 'Bande dessinée',
  MULTIMEDIA_PROJECT: 'Projet multimédia',
  PICTURE_BOOK: 'Livre illustré',
};

function formatDateFr(date?: AniListDate | null): string | null {
  if (!date || !date.year) return null;
  if (date.month && date.day) {
    return `${String(date.day).padStart(2, '0')}/${String(date.month).padStart(2, '0')}/${date.year}`;
  }
  if (date.month) {
    return `${String(date.month).padStart(2, '0')}/${date.year}`;
  }
  return String(date.year);
}

function mapAniListMediaToAnime(media: AniListMedia): Anime {
  const bestImage = media.coverImage?.extraLarge ?? media.coverImage?.large ?? null;
  const trailerId =
    media.trailer?.site?.toLowerCase() === 'youtube' && media.trailer.id
      ? media.trailer.id
      : null;

  const startStr = formatDateFr(media.startDate);
  const endStr = formatDateFr(media.endDate);
  let airedString: string | null = null;
  if (startStr && endStr && startStr !== endStr) {
    airedString = `Du ${startStr} au ${endStr}`;
  } else if (startStr) {
    airedString =
      media.status === 'RELEASING' ? `Depuis le ${startStr}` : startStr;
  }

  return {
    mal_id: media.id,
    url: media.siteUrl ?? `https://anilist.co/anime/${media.id}`,
    images: {
      jpg: {
        image_url: media.coverImage?.large ?? bestImage,
        small_image_url: media.coverImage?.large ?? bestImage,
        large_image_url: bestImage,
      },
      webp: {
        image_url: media.coverImage?.large ?? bestImage,
        small_image_url: media.coverImage?.large ?? bestImage,
        large_image_url: bestImage,
      },
    },
    trailer: {
      youtube_id: trailerId,
      url: trailerId ? `https://www.youtube.com/watch?v=${trailerId}` : null,
      embed_url: trailerId
        ? `https://www.youtube-nocookie.com/embed/${trailerId}?rel=0&modestbranding=1`
        : null,
    },
    title: media.title.romaji || media.title.english || media.title.native || 'Sans titre',
    title_english: media.title.english ?? null,
    title_japanese: media.title.native ?? null,
    type: media.format ? (ANILIST_FORMAT_MAP[media.format] ?? media.format) : null,
    source: media.source ? (ANILIST_SOURCE_FR[media.source] ?? media.source) : null,
    episodes: media.episodes ?? null,
    status: media.status ? (ANILIST_STATUS_MAP[media.status] ?? media.status) : null,
    airing: media.status === 'RELEASING',
    aired: {
      from: startStr,
      to: endStr,
      string: airedString,
    },
    duration: media.duration ? `${media.duration} min / ép.` : null,
    rating: null,
    score:
      typeof media.averageScore === 'number'
        ? Number((media.averageScore / 10).toFixed(2))
        : null,
    scored_by: null,
    rank: null,
    popularity: media.popularity ?? null,
    members: media.popularity ?? null,
    favorites: media.favourites ?? null,
    synopsis: stripHtmlDescription(media.description),
    background: null,
    season: media.season ? media.season.toLowerCase() : null,
    year: media.seasonYear ?? media.startDate?.year ?? null,
    studios: (media.studios?.nodes ?? []).map((s) => ({
      mal_id: s.id,
      name: s.name,
    })),
    genres: (media.genres ?? []).map((name) => ({
      mal_id: getGenreId(name),
      name,
    })),
  };
}

function mapSortToAniList(orderBy: SortOption): string {
  switch (orderBy) {
    case 'popularity':
      return 'POPULARITY_DESC';
    case 'favorites':
      return 'FAVOURITES_DESC';
    case 'start_date':
      return 'START_DATE_DESC';
    case 'title':
      return 'TITLE_ROMAJI';
    case 'score':
    default:
      return 'SCORE_DESC';
  }
}

// ============================================================================
// Public API functions (uses self-hosted Jikan if configured, else AniList)
// ============================================================================

function deduplicateById(items: Anime[]): Anime[] {
  const seen = new Set<number>();
  const result: Anime[] = [];
  for (const item of items) {
    if (!seen.has(item.mal_id)) {
      seen.add(item.mal_id);
      result.push(item);
    }
  }
  return result;
}

export async function getTrendingAnime(
  limit = 12,
  signal?: AbortSignal
): Promise<Anime[]> {
  if (CUSTOM_JIKAN_URL) {
    const url = `${CUSTOM_JIKAN_URL}/top/anime?filter=airing&sfw=true&limit=${limit}`;
    const res = await scheduleCachedTask<JikanListResponse<Anime>>(
      url,
      () => fetchJsonWithRetry<JikanListResponse<Anime>>(url, undefined, 'Jikan'),
      signal
    );
    return deduplicateById(res.data ?? []);
  }

  const query = `
    query ($perPage: Int) {
      Page(page: 1, perPage: $perPage) {
        media(type: ANIME, isAdult: false, status: RELEASING, sort: [TRENDING_DESC, POPULARITY_DESC]) {
          ${ANILIST_MEDIA_FIELDS}
        }
      }
    }
  `;
  const data = await withCallerSignal(
    queryAniList<{ Page: { media: AniListMedia[] } }>(query, { perPage: limit }),
    signal
  );
  return deduplicateById((data.Page?.media ?? []).map(mapAniListMediaToAnime));
}

export async function getPopularAnime(
  limit = 12,
  signal?: AbortSignal
): Promise<Anime[]> {
  if (CUSTOM_JIKAN_URL) {
    const url = `${CUSTOM_JIKAN_URL}/top/anime?filter=bypopularity&sfw=true&limit=${limit}`;
    const res = await scheduleCachedTask<JikanListResponse<Anime>>(
      url,
      () => fetchJsonWithRetry<JikanListResponse<Anime>>(url, undefined, 'Jikan'),
      signal
    );
    return deduplicateById(res.data ?? []);
  }

  const query = `
    query ($perPage: Int) {
      Page(page: 1, perPage: $perPage) {
        media(type: ANIME, isAdult: false, sort: [POPULARITY_DESC]) {
          ${ANILIST_MEDIA_FIELDS}
        }
      }
    }
  `;
  const data = await withCallerSignal(
    queryAniList<{ Page: { media: AniListMedia[] } }>(query, { perPage: limit }),
    signal
  );
  return deduplicateById((data.Page?.media ?? []).map(mapAniListMediaToAnime));
}

export async function getCurrentSeasonAnime(
  limit = 12,
  signal?: AbortSignal
): Promise<Anime[]> {
  return getTrendingAnime(limit, signal);
}

export async function getAnimeGenres(signal?: AbortSignal): Promise<Genre[]> {
  if (CUSTOM_JIKAN_URL) {
    const url = `${CUSTOM_JIKAN_URL}/genres/anime?filter=genres`;
    const res = await scheduleCachedTask<JikanListResponse<Genre>>(
      url,
      () => fetchJsonWithRetry<JikanListResponse<Genre>>(url, undefined, 'Jikan'),
      signal
    );
    const excluded = new Set(['Hentai', 'Erotica', 'Ecchi']);
    return (res.data ?? [])
      .filter((genre) => !excluded.has(genre.name))
      .sort((a, b) => (b.count ?? 0) - (a.count ?? 0));
  }

  const query = `{ GenreCollection }`;
  const data = await withCallerSignal(
    queryAniList<{ GenreCollection: string[] }>(query),
    signal
  );
  const excluded = new Set(['Hentai', 'Ecchi', 'Erotica']);
  const names = (data.GenreCollection ?? []).filter((name) => !excluded.has(name));
  return names.map((name) => ({
    mal_id: getGenreId(name),
    name,
    url: `https://anilist.co/search/anime?genres=${encodeURIComponent(name)}`,
    count: 0,
  }));
}

export async function searchAnime(
  params: {
    query: string;
    genreIds: number[];
    orderBy: SortOption;
    page: number;
    limit?: number;
  },
  signal?: AbortSignal
): Promise<JikanListResponse<Anime>> {
  const limit = params.limit ?? 18;

  if (CUSTOM_JIKAN_URL) {
    const searchParams = new URLSearchParams();
    searchParams.set('sfw', 'true');
    searchParams.set('page', String(params.page));
    searchParams.set('limit', String(limit));

    const trimmedQuery = params.query.trim();
    if (trimmedQuery) searchParams.set('q', trimmedQuery);
    if (params.genreIds.length > 0) {
      searchParams.set('genres', params.genreIds.join(','));
    }

    searchParams.set('order_by', params.orderBy);
    searchParams.set(
      'sort',
      params.orderBy === 'popularity' || params.orderBy === 'title' ? 'asc' : 'desc'
    );

    const url = `${CUSTOM_JIKAN_URL}/anime?${searchParams.toString()}`;
    const res = await scheduleCachedTask<JikanListResponse<Anime>>(
      url,
      () => fetchJsonWithRetry<JikanListResponse<Anime>>(url, undefined, 'Jikan'),
      signal
    );
    return {
      ...res,
      data: deduplicateById(res.data ?? []),
    };
  }

  const trimmedQuery = params.query.trim();
  const genreNames = params.genreIds
    .map((id) => GENRE_NAME_BY_ID.get(id))
    .filter((name): name is string => Boolean(name));

  const query = `
    query ($page: Int, $perPage: Int, $search: String, $genres: [String], $sort: [MediaSort]) {
      Page(page: $page, perPage: $perPage) {
        pageInfo {
          total
          lastPage
          hasNextPage
          currentPage
          perPage
        }
        media(type: ANIME, isAdult: false, search: $search, genre_in: $genres, sort: $sort) {
          ${ANILIST_MEDIA_FIELDS}
        }
      }
    }
  `;

  const variables: Record<string, unknown> = {
    page: params.page,
    perPage: limit,
    sort: [mapSortToAniList(params.orderBy)],
  };
  if (trimmedQuery) variables.search = trimmedQuery;
  if (genreNames.length > 0) variables.genres = genreNames;

  const data = await withCallerSignal(
    queryAniList<{
      Page: {
        pageInfo: {
          total: number | null;
          lastPage: number | null;
          hasNextPage: boolean | null;
          currentPage: number | null;
          perPage: number | null;
        };
        media: AniListMedia[];
      };
    }>(query, variables),
    signal
  );

  const items = deduplicateById((data.Page?.media ?? []).map(mapAniListMediaToAnime));
  const info = data.Page?.pageInfo;

  return {
    data: items,
    pagination: {
      current_page: info?.currentPage ?? params.page,
      last_visible_page: info?.lastPage ?? 1,
      has_next_page: Boolean(info?.hasNextPage),
      items: {
        count: items.length,
        total: info?.total ?? items.length,
        per_page: info?.perPage ?? limit,
      },
    },
  };
}

export async function getAnimeById(
  id: number,
  signal?: AbortSignal
): Promise<Anime> {
  if (CUSTOM_JIKAN_URL) {
    const url = `${CUSTOM_JIKAN_URL}/anime/${id}/full`;
    const res = await scheduleCachedTask<JikanSingleResponse<Anime>>(
      url,
      () => fetchJsonWithRetry<JikanSingleResponse<Anime>>(url, undefined, 'Jikan'),
      signal
    );
    return res.data;
  }

  const query = `
    query ($id: Int) {
      Media(id: $id, type: ANIME) {
        ${ANILIST_MEDIA_FIELDS}
        recommendations(sort: [RATING_DESC], perPage: 6) {
          nodes {
            rating
            mediaRecommendation {
              id
              title { romaji english }
              coverImage { extraLarge large }
              siteUrl
            }
          }
        }
      }
    }
  `;
  const data = await withCallerSignal(
    queryAniList<{ Media: AniListMedia | null }>(query, { id }),
    signal
  );
  if (!data.Media) {
    throw new Error('Cet animé est introuvable.');
  }
  return mapAniListMediaToAnime(data.Media);
}

export async function getAnimeRecommendations(
  id: number,
  limit = 6,
  signal?: AbortSignal
): Promise<AnimeRecommendation[]> {
  if (CUSTOM_JIKAN_URL) {
    const url = `${CUSTOM_JIKAN_URL}/anime/${id}/recommendations`;
    const res = await scheduleCachedTask<{ data: AnimeRecommendation[] }>(
      url,
      () =>
        fetchJsonWithRetry<{ data: AnimeRecommendation[] }>(
          url,
          undefined,
          'Jikan'
        ),
      signal
    );
    return (res.data ?? []).slice(0, limit);
  }

  const query = `
    query ($id: Int, $perPage: Int) {
      Media(id: $id, type: ANIME) {
        recommendations(sort: [RATING_DESC], perPage: $perPage) {
          nodes {
            rating
            mediaRecommendation {
              id
              title { romaji english }
              coverImage { extraLarge large }
              siteUrl
            }
          }
        }
      }
    }
  `;
  const data = await withCallerSignal(
    queryAniList<{ Media: AniListMedia | null }>(query, { id, perPage: limit }),
    signal
  );
  const nodes = data.Media?.recommendations?.nodes ?? [];
  return nodes
    .filter((n) => n.mediaRecommendation !== null)
    .slice(0, limit)
    .map((n) => {
      const rec = n.mediaRecommendation!;
      const img = rec.coverImage?.extraLarge ?? rec.coverImage?.large ?? null;
      return {
        entry: {
          mal_id: rec.id,
          url: rec.siteUrl ?? `https://anilist.co/anime/${rec.id}`,
          title: rec.title.romaji || rec.title.english || 'Sans titre',
          images: {
            jpg: {
              image_url: img,
              small_image_url: img,
              large_image_url: img,
            },
          },
        },
        votes: n.rating ?? 0,
      };
    });
}

// ============================================================================
// Display & French localization helpers
// ============================================================================

const GENRE_FR: Record<string, string> = {
  Action: 'Action',
  Adventure: 'Aventure',
  'Avant Garde': 'Avant-garde',
  'Award Winning': 'Primé',
  'Boys Love': 'Boys Love',
  Comedy: 'Comédie',
  Drama: 'Drame',
  Fantasy: 'Fantaisie',
  'Girls Love': 'Girls Love',
  Gourmet: 'Gastronomie',
  Horror: 'Horreur',
  'Mahou Shoujo': 'Magical Girl',
  Mecha: 'Mecha',
  Music: 'Musique',
  Mystery: 'Mystère',
  Psychological: 'Psychologique',
  Romance: 'Romance',
  'Sci-Fi': 'Science-fiction',
  'Slice of Life': 'Tranche de vie',
  Sports: 'Sport',
  Supernatural: 'Surnaturel',
  Suspense: 'Suspense',
  Thriller: 'Thriller',
};

const SEASON_FR: Record<string, string> = {
  winter: 'Hiver',
  spring: 'Printemps',
  summer: 'Été',
  fall: 'Automne',
};

const STATUS_FR: Record<string, string> = {
  'Currently Airing': 'En cours',
  'Finished Airing': 'Terminé',
  'Not yet aired': 'À venir',
};

const TYPE_FR: Record<string, string> = {
  TV: 'Série TV',
  Movie: 'Film',
  OVA: 'OAV',
  ONA: 'ONA',
  Special: 'Spécial',
  Music: 'Clip',
};

export function translateGenre(name: string): string {
  return GENRE_FR[name] ?? name;
}

export function translateSeason(season: string | null | undefined): string | null {
  if (!season) return null;
  return SEASON_FR[season.toLowerCase()] ?? season;
}

export function translateStatus(status: string | null | undefined): string | null {
  if (!status) return null;
  return STATUS_FR[status] ?? status;
}

export function translateType(type: string | null | undefined): string | null {
  if (!type) return null;
  return TYPE_FR[type] ?? type;
}

export function getBestImageUrl(images?: Anime['images'] | null): string | null {
  if (!images) return null;
  return (
    images.webp?.large_image_url ||
    images.jpg?.large_image_url ||
    images.webp?.image_url ||
    images.jpg?.image_url ||
    null
  );
}

export function formatYearOrSeason(anime: {
  season?: string | null;
  year?: number | null;
}): string | null {
  const seasonLabel = translateSeason(anime.season);
  if (seasonLabel && anime.year) return `${seasonLabel} ${anime.year}`;
  if (anime.year) return String(anime.year);
  if (seasonLabel) return seasonLabel;
  return null;
}

export function formatScore(score: number | null | undefined): string {
  if (typeof score !== 'number' || Number.isNaN(score)) return '—';
  return score.toFixed(1).replace('.', ',');
}

export function toFavoriteSnapshot(anime: Anime): FavoriteAnime {
  return {
    mal_id: anime.mal_id,
    title: anime.title,
    title_english: anime.title_english ?? null,
    image_url: getBestImageUrl(anime.images),
    score: anime.score ?? null,
    year: anime.year ?? null,
    season: anime.season ?? null,
    type: anime.type ?? null,
    episodes: anime.episodes ?? null,
    status: anime.status ?? null,
    genres: (anime.genres ?? []).map((g) => ({ mal_id: g.mal_id, name: g.name })),
    addedAt: Date.now(),
  };
}

export function getSafeYoutubeEmbedUrl(trailer?: Anime['trailer'] | null): string | null {
  if (!trailer) return null;
  if (trailer.youtube_id && /^[a-zA-Z0-9_-]{6,20}$/.test(trailer.youtube_id)) {
    return `https://www.youtube-nocookie.com/embed/${trailer.youtube_id}?rel=0&modestbranding=1`;
  }
  if (trailer.embed_url) {
    try {
      const parsed = new URL(trailer.embed_url);
      if (
        parsed.hostname === 'www.youtube.com' ||
        parsed.hostname === 'youtube.com' ||
        parsed.hostname === 'www.youtube-nocookie.com'
      ) {
        parsed.searchParams.set('autoplay', '0');
        parsed.searchParams.set('rel', '0');
        return parsed.toString();
      }
    } catch {
      return null;
    }
  }
  return null;
}

export function getSafeTrailerExternalUrl(trailer?: Anime['trailer'] | null): string | null {
  if (!trailer) return null;
  if (trailer.url) {
    try {
      const parsed = new URL(trailer.url);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.toString();
      }
    } catch {
      return null;
    }
  }
  if (trailer.youtube_id && /^[a-zA-Z0-9_-]{6,20}$/.test(trailer.youtube_id)) {
    return `https://www.youtube.com/watch?v=${trailer.youtube_id}`;
  }
  return null;
}
