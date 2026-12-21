import { DeviceKind } from './device';

/** Viewports at or below this width use the full-width drawer. */
export const COMPACT_MAX_WIDTH = 700;

/**
 * Logical CSS pixel size of the screen element per device. Aspect ratios match the physical
 * displays: 16:10 MacBook (344.7 x 215.4 mm) and iPhone 17 Pro (402 x 874 pt, 66.9 x 145.4 mm).
 */
export const SCREEN_RESOLUTION: Record<DeviceKind, { readonly width: number; readonly height: number }> = {
  laptop: { width: 1280, height: 800 },
  phone: { width: 402, height: 874 },
};

/**
 * Width of the detail drawer in CSS px. Must stay in sync with `--drawer-w` in styles.css;
 * returns 0 when the drawer covers the full width (no camera shift is useful then).
 */
export function drawerWidthFor(viewportWidth: number): number {
  if (viewportWidth <= COMPACT_MAX_WIDTH) return 0;
  return Math.min(520, Math.max(380, viewportWidth * 0.34));
}
