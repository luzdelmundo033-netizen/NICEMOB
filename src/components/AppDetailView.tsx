import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  ChevronLeft,
  ChevronRight,
  Download,
  Flag,
  Pencil,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type { ComputedApp, ReportReason, ReviewItem } from '../types';
import { AppIcon, IllustratedScreenshot, buildPreviewSlides } from './AppArtwork';
import { StarDisplay, StarPicker } from './StarRating';
import {
  formatCount,
  formatDownloadsLabel,
  formatExactNumber,
  formatRelativeDate,
} from '../lib/format';
import { getSampleReviewsForApp } from '../data/catalog';
import { fetchReviewsForApp, reportReview, submitAppReview } from '../lib/firebase';

interface AppDetailViewProps {
  app: ComputedApp;
  isPublisherUnlocked: boolean;
  onBack: () => void;
  onDownload: (app: ComputedApp) => void;
  onReviewAdded: (appId: string, rating: number) => void;
  onEditApp: (app: ComputedApp) => void;
  onDeleteApp: (app: ComputedApp) => void;
  onNotify: (title: string, description?: string, tone?: 'blue' | 'success' | 'error') => void;
}

const REPORT_REASONS: Array<{ id: ReportReason; label: string }> = [
  { id: 'spam', label: 'Spam o publicidad' },
  { id: 'offensive', label: 'Contenido ofensivo' },
  { id: 'misleading', label: 'Información falsa' },
  { id: 'other', label: 'Otro motivo' },
];

