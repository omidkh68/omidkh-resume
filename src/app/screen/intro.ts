import { NgOptimizedImage } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { SECTIONS } from '../content/content.model';
import { ContentStore } from '../core/content.store';
import { I18n } from '../i18n/i18n';
import { NavigationService } from '../core/navigation.service';
import { ScreenContext } from './screen-context';

@Component({
  selector: 'app-intro',
  imports: [NgOptimizedImage],
  host: { class: 'intro' },
  template: `
    <section class="intro-profile" [attr.aria-labelledby]="ctx.uid + '-name'">
      <div class="portrait">
        @if (profile().portrait; as img) {
          <img [ngSrc]="img.src" [alt]="img.alt" [width]="img.width" [height]="img.height" priority />
        } @else {
          <svg viewBox="0 0 120 120" role="img" [attr.aria-label]="t().intro.portraitAlt">
            <rect width="120" height="120" rx="18" fill="currentColor" opacity=".08" />
            <circle cx="60" cy="46" r="20" fill="currentColor" opacity=".28" />
            <path d="M20 108c4-24 22-36 40-36s36 12 40 36z" fill="currentColor" opacity=".28" />
          </svg>
          <span class="tag">{{ t().intro.portraitSlot }}</span>
        }
      </div>
      <div class="identity">
        <h1 [id]="ctx.uid + '-name'" tabindex="-1" [class.placeholder]="!profile().fullName">
          {{ profile().fullName ?? t().intro.name }}
        </h1>
        <p class="role" [class.placeholder]="!profile().title">
          @for (part of role(); track $index; let last = $last) {<span class="role-part">{{ part }}{{ last ? '' : ' |' }}</span>{{ ' ' }}}
        </p>
      </div>
      @if (profile().summary; as summary) { <p class="bio secondary">{{ summary }}</p> }
      <ul class="chips secondary" [attr.aria-label]="t().intro.skills">
        @for (skill of skills(); track $index) {
          <li [class.placeholder]="!skill.real">{{ skill.label }}</li>
        }
      </ul>
    </section>
    <nav class="intro-nav" [attr.aria-label]="t().intro.nav">
      @for (s of sections; track s.id; let i = $index) {
        <button type="button" class="nav-card" [attr.tabindex]="ctx.tab()" (click)="nav.openSection(s.id)">
          <span class="nav-index" aria-hidden="true">{{ index(i) }}</span>
          <span class="nav-text">
            <span class="nav-label">{{ t().sections[s.id].label }}</span>
            @if (i18n.secondary(); as en) { <span class="nav-alt" lang="en" dir="ltr">{{ en.sections[s.id].label }}</span> }
            <span class="nav-blurb secondary">{{ t().sections[s.id].blurb }}</span>
          </span>
          <svg class="nav-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6" /></svg>
        </button>
      }
    </nav>
  `,
})
export class Intro {
  protected readonly nav = inject(NavigationService);
  protected readonly i18n = inject(I18n);
  protected readonly ctx = inject(ScreenContext);
  protected readonly t = this.i18n.t;
  protected readonly sections = SECTIONS;
  protected index(i: number): string {
    return new Intl.NumberFormat(this.i18n.locale() === 'fa' ? 'fa-IR' : 'en', { minimumIntegerDigits: 2 }).format(i + 1);
  }
  private readonly store = inject(ContentStore);
  protected readonly profile = computed(() => this.store.content().profile);
  /** Each half of the title stays together when the line wraps. */
  protected readonly role = computed(() => (this.profile().title ?? this.t().intro.title).split(' | '));
  protected readonly skills = computed(() => {
    const real = this.profile().coreSkills;
    return real.length
      ? real.map((label) => ({ label, real: true }))
      : [1, 2, 3].map(() => ({ label: this.t().intro.skillSlot, real: false }));
  });
}
