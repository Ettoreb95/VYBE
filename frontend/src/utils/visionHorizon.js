// Orizzonti temporali dei post di tipo "visione": codice salvato a DB, chiave i18n e fallback.
export const VISION_HORIZON_OPTIONS = [
  { id: '6m', labelKey: 'feed.vision.h6m', fallback: '6 mesi' },
  { id: '1y', labelKey: 'feed.vision.h1y', fallback: '1 anno' },
  { id: '3y', labelKey: 'feed.vision.h3y', fallback: '3 anni' },
  { id: '5y+', labelKey: 'feed.vision.h5y', fallback: '5+ anni' },
];

export const DEFAULT_VISION_HORIZON = '1y';

export const getVisionHorizonOption = (code) =>
  VISION_HORIZON_OPTIONS.find((option) => option.id === code) || null;
