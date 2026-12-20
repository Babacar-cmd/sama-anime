export interface JikanImageFormat {
  image_url: string | null;
  small_image_url: string | null;
  large_image_url: string | null;
}

export interface JikanImages {
  jpg: JikanImageFormat;
  webp?: JikanImageFormat;
}

export interface JikanEntity {
  mal_id: number;
  type?: string;
  name: string;
  url?: string;
}

export interface JikanTrailer {
  youtube_id: string | null;
  url: string | null;
  embed_url: string | null;
  images?: {
    image_url?: string | null;
    small_image_url?: string | null;
    medium_image_url?: string | null;
    large_image_url?: string | null;
    maximum_image_url?: string | null;
  };
}

export interface Anime {
  mal_id: number;
  url: string;
  images: JikanImages;
  trailer: JikanTrailer;
  title: string;
  title_english: string | null;
  title_japanese: string | null;
  type: string | null;
  source: string | null;
  episodes: number | null;
  status: string | null;
  airing: boolean;
  aired?: {
    from: string | null;
    to: string | null;
    string: string | null;
  };
  duration: string | null;
  rating: string | null;
  score: number | null;
  scored_by: number | null;
  rank: number | null;
  popularity: number | null;
  members: number | null;
  favorites: number | null;
  synopsis: string | null;
  background: string | null;
  season: string | null;
  year: number | null;
  studios: JikanEntity[];
  producers?: JikanEntity[];
  genres: JikanEntity[];
  themes?: JikanEntity[];
  demographics?: JikanEntity[];
}

export interface AnimeRecommendation {
  entry: {
    mal_id: number;
    url: string;
    images: JikanImages;
    title: string;
  };
  votes: number;
}

export interface Genre {
  mal_id: number;
  name: string;
  url: string;
  count: number;
}

export interface JikanPagination {
  last_visible_page: number;
  has_next_page: boolean;
  current_page: number;
  items: {
    count: number;
    total: number;
    per_page: number;
  };
}

export interface JikanListResponse<T> {
  data: T[];
  pagination: JikanPagination;
}

export interface JikanSingleResponse<T> {
  data: T;
}

export type SortOption = 'score' | 'popularity' | 'favorites' | 'start_date' | 'title';

export interface SearchFilters {
  query: string;
  genreIds: number[];
  orderBy: SortOption;
  page: number;
}

export interface FavoriteAnime {
  mal_id: number;
  title: string;
  title_english: string | null;
  image_url: string | null;
  score: number | null;
  year: number | null;
  season: string | null;
  type: string | null;
  episodes: number | null;
  status: string | null;
  genres: Array<{ mal_id: number; name: string }>;
  addedAt: number;
}
