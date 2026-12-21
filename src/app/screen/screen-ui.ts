import { Component, DestroyRef, ElementRef, effect, ViewEncapsulation, computed, inject, input, viewChild } from '@angular/core';
import { SECTIONS } from '../content/content.model';
import { I18n } from '../i18n/i18n';
import { NavigationService } from '../core/navigation.service';
import { Preferences } from '../core/preferences';
import { captureLocaleMotion } from './locale-motion';
import { Intro } from './intro';
import { ContactView, ExperienceView, ProjectsView, SkillsView } from './section-views';

/**
 * The bespoke portfolio interface shown on the laptop display. Real, semantic DOM:
 * in 3D mode the runtime parents this element into a CSS3D layer aligned to the display mesh;
 * in the fallback it is simply rendered as a normal page. It is deliberately not an OS UI.
 */
@Component({
  selector: 'app-screen',
  imports: [Intro, ProjectsView, ExperienceView, SkillsView, ContactView],
  styleUrl: './screen-ui.css',
  encapsulation: ViewEncapsulation.None,
  host: {
    '[attr.id]': "companion() ? 'portfolio-screen-phone' : 'portfolio-screen'",
    '[attr.role]': "companion() ? null : 'main'",
    '[attr.aria-hidden]': "companion() ? 'true' : null",
    '[attr.aria-label]': 'companion() ? null : t().screen.label',
    '[class.flat]': 'flat()',
    '[class.phone]': 'phone()',
    '[class.overview]': 'overview()',
    '[attr.dir]': 'i18n.dir()',
    '[attr.lang]': 'i18n.locale()',
  },
  template: `
    <div class="screen-inner">
      @if (current(); as section) {
        <div class="screen-top">
          <p class="brand">{{ t().screen.brand }} <span class="tag">{{ t().screen.placeholderTag }}</span></p>
          <nav [attr.aria-label]="t().screen.sections" class="tabs">
            <button type="button" class="tab home-tab" [attr.aria-label]="t().screen.homeLabel" (click)="nav.goHome(phoneDevice())">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11.5 12 5l8 6.5M6.5 10v9h11v-9" /></svg>
              <span class="tab-text">{{ t().screen.home }}@if (i18n.secondary(); as en) { <span class="alt" lang="en" dir="ltr">{{ en.screen.home }}</span> }</span>
            </button>
            @for (s of sections; track s.id) {
              <button
                type="button"
                class="tab"
                [attr.aria-current]="s.id === section.id ? 'page' : null"
                (click)="nav.openSection(s.id)"
              ><span class="tab-text">{{ t().sections[s.id].label }}@if (i18n.secondary(); as en) { <span class="alt" lang="en" dir="ltr">{{ en.sections[s.id].label }}</span> }</span></button>
            }
          </nav>
        </div>
        <div class="screen-body">
          <div class="view" [attr.data-section]="section.id">
            <h1 [id]="'heading-' + section.id" tabindex="-1" #heading>{{ t().sections[section.id].label }}</h1>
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
  /** Decorative second surface on the iPhone: same content/state, never in the tab order or the a11y tree. */
  readonly companion = input(false);
  protected readonly nav = inject(NavigationService);
  protected readonly i18n = inject(I18n);
  protected readonly t = this.i18n.t;
  protected readonly sections = SECTIONS;
  private readonly prefs = inject(Preferences);
  protected readonly phoneDevice = computed(() => this.prefs.device() === 'phone');
  protected readonly current = computed(() => SECTIONS.find((s) => s.id === this.nav.section()) ?? null);
  private readonly heading = viewChild<ElementRef<HTMLElement>>('heading');
  readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    const off = this.i18n.registerMotion((reduced) => captureLocaleMotion(this.host.nativeElement, reduced));
    inject(DestroyRef).onDestroy(off);
    // The companion is pointer-usable but keyboard users and assistive tech use the primary screen only.
    effect((onCleanup) => {
      if (!this.companion()) return;
      const el = this.host.nativeElement;
      const strip = () => {
        el.querySelectorAll<HTMLElement>('button, a, input, select, textarea, [tabindex]').forEach((n) => n.setAttribute('tabindex', '-1'));
        // Duplicate ids / id references would collide with the primary screen; the companion is aria-hidden anyway.
        el.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
        el.querySelectorAll('[aria-labelledby], [aria-describedby], [aria-controls]').forEach((n) => ['aria-labelledby', 'aria-describedby', 'aria-controls'].forEach((a) => n.removeAttribute(a)));
      };
      strip();
      const mo = new MutationObserver(strip);
      mo.observe(el, { childList: true, subtree: true });
      onCleanup(() => mo.disconnect());
    });
  }

  /** Used by the skip link and drawer focus fallback. */
  focusPrimary(): void {
    const target =
      this.heading()?.nativeElement ??
      this.host.nativeElement.querySelector<HTMLElement>('.nav-card, h1');
    target?.focus({ preventScroll: true });
  }
}
