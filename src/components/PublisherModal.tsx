import React, { useEffect, useState } from 'react';
import {
  Check,
  Eye,
  EyeOff,
  FileUp,
  Flag,
  ImagePlus,
  Lock,
  LockOpen,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { AppKind, AppListing, ComputedApp, ReviewItem } from '../types';
import { APP_CATEGORIES } from '../data/catalog';
import {
  compressImageFile,
  formatBytesLabel,
  generateSafeId,
  parseSizeToMB,
  verifyPublisherPassword,
} from '../lib/format';
import { saveApkFile } from '../lib/apkStore';
import {
  deleteReviewWithPassword,
  dismissReviewReport,
  fetchReportedReviews,
} from '../lib/firebase';
import { AppIcon } from './AppArtwork';

interface PublisherModalProps {
  open: boolean;
  isUnlocked: boolean;
  publisherToken: string;
  apps: ComputedApp[];
  editingApp: ComputedApp | null;
  onClose: () => void;
  onUnlock: (token: string) => void;
  onLock: () => void;
  onSaveApp: (data: Omit<AppListing, 'createdAtMs' | 'updatedAtMs'>, isUpdate: boolean) => Promise<void>;
  onDeleteApp: (app: ComputedApp) => Promise<void>;
  onNotify: (title: string, description?: string, tone?: 'blue' | 'success' | 'error') => void;
}

type StudioTab = 'publish' | 'manage' | 'reports';

export function PublisherModal({
  open,
  isUnlocked,
  publisherToken,
  apps,
  editingApp,
  onClose,
  onUnlock,
  onLock,
  onSaveApp,
  onDeleteApp,
  onNotify,
}: PublisherModalProps) {
  const [passwordInput, setPasswordInput] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [authError, setAuthError] = useState('');
  const [checking, setChecking] = useState(false);

  const [tab, setTab] = useState<StudioTab>('publish');
  const [saving, setSaving] = useState(false);
  const [manageQuery, setManageQuery] = useState('');

  // Form state
  const [formId, setFormId] = useState<string | null>(null);
  const [isCustomFlag, setIsCustomFlag] = useState(true);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<AppKind>('game');
  const [category, setCategory] = useState<string>('Acción');
  const [company, setCompany] = useState('');
  const [originalVersion, setOriginalVersion] = useState('v1.0.0');
  const [sizeLabel, setSizeLabel] = useState('0 MB');
  const [apkFile, setApkFile] = useState<File | null>(null);
  const [apkFileName, setApkFileName] = useState('');
  const [apkSizeBytes, setApkSizeBytes] = useState(0);
  const [ageRating, setAgeRating] = useState('Todos');
  const [summary, setSummary] = useState('');
  const [description, setDescription] = useState('');
  const [downloadUrl, setDownloadUrl] = useState('');
  const [iconUrl, setIconUrl] = useState('');
  const [iconBg, setIconBg] = useState('#0B63F6');
  const [screenshots, setScreenshots] = useState<string[]>([]);
  const [newShotUrl, setNewShotUrl] = useState('');

  // Reports moderation state
  const [reportedReviews, setReportedReviews] = useState<ReviewItem[]>([]);
  const [loadingReports, setLoadingReports] = useState(false);

  const resetForm = () => {
    setFormId(null);
    setIsCustomFlag(true);
    setName('');
    setKind('game');
    setCategory('Acción');
    setCompany('');
    setOriginalVersion('v1.0.0');
    setSizeLabel('0 MB');
    setApkFile(null);
    setApkFileName('');
    setApkSizeBytes(0);
    setAgeRating('Todos');
    setSummary('');
    setDescription('');
    setDownloadUrl('');
    setIconUrl('');
    setIconBg('#0B63F6');
    setScreenshots([]);
    setNewShotUrl('');
  };

  useEffect(() => {
    if (!open) return;
    if (editingApp) {
      setTab('publish');
      setFormId(editingApp.id);
      setIsCustomFlag(editingApp.isCustom);
      setName(editingApp.name);
      setKind(editingApp.kind);
      setCategory(editingApp.category);
      setCompany(editingApp.company);
      setOriginalVersion(editingApp.originalVersion);
      setSizeLabel(editingApp.sizeLabel);
      setApkFile(null);
      setApkFileName(editingApp.apkFileName || '');
      setApkSizeBytes(editingApp.apkSizeBytes || 0);
      setAgeRating(editingApp.ageRating);
      setSummary(editingApp.summary);
      setDescription(editingApp.description);
      setDownloadUrl(editingApp.downloadUrl);
      setIconUrl(editingApp.iconUrl);
      setIconBg(editingApp.iconBg || '#0B63F6');
      setScreenshots(editingApp.screenshots || []);
    } else {
      resetForm();
    }
  }, [open, editingApp]);

  useEffect(() => {
    if (!open || !isUnlocked || tab !== 'reports') return;
    setLoadingReports(true);
    fetchReportedReviews()
      .then(setReportedReviews)
      .catch(() => setReportedReviews([]))
      .finally(() => setLoadingReports(false));
  }, [open, isUnlocked, tab]);

  if (!open) return null;

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setChecking(true);
    setAuthError('');
    try {
      const ok = await verifyPublisherPassword(passwordInput.trim());
      if (!ok) {
        setAuthError('Contraseña incorrecta. Sigues en modo lectura.');
        return;
      }
      onUnlock(passwordInput.trim());
      setPasswordInput('');
      onNotify('Modo publicador activado', 'Ahora puedes publicar, editar y moderar en NICEMOB.', 'success');
    } catch {
      setAuthError('No se pudo verificar la contraseña.');
    } finally {
      setChecking(false);
    }
  };

  const handlePickIcon = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file, 180, 0.78);
      setIconUrl(dataUrl);
    } catch {
      onNotify('Error con el icono', 'Intenta con una imagen JPG o PNG válida.', 'error');
    }
  };

  const handlePickScreenshots = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 6 - screenshots.length);
    if (files.length === 0) return;
    try {
      const compressed: string[] = [];
      for (const f of files) {
        const url = await compressImageFile(f, 720, 0.72);
        compressed.push(url);
      }
      setScreenshots((prev) => [...prev, ...compressed].slice(0, 6));
    } catch {
      onNotify('Error con las fotos', 'No se pudieron procesar algunas imágenes.', 'error');
    }
  };

  const handleAddShotUrl = () => {
    const trimmed = newShotUrl.trim();
    if (!trimmed) return;
    if (screenshots.length >= 6) {
      onNotify('Límite alcanzado', 'Puedes agregar hasta 6 fotos.', 'error');
      return;
    }
    setScreenshots((prev) => [...prev, trimmed]);
    setNewShotUrl('');
  };

  const handlePickApk = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setApkFile(file);
    setApkFileName(file.name);
    setApkSizeBytes(file.size);
    setSizeLabel(formatBytesLabel(file.size));
    if (!name.trim()) {
      const cleanName = file.name.replace(/\.apk$/i, '').replace(/[._-]+/g, ' ').trim();
      if (cleanName) setName(cleanName.slice(0, 80));
    }
    onNotify('APK seleccionado', `${file.name} (${formatBytesLabel(file.size)})`, 'blue');
  };

  const handlePublishSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !company.trim()) {
      onNotify('Campos obligatorios', 'Ingresa el nombre y la empresa creadora.', 'error');
      return;
    }
    if (!apkFile && !apkFileName && !downloadUrl.trim()) {
      onNotify(
        'Falta el archivo APK',
        'Selecciona un archivo APK desde tu dispositivo o pega un enlace directo.',
        'error',
      );
      return;
    }
    setSaving(true);
    try {
      const id = formId || generateSafeId('pub');
      let storageMode: 'indexeddb' | 'memory' | null = null;
      if (apkFile) {
        storageMode = await saveApkFile(id, apkFile);
      }

      const finalSizeLabel = sizeLabel.trim() || (apkSizeBytes > 0 ? formatBytesLabel(apkSizeBytes) : '0 MB');
      const finalSizeMB = apkSizeBytes > 0 ? apkSizeBytes / (1024 * 1024) : parseSizeToMB(finalSizeLabel);

      await onSaveApp(
        {
          id,
          name: name.trim(),
          kind,
          category,
          company: company.trim(),
          originalVersion: originalVersion.trim() || 'v1.0.0',
          sizeLabel: finalSizeLabel,
          sizeBytesMB: finalSizeMB,
          apkFileName: apkFileName.trim() || `${name.trim().replace(/\s+/g, '-')}.apk`,
          apkSizeBytes,
          baseDownloads: 0,
          baseReviews: 0,
          baseRating: 5,
          ageRating: ageRating.trim() || 'Todos',
          summary: summary.trim() || `${name.trim()} creado por ${company.trim()}.`,
          description:
            description.trim() ||
            `${name.trim()} desarrollado por ${company.trim()} (${originalVersion.trim() || 'v1.0.0'}).`,
          downloadUrl: downloadUrl.trim(),
          iconUrl: iconUrl.trim(),
          iconBg,
          screenshots,
          isCustom: formId ? isCustomFlag : true,
          deleted: false,
        },
        Boolean(formId),
      );
      if (storageMode === 'memory' && !downloadUrl.trim()) {
        onNotify(
          'APK listo en esta sesión',
          'Por superar el espacio local del navegador, agrega un enlace directo si quieres que otros dispositivos descarguen el APK completo.',
          'blue',
        );
      }
      resetForm();
      onClose();
    } catch {
      // handled in caller
    } finally {
      setSaving(false);
    }
  };

  const filteredManageApps = apps.filter((a) => {
    const q = manageQuery.trim().toLowerCase();
    if (!q) return true;
    return a.name.toLowerCase().includes(q) || a.company.toLowerCase().includes(q);
  });

  const handleDismissReport = async (reviewId: string) => {
    try {
      await dismissReviewReport(reviewId, publisherToken);
      setReportedReviews((prev) => prev.filter((r) => r.id !== reviewId));
      onNotify('Reporte descartado', 'El comentario se mantiene publicado.', 'success');
    } catch {
      onNotify('No se pudo actualizar', 'Revisa la conexión e inténtalo nuevamente.', 'error');
    }
  };

  const handleDeleteReportedReview = async (reviewId: string) => {
    try {
      await deleteReviewWithPassword(reviewId, publisherToken);
      setReportedReviews((prev) => prev.filter((r) => r.id !== reviewId));
      onNotify('Comentario eliminado', 'Se removió la reseña reportada.', 'success');
    } catch {
      onNotify('No se pudo eliminar', 'Revisa la conexión e inténtalo nuevamente.', 'error');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div
              className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                isUnlocked ? 'bg-[#EEF4FF] text-[#0B63F6]' : 'bg-slate-100 text-[#52627A]'
              }`}
            >
              {isUnlocked ? <LockOpen className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-[#0F172A] sm:text-lg">
                {isUnlocked ? 'Panel de publicación' : 'Acceso restringido'}
              </h2>
              <p className="text-xs text-[#52627A]">
                {isUnlocked ? 'Edición habilitada en NICEMOB' : 'Modo lectura activo para visitantes'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isUnlocked && (
              <button
                type="button"
                onClick={onLock}
                className="h-9 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-[#52627A] transition-colors hover:bg-slate-100 hover:text-[#0F172A]"
              >
                Bloquear
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar panel"
              className="flex h-9 w-9 items-center justify-center rounded-full text-[#52627A] hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Locked: Read-only Password Gate */}
        {!isUnlocked ? (
          <form onSubmit={handlePasswordSubmit} className="p-6">
            <div className="rounded-xl bg-[#F6F9FE] p-4 text-sm text-[#334155]">
              Para los demás usuarios, <strong className="text-[#0F172A]">NICEMOB</strong> está en{' '}
              <strong className="text-[#0B63F6]">modo lectura</strong>. Para publicar o editar apps y juegos, ingresa la contraseña de publicación.
            </div>

            <label className="mt-5 block text-xs font-semibold text-[#0F172A]">
              Contraseña
            </label>
            <div className="relative mt-1.5">
              <input
                type={showPass ? 'text' : 'password'}
                value={passwordInput}
                onChange={(e) => {
                  setPasswordInput(e.target.value);
                  setAuthError('');
                }}
                autoFocus
                placeholder="Ingresa la contraseña"
                className="h-12 w-full rounded-xl border border-slate-200 bg-white pr-12 pl-4 text-sm text-[#0F172A] focus:border-[#0B63F6] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                aria-label={showPass ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                className="absolute top-1/2 right-2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[#52627A] hover:bg-slate-100"
              >
                {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>

            {authError && (
              <p className="mt-2 text-xs font-medium text-red-600">{authError}</p>
            )}

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="h-11 rounded-xl px-4 text-sm font-semibold text-[#52627A] hover:bg-slate-100"
              >
                Seguir leyendo
              </button>
              <button
                type="submit"
                disabled={checking || !passwordInput.trim()}
                className="h-11 rounded-xl bg-[#0B63F6] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#094EC7] disabled:opacity-60"
              >
                {checking ? 'Verificando...' : 'Desbloquear'}
              </button>
            </div>
          </form>
        ) : (
          <>
            {/* Studio tabs */}
            <div className="flex items-center gap-1 border-b border-slate-200 bg-[#F9FBFE] px-5 py-2 sm:px-6">
              {([
                ['publish', formId ? 'Editar ficha' : 'Publicar nueva'],
                ['manage', 'Gestionar catálogo'],
                ['reports', 'Reportes'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTab(key)}
                  className={`whitespace-nowrap shrink-0 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                    tab === key
                      ? 'bg-white text-[#0B63F6] shadow-xs'
                      : 'text-[#52627A] hover:text-[#0F172A]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="overflow-y-auto p-5 sm:p-6">
              {tab === 'publish' && (
                <form onSubmit={handlePublishSubmit} className="space-y-4">
                  {/* APK file picker supporting >1000 GB */}
                  <div className="rounded-2xl border-2 border-dashed border-[#BFDBFE] bg-[#F6F9FE] p-4 sm:p-5">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-start gap-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0B63F6] text-white">
                          <FileUp className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-[#0F172A]">
                            {apkFileName ? apkFileName : 'Buscar archivo APK para subir'}
                          </div>
                          <div className="mt-0.5 text-xs text-[#52627A]">
                            {apkFileName
                              ? `Peso detectado: ${apkSizeBytes > 0 ? formatBytesLabel(apkSizeBytes) : sizeLabel} · Listo para descarga automática`
                              : 'Soporta archivos APK de cualquier tamaño (incluso mayores a 1000 GB).'}
                          </div>
                        </div>
                      </div>
                      <label className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#0B63F6] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#094EC7]">
                        <FileUp className="h-4 w-4" />
                        {apkFileName ? 'Cambiar APK' : 'Buscar APK'}
                        <input
                          type="file"
                          accept=".apk,application/vnd.android.package-archive"
                          onChange={handlePickApk}
                          className="hidden"
                        />
                      </label>
                    </div>
                    {apkSizeBytes > 100 * 1024 * 1024 && !downloadUrl.trim() && (
                      <p className="mt-3 text-xs text-[#0A4BC4]">
                        Para que otros dispositivos descarguen APKs muy grandes (o mayores a 1000 GB), pega también un enlace directo de descarga abajo.
                      </p>
                    )}
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="text-xs font-semibold text-[#0F172A]">Nombre *</label>
                      <input
                        type="text"
                        required
                        maxLength={80}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Ej: Galactic Racer"
                        className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm focus:border-[#0B63F6] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-[#0F172A]">Tipo *</label>
                      <div className="mt-1 flex gap-1 rounded-xl bg-[#F2F6FC] p-1">
                        {(['game', 'app'] as const).map((k) => (
                          <button
                            key={k}
                            type="button"
                            onClick={() => setKind(k)}
                            className={`flex-1 rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                              kind === k ? 'bg-white text-[#0B63F6] shadow-xs' : 'text-[#52627A]'
                            }`}
                          >
                            {k === 'game' ? 'Juego' : 'App'}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-[#0F172A]">
                        Empresa creadora *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={80}
                        value={company}
                        onChange={(e) => setCompany(e.target.value)}
                        placeholder="Ej: Studio Horizonte"
                        className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm focus:border-[#0B63F6] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-[#0F172A]">
                        Versión original *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={32}
                        value={originalVersion}
                        onChange={(e) => setOriginalVersion(e.target.value)}
                        placeholder="Ej: v2.4.1"
                        className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm focus:border-[#0B63F6] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-[#0F172A]">Categoría</label>
                      <select
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm focus:border-[#0B63F6] focus:outline-none"
                      >
                        {APP_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-[#0F172A]">
                        Peso automático (MB / GB / TB)
                      </label>
                      <div className="mt-1 flex h-10 w-full items-center justify-between rounded-xl border border-slate-200 bg-[#F6F9FE] px-3 text-sm">
                        <span className="font-semibold tabular-nums text-[#0F172A]">
                          {apkSizeBytes > 0 ? formatBytesLabel(apkSizeBytes) : sizeLabel !== '0 MB' ? sizeLabel : 'Se detecta al subir APK'}
                        </span>
                        <span className="text-[11px] font-medium text-[#0B63F6]">Automático</span>
                      </div>
                    </div>
                  </div>

                  {/* Automatic metrics notice */}
                  <div className="rounded-xl bg-[#F6F9FE] px-4 py-3 text-xs leading-relaxed text-[#52627A]">
                    <strong className="text-[#0F172A]">Métricas automáticas:</strong> las{' '}
                    <strong className="text-[#0F172A]">descargas</strong>, el{' '}
                    <strong className="text-[#0F172A]">peso exacto</strong> del APK, la{' '}
                    <strong className="text-[#0F172A]">calificación con estrellas</strong> y el puesto en el{' '}
                    <strong className="text-[#0F172A]">Top 100 al 1</strong> se calculan automáticamente según las interacciones reales de la gente.
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-[#0F172A]">Resumen corto</label>
                    <input
                      type="text"
                      maxLength={180}
                      value={summary}
                      onChange={(e) => setSummary(e.target.value)}
                      placeholder="Una línea describiendo lo mejor de la app o juego"
                      className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm focus:border-[#0B63F6] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-[#0F172A]">Descripción completa</label>
                    <textarea
                      rows={3}
                      maxLength={2500}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Describe características, modos de juego, novedades de la versión original..."
                      className="mt-1 w-full resize-none rounded-xl border border-slate-200 p-3 text-sm focus:border-[#0B63F6] focus:outline-none"
                    />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="text-xs font-semibold text-[#0F172A]">
                        Enlace de descarga (opcional)
                      </label>
                      <input
                        type="url"
                        maxLength={500}
                        value={downloadUrl}
                        onChange={(e) => setDownloadUrl(e.target.value)}
                        placeholder="https://..."
                        className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm focus:border-[#0B63F6] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-[#0F172A]">Clasificación</label>
                      <select
                        value={ageRating}
                        onChange={(e) => setAgeRating(e.target.value)}
                        className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm focus:border-[#0B63F6] focus:outline-none"
                      >
                        <option value="Todos">Todos</option>
                        <option value="+7">+7</option>
                        <option value="+12">+12</option>
                        <option value="+16">+16</option>
                      </select>
                    </div>
                  </div>

                  {/* Icon upload */}
                  <div className="rounded-xl border border-slate-200 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <AppIcon
                          app={{ name: name || 'App', iconUrl, iconBg, iconGlyph: kind === 'game' ? 'sparkles' : 'layers' }}
                          size="sm"
                        />
                        <div>
                          <div className="text-xs font-semibold text-[#0F172A]">Icono de la app</div>
                          <div className="text-xs text-[#52627A]">Sube una imagen o usa un color azul</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={iconBg}
                          onChange={(e) => setIconBg(e.target.value)}
                          aria-label="Color del icono"
                          className="h-9 w-9 cursor-pointer rounded-lg border border-slate-200"
                        />
                        <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-[#EEF4FF] px-3 text-xs font-semibold text-[#0B63F6] hover:bg-[#DBEAFE]">
                          <ImagePlus className="h-3.5 w-3.5" />
                          Subir icono
                          <input type="file" accept="image/*" onChange={handlePickIcon} className="hidden" />
                        </label>
                      </div>
                    </div>
                  </div>

                  {/* Screenshots upload */}
                  <div className="rounded-xl border border-slate-200 p-4">
                    <div className="flex items-center justify-between">
                      <div className="text-xs font-semibold text-[#0F172A]">
                        Fotos / Capturas ({screenshots.length}/6)
                      </div>
                      <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-[#EEF4FF] px-3 text-xs font-semibold text-[#0B63F6] hover:bg-[#DBEAFE]">
                        <Plus className="h-3.5 w-3.5" />
                        Subir fotos
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          onChange={handlePickScreenshots}
                          className="hidden"
                        />
                      </label>
                    </div>
                    <div className="mt-2.5 flex gap-2">
                      <input
                        type="url"
                        value={newShotUrl}
                        onChange={(e) => setNewShotUrl(e.target.value)}
                        placeholder="O pega URL de captura (https://...)"
                        className="h-9 flex-1 rounded-lg border border-slate-200 px-3 text-xs focus:border-[#0B63F6] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleAddShotUrl}
                        className="h-9 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-[#0F172A] hover:bg-[#F6F9FE]"
                      >
                        Agregar
                      </button>
                    </div>
                    {screenshots.length > 0 && (
                      <div className="mt-3 grid grid-cols-3 gap-2">
                        {screenshots.map((shot, idx) => (
                          <div key={idx} className="relative aspect-video overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                            <img src={shot} alt={`Captura ${idx + 1}`} className="h-full w-full object-cover" />
                            <button
                              type="button"
                              onClick={() => setScreenshots((prev) => prev.filter((_, i) => i !== idx))}
                              aria-label="Quitar captura"
                              className="absolute top-1 right-1 flex h-6 w-6 items-center justify-center rounded-full bg-slate-900/75 text-white"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    {formId && (
                      <button
                        type="button"
                        onClick={resetForm}
                        className="h-11 rounded-xl px-4 text-sm font-semibold text-[#52627A] hover:bg-slate-100"
                      >
                        Nueva en blanco
                      </button>
                    )}
                    <button
                      type="submit"
                      disabled={saving}
                      className="h-11 rounded-xl bg-[#0B63F6] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#094EC7] disabled:opacity-60"
                    >
                      {saving
                        ? 'Guardando...'
                        : formId
                          ? 'Guardar cambios'
                          : 'Publicar en NICEMOB'}
                    </button>
                  </div>
                </form>
              )}

              {tab === 'manage' && (
                <div>
                  <input
                    type="search"
                    value={manageQuery}
                    onChange={(e) => setManageQuery(e.target.value)}
                    placeholder="Buscar app o juego para editar o eliminar..."
                    className="h-10 w-full rounded-xl border border-slate-200 px-3.5 text-sm focus:border-[#0B63F6] focus:outline-none"
                  />
                  <div className="mt-4 divide-y divide-slate-100">
                    {filteredManageApps.slice(0, 40).map((item) => (
                      <div key={item.id} className="flex items-center gap-3 py-3">
                        <AppIcon app={item} size="xs" />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-semibold text-[#0F172A]">
                            {item.name}
                          </div>
                          <div className="truncate text-xs text-[#52627A]">
                            {item.company} · {item.originalVersion}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setFormId(item.id);
                            setIsCustomFlag(item.isCustom);
                            setName(item.name);
                            setKind(item.kind);
                            setCategory(item.category);
                            setCompany(item.company);
                            setOriginalVersion(item.originalVersion);
                            setSizeLabel(item.sizeLabel);
                            setApkFile(null);
                            setApkFileName(item.apkFileName || '');
                            setApkSizeBytes(item.apkSizeBytes || 0);
                            setAgeRating(item.ageRating);
                            setSummary(item.summary);
                            setDescription(item.description);
                            setDownloadUrl(item.downloadUrl);
                            setIconUrl(item.iconUrl);
                            setIconBg(item.iconBg || '#0B63F6');
                            setScreenshots(item.screenshots || []);
                            setTab('publish');
                          }}
                          className="inline-flex h-9 items-center gap-1 rounded-lg bg-[#EEF4FF] px-3 text-xs font-semibold text-[#0B63F6] hover:bg-[#DBEAFE]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteApp(item)}
                          className="inline-flex h-9 items-center justify-center rounded-lg px-2.5 text-red-600 hover:bg-red-50"
                          aria-label={`Eliminar ${item.name}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {tab === 'reports' && (
                <div>
                  {loadingReports ? (
                    <p className="py-10 text-center text-sm text-[#52627A]">
                      Cargando comentarios reportados...
                    </p>
                  ) : reportedReviews.length === 0 ? (
                    <div className="py-12 text-center">
                      <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-[#EEF4FF] text-[#0B63F6]">
                        <Check className="h-5 w-5" />
                      </div>
                      <p className="text-sm font-semibold text-[#0F172A]">
                        Sin reportes pendientes
                      </p>
                      <p className="mt-1 text-xs text-[#52627A]">
                        Los comentarios reportados por usuarios aparecerán aquí.
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {reportedReviews.map((rev) => (
                        <div key={rev.id} className="py-4">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <div className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
                                <span>{rev.authorName}</span>
                                <span className="inline-flex items-center gap-1 text-xs font-medium text-red-600">
                                  <Flag className="h-3 w-3" />
                                  {rev.reportCount} {rev.reportCount === 1 ? 'reporte' : 'reportes'}
                                </span>
                              </div>
                              <p className="mt-1 text-sm text-[#334155]">{rev.comment}</p>
                            </div>
                          </div>
                          <div className="mt-3 flex gap-2">
                            <button
                              type="button"
                              onClick={() => handleDismissReport(rev.id)}
                              className="h-8 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-[#0F172A] hover:bg-[#F6F9FE]"
                            >
                              Descartar reporte
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteReportedReview(rev.id)}
                              className="h-8 rounded-lg bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-700"
                            >
                              Eliminar comentario
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
