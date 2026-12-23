import type { AppListing, ReviewItem } from '../types';

export const HERO_BANNER_IMAGE = '/src/assets/images/nicemob_hero_banner_1797994286181.jpg';
export const SHOT_RACING_IMAGE = '/src/assets/images/game_shot_racing_1797994286793.jpg';
export const SHOT_FANTASY_IMAGE = '/src/assets/images/game_shot_fantasy_1797994287130.jpg';
export const SHOT_TACTICS_IMAGE = '/src/assets/images/game_shot_tactics_1797994286758.jpg';
export const SHOT_STUDIO_IMAGE = '/src/assets/images/app_shot_studio_1797994286123.jpg';
export const ICON_DRAGON_IMAGE = '/src/assets/images/game_icon_spotlight_1797994286019.jpg';

export const APP_CATEGORIES = [
  'Acción',
  'Aventura',
  'Estrategia',
  'Carreras',
  'Deportes',
  'Puzzle',
  'Social',
  'Música',
  'Productividad',
  'Fotografía',
  'Herramientas',
  'Educación',
] as const;

// NICEMOB starts completely empty with zero preloaded apps or games.
export const BASE_CATALOG: AppListing[] = [];

export function getSampleReviewsForApp(_app: AppListing): ReviewItem[] {
  return [];
}
