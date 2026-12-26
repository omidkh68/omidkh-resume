import { ImageAsset } from './content.model';

/** Original abstract device backgrounds, rendered by tools/render-wallpaper.mjs. Purely decorative. */
export const WALLPAPER: Record<'landscape' | 'portrait', ImageAsset> = {
  landscape: { src: 'assets/wallpaper/landscape.webp', alt: '', width: 1920, height: 1200 },
  portrait: { src: 'assets/wallpaper/portrait.webp', alt: '', width: 804, height: 1748 },
};
