import { useState } from 'react';
import { Menu, Search, X } from 'lucide-react';

export type AppRouteName = 'home' | 'catalog' | 'favorites' | 'detail';

interface HeaderProps {
  activeRoute: AppRouteName;
  favoritesCount: number;
  onNavigate: (route: 'home' | 'catalog' | 'favorites') => void;
  onOpenSearch: () => void;
}

export function Header({
  activeRoute,
  favoritesCount,
  onNavigate,
  onOpenSearch,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: Array<{ id: 'home' | 'catalog' | 'favorites'; label: string }> = [
    { id: 'home', label: 'Accueil' },
    { id: 'catalog', label: 'Catalogue' },
    {
      id: 'favorites',
      label: favoritesCount > 0 ? `Favoris (${favoritesCount})` : 'Favoris',
    },
  ];

  const handleNav = (id: 'home' | 'catalog' | 'favorites') => {
    setMobileMenuOpen(false);
    onNavigate(id);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#090C12]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:gap-8 sm:px-6 lg:px-8 2xl:max-w-[1440px]">
        {/* Zone 1: Single-element brand wordmark */}
        <a
          href="#/"
          onClick={(e) => {
            e.preventDefault();
            handleNav('home');
          }}
          className="whitespace-nowrap shrink-0 font-[var(--font-display)] text-base font-bold tracking-tight text-white transition-opacity hover:opacity-90 sm:text-lg"
        >
          Sama <span className="text-[#E11D48]">Anime</span>
        </a>

        {/* Zone 2: Clean single-line navigation links */}
        <nav
          aria-label="Navigation principale"
          className="hidden items-center gap-7 md:flex"
        >
          {navItems.map((item) => {
            const isActive = activeRoute === item.id;
            return (
              <a
                key={item.id}
                href={`#/${item.id === 'home' ? '' : item.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  handleNav(item.id);
                }}
                aria-current={isActive ? 'page' : undefined}
                className={`relative whitespace-nowrap shrink-0 py-1 text-sm font-medium transition-colors ${
                  isActive
                    ? 'text-white'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    className="absolute inset-x-0 -bottom-[21px] h-0.5 bg-[#E11D48]"
                    aria-hidden="true"
                  />
                )}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: Primary action + mobile menu button */}
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onOpenSearch();
            }}
            aria-label="Rechercher un animé"
            className="inline-flex h-11 min-w-[44px] items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-[#E11D48] px-3 text-sm font-medium text-white transition-colors hover:bg-[#F43F5E] min-[400px]:px-4 md:h-10"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            <span className="hidden min-[400px]:inline">Rechercher</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-panel"
            aria-label={mobileMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-white/10 text-slate-200 transition-colors hover:bg-white/5 md:hidden"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileMenuOpen && (
        <nav
          id="mobile-nav-panel"
          aria-label="Navigation mobile"
          className="border-t border-white/[0.08] bg-[#0C1018] px-4 py-3 md:hidden"
        >
          <div className="flex flex-col gap-1">
            {navItems.map((item) => {
              const isActive = activeRoute === item.id;
              return (
                <a
                  key={item.id}
                  href={`#/${item.id === 'home' ? '' : item.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    handleNav(item.id);
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-white/[0.07] text-white'
                      : 'text-slate-300 hover:bg-white/[0.04] hover:text-white'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </div>
        </nav>
      )}
    </header>
  );
}
