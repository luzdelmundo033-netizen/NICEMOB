import React, { useState } from 'react';
import {
  Activity,
  BookOpen,
  Camera,
  Cloud,
  Compass,
  Crosshair,
  Crown,
  Box,
  Gem,
  Layers,
  MessageCircle,
  Music,
  Palette,
  Shield,
  Sparkles,
  Trophy,
  Zap,
  Car,
} from 'lucide-react';
import type { AppListing } from '../types';

function renderGlyph(glyph: string | undefined, sizeClass: string) {
  switch (glyph) {
    case 'dragon':
    case 'sparkles':
      return <Sparkles className={sizeClass} strokeWidth={1.9} />;
    case 'car':
      return <Car className={sizeClass} strokeWidth={1.9} />;
    case 'shield':
      return <Shield className={sizeClass} strokeWidth={1.9} />;
    case 'layers':
      return <Layers className={sizeClass} strokeWidth={1.9} />;
    case 'music':
      return <Music className={sizeClass} strokeWidth={1.9} />;
    case 'cube':
      return <Box className={sizeClass} strokeWidth={1.9} />;
    case 'zap':
      return <Zap className={sizeClass} strokeWidth={1.9} />;
    case 'message':
      return <MessageCircle className={sizeClass} strokeWidth={1.9} />;
    case 'crown':
      return <Crown className={sizeClass} strokeWidth={1.9} />;
    case 'trophy':
      return <Trophy className={sizeClass} strokeWidth={1.9} />;
    case 'gem':
      return <Gem className={sizeClass} strokeWidth={1.9} />;
    case 'camera':
      return <Camera className={sizeClass} strokeWidth={1.9} />;
    case 'crosshair':
      return <Crosshair className={sizeClass} strokeWidth={1.9} />;
    case 'cloud':
      return <Cloud className={sizeClass} strokeWidth={1.9} />;
    case 'book':
      return <BookOpen className={sizeClass} strokeWidth={1.9} />;
    case 'compass':
      return <Compass className={sizeClass} strokeWidth={1.9} />;
    case 'palette':
      return <Palette className={sizeClass} strokeWidth={1.9} />;
    case 'activity':
      return <Activity className={sizeClass} strokeWidth={1.9} />;
    default:
      return <Layers className={sizeClass} strokeWidth={1.9} />;
  }
}

export function NiceMobLogoMark({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="36" height="36" rx="10" fill="#0B63F6" />
      <path
        d="M11 9.5C11 8.34 12.26 7.62 13.26 8.21L27.1 16.36C28.08 16.94 28.08 18.36 27.1 18.94L13.26 27.09C12.26 27.68 11 26.96 11 25.8V9.5Z"
        fill="#FFFFFF"
      />
      <path d="M11 17.65L20.5 12.48L17.4 17.65L20.5 22.82L11 17.65Z" fill="#7CC0FF" />
    </svg>
  );
}

export function AppIcon({
  app,
  size = 'md',
}: {
  app: Pick<AppListing, 'name' | 'iconUrl' | 'iconBg' | 'iconGlyph' | 'accentColor'>;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
}) {
  const [imgError, setImgError] = useState(false);

  const dims = {
    xs: 'w-10 h-10 rounded-xl',
    sm: 'w-12 h-12 rounded-xl',
    md: 'w-14 h-14 rounded-2xl',
    lg: 'w-16 h-16 rounded-2xl',
    xl: 'w-20 h-20 sm:w-24 sm:h-24 rounded-3xl',
  }[size];

  const glyphSize = {
    xs: 'w-5 h-5',
    sm: 'w-6 h-6',
    md: 'w-7 h-7',
    lg: 'w-8 h-8',
    xl: 'w-10 h-10',
  }[size];

  if (app.iconUrl && !imgError) {
    return (
      <div className={`${dims} shrink-0 overflow-hidden border border-slate-200/80 bg-slate-100 shadow-xs`}>
        <img
          src={app.iconUrl}
          alt={`Icono de ${app.name}`}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`${dims} relative shrink-0 overflow-hidden flex items-center justify-center text-white shadow-xs`}
      style={{
        background: `linear-gradient(135deg, ${app.iconBg || '#0B63F6'} 0%, #0F2D6B 100%)`,
      }}
      aria-hidden="true"
    >
      <div
        className="absolute -top-3 -right-3 h-10 w-10 rounded-full opacity-35 blur-xs"
        style={{ backgroundColor: app.accentColor || '#7DD3FC' }}
      />
      <div className="relative z-10">{renderGlyph(app.iconGlyph, glyphSize)}</div>
    </div>
  );
}

