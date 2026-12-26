import { DOCUMENT } from '@angular/common';
import { Service, inject } from '@angular/core';
import { WALLPAPER } from '../content/wallpaper';
import { ContentStore } from './content.store';
import { I18n } from '../i18n/i18n';

/** A missing image or font must never hold the site back: the screens stay usable without them. */
const GIVE_UP_MS = 6000;

/** Preloads what the device screens need for their first complete paint: current-language fonts and images. */
@Service()
export class ScreenAssets {
  private readonly doc = inject(DOCUMENT);
  private readonly i18n = inject(I18n);
  private readonly store = inject(ContentStore);

  /** Resolves once everything is decoded, failed, or the time limit has passed. */
  async load(): Promise<void> {
    const fa = this.i18n.locale() === 'fa';
    const family = fa ? 'IranSans' : 'OpenSans';
    const sample = fa ? 'پروژه‌ها' : 'Projects';
    const portrait = this.store.content().profile.portrait;
    const urls = [WALLPAPER.landscape.src, WALLPAPER.portrait.src, ...(portrait ? [portrait.src] : [])];
    const jobs: Promise<unknown>[] = [
      ...[400, 600].map((w) => this.doc.fonts?.load(`${w} 16px ${family}`, sample) ?? Promise.resolve()),
      ...urls.map((src) => this.decode(src)),
    ];
    await Promise.race([Promise.allSettled(jobs), new Promise((r) => setTimeout(r, GIVE_UP_MS))]);
  }

  private decode(src: string): Promise<void> {
    const img = this.doc.createElement('img');
    img.src = src; // resolved against <base href>, like every other asset
    return typeof img.decode === 'function' ? img.decode() : Promise.resolve();
  }
}
