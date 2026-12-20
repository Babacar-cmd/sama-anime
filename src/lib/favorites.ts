import { useCallback, useEffect, useState } from 'react';
import type { FavoriteAnime } from '../types/anime';

const STORAGE_KEY = 'sama-anime:favorites:v1';

function readFavorites(): FavoriteAnime[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is FavoriteAnime =>
        item &&
        typeof item === 'object' &&
        typeof item.mal_id === 'number' &&
        typeof item.title === 'string'
    );
  } catch {
    return [];
  }
}

function writeFavorites(items: FavoriteAnime[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota or private mode failures
  }
}

export function useFavorites() {
  const [favorites, setFavorites] = useState<FavoriteAnime[]>(() => readFavorites());

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) {
        setFavorites(readFavorites());
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const isFavorite = useCallback(
    (malId: number) => favorites.some((item) => item.mal_id === malId),
    [favorites]
  );

  const toggleFavorite = useCallback((snapshot: FavoriteAnime) => {
    setFavorites((prev) => {
      const exists = prev.some((item) => item.mal_id === snapshot.mal_id);
      const next = exists
        ? prev.filter((item) => item.mal_id !== snapshot.mal_id)
        : [{ ...snapshot, addedAt: Date.now() }, ...prev];
      writeFavorites(next);
      return next;
    });
  }, []);

  const removeFavorite = useCallback((malId: number) => {
    setFavorites((prev) => {
      const next = prev.filter((item) => item.mal_id !== malId);
      writeFavorites(next);
      return next;
    });
  }, []);

  const clearFavorites = useCallback(() => {
    writeFavorites([]);
    setFavorites([]);
  }, []);

  return {
    favorites,
    isFavorite,
    toggleFavorite,
    removeFavorite,
    clearFavorites,
  };
}
