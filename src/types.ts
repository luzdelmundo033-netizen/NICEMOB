export type AppKind = 'game' | 'app';

export type NavTab = 'home' | 'top100' | 'apps' | 'games';

export type ReportReason = 'spam' | 'offensive' | 'misleading' | 'other';

export interface AppListing {
  id: string;
  name: string;
  kind: AppKind;
  category: string;
  company: string;
  originalVersion: string;
  sizeLabel: string;
  sizeBytesMB: number;
  apkFileName: string;
  apkSizeBytes: number;
  baseDownloads: number;
  baseReviews: number;
  baseRating: number;
  ageRating: string;
  summary: string;
  description: string;
  downloadUrl: string;
  iconUrl: string;
  iconBg: string;
  iconGlyph?: string;
  accentColor?: string;
  screenshots: string[];
  screenshotTheme?: 'racing' | 'fantasy' | 'tactics' | 'studio' | 'action' | 'puzzle' | 'social' | 'music' | 'fitness' | 'creative' | 'sports' | 'tools';
  isCustom: boolean;
  deleted: boolean;
  featured?: boolean;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface AppStatsRecord {
  appId: string;
  extraDownloads: number;
  extraReviews: number;
  extraRatingSum: number;
}

export interface ComputedApp extends AppListing {
  totalDownloads: number;
  totalReviews: number;
  averageRating: number;
  rank: number;
}

export interface ReviewItem {
  id: string;
  appId: string;
  authorName: string;
  rating: number;
  comment: string;
  reportCount: number;
  reported: boolean;
  createdAtMs: number;
  isLive?: boolean;
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  tone?: 'blue' | 'success' | 'error';
}
