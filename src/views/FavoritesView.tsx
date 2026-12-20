import { useMemo, useState } from 'react';
import { Compass, Heart, Trash2 } from 'lucide-react';
import { AnimeCard, type AnimeCardItem } from '../components/AnimeCard';
import { EmptyState } from '../components/StatusViews';
import type { FavoriteAnime } from '../types/anime';

interface FavoritesViewProps {
  favorites: FavoriteAnime[];
  onSelectAnime: (id: number) => void;
  onRemoveFavorite: (malId: number) => void;
  onClearFavorites: () => void;
  onDiscover: () => void;
}

type FavoriteSort = 'recent' | 'score' | 'title';

export function FavoritesView({
  favorites,
  onSelectAnime,
  onRemoveFavorite,
  onClearFavorites,
  onDiscover,
}: FavoritesViewProps) {
  const [sortBy, setSortBy] = useState<FavoriteSort>('recent');
  const [confirmClear, setConfirmClear] = useState(false);

  const sortedFavorites = useMemo(() => {
    const copy = [...favorites];
    if (sortBy === 'score') {
      copy.sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
    } else if (sortBy === 'title') {
      copy.sort((a, b) => a.title.localeCompare(b.title, 'fr'));
    } else {
      copy.sort((a, b) => (b.addedAt ?? 0) - (a.addedAt ?? 0));
    }
    return copy;
  }, [favorites, sortBy]);

  const handleCardToggle = (item: AnimeCardItem) => {
    onRemoveFavorite(item.mal_id);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 pb-16 pt-6 sm:px-6 sm:pb-20 sm:pt-8 lg:px-8 2xl:max-w-[1440px]">
      <div className="flex flex-col gap-4 border-b border-white/[0.08] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Favoris
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            {favorites.length === 0
              ? 'Vos animés enregistrés localement sur cet appareil.'
              : `${favorites.length} animé${
                  favorites.length > 1 ? 's' : ''
                } enregistré${
                  favorites.length > 1 ? 's' : ''
                } sur cet appareil.`}
          </p>
        </div>

        {favorites.length > 0 && (
          <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
            <div className="flex items-center gap-2">
              <label
                htmlFor="favorites-sort"
                className="shrink-0 text-xs font-medium text-slate-400"
              >
                Trier
              </label>
              <select
                id="favorites-sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as FavoriteSort)}
                className="h-11 w-full rounded-lg border border-white/15 bg-[#111620] px-3 text-sm text-slate-100 focus:border-[#E11D48] focus:outline-none sm:h-10 sm:w-auto"
              >
                <option value="recent" className="bg-[#111620]">
                  Ajoutés récemment
                </option>
                <option value="score" className="bg-[#111620]">
                  Meilleur score
                </option>
                <option value="title" className="bg-[#111620]">
                  Titre (A–Z)
                </option>
              </select>
            </div>

            {!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex h-11 items-center justify-center gap-1.5 rounded-lg border border-white/10 px-3.5 text-xs font-medium text-slate-300 transition-colors hover:border-[#E11D48]/50 hover:text-white sm:h-10"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tout effacer</span>
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-slate-300">Confirmer ?</span>
                <button
                  type="button"
                  onClick={() => {
                    onClearFavorites();
                    setConfirmClear(false);
                  }}
                  className="h-10 rounded-lg bg-[#E11D48] px-3 text-xs font-medium text-white hover:bg-[#F43F5E] sm:h-9"
                >
                  Oui, vider
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="h-10 rounded-lg border border-white/15 px-3 text-xs font-medium text-slate-300 hover:text-white sm:h-9"
                >
                  Annuler
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="mt-8">
        {sortedFavorites.length === 0 ? (
          <EmptyState
            icon={<Heart className="h-9 w-9" />}
            title="Votre liste de favoris est vide"
            description="Ajoutez des animés depuis l’accueil, le catalogue ou leurs fiches détaillées pour les retrouver ici instantanément, sans compte requis."
            action={
              <button
                type="button"
                onClick={onDiscover}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#E11D48] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#F43F5E]"
              >
                <Compass className="h-4 w-4" aria-hidden="true" />
                <span>Découvrir des animés</span>
              </button>
            }
          />
        ) : (
          <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 sm:gap-x-4 sm:gap-y-7 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {sortedFavorites.map((fav) => (
              <AnimeCard
                key={fav.mal_id}
                item={{
                  mal_id: fav.mal_id,
                  title: fav.title,
                  image_url: fav.image_url,
                  score: fav.score,
                  year: fav.year,
                  season: fav.season,
                  type: fav.type,
                }}
                isFavorite
                onSelect={onSelectAnime}
                onToggleFavorite={handleCardToggle}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
