import { Location } from '@angular/common';
import { Service, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, map } from 'rxjs';
import { SectionId, isSectionId } from '../content/content.model';

/** `home` = a device is docked on its first (profile + menu) screen; null = wide desk. */
export type FocusTarget = SectionId | 'home' | null;

export type NavPhase = 'desk' | 'approaching' | 'section-focused' | 'detail-open' | 'returning';

/**
 * Coordinated navigation state. The URL is the single source of intent
 * (`/`, `/:section`, `/:section/:itemId`) which gives browser Back/Forward for
 * free. The 3D runtime reports whether the camera is still travelling; phase is
 * derived from both, never stored as loose animation flags.
 */
@Service()
export class NavigationService {
  private readonly router = inject(Router);
  private readonly location = inject(Location);

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  private readonly parsed = computed(() => {
    const segments =
      this.router.parseUrl(this.url()).root.children['primary']?.segments.map((s) => s.path) ?? [];
    const section = isSectionId(segments[0]) ? segments[0] : null;
    return { section, home: segments[0] === 'home' && segments.length === 1, detailId: section ? (segments[1] ?? null) : null };
  });

  /** Intended section; null means the wide desk view. */
  readonly section = computed<SectionId | null>(() => this.parsed().section);
  readonly detailId = computed<string | null>(() => this.parsed().detailId);
  /** The visitor is on the device's first screen with the camera kept on the device (`/home`). */
  readonly home = computed(() => this.parsed().home);
  /** What the camera should be docked on: a section, the device home screen, or nothing (wide desk). */
  readonly focusTarget = computed<FocusTarget>(() => this.section() ?? (this.home() ? 'home' : null));

  /** Section the camera last arrived at (null = desk). Set by the scene bridge. */
  private readonly settledSection = signal<FocusTarget>(null);
  private readonly cameraMoving = signal(false);
  private appDetailDepth = 0;

  readonly phase = computed<NavPhase>(() => {
    const target = this.focusTarget();
    if (this.cameraMoving()) {
      if (target === null) return this.settledSection() === null ? 'desk' : 'returning';
      return this.settledSection() === null ? 'approaching' : this.detailId() ? 'detail-open' : 'section-focused';
    }
    if (target === null) return 'desk';
    return this.detailId() ? 'detail-open' : 'section-focused';
  });

  constructor() {
    // Normalise unknown first segments (e.g. /bogus) back to the desk without a history entry.
    const first = this.router.parseUrl(this.router.url).root.children['primary']?.segments[0]?.path;
    if (first && !isSectionId(first) && first !== 'home') void this.router.navigateByUrl('/', { replaceUrl: true });
  }

  openSection(section: SectionId): void {
    if (this.section() === section && !this.detailId()) return;
    this.appDetailDepth = 0;
    void this.router.navigate(['/', section], { replaceUrl: this.section() === section });
  }

  openDetail(section: SectionId, id: string): void {
    this.appDetailDepth += 1;
    void this.router.navigate(['/', section, id]);
  }

  closeDetail(): void {
    const section = this.section();
    if (!section || !this.detailId()) return;
    if (this.appDetailDepth > 0) {
      this.appDetailDepth -= 1;
      this.location.back();
    } else {
      void this.router.navigate(['/', section], { replaceUrl: true });
    }
  }

  /** Remove a detail segment that no longer resolves, without adding history. */
  dropUnresolvedDetail(): void {
    const section = this.section();
    if (section) void this.router.navigate(['/', section], { replaceUrl: true });
  }

  /**
   * Home: back to the device's first screen (profile + four-entry menu) without leaving the device.
   * Distinct from `backToDesk()`, which restores the wide workspace. Closes any open detail with the section.
   */
  goHome(phoneDocked = false): void {
    this.appDetailDepth = 0;
    if (this.section() === null) return; // already on the first screen
    void this.router.navigate(phoneDocked ? ['/'] : ['/home']);
  }

  /** A device was picked at the desk: dock on its first screen. Already docked: nothing to change. */
  dock(): void {
    if (this.focusTarget() === null) void this.router.navigate(['/home']);
  }

  backToDesk(): void {
    this.appDetailDepth = 0;
    if (this.section() === null && !this.home()) return;
    void this.router.navigate(['/']);
  }

  /** Called by the scene bridge. */
  reportCamera(moving: boolean, settledSection: FocusTarget): void {
    this.cameraMoving.set(moving);
    if (!moving) this.settledSection.set(settledSection);
  }
}
