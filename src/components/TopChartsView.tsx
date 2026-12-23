import { useMemo, useState } from 'react';
import { ArrowDownWideNarrow, ArrowUpNarrowWide, Download, Star } from 'lucide-react';
import type { ComputedApp } from '../types';
import { AppIcon } from './AppArtwork';
import { formatDownloadsLabel } from '../lib/format';

interface TopChartsViewProps {
  apps: ComputedApp[];
  searchQuery: string;
  onSelectApp: (app: ComputedApp) => void;
  onDownloadApp: (app: ComputedApp) => void;
}

export function TopChartsView({
  apps,
  searchQuery,
  onSelectApp,
  onDownloadApp,
}: TopChartsViewProps) {
  const [kindFilter, setKindFilter] = useState<'all' | 'game' | 'app'>('all');
  const [order, setOrder] = useState<'100to1' | '1to100'>('100to1');

  const rankedList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    // Always compute global Top 100 based on downloads descending (#1 = highest downloads)
    const sortedDesc = [...apps]
      .sort((a, b) => b.totalDownloads - a.totalDownloads)
      .slice(0, 100)
      .map((item, idx) => ({ ...item, chartRank: idx + 1 }));

    const filtered = sortedDesc.filter((item) => {
      if (kindFilter !== 'all' && item.kind !== kindFilter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.company.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });

    return order === '100to1' ? [...filtered].reverse() : filtered;
  }, [apps, kindFilter, order, searchQuery]);

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex flex-col gap-5 border-b border-slate-200 pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-semibold text-[#0B63F6]">Ranking de descargas</p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">
            {order === '100to1' ? 'Más descargas: del Top 100 al 1' : 'Más descargas: del Top 1 al 100'}
          </h1>
          <p className="mt-1.5 max-w-xl text-sm text-[#52627A]">
            Lista ordenada según el total de descargas acumuladas en NICEMOB. Toca cualquier título para ver su empresa creadora, versión original, capturas y reseñas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 rounded-xl bg-[#F2F6FC] p-1">
            {([
              ['all', 'Todos'],
              ['game', 'Juegos'],
              ['app', 'Apps'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setKindFilter(key)}
                className={`whitespace-nowrap shrink-0 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                  kindFilter === key
                    ? 'bg-white text-[#0B63F6] shadow-xs'
                    : 'text-[#52627A] hover:text-[#0F172A]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setOrder((prev) => (prev === '100to1' ? '1to100' : '100to1'))}
            className="inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-[#0F172A] transition-colors hover:border-[#0B63F6]/40 hover:bg-[#F6F9FE]"
          >
            {order === '100to1' ? (
              <>
                <ArrowUpNarrowWide className="h-4 w-4 text-[#0B63F6]" />
                Orden: 100 → 1
              </>
            ) : (
              <>
                <ArrowDownWideNarrow className="h-4 w-4 text-[#0B63F6]" />
                Orden: 1 → 100
              </>
            )}
          </button>
        </div>
      </div>

      {rankedList.length === 0 ? (
        <div className="py-20 text-center">
          <p className="text-sm font-medium text-[#52627A]">
            No se encontraron apps o juegos en el ranking para tu búsqueda.
          </p>
        </div>
      ) : (
        <div className="mt-2 divide-y divide-slate-100">
          {rankedList.map((app) => {
            const isTopThree = app.chartRank <= 3;
            return (
              <div
                key={app.id}
                onClick={() => onSelectApp(app)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectApp(app);
                  }
                }}
                className="group flex cursor-pointer items-center gap-3.5 rounded-xl px-2 py-3.5 transition-colors hover:bg-[#F6F9FE] sm:gap-5 sm:px-3"
              >
                <div
                  className={`w-11 shrink-0 text-center font-display text-base font-bold tabular-nums sm:w-14 sm:text-lg ${
                    isTopThree ? 'text-[#0B63F6]' : 'text-[#52627A]'
                  }`}
                >
                  #{app.chartRank}
                </div>

                <AppIcon app={app} size="sm" />

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="truncate font-display text-sm font-semibold text-[#0F172A] group-hover:text-[#0B63F6] sm:text-base">
                      {app.name}
                    </h3>
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#52627A]">
                    <span className="truncate">{app.company}</span>
                    <span aria-hidden="true">·</span>
                    <span>{app.kind === 'game' ? 'Juego' : 'App'}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Star className="h-3 w-3 fill-[#E59500] text-[#E59500]" />
                      {app.totalReviews > 0 ? app.averageRating.toFixed(1) : 'Nuevo'}
                    </span>
                    <span className="hidden sm:inline" aria-hidden="true">·</span>
                    <span className="hidden tabular-nums sm:inline">{app.sizeLabel}</span>
                  </div>
                </div>

                <div className="hidden text-right md:block">
                  <div className="text-sm font-semibold tabular-nums text-[#0F172A]">
                    {formatDownloadsLabel(app.totalDownloads)}
                  </div>
                  <div className="text-xs text-[#52627A]">descargas</div>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDownloadApp(app);
                  }}
                  className="inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#EEF4FF] px-3.5 text-xs font-semibold text-[#0B63F6] transition-colors hover:bg-[#0B63F6] hover:text-white"
                  aria-label={`Descargar ${app.name}`}
                >
                  <Download className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Descargar</span>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
