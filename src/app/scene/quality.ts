export type QualityTier = 'high' | 'medium' | 'low';

export interface QualitySettings {
  readonly tier: QualityTier;
  readonly maxPixelRatio: number;
  readonly shadowMapSize: number;
  readonly antialias: boolean;
}

const SETTINGS: Record<QualityTier, QualitySettings> = {
  high: { tier: 'high', maxPixelRatio: 2, shadowMapSize: 2048, antialias: true },
  medium: { tier: 'medium', maxPixelRatio: 1.5, shadowMapSize: 1024, antialias: true },
  low: { tier: 'low', maxPixelRatio: 1, shadowMapSize: 512, antialias: false },
};

export function settingsFor(tier: QualityTier): QualitySettings {
  return SETTINGS[tier];
}

export function lowerTier(tier: QualityTier): QualityTier | null {
  return tier === 'high' ? 'medium' : tier === 'medium' ? 'low' : null;
}

/** Heuristic starting tier; adaptive downgrade happens at runtime from frame timings. */
export function detectTier(win: Window): QualityTier {
  const nav = win.navigator as Navigator & { deviceMemory?: number };
  const cores = nav.hardwareConcurrency ?? 4;
  const memory = nav.deviceMemory ?? 8;
  const coarse = win.matchMedia('(pointer: coarse)').matches;
  if (memory <= 2 || cores <= 2) return 'low';
  if (coarse || memory <= 4 || cores <= 4) return 'medium';
  return 'high';
}
