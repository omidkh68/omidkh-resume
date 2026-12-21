import { DOCUMENT } from '@angular/common';
import { Service, computed, effect, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { LOCALES, Locale, MESSAGES } from './messages';

const STORAGE_KEY = 'portfolio.locale';

function stored(win: Window | null): Locale | null {
  try {
    const v = win?.localStorage.getItem(STORAGE_KEY);
    return LOCALES.find((l) => l === v) ?? null;
  } catch {
    return null; // storage blocked: fall through to browser language
  }
}

/** The one locale source of truth: catalogue, document lang/dir, title and persistence. */
@Service()
export class I18n {
  private readonly doc = inject(DOCUMENT);
  private readonly title = inject(Title);
  private readonly win = this.doc.defaultView;

  readonly locale = signal<Locale>(
    stored(this.win) ?? (this.win?.navigator?.language?.toLowerCase().startsWith('fa') ? 'fa' : 'en'),
  );
  readonly t = computed(() => MESSAGES[this.locale()]);
  /** English secondary labels shown next to the Persian primary labels (null in English). */
  readonly secondary = computed(() => (this.locale() === 'fa' ? MESSAGES.en : null));
  readonly dir = computed<'ltr' | 'rtl'>(() => (this.locale() === 'fa' ? 'rtl' : 'ltr'));

  constructor() {
    effect(() => {
      const root = this.doc.documentElement;
      root.lang = this.locale();
      root.dir = this.dir();
      this.title.setTitle(this.t().meta.title);
      this.doc.querySelector('meta[name="description"]')?.setAttribute('content', this.t().meta.description);
    });
  }

  /** Screens register here to animate a switch: `prepare()` runs before the change and returns `play()` for after. */
  private readonly motion = new Set<(reduced: boolean) => () => void>();
  private pending = 0;
  /** Last requested language (differs from `locale` only while a switch is being prepared). */
  private target: Locale = this.locale();

  registerMotion(prepare: (reduced: boolean) => () => void): () => void {
    this.motion.add(prepare);
    return () => this.motion.delete(prepare);
  }

  /**
   * User-initiated language change: loads the target font first (no fallback-face flash), applies the locale,
   * then lets every registered screen glide its elements from the old layout to the new one.
   */
  async change(locale: Locale): Promise<void> {
    const ticket = ++this.pending;
    this.target = locale;
    if (locale === this.locale()) return; // also cancels an older, not-yet-applied request
    if (locale === 'fa') {
      await Promise.race([
        this.doc.fonts?.load('600 16px IranSans', 'پروژه‌ها').catch(() => undefined),
        new Promise((r) => setTimeout(r, 350)),
      ]);
      if (ticket !== this.pending) return; // a newer request superseded this one
    }
    const reduced = this.win?.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const plays = [...this.motion].map((prepare) => prepare(reduced));
    this.set(locale);
    // Wait for Angular to render the new language, then play.
    await new Promise<void>((r) => this.win?.requestAnimationFrame(() => r()) ?? r());
    await Promise.resolve();
    if (ticket === this.pending) for (const play of plays) play();
  }

  set(locale: Locale): void {
    this.target = locale;
    this.locale.set(locale);
    try {
      this.win?.localStorage.setItem(STORAGE_KEY, locale);
    } catch {
      /* preference simply isn't persisted */
    }
  }

  toggle(): void {
    void this.change(this.target === 'en' ? 'fa' : 'en');
  }
}
