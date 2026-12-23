import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronRight,
  Download,
  Flame,
  Gamepad2,
  Home,
  LayoutGrid,
  Lock,
  LockOpen,
  Search,
  Star,
  X,
} from 'lucide-react';
import type { AppListing, AppStatsRecord, ComputedApp, NavTab, ToastMessage } from './types';
import { APP_CATEGORIES, BASE_CATALOG, HERO_BANNER_IMAGE } from './data/catalog';
import {
  deleteAppWithPassword,
  fetchRemoteApps,
  fetchRemoteStats,
  incrementAppDownload,
  saveAppWithPassword,
  testConnection,
} from './lib/firebase';
import { formatDownloadsLabel, triggerDirectUrlDownload } from './lib/format';
import { deleteApkFile, getApkFile, triggerBlobDownload } from './lib/apkStore';
import { AppIcon, IllustratedScreenshot, NiceMobLogoMark, buildPreviewSlides } from './components/AppArtwork';
import { TopChartsView } from './components/TopChartsView';
import { AppDetailView } from './components/AppDetailView';
import { PublisherModal } from './components/PublisherModal';

function AppCard({
  app,
  onSelect,
}: {
  app: ComputedApp;
  onSelect: (app: ComputedApp) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onSelect(app)}
      className="group flex w-full items-start gap-3.5 rounded-2xl border border-transparent bg-white p-3 text-left transition-all hover:border-slate-200 hover:bg-[#F6F9FE] hover:shadow-xs focus-visible:outline-2 focus-visible:outline-[#0B63F6]"
    >
      <AppIcon app={app} size="lg" />
      <div className="min-w-0 flex-1">
        <h3 className="truncate font-display text-sm font-semibold text-[#0F172A] group-hover:text-[#0B63F6] sm:text-[15px]">
          {app.name}
        </h3>
        <p className="truncate text-xs text-[#52627A]">{app.company}</p>
        <div className="mt-1.5 flex items-center gap-1.5 text-xs text-[#52627A]">
          <span className="inline-flex items-center gap-0.5 font-medium tabular-nums text-[#0F172A]">
            {app.totalReviews > 0 ? app.averageRating.toFixed(1) : 'Nuevo'}
            {app.totalReviews > 0 && (
              <Star className="h-3 w-3 fill-[#E59500] text-[#E59500]" />
            )}
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{formatDownloadsLabel(app.totalDownloads)} desc.</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{app.sizeLabel}</span>
        </div>
      </div>
    </button>
  );
}

