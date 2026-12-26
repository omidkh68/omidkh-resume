import { Component, inject, input } from '@angular/core';
import { I18n } from '../i18n/i18n';
import { NgOptimizedImage } from '@angular/common';
import { DetailSubject } from '../content/content.model';
import { ContentStore } from '../core/content.store';
import { NavigationService } from '../core/navigation.service';

/** Reusable detail layouts for every item kind. All fields are optional slots. */
@Component({
  selector: 'app-detail-body',
  imports: [NgOptimizedImage],
  styleUrl: './detail-body.css',
  template: `
    @switch (subject().kind) {
      @case ('project') {
        @if (project(); as p) {
          @if (p.isPreview) { <p class="tag">{{ t().detail.notReal }}</p> }
          @if (p.organisation) { <p class="meta">{{ p.organisation }}</p> }
          @if (p.gallery.length || p.isPreview) {
            <section [attr.aria-label]="t().detail.screenshots" class="block">
              <h3>{{ t().detail.screenshots }}</h3>
              <ul class="gallery">
                @for (g of p.gallery; track g.src) {
                  <li><img [ngSrc]="g.src" [alt]="g.alt" [width]="g.width" [height]="g.height" loading="lazy" /></li>
                } @empty {
                  @for (n of slots; track n) {
                    <li class="slot"><span role="img" [attr.aria-label]="t().detail.screenshotSlotLabel">{{ t().detail.screenshotSlot }} {{ n }}</span></li>
                  }
                }
              </ul>
            </section>
          }
          <section class="block"><h3>{{ t().detail.overview }}</h3><p>{{ p.overview }}</p></section>
          @if (p.contribution) { <section class="block"><h3>{{ t().detail.contribution }}</h3><p>{{ p.contribution }}</p></section> }
          @if (p.outcomes.length) {
            <section class="block"><h3>{{ t().detail.outcomes }}</h3><ul class="bullets">@for (o of p.outcomes; track $index) {<li>{{ o }}</li>}</ul></section>
          }
          @if (p.technologies.length) {
            <section class="block"><h3>{{ t().detail.technologies }}</h3><ul class="chips">@for (t of p.technologies; track $index) {<li>{{ t }}</li>}</ul></section>
          }
          @if (p.links.length) {
            <section class="block"><h3>{{ t().detail.links }}</h3>
              <ul class="bullets links">@for (l of p.links; track l.url) {<li><a [href]="l.url" rel="noopener noreferrer" target="_blank" dir="ltr">{{ l.label }}<span class="visually-hidden"> ({{ t().views.newTab }})</span></a></li>}</ul>
            </section>
          }
        }
      }
      @case ('experience') {
        @if (experience(); as e) {
          @if (e.isPreview) { <p class="tag">{{ t().detail.notReal }}</p> }
          <p class="meta"><bdi>{{ e.organisation }}</bdi> · <bdi>{{ e.period }}</bdi></p>
          <section class="block"><h3>{{ t().detail.summary }}</h3><p>{{ e.summary }}</p></section>
          @if (e.achievements.length) {
            <section class="block"><h3>{{ t().detail.achievements }}</h3><ul class="bullets">@for (r of e.achievements; track $index) {<li>{{ r }}</li>}</ul></section>
          }
          <section class="block"><h3>{{ t().detail.responsibilities }}</h3><ul class="bullets">@for (r of e.responsibilities; track $index) {<li>{{ r }}</li>}</ul></section>
          @if (e.technologies.length) {
            <section class="block"><h3>{{ t().detail.technologies }}</h3><ul class="chips">@for (t of e.technologies; track $index) {<li>{{ t }}</li>}</ul></section>
          }
        }
      }
      @case ('skill') {
        @if (skill(); as s) {
          <p class="meta">{{ s.category.name }}</p>
          @if (s.category.isPreview) { <p class="tag">{{ t().detail.notReal }}</p> }
          <section class="block"><h3>{{ t().detail.aboutSkill }}</h3><p>{{ s.item.description }}</p></section>
          @if (s.item.usedIn.length) {
            <section class="block"><h3>{{ t().detail.evidence }}</h3>
              <ul class="refs">
                @for (r of s.item.usedIn; track r.id) {
                  <li><button type="button" (click)="nav.openDetail(r.section, r.id)">{{ store.titleOf(r) }}</button></li>
                }
              </ul>
            </section>
          }
        }
      }
      @case ('contact') {
        @if (contact(); as c) {
          @if (c.isPreview) { <p class="tag">{{ t().detail.notReal }}</p> }
          <section class="block"><h3>{{ t().detail.details }}</h3>
            @if (c.value) { <p><bdi dir="ltr">{{ c.value }}</bdi></p> } @else { <p class="muted">{{ t().detail.contactEmpty }}</p> }
          </section>
          <section class="block"><h3>{{ t().detail.action }}</h3>
            @if (c.href) { <a class="action" [href]="c.href" rel="noopener noreferrer">{{ c.label }}</a> }
            @else { <p class="muted">{{ t().detail.actionEmpty }}</p> }
          </section>
          <section class="block"><h3>{{ t().detail.note }}</h3><p>{{ c.note }}</p></section>
        }
      }
    }
  `,
})
export class DetailBody {
  readonly subject = input.required<DetailSubject>();
  protected readonly t = inject(I18n).t;
  protected readonly nav = inject(NavigationService);
  protected readonly store = inject(ContentStore);
  protected readonly slots = [1, 2, 3];

  protected project() { const s = this.subject(); return s.kind === 'project' ? s.item : null; }
  protected experience() { const s = this.subject(); return s.kind === 'experience' ? s.item : null; }
  protected skill() { const s = this.subject(); return s.kind === 'skill' ? s : null; }
  protected contact() { const s = this.subject(); return s.kind === 'contact' ? s.item : null; }
}
