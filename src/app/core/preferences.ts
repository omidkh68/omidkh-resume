import { DOCUMENT } from '@angular/common';
import { DestroyRef, Service, inject, signal } from '@angular/core';

/** Environment preferences exposed as signals. */
@Service()
export class Preferences {
  private readonly win = inject(DOCUMENT).defaultView;
  readonly reducedMotion = signal(false);
  /** Narrow viewport: full-width drawer. */
  readonly compact = signal(false);
  /**
   * Which physical device carries the portfolio. Chosen from layout, not user agent: a portrait viewport
   * up to 700 CSS px wide is a phone-shaped screen where a 1280 px laptop display would be unreadable
   * (the iPhone's 402 pt portrait screen fills it). Landscape phones and tablets keep the MacBook.
   */
  readonly device = signal<'laptop' | 'phone'>('laptop');

  constructor() {
    const win = this.win;
    if (!win || typeof win.matchMedia !== 'function') return;
    const mq = win.matchMedia('(prefers-reduced-motion: reduce)');
    this.reducedMotion.set(mq.matches);
    const onMq = (e: MediaQueryListEvent) => this.reducedMotion.set(e.matches);
    mq.addEventListener('change', onMq);

    const cq = win.matchMedia('(max-width: 700px)');
    this.compact.set(cq.matches);
    const onCq = (e: MediaQueryListEvent) => this.compact.set(e.matches);
    cq.addEventListener('change', onCq);

    const dq = win.matchMedia('(max-width: 700px) and (orientation: portrait)');
    this.device.set(dq.matches ? 'phone' : 'laptop');
    const onDq = (e: MediaQueryListEvent) => this.device.set(e.matches ? 'phone' : 'laptop');
    dq.addEventListener('change', onDq);

    inject(DestroyRef).onDestroy(() => {
      dq.removeEventListener('change', onDq);
      mq.removeEventListener('change', onMq);
      cq.removeEventListener('change', onCq);
    });
  }
}