function FeaturedGameCard({
  app,
  onSelect,
}: {
  app: ComputedApp;
  onSelect: (app: ComputedApp) => void;
}) {
  const firstSlide = buildPreviewSlides(app)[0];
  return (
    <button
      type="button"
      onClick={() => onSelect(app)}
      className="group flex w-[280px] shrink-0 snap-start flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white text-left transition-all hover:-translate-y-0.5 hover:border-[#0B63F6]/30 hover:shadow-sm sm:w-[310px]"
    >
      <div className="aspect-video w-full overflow-hidden bg-[#EEF4FF]">
        <IllustratedScreenshot app={app} slide={firstSlide} compact />
      </div>
      <div className="flex items-center gap-3 p-3.5">
        <AppIcon app={app} size="sm" />
        <div className="min-w-0 flex-1">
          <div className="truncate font-display text-sm font-semibold text-[#0F172A] group-hover:text-[#0B63F6]">
            {app.name}
          </div>
          <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[#52627A]">
            <span className="truncate">{app.company}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex shrink-0 items-center gap-0.5 tabular-nums">
              {app.totalReviews > 0 ? app.averageRating.toFixed(1) : 'Nuevo'}
              {app.totalReviews > 0 && (
                <Star className="h-3 w-3 fill-[#E59500] text-[#E59500]" />
              )}
            </span>
          </div>
        </div>
      </div>
    </button>
  );
}

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [selectedAppId, setSelectedAppId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('Todas');

  const [remoteApps, setRemoteApps] = useState<AppListing[]>([]);
  const [statsMap, setStatsMap] = useState<Record<string, AppStatsRecord>>({});
  const [loadingRemote, setLoadingRemote] = useState(true);

  const [publisherModalOpen, setPublisherModalOpen] = useState(false);
  const [publisherToken, setPublisherToken] = useState<string>('');
  const [editingApp, setEditingApp] = useState<ComputedApp | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const isPublisherUnlocked = publisherToken.length > 0;

  const notify = useCallback(
    (title: string, description?: string, tone: ToastMessage['tone'] = 'blue') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-2), { id, title, description, tone }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    [],
  );

  // Initial connection test & load persisted Firestore data
  useEffect(() => {
    let active = true;
    testConnection();

    Promise.all([
      fetchRemoteApps().catch(() => [] as AppListing[]),
      fetchRemoteStats().catch(() => ({} as Record<string, AppStatsRecord>)),
    ])
      .then(([appsData, statsData]) => {
        if (!active) return;
        setRemoteApps(appsData);
        setStatsMap(statsData);
      })
      .finally(() => {
        if (active) setLoadingRemote(false);
      });

    return () => {
      active = false;
    };
  }, []);

  // Merge base 100 catalog + Firestore overrides/custom apps + live stats
  const allApps = useMemo<ComputedApp[]>(() => {
    const mergedMap = new Map<string, AppListing>();
    for (const base of BASE_CATALOG) {
      mergedMap.set(base.id, base);
    }
    for (const remote of remoteApps) {
      if (remote.deleted) {
        mergedMap.delete(remote.id);
      } else {
        const existing = mergedMap.get(remote.id);
        mergedMap.set(remote.id, {
          ...existing,
          ...remote,
          iconGlyph: remote.iconUrl ? undefined : (existing?.iconGlyph || (remote.kind === 'game' ? 'sparkles' : 'layers')),
          screenshotTheme: existing?.screenshotTheme || (remote.kind === 'game' ? 'fantasy' : 'studio'),
          featured: existing?.featured || remote.isCustom,
        });
      }
    }

    const withStats = Array.from(mergedMap.values()).map((item) => {
      const st = statsMap[item.id];
      const extraDownloads = st?.extraDownloads || 0;
      const extraReviews = st?.extraReviews || 0;
      const extraRatingSum = st?.extraRatingSum || 0;

      const totalDownloads = extraDownloads;
      const totalReviews = extraReviews;
      const averageRating =
        extraReviews > 0 ? Number((extraRatingSum / extraReviews).toFixed(1)) : 0;

      return {
        ...item,
        totalDownloads,
        totalReviews,
        averageRating,
        rank: 1,
      };
    });

    withStats.sort((a, b) => {
      if (b.totalDownloads !== a.totalDownloads) return b.totalDownloads - a.totalDownloads;
      if (b.averageRating !== a.averageRating) return b.averageRating - a.averageRating;
      return b.totalReviews - a.totalReviews;
    });
    return withStats.map((item, idx) => ({ ...item, rank: idx + 1 }));
  }, [remoteApps, statsMap]);

  const selectedApp = useMemo(
    () => (selectedAppId ? allApps.find((a) => a.id === selectedAppId) || null : null),
    [allApps, selectedAppId],
  );

  const searchLower = searchQuery.trim().toLowerCase();

  const matchesSearch = useCallback(
    (app: ComputedApp) => {
      if (!searchLower) return true;
      return (
        app.name.toLowerCase().includes(searchLower) ||
        app.company.toLowerCase().includes(searchLower) ||
        app.category.toLowerCase().includes(searchLower) ||
        app.summary.toLowerCase().includes(searchLower)
      );
    },
    [searchLower],
  );

  const topGamesPreview = useMemo(
    () => allApps.filter((a) => a.kind === 'game' && matchesSearch(a)).slice(0, 8),
    [allApps, matchesSearch],
  );

  const homeAppsGrid = useMemo(
    () => allApps.filter((a) => a.kind === 'app' && matchesSearch(a)).slice(0, 9),
    [allApps, matchesSearch],
  );

  const homeGamesGrid = useMemo(
    () => allApps.filter((a) => a.kind === 'game' && matchesSearch(a)).slice(0, 12),
    [allApps, matchesSearch],
  );

  const filteredCatalog = useMemo(() => {
    const targetKind = activeTab === 'apps' ? 'app' : 'game';
    return allApps.filter((a) => {
      if (a.kind !== targetKind) return false;
      if (selectedCategory !== 'Todas' && a.category !== selectedCategory) return false;
      return matchesSearch(a);
    });
  }, [allApps, activeTab, selectedCategory, matchesSearch]);

  const availableCategories = useMemo(() => {
    const targetKind = activeTab === 'apps' ? 'app' : 'game';
    const set = new Set<string>();
    for (const a of allApps) {
      if (a.kind === targetKind) set.add(a.category);
    }
    return ['Todas', ...APP_CATEGORIES.filter((c) => set.has(c))];
  }, [allApps, activeTab]);

  const handleSelectNav = (tab: NavTab) => {
    setActiveTab(tab);
    setSelectedAppId(null);
    setSelectedCategory('Todas');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectApp = (app: ComputedApp) => {
    setSelectedAppId(app.id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDownloadHeaderApp = async () => {
    const first = allApps[0];
    if (first) {
      await handleDownloadApp(first);
      return;
    }
    notify(
      'Tienda vacía',
      'Aún no hay ningún APK publicado. Publica el primero con la contraseña.',
      'blue',
    );
  };

  const handleDownloadApp = async (app: ComputedApp) => {
    const fileName = (app.apkFileName || `${app.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.apk`).trim();

    // 1. Check real APK binary stored locally (memory handle for >1000 GB or IndexedDB)
    const localApk = await getApkFile(app.id);
    if (localApk) {
      triggerBlobDownload(localApk, fileName);
      notify(
        `Descargando ${fileName}`,
        `${app.company} · ${app.originalVersion} (${app.sizeLabel})`,
        'success',
      );
    } else if (app.downloadUrl && /^https?:\/\//i.test(app.downloadUrl.trim())) {
      // 2. Auto-download from the hosted APK URL
      triggerDirectUrlDownload(app.downloadUrl.trim(), fileName);
      notify(
        `Descargando ${fileName}`,
        `${app.company} · ${app.originalVersion} (${app.sizeLabel})`,
        'success',
      );
    } else {
      notify(
        'APK no disponible en este dispositivo',
        'El publicador debe adjuntar un enlace directo para descargas desde otros dispositivos.',
        'error',
      );
      return;
    }

    // Optimistically update download count + persist to Firestore
    setStatsMap((prev) => {
      const current = prev[app.id] || {
        appId: app.id,
        extraDownloads: 0,
        extraReviews: 0,
        extraRatingSum: 0,
      };
      return {
        ...prev,
        [app.id]: {
          ...current,
          extraDownloads: current.extraDownloads + 1,
        },
      };
    });

    try {
      await incrementAppDownload(app.id);
    } catch {
      // Keep UI responsive if network momentarily drops
    }
  };

  const handleReviewAdded = (appId: string, rating: number) => {
    setStatsMap((prev) => {
      const current = prev[appId] || {
        appId,
        extraDownloads: 0,
        extraReviews: 0,
        extraRatingSum: 0,
      };
      return {
        ...prev,
        [appId]: {
          ...current,
          extraReviews: current.extraReviews + 1,
          extraRatingSum: current.extraRatingSum + rating,
        },
      };
    });
  };

  const handleSaveApp = async (
    data: Omit<AppListing, 'createdAtMs' | 'updatedAtMs'>,
    isUpdate: boolean,
  ) => {
    try {
      await saveAppWithPassword(data, publisherToken, isUpdate);
      setRemoteApps((prev) => {
        const filtered = prev.filter((item) => item.id !== data.id);
        return [{ ...data, createdAtMs: Date.now(), updatedAtMs: Date.now() }, ...filtered];
      });
      setEditingApp(null);
      notify(
        isUpdate ? 'Cambios guardados' : 'App publicada en NICEMOB',
        `${data.name} ya está visible para todos los usuarios.`,
        'success',
      );
    } catch (error) {
      notify(
        'No se pudo guardar',
        'Verifica la contraseña o tu conexión e inténtalo de nuevo.',
        'error',
      );
      throw error;
    }
  };

  const handleDeleteApp = async (app: ComputedApp) => {
    try {
      await deleteAppWithPassword(app, publisherToken);
      await deleteApkFile(app.id);
      setRemoteApps((prev) => {
        const filtered = prev.filter((item) => item.id !== app.id);
        if (app.isCustom) return filtered;
        return [{ ...app, deleted: true }, ...filtered];
      });
      if (selectedAppId === app.id) {
        setSelectedAppId(null);
      }
      notify('Eliminado del catálogo', `${app.name} fue retirado de NICEMOB.`, 'success');
    } catch {
      notify('No se pudo eliminar', 'Revisa tu conexión o permisos.', 'error');
    }
  };

  const navItems: Array<{ id: NavTab; label: string; icon: typeof Home }> = [
    { id: 'home', label: 'Inicio', icon: Home },
    { id: 'top100', label: 'Top 100', icon: Flame },
    { id: 'apps', label: 'Apps', icon: LayoutGrid },
    { id: 'games', label: 'Juegos', icon: Gamepad2 },
  ];

  return (
    <div className="min-h-screen bg-white text-[#0F172A] pb-20 md:pb-0">
      {/* Top Bar — 3 balanced zones with logo, name & requested blue Download button */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:gap-8 sm:px-6">
          {/* Zone 1: Logo + NICEMOB + Blue Descargar Button */}
          <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => handleSelectNav('home')}
              className="flex items-center gap-2 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#0B63F6] rounded-lg"
            >
              <NiceMobLogoMark className="h-8 w-8" />
              <span className="font-display text-lg font-extrabold tracking-tight text-[#0F172A] sm:text-xl">
                NICEMOB
              </span>
            </button>
            <button
              type="button"
              onClick={handleDownloadHeaderApp}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#0B63F6] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#094EC7] active:scale-[0.98]"
            >
              <Download className="h-3.5 w-3.5" />
              Descargar
            </button>
          </div>

          {/* Zone 2: Primary navigation links (desktop) */}
          <nav className="hidden items-center gap-6 md:flex" aria-label="Navegación principal">
            {navItems.map((item) => {
              const isActive = !selectedApp && activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectNav(item.id)}
                  className={`relative h-16 whitespace-nowrap shrink-0 px-1 text-sm font-semibold transition-colors ${
                    isActive ? 'text-[#0B63F6]' : 'text-[#52627A] hover:text-[#0F172A]'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span className="absolute right-0 bottom-0 left-0 h-[3px] rounded-t-full bg-[#0B63F6]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single primary action (Publish / Read-only gate) */}
          <div className="flex shrink-0 items-center">
            <button
              type="button"
              onClick={() => {
                setEditingApp(null);
                setPublisherModalOpen(true);
              }}
              className={`inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3.5 text-xs font-semibold transition-colors ${
                isPublisherUnlocked
                  ? 'border-[#0B63F6] bg-[#EEF4FF] text-[#0B63F6] hover:bg-[#DBEAFE]'
                  : 'border-slate-200 bg-white text-[#0F172A] hover:border-[#0B63F6]/40 hover:bg-[#F6F9FE]'
              }`}
            >
              {isPublisherUnlocked ? (
                <LockOpen className="h-3.5 w-3.5" />
              ) : (
                <Lock className="h-3.5 w-3.5 text-[#52627A]" />
              )}
              <span>Publicar</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main content */}
      <main>
        {selectedApp ? (
          <AppDetailView
            app={selectedApp}
            isPublisherUnlocked={isPublisherUnlocked}
            onBack={() => setSelectedAppId(null)}
            onDownload={handleDownloadApp}
            onReviewAdded={handleReviewAdded}
            onEditApp={(appToEdit) => {
              setEditingApp(appToEdit);
              setPublisherModalOpen(true);
            }}
            onDeleteApp={handleDeleteApp}
            onNotify={notify}
          />
        ) : (
          <>
            {/* Search toolbar neatly below header */}
            <div className="border-b border-slate-100 bg-[#F9FBFE]">
              <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <div className="relative w-full sm:max-w-md">
                  <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#52627A]" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar apps, juegos o empresa creadora..."
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white pr-9 pl-10 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#0B63F6] focus:outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Limpiar búsqueda"
                      className="absolute top-1/2 right-2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-[#52627A] hover:bg-slate-100"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-3 text-xs text-[#52627A]">
                  <span>
                    {isPublisherUnlocked
                      ? 'Modo publicador desbloqueado'
                      : 'Modo lectura activo'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{allApps.length} títulos disponibles</span>
                </div>
              </div>
            </div>

            {activeTab === 'home' && (
              <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
                {/* Hero Banner */}
                {!searchQuery && (
                  <section className="relative overflow-hidden rounded-3xl border border-[#DBE5F1] bg-[#EEF4FF]">
                    <img
                      src={HERO_BANNER_IMAGE}
                      alt="Aplicaciones y juegos destacados en NICEMOB"
                      referrerPolicy="no-referrer"
                      className="h-[300px] w-full object-cover object-center sm:h-[340px]"
                    />
                    <div
                      className="absolute inset-0 bg-gradient-to-r from-white via-white/90 to-white/15 sm:via-white/80"
                      aria-hidden="true"
                    />
                    <div className="absolute inset-0 flex flex-col justify-center p-6 sm:max-w-lg sm:p-10">
                      <p className="text-xs font-semibold text-[#0B63F6]">
                        Modo Inicio · Tienda oficial
                      </p>
                      <h1 className="mt-2 font-display text-2xl font-extrabold leading-tight tracking-tight text-[#0F172A] [text-wrap:balance] sm:text-4xl">
                        Apps y juegos verificados en un solo lugar
                      </h1>
                      <p className="mt-2.5 text-sm leading-relaxed text-[#334155]">
                        Explora el catálogo disponible, revisa el ranking del Top 100 al 1 y consulta la empresa creadora y versión original de cada título.
                      </p>
                      <div className="mt-5 flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={() => handleSelectNav('top100')}
                          className="inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-xl bg-[#0B63F6] px-5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#094EC7]"
                        >
                          Ver Top 100 al 1
                          <ArrowRight className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSelectNav('games')}
                          className="inline-flex h-11 items-center whitespace-nowrap rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold text-[#0F172A] transition-colors hover:bg-[#F6F9FE]"
                        >
                          Explorar juegos
                        </button>
                      </div>
                    </div>
                  </section>
                )}

                {/* Empty store notice OR populated sections */}
                {!loadingRemote && allApps.length === 0 ? (
                  <section className="mt-10 rounded-3xl border border-dashed border-[#BFDBFE] bg-[#F6F9FE] px-6 py-16 text-center">
                    <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EEF4FF] text-[#0B63F6]">
                      <Download className="h-7 w-7" />
                    </div>
                    <h2 className="font-display text-xl font-bold text-[#0F172A]">
                      NICEMOB está vacía por ahora
                    </h2>
                    <p className="mx-auto mt-2 max-w-md text-sm text-[#52627A]">
                      No hay ninguna app ni juego publicado todavía. Los visitantes ven la tienda en modo lectura; para subir el primer APK ingresa a Publicar con tu contraseña.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingApp(null);
                        setPublisherModalOpen(true);
                      }}
                      className="mt-6 inline-flex h-11 items-center gap-2 rounded-xl bg-[#0B63F6] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#094EC7]"
                    >
                      {isPublisherUnlocked ? <LockOpen className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                      Publicar primer APK
                    </button>
                  </section>
                ) : (
                  <>
                    {/* Top Downloads Horizontal Strip (Juegos con más descargas) */}
                    <section className={searchQuery ? '' : 'mt-10'}>
                      <div className="mb-4 flex items-end justify-between gap-4">
                        <div>
                          <h2 className="font-display text-lg font-bold tracking-tight text-[#0F172A] sm:text-xl">
                            Juegos con más descargas
                          </h2>
                          <p className="text-xs text-[#52627A] sm:text-sm">
                            Los títulos favoritos de la comunidad en NICEMOB
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleSelectNav('top100')}
                          className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-semibold text-[#0B63F6] hover:underline sm:text-sm"
                        >
                          Ver Top 100 al 1
                          <ChevronRight className="h-4 w-4" />
                        </button>
                      </div>

                      {topGamesPreview.length === 0 ? (
                        <p className="py-8 text-sm text-[#52627A]">Aún no hay juegos publicados.</p>
                      ) : (
                        <div className="no-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2">
                          {topGamesPreview.map((game) => (
                            <FeaturedGameCard key={game.id} app={game} onSelect={handleSelectApp} />
                          ))}
                        </div>
                      )}
                    </section>

                    {/* Apps disponibles section */}
                    <section className="mt-10 border-t border-slate-100 pt-8">
                      <div className="mb-4 flex items-end justify-between gap-4">
                        <div>
                          <h2 className="font-display text-lg font-bold tracking-tight text-[#0F172A] sm:text-xl">
                            Apps disponibles
                          </h2>
                          <p className="text-xs text-[#52627A] sm:text-sm">
                            Aplicaciones subidas por el administrador de NICEMOB
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleSelectNav('apps')}
                          className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-semibold text-[#0B63F6] hover:underline sm:text-sm"
                        >
                          Ver todas
                          <ChevronRight className="h-4 w-4" />
                        </button>
                      </div>

                      {homeAppsGrid.length === 0 ? (
                        <p className="py-8 text-sm text-[#52627A]">Aún no hay apps publicadas.</p>
                      ) : (
                        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                          {homeAppsGrid.map((app) => (
                            <AppCard key={app.id} app={app} onSelect={handleSelectApp} />
                          ))}
                        </div>
                      )}
                    </section>

                    {/* Juegos disponibles section */}
                    <section className="mt-10 border-t border-slate-100 pt-8">
                      <div className="mb-4 flex items-end justify-between gap-4">
                        <div>
                          <h2 className="font-display text-lg font-bold tracking-tight text-[#0F172A] sm:text-xl">
                            Juegos disponibles
                          </h2>
                          <p className="text-xs text-[#52627A] sm:text-sm">
                            Juegos publicados en formato APK
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleSelectNav('games')}
                          className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-semibold text-[#0B63F6] hover:underline sm:text-sm"
                        >
                          Ver todos
                          <ChevronRight className="h-4 w-4" />
                        </button>
                      </div>

                      {homeGamesGrid.length === 0 ? (
                        <p className="py-8 text-sm text-[#52627A]">Aún no hay juegos publicados.</p>
                      ) : (
                        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                          {homeGamesGrid.map((app) => (
                            <AppCard key={app.id} app={app} onSelect={handleSelectApp} />
                          ))}
                        </div>
                      )}
                    </section>
                  </>
                )}
              </div>
            )}

            {activeTab === 'top100' && (
              <TopChartsView
                apps={allApps}
                searchQuery={searchQuery}
                onSelectApp={handleSelectApp}
                onDownloadApp={handleDownloadApp}
              />
            )}

            {(activeTab === 'apps' || activeTab === 'games') && (
              <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
                <div className="border-b border-slate-200 pb-5">
                  <p className="text-xs font-semibold text-[#0B63F6]">
                    {activeTab === 'apps' ? 'Catálogo de aplicaciones' : 'Catálogo de juegos'}
                  </p>
                  <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">
                    {activeTab === 'apps' ? 'Apps disponibles' : 'Juegos disponibles'}
                  </h1>

                  <div className="no-scrollbar mt-4 flex items-center gap-1.5 overflow-x-auto pb-1">
                    {availableCategories.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setSelectedCategory(cat)}
                        className={`whitespace-nowrap shrink-0 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                          selectedCategory === cat
                            ? 'bg-[#0B63F6] text-white'
                            : 'bg-[#F2F6FC] text-[#52627A] hover:bg-[#E5EEF9] hover:text-[#0F172A]'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                {loadingRemote && filteredCatalog.length === 0 ? (
                  <p className="py-16 text-center text-sm text-[#52627A]">Cargando catálogo...</p>
                ) : filteredCatalog.length === 0 ? (
                  <p className="py-16 text-center text-sm text-[#52627A]">
                    No se encontraron resultados en esta categoría.
                  </p>
                ) : (
                  <div className="mt-6 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {filteredCatalog.map((app) => (
                      <AppCard key={app.id} app={app} onSelect={handleSelectApp} />
                    ))}
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </main>

      {/* Quiet clean footer */}
      <footer className="mt-16 border-t border-slate-200 bg-[#F9FBFE]">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-xs text-[#52627A] sm:flex-row sm:px-6">
          <div className="flex items-center gap-2.5">
            <NiceMobLogoMark className="h-6 w-6" />
            <span className="font-display text-sm font-bold text-[#0F172A]">NICEMOB</span>
            <span aria-hidden="true">·</span>
            <span>Apps y juegos en modo lectura</span>
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => handleSelectNav('top100')}
              className="hover:text-[#0B63F6]"
            >
              Top 100 al 1
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingApp(null);
                setPublisherModalOpen(true);
              }}
              className="hover:text-[#0B63F6]"
            >
              {isPublisherUnlocked ? 'Panel de publicación' : 'Acceso publicador'}
            </button>
          </div>
        </div>
      </footer>

      {/* Mobile bottom tab bar */}
      <nav
        aria-label="Navegación móvil"
        className="fixed right-0 bottom-0 left-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-md pb-safe md:hidden"
      >
        <div className="grid h-15 grid-cols-4 items-center">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = !selectedApp && activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectNav(item.id)}
                className={`flex h-full flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                  isActive ? 'text-[#0B63F6]' : 'text-[#52627A]'
                }`}
              >
                <Icon className="h-5 w-5" strokeWidth={isActive ? 2.3 : 1.8} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Password-gated Publisher Modal */}
      <PublisherModal
        open={publisherModalOpen}
        isUnlocked={isPublisherUnlocked}
        publisherToken={publisherToken}
        apps={allApps}
        editingApp={editingApp}
        onClose={() => {
          setPublisherModalOpen(false);
          setEditingApp(null);
        }}
        onUnlock={(tok) => setPublisherToken(tok)}
        onLock={() => {
          setPublisherToken('');
          notify('Modo lectura activado', 'La publicación volvió a estar bloqueada.', 'blue');
        }}
        onSaveApp={handleSaveApp}
        onDeleteApp={handleDeleteApp}
        onNotify={notify}
      />

      {/* Toast Notifications */}
      {toasts.length > 0 && (
        <div className="fixed right-4 bottom-20 z-50 flex max-w-sm flex-col gap-2 md:bottom-6">
          {toasts.map((t) => (
            <div
              key={t.id}
              role="status"
              className={`rounded-xl border px-4 py-3 shadow-lg backdrop-blur-xs ${
                t.tone === 'error'
                  ? 'border-red-200 bg-red-50 text-red-900'
                  : t.tone === 'success'
                    ? 'border-[#BFDBFE] bg-[#0F172A] text-white'
                    : 'border-slate-200 bg-white text-[#0F172A]'
              }`}
            >
              <div className="text-sm font-semibold">{t.title}</div>
              {t.description && (
                <div className={`mt-0.5 text-xs ${t.tone === 'success' ? 'text-white/80' : 'text-[#52627A]'}`}>
                  {t.description}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
