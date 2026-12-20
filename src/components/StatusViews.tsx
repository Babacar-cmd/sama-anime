import { AlertCircle, RotateCcw } from 'lucide-react';
import type { ReactNode } from 'react';

export function PosterGridSkeleton({ count = 12 }: { count?: number }) {
  return (
    <div
      className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 sm:gap-x-4 sm:gap-y-7 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6"
      role="status"
      aria-label="Chargement des animés en cours"
    >
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="flex min-w-0 flex-col gap-2">
          <div className="skeleton-shimmer aspect-[2/3] w-full rounded-lg border border-white/[0.04]" />
          <div className="skeleton-shimmer h-4 w-4/5 rounded" />
          <div className="skeleton-shimmer h-3 w-1/2 rounded" />
        </div>
      ))}
      <span className="sr-only">Chargement...</span>
    </div>
  );
}

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
}

export function ErrorState({
  title = 'Impossible de charger les données',
  message,
  onRetry,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center rounded-xl border border-[#E11D48]/30 bg-[#141118] px-4 py-10 text-center sm:px-6 sm:py-12"
    >
      <AlertCircle className="h-8 w-8 text-[#F43F5E]" aria-hidden="true" />
      <h3 className="mt-4 text-base font-semibold text-white sm:text-lg">{title}</h3>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-300">
        {message}
      </p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#E11D48] px-5 text-sm font-medium text-white transition-colors hover:bg-[#F43F5E]"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>Réessayer</span>
        </button>
      )}
    </div>
  );
}

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-white/[0.08] bg-[#111620] px-4 py-12 text-center sm:px-6 sm:py-16">
      <div className="text-slate-500" aria-hidden="true">
        {icon}
      </div>
      <h3 className="mt-4 text-base font-semibold text-white sm:text-lg">{title}</h3>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-400">
        {description}
      </p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