export function AppDetailView({
  app,
  isPublisherUnlocked,
  onBack,
  onDownload,
  onReviewAdded,
  onEditApp,
  onDeleteApp,
  onNotify,
}: AppDetailViewProps) {
  const [liveReviews, setLiveReviews] = useState<ReviewItem[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(true);
  const [authorName, setAuthorName] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [reportingReview, setReportingReview] = useState<ReviewItem | null>(null);
  const [reportReason, setReportReason] = useState<ReportReason>('spam');
  const [reportDetails, setReportDetails] = useState('');
  const [sendingReport, setSendingReport] = useState(false);
  const [reportedLocalIds, setReportedLocalIds] = useState<Record<string, boolean>>({});

  const galleryRef = useRef<HTMLDivElement | null>(null);

  const slides = useMemo(() => buildPreviewSlides(app), [app]);
  const sampleReviews = useMemo(() => getSampleReviewsForApp(app), [app]);

  useEffect(() => {
    let active = true;
    setLoadingReviews(true);
    fetchReviewsForApp(app.id)
      .then((items) => {
        if (active) setLiveReviews(items);
      })
      .catch(() => {
        if (active) setLiveReviews([]);
      })
      .finally(() => {
        if (active) setLoadingReviews(false);
      });
    return () => {
      active = false;
    };
  }, [app.id]);

  const allReviews = useMemo(() => [...liveReviews, ...sampleReviews], [liveReviews, sampleReviews]);

  const starDistribution = useMemo(() => {
    const counts = [0, 0, 0, 0, 0];
    for (const r of liveReviews) {
      const idx = Math.min(4, Math.max(0, Math.round(r.rating) - 1));
      counts[idx] += 1;
    }
    const maxC = Math.max(...counts, 1);
    return [5, 4, 3, 2, 1].map((stars) => ({
      stars,
      count: counts[stars - 1],
      pct: liveReviews.length === 0 ? 0 : Math.round((counts[stars - 1] / maxC) * 100),
    }));
  }, [liveReviews]);

  const scrollGallery = (dir: -1 | 1) => {
    if (!galleryRef.current) return;
    galleryRef.current.scrollBy({ left: dir * 360, behavior: 'smooth' });
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!comment.trim()) {
      onNotify('Escribe tu comentario', 'Agrega una opinión antes de enviar tu reseña.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const created = await submitAppReview({
        appId: app.id,
        authorName: authorName.trim() || 'Usuario NICEMOB',
        rating,
        comment: comment.trim(),
      });
      setLiveReviews((prev) => [created, ...prev]);
      onReviewAdded(app.id, rating);
      setComment('');
      setAuthorName('');
      setRating(5);
      onNotify('Reseña publicada', 'Gracias por calificar esta aplicación.', 'success');
    } catch {
      onNotify('No se pudo enviar', 'Revisa tu conexión e inténtalo de nuevo.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportingReview) return;
    setSendingReport(true);
    try {
      if (reportingReview.isLive) {
        await reportReview({
          reviewId: reportingReview.id,
          appId: app.id,
          reason: reportReason,
          details: reportDetails,
        });
        setLiveReviews((prev) =>
          prev.map((r) =>
            r.id === reportingReview.id
              ? { ...r, reported: true, reportCount: r.reportCount + 1 }
              : r,
          ),
        );
      }
      setReportedLocalIds((prev) => ({ ...prev, [reportingReview.id]: true }));
      setReportingReview(null);
      setReportDetails('');
      setReportReason('spam');
      onNotify('Reporte enviado', 'El equipo revisará este comentario.', 'success');
    } catch {
      onNotify('Error al reportar', 'No se pudo registrar el reporte.', 'error');
    } finally {
      setSendingReport(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
      {/* Top back navigation */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex h-10 items-center gap-2 rounded-xl px-2 text-sm font-semibold text-[#52627A] transition-colors hover:bg-[#F2F6FC] hover:text-[#0F172A]"
        >
          <ArrowLeft className="h-4 w-4" />
          Volver
        </button>

        {isPublisherUnlocked && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onEditApp(app)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-[#F6F9FE]"
            >
              <Pencil className="h-3.5 w-3.5 text-[#0B63F6]" />
              Editar
            </button>
            <button
              type="button"
              onClick={() => onDeleteApp(app)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Eliminar
            </button>
          </div>
        )}
      </div>

      {/* 1. App Identity: Logo, Title, Company & Original Version, Blue Download Button */}
      <section className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-4 sm:gap-6">
          <AppIcon app={app} size="xl" />
          <div className="min-w-0">
            <h1 className="font-display text-2xl font-bold tracking-tight text-[#0F172A] sm:text-4xl">
              {app.name}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#0B63F6]">
                <Building2 className="h-4 w-4 shrink-0" />
                {app.company}
              </span>
              <span className="text-slate-300" aria-hidden="true">·</span>
              <span className="font-medium text-[#52627A]">
                Versión original {app.originalVersion}
              </span>
            </div>
            <p className="mt-2 max-w-xl text-sm text-[#52627A]">{app.summary}</p>
          </div>
        </div>

        <div className="flex shrink-0 flex-col gap-2 sm:items-end">
          <button
            type="button"
            onClick={() => onDownload(app)}
            className="inline-flex h-12 w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#0B63F6] px-8 text-sm font-semibold text-white shadow-xs transition-all hover:bg-[#094EC7] active:scale-[0.98] sm:w-auto"
          >
            <Download className="h-4 w-4" />
            Descargar APK ({app.sizeLabel})
          </button>
          <span className="max-w-[260px] truncate text-center text-xs text-[#52627A] sm:text-right">
            {app.apkFileName ? `${app.apkFileName} · ` : ''}Ranking #{app.rank} · {app.kind === 'game' ? 'Juego' : 'App'}
          </span>
        </div>
      </section>

      {/* 2. Horizontal Scrollable Stats Strip (Reseñas, Peso, Descargas, Versión original...) */}
      <section aria-label="Estadísticas de la aplicación" className="mt-8 border-y border-slate-200 py-4">
        <div className="no-scrollbar flex snap-x snap-mandatory items-center overflow-x-auto">
          <div className="flex min-w-[140px] shrink-0 snap-start flex-col items-center border-r border-slate-200 px-5 py-1 text-center">
            <div className="flex items-center gap-1 font-display text-base font-bold tabular-nums text-[#0F172A]">
              <span>{app.totalReviews > 0 ? app.averageRating.toFixed(1) : '—'}</span>
              <Star className="h-4 w-4 fill-[#E59500] text-[#E59500]" />
            </div>
            <span className="mt-0.5 text-xs tabular-nums text-[#52627A]">
              {formatCount(app.totalReviews)} {app.totalReviews === 1 ? 'reseña' : 'reseñas'}
            </span>
          </div>

          <div className="flex min-w-[130px] shrink-0 snap-start flex-col items-center border-r border-slate-200 px-5 py-1 text-center">
            <span className="font-display text-base font-bold tabular-nums text-[#0F172A]">
              {app.sizeLabel}
            </span>
            <span className="mt-0.5 text-xs text-[#52627A]">Peso</span>
          </div>

          <div className="flex min-w-[145px] shrink-0 snap-start flex-col items-center border-r border-slate-200 px-5 py-1 text-center">
            <span className="font-display text-base font-bold tabular-nums text-[#0F172A]">
              {formatDownloadsLabel(app.totalDownloads)}
            </span>
            <span className="mt-0.5 text-xs text-[#52627A]">Descargas</span>
          </div>

          <div className="flex min-w-[145px] shrink-0 snap-start flex-col items-center border-r border-slate-200 px-5 py-1 text-center">
            <span className="font-display text-base font-bold text-[#0F172A]">
              {app.originalVersion}
            </span>
            <span className="mt-0.5 text-xs text-[#52627A]">Versión original</span>
          </div>

          <div className="flex min-w-[140px] shrink-0 snap-start flex-col items-center border-r border-slate-200 px-5 py-1 text-center">
            <span className="font-display text-base font-bold text-[#0F172A]">
              {app.ageRating}
            </span>
            <span className="mt-0.5 text-xs text-[#52627A]">Clasificación</span>
          </div>

          <div className="flex min-w-[140px] shrink-0 snap-start flex-col items-center px-5 py-1 text-center">
            <span className="font-display text-base font-bold text-[#0F172A]">
              {app.category}
            </span>
            <span className="mt-0.5 text-xs text-[#52627A]">Categoría</span>
          </div>
        </div>
      </section>

      {/* 3. Screenshots Gallery ("fotos de como es el juego") */}
      <section className="mt-8">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-[#0F172A] sm:text-xl">
            {app.kind === 'game' ? 'Fotos del juego' : 'Capturas de la app'}
          </h2>
          <div className="hidden items-center gap-1.5 sm:flex">
            <button
              type="button"
              onClick={() => scrollGallery(-1)}
              aria-label="Capturas anteriores"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-[#0F172A] transition-colors hover:bg-[#F2F6FC]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollGallery(1)}
              aria-label="Siguientes capturas"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-[#0F172A] transition-colors hover:bg-[#F2F6FC]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div
          ref={galleryRef}
          className="no-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2"
        >
          {slides.map((slide, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setLightboxIdx(idx)}
              className="group relative aspect-video w-[85vw] max-w-[440px] shrink-0 snap-start overflow-hidden rounded-2xl border border-slate-200 bg-[#F2F6FC] text-left transition-transform hover:scale-[1.01] focus-visible:outline-2 focus-visible:outline-[#0B63F6]"
            >
              <IllustratedScreenshot app={app} slide={slide} />
            </button>
          ))}
        </div>
      </section>

      {/* 4. Description & Original Company Box */}
      <section className="mt-8 border-b border-slate-200 pb-8">
        <h2 className="font-display text-lg font-bold text-[#0F172A] sm:text-xl">
          Acerca de {app.name}
        </h2>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[#334155] sm:text-base">
          {app.description}
        </p>
        <div className="mt-5 flex flex-wrap gap-x-8 gap-y-3 text-sm">
          <div>
            <span className="block text-xs text-[#52627A]">Empresa creadora</span>
            <span className="font-semibold text-[#0F172A]">{app.company}</span>
          </div>
          <div>
            <span className="block text-xs text-[#52627A]">Versión original</span>
            <span className="font-semibold text-[#0F172A]">{app.originalVersion}</span>
          </div>
          <div>
            <span className="block text-xs text-[#52627A]">Descargas totales</span>
            <span className="font-semibold tabular-nums text-[#0F172A]">
              {formatExactNumber(app.totalDownloads)}
            </span>
          </div>
        </div>
      </section>

      {/* 5. Comments, Star Rating System & Report Option */}
      <section className="mt-8">
        <h2 className="font-display text-lg font-bold text-[#0F172A] sm:text-xl">
          Calificaciones y comentarios
        </h2>

        {/* Rating summary + bars */}
        <div className="mt-5 flex flex-col gap-6 rounded-2xl bg-[#F6F9FE] p-5 sm:flex-row sm:items-center sm:p-6">
          <div className="shrink-0 sm:w-36 sm:text-center">
            <div className="font-display text-5xl font-bold leading-none tabular-nums text-[#0F172A]">
              {app.totalReviews > 0 ? app.averageRating.toFixed(1) : '—'}
            </div>
            <div className="mt-2">
              <StarDisplay rating={app.totalReviews > 0 ? app.averageRating : 0} size="sm" />
            </div>
            <p className="mt-1.5 text-xs tabular-nums text-[#52627A]">
              {formatCount(app.totalReviews)} {app.totalReviews === 1 ? 'reseña' : 'reseñas'}
            </p>
          </div>

          <div className="flex-1 space-y-2">
            {starDistribution.map((row) => (
              <div key={row.stars} className="flex items-center gap-3">
                <span className="w-3 text-xs font-semibold tabular-nums text-[#0F172A]">
                  {row.stars}
                </span>
                <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#E2E8F0]">
                  <div
                    className="h-full rounded-full bg-[#0B63F6] transition-all duration-300"
                    style={{ width: `${row.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Write a review form */}
        <form
          onSubmit={handleSubmitReview}
          className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
        >
          <h3 className="font-display text-base font-bold text-[#0F172A]">
            Califica esta {app.kind === 'game' ? 'entrega' : 'aplicación'}
          </h3>
          <div className="mt-3">
            <StarPicker value={rating} onChange={setRating} />
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              maxLength={60}
              placeholder="Tu nombre (opcional)"
              className="h-11 rounded-xl border border-slate-200 bg-[#F9FBFE] px-4 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#0B63F6] focus:bg-white focus:outline-none"
            />
          </div>
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            maxLength={800}
            rows={3}
            required
            placeholder="Comparte tu experiencia con los demás usuarios..."
            className="mt-3 w-full resize-none rounded-xl border border-slate-200 bg-[#F9FBFE] p-4 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#0B63F6] focus:bg-white focus:outline-none"
          />
          <div className="mt-3 flex items-center justify-between gap-3">
            <span className="text-xs text-[#52627A]">
              Reseñas respetuosas · Opción de reportar activa
            </span>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl bg-[#0B63F6] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#094EC7] disabled:opacity-60"
            >
              {submitting ? 'Publicando...' : 'Publicar reseña'}
            </button>
          </div>
        </form>

        {/* Reviews List */}
        <div className="mt-6 divide-y divide-slate-100">
          {loadingReviews ? (
            <div className="py-6 text-sm text-[#52627A]">Cargando comentarios...</div>
          ) : allReviews.length === 0 ? (
            <div className="py-10 text-center text-sm text-[#52627A]">
              Aún no hay comentarios. ¡Sé el primero en calificar con estrellas!
            </div>
          ) : (
            allReviews.map((review) => {
              const isMarkedReported = review.reported || reportedLocalIds[review.id];
              return (
                <article key={review.id} className="py-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EEF4FF] font-display text-sm font-bold text-[#0B63F6]">
                        {review.authorName.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-[#0F172A]">
                          {review.authorName}
                        </div>
                        <div className="mt-0.5 flex items-center gap-2 text-xs text-[#52627A]">
                          <StarDisplay rating={review.rating} size="xs" />
                          <span aria-hidden="true">·</span>
                          <span>{formatRelativeDate(review.createdAtMs)}</span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setReportingReview(review);
                        setReportReason('spam');
                        setReportDetails('');
                      }}
                      className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors ${
                        isMarkedReported
                          ? 'text-red-600 hover:bg-red-50'
                          : 'text-[#52627A] hover:bg-slate-100 hover:text-red-600'
                      }`}
                    >
                      <Flag className="h-3.5 w-3.5" />
                      <span>{isMarkedReported ? 'Reportado' : 'Reportar'}</span>
                    </button>
                  </div>

                  <p className="mt-3 text-sm leading-relaxed text-[#334155]">
                    {review.comment}
                  </p>
                </article>
              );
            })
          )}
        </div>
      </section>

      {/* Lightbox modal for screenshots */}
      {lightboxIdx !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-xs"
          onClick={() => setLightboxIdx(null)}
        >
          <div
            className="relative w-full max-w-4xl overflow-hidden rounded-2xl bg-black shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxIdx(null)}
              aria-label="Cerrar imagen"
              className="absolute top-3 right-3 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-[#0F172A] shadow-md hover:bg-white"
            >
              <X className="h-5 w-5" />
            </button>
            <div className="aspect-video w-full">
              <IllustratedScreenshot app={app} slide={slides[lightboxIdx]} />
            </div>
            {slides.length > 1 && (
              <div className="flex items-center justify-between bg-[#0F172A] px-4 py-3 text-sm text-white">
                <button
                  type="button"
                  onClick={() => setLightboxIdx((lightboxIdx - 1 + slides.length) % slides.length)}
                  className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 hover:bg-white/10"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Anterior
                </button>
                <span className="tabular-nums text-white/80">
                  {lightboxIdx + 1} / {slides.length}
                </span>
                <button
                  type="button"
                  onClick={() => setLightboxIdx((lightboxIdx + 1) % slides.length)}
                  className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 hover:bg-white/10"
                >
                  Siguiente
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Report comment modal */}
      {reportingReview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
          onClick={() => setReportingReview(null)}
        >
          <form
            onSubmit={handleSendReport}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#0F172A]">
                Reportar comentario
              </h3>
              <button
                type="button"
                onClick={() => setReportingReview(null)}
                aria-label="Cerrar"
                className="flex h-9 w-9 items-center justify-center rounded-full text-[#52627A] hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1.5 text-sm text-[#52627A]">
              Indica por qué deseas reportar la reseña de <strong className="text-[#0F172A]">{reportingReview.authorName}</strong>.
            </p>

            <div className="mt-4 space-y-2">
              {REPORT_REASONS.map((opt) => (
                <label
                  key={opt.id}
                  className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-sm font-medium transition-colors ${
                    reportReason === opt.id
                      ? 'border-[#0B63F6] bg-[#EEF4FF] text-[#0A4BC4]'
                      : 'border-slate-200 bg-white text-[#0F172A] hover:bg-[#F6F9FE]'
                  }`}
                >
                  <input
                    type="radio"
                    name="reportReason"
                    value={opt.id}
                    checked={reportReason === opt.id}
                    onChange={() => setReportReason(opt.id)}
                    className="accent-[#0B63F6]"
                  />
                  {opt.label}
                </label>
              ))}
            </div>

            <textarea
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
              maxLength={300}
              rows={2}
              placeholder="Detalles adicionales (opcional)"
              className="mt-3 w-full resize-none rounded-xl border border-slate-200 bg-[#F9FBFE] p-3 text-sm text-[#0F172A] focus:border-[#0B63F6] focus:bg-white focus:outline-none"
            />

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportingReview(null)}
                className="h-10 rounded-xl px-4 text-sm font-semibold text-[#52627A] hover:bg-slate-100"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={sendingReport}
                className="h-10 rounded-xl bg-red-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-red-700 disabled:opacity-60"
              >
                {sendingReport ? 'Enviando...' : 'Enviar reporte'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
