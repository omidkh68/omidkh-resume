import { NgOptimizedImage } from '@angular/common';
import { Component, DestroyRef, ElementRef, ViewEncapsulation, afterRenderEffect, computed, effect, inject, input, viewChild } from '@angular/core';
import { SECTIONS } from '../content/content.model';
import { WALLPAPER } from '../content/wallpaper';
import { ContentStore } from '../core/content.store';
import { I18n } from '../i18n/i18n';
import { NavigationService } from '../core/navigation.service';
import { Preferences } from '../core/preferences';
import { captureLocaleMotion } from './locale-motion';
import { Intro } from './intro';
import { ScreenContext } from './screen-context';
import { ContactView, ExperienceView, ProjectsView, SkillsView } from './section-views';

/**
 * The bespoke portfolio interface shown on the device displays. Real, semantic DOM:
 * in 3D mode the runtime parents this element into a CSS3D layer aligned to the display mesh;
 * in the fallback it is simply rendered as a normal page. It is deliberately not an OS UI.
 */
@Component({
  selector: 'app-screen',
  imports: [NgOptimizedImage, Intro, ProjectsView, ExperienceView, SkillsView, ContactView],
  providers: [ScreenContext],
  styleUrl: './screen-ui.css',
  encapsulation: ViewEncapsulation.None,
  host: {
    '[attr.id]': "companion() ? 'portfolio-screen-phone' : 'portfolio-screen'",
    '[attr.role]': "interactive() ? 'main' : null",
    '[attr.aria-hidden]': "interactive() ? null : 'true'",
    '[attr.aria-label]': 'interactive() ? t().screen.label : null',
    '[class.flat]': 'flat()',
    '[class.phone]': 'phone()',
    '[class.overview]': 'overview()',
    '[class.reading]': 'current() !== null',
    '[attr.dir]': 'i18n.dir()',
    '[attr.lang]': 'i18n.locale()',
  },
  template: `
    <div class="wallpaper" aria-hidden="true"><img [ngSrc]="wallpaper().src" alt="" fill priority /></div>
    <div class="screen-inner">
      @if (current(); as section) {
        <div class="screen-top">
          <p class="brand">{{ store.content().profile.fullName ?? t().screen.label }}</p>
          <nav [attr.aria-label]="t().screen.sections" class="tabs" #tabs>
            <button type="button" class="tab home-tab" [attr.tabindex]="ctx.tab()" [attr.aria-label]="t().screen.homeLabel" (click)="nav.goHome(phoneDevice())">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11.5 12 5l8 6.5M6.5 10v9h11v-9" /></svg>
              <span class="tab-text">{{ t().screen.home }}@if (i18n.secondary(); as en) { <span class="alt" lang="en" dir="ltr">{{ en.screen.home }}</span> }</span>
            </button>
            @for (s of sections; track s.id) {
              <button
                type="button"
                class="tab"
                [attr.tabindex]="ctx.tab()"
                [attr.aria-current]="s.id === section.id ? 'page' : null"
                (click)="nav.openSection(s.id)"
              ><span class="tab-text">{{ t().sections[s.id].label }}@if (i18n.secondary(); as en) { <span class="alt" lang="en" dir="ltr">{{ en.sections[s.id].label }}</span> }</span></button>
            }
          </nav>
        </div>
        <div class="screen-body">
          <div class="view" [attr.data-section]="section.id">
            <h1 tabindex="-1" #heading>{{ t().sections[section.id].label }}</h1>
            <p class="lede">{{ t().sections[section.id].blurb }}</p>
            @switch (section.id) {
              @case ('projects') { <app-projects-view /> }
              @case ('experience') { <app-experience-view /> }
              @case ('skills') { <app-skills-view /> }
              @case ('contact') { <app-contact-view /> }
            }
          </div>
        </div>
      } @else {
        <app-intro />
      }
    </div>
  `,
})
export class ScreenUi {
  readonly flat = input(false);
  /** Rendered on the iPhone display (portrait, rounded corners, Dynamic Island clearance). */
  readonly phone = input(false);
  /** Wide camera shot: large identity + four primary actions, secondary text collapsed. */
  readonly overview = input(false);
  /** The second live surface (the iPhone beside the laptop); same content and state as the primary one. */
  readonly companion = input(false);
  /**
   * This is the screen in use. The other one stays visible and clickable, but keyboard users and assistive
   * technology only ever meet one copy of the content.
   */
  readonly interactive = input(true);
  protected readonly ctx = inject(ScreenContext);
  protected readonly store = inject(ContentStore);
  protected readonly wallpaper = computed(() => (this.phone() ? WALLPAPER.portrait : WALLPAPER.landscape));
  protected readonly nav = inject(NavigationService);
  protected readonly i18n = inject(I18n);
  protected readonly t = this.i18n.t;
  protected readonly sections = SECTIONS;
  private readonly prefs = inject(Preferences);
  protected readonly phoneDevice = computed(() => this.prefs.device() === 'phone');
  protected readonly current = computed(() => SECTIONS.find((s) => s.id === this.nav.section()) ?? null);
  private readonly heading = viewChild<ElementRef<HTMLElement>>('heading');
  private readonly tabs = viewChild<ElementRef<HTMLElement>>('tabs');
  readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    const off = this.i18n.registerMotion((reduced) => captureLocaleMotion(this.host.nativeElement, reduced));
    inject(DestroyRef).onDestroy(off);
    effect(() => this.ctx.interactive.set(this.interactive()));
    afterRenderEffect(() => {
      this.t(); // labels, and so tab widths, follow the language
      this.phone();
      if (this.current()) this.revealCurrentTab();
    });
  }

  /** The phone's section tabs scroll sideways; keep the current one in view. Scrolls only that strip, never the camera layer. */
  private revealCurrentTab(): void {
    const strip = this.tabs()?.nativeElement;
    const tab = strip?.querySelector<HTMLElement>('[aria-current]');
    if (!strip || !tab) return;
    strip.scrollLeft = tab.offsetLeft + tab.offsetWidth / 2 - (strip.offsetLeft + strip.offsetWidth / 2);
  }

  /** Moves focus to this screen's heading (skip link, device change, section change). */
  focusPrimary(): void {
    const target =
      this.heading()?.nativeElement ??
      this.host.nativeElement.querySelector<HTMLElement>('.nav-card, h1');
    target?.focus({ preventScroll: true });
  }
}