export interface PreviewSlide {
  type: 'image' | 'illustrated';
  src?: string;
  label: string;
  variant: number;
}

export function buildPreviewSlides(app: AppListing): PreviewSlide[] {
  const realSlides: PreviewSlide[] = (app.screenshots || [])
    .filter((s) => s.trim().length > 0)
    .map((src, i) => ({
      type: 'image' as const,
      src,
      label: `Captura ${i + 1} de ${app.name}`,
      variant: i,
    }));

  if (realSlides.length >= 3) return realSlides;

  const labels =
    app.kind === 'game'
      ? ['Vista de partida principal', 'Escenarios y niveles', 'Progresión y mejoras']
      : ['Panel principal limpio', 'Funciones organizadas', 'Sincronización instantánea'];

  const needed = Math.max(0, 3 - realSlides.length);
  const illustrated: PreviewSlide[] = Array.from({ length: needed }).map((_, i) => ({
    type: 'illustrated',
    label: labels[(realSlides.length + i) % labels.length],
    variant: realSlides.length + i,
  }));

  return [...realSlides, ...illustrated];
}

export function IllustratedScreenshot({
  app,
  slide,
  compact = false,
}: {
  app: AppListing;
  slide: PreviewSlide;
  compact?: boolean;
}) {
  const [broken, setBroken] = useState(false);

  if (slide.type === 'image' && slide.src && !broken) {
    return (
      <img
        src={slide.src}
        alt={slide.label}
        referrerPolicy="no-referrer"
        onError={() => setBroken(true)}
        className="h-full w-full object-cover"
      />
    );
  }

  const palettes = [
    ['#0B63F6', '#0A2558', '#60A5FA'],
    ['#0284C7', '#0F172A', '#38BDF8'],
    ['#1D4ED8', '#0D3B66', '#93C5FD'],
  ];
  const [c1, c2, c3] = palettes[slide.variant % palettes.length];

  return (
    <div
      className="relative flex h-full w-full flex-col justify-between overflow-hidden p-5 text-white select-none"
      style={{ background: `linear-gradient(135deg, ${c1} 0%, ${c2} 100%)` }}
    >
      {/* Clean geometric background shapes */}
      <svg
        viewBox="0 0 400 225"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-25"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        {slide.variant % 3 === 0 && (
          <>
            <circle cx="320" cy="40" r="110" fill={c3} />
            <path d="M0 170 Q120 120 220 165 T400 130 L400 225 L0 225 Z" fill="#FFFFFF" opacity="0.25" />
          </>
        )}
        {slide.variant % 3 === 1 && (
          <>
            <rect x="210" y="20" width="160" height="120" rx="20" fill="#FFFFFF" opacity="0.18" />
            <rect x="40" y="130" width="220" height="80" rx="16" fill={c3} opacity="0.3" />
            <circle cx="110" cy="60" r="45" fill={c3} opacity="0.4" />
          </>
        )}
        {slide.variant % 3 === 2 && (
          <>
            <polygon points="260,0 400,0 400,225 180,225" fill={c3} opacity="0.24" />
            <circle cx="70" cy="180" r="85" fill="#FFFFFF" opacity="0.16" />
          </>
        )}
      </svg>

      {/* Simulated clean preview header */}
      <div className="relative z-10 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/20 backdrop-blur-xs">
            {renderGlyph(app.iconGlyph, 'w-4 h-4 text-white')}
          </div>
          <div>
            <div className="text-xs font-semibold leading-tight text-white">{app.name}</div>
            <div className="text-[11px] text-white/75">{app.category}</div>
          </div>
        </div>
        <span className="text-[11px] font-medium text-white/80">{app.originalVersion}</span>
      </div>

      {/* Center stylized UI/Scene representation */}
      <div className="relative z-10 mt-auto flex flex-col gap-1.5">
        {!compact && (
          <div className="mb-1 flex gap-2">
            <div className="h-2 w-14 rounded-full bg-white/70" />
            <div className="h-2 w-8 rounded-full bg-white/35" />
            <div className="h-2 w-10 rounded-full bg-white/25" />
          </div>
        )}
        <div className="font-display text-base font-bold leading-snug tracking-tight text-white sm:text-lg">
          {slide.label}
        </div>
        <p className="line-clamp-2 max-w-xs text-xs text-white/85">{app.summary}</p>
      </div>
    </div>
  );
}
