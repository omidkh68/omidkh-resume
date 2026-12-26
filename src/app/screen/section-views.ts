import { Component, computed, inject } from '@angular/core';
import { NgOptimizedImage } from '@angular/common';
import { I18n } from '../i18n/i18n';
import { ContentStore } from '../core/content.store';
import { DetailController } from '../core/detail.controller';
import { SectionId } from '../content/content.model';
import { ScreenContext } from './screen-context';

/** Shared plumbing for the four section views. */
abstract class SectionView {
  protected readonly store = inject(ContentStore);
  protected readonly t = inject(I18n).t;
  protected readonly detail = inject(DetailController);
  protected readonly ctx = inject(ScreenContext);
  protected abstract readonly section: SectionId;

  protected open(id: string, event: Event): void {
    this.detail.open(this.section, id, event.currentTarget as HTMLElement);
  }
}

@Component({
  selector: 'app-projects-view',
  imports: [NgOptimizedImage],
  template: `
    @if (store.content().projects.length) {
      @for (g of groups(); track g.id) {
        <section class="card-group" [attr.aria-labelledby]="ctx.uid + '-group-' + g.id">
          <h2 [id]="ctx.uid + '-group-' + g.id">{{ g.name }}</h2>
          <ul class="card-grid">
            @for (p of g.projects; track p.id) {
              <li>
                <button type="button" class="card" [attr.tabindex]="ctx.tab()" (click)="open(p.id, $event)">
                  @if (p.cover; as img) {
                    <span class="card-media"><img [ngSrc]="img.src" [alt]="img.alt" [width]="img.width" [height]="img.height" /></span>
                  }
                  <span class="card-title">{{ p.title }}</span>
                  @if (p.organisation) { <span class="card-sub">{{ p.organisation }}</span> }
                  <span class="card-text">{{ p.summary }}</span>
                  @if (p.isPreview) { <span class="tag">{{ t().views.placeholder }}</span> }
                </button>
              </li>
            }
          </ul>
        </section>
      }
    } @else {
      <p class="empty">{{ t().views.emptyProjects }}</p>
    }
  `,
})
export class ProjectsView extends SectionView {
  protected readonly section = 'projects';
  protected readonly groups = computed(() => {
    const { projectGroups, projects } = this.store.content();
    return projectGroups
      .map((g) => ({ ...g, projects: projects.filter((p) => p.group === g.id) }))
      .filter((g) => g.projects.length > 0);
  });
}

@Component({
  selector: 'app-experience-view',
  template: `
    @if (store.content().experience.length) {
      <ol class="timeline">
        @for (e of store.content().experience; track e.id) {
          <li>
            <button type="button" class="card timeline-item" [attr.tabindex]="ctx.tab()" (click)="open(e.id, $event)">
              <span class="card-meta">{{ e.period }}</span>
              <span class="card-title">{{ e.role }}</span>
              <span class="card-sub">{{ e.organisation }}</span>
              <span class="card-text">{{ e.summary }}</span>
              @if (e.isPreview) { <span class="tag">{{ t().views.placeholder }}</span> }
            </button>
          </li>
        }
      </ol>
      @if (store.content().education.length) {
        <section class="education" [attr.aria-labelledby]="ctx.uid + '-education'">
          <h2 [id]="ctx.uid + '-education'">{{ t().views.education }}</h2>
          <ul>
            @for (e of store.content().education; track e.id) {
              <li><span class="card-meta">{{ e.period }}</span><span class="card-title">{{ e.degree }}</span><span class="card-sub">{{ e.school }}</span></li>
            }
          </ul>
        </section>
      }
    } @else {
      <p class="empty">{{ t().views.emptyExperience }}</p>
    }
  `,
})
export class ExperienceView extends SectionView {
  protected readonly section = 'experience';
}

@Component({
  selector: 'app-skills-view',
  template: `
    @if (store.content().skillCategories.length) {
      <div class="skill-groups">
        @for (c of store.content().skillCategories; track c.id) {
          <section [attr.aria-labelledby]="ctx.uid + '-cat-' + c.id" class="skill-group">
            <h2 [id]="ctx.uid + '-cat-' + c.id">
              {{ c.name }}
              @if (c.isPreview) { <span class="tag">{{ t().views.placeholder }}</span> }
            </h2>
            <ul class="skill-list">
              @for (s of c.skills; track s.id) {
                <li>
                  @if (s.description) {
                    <button type="button" class="pill" [attr.tabindex]="ctx.tab()" (click)="open(s.id, $event)">{{ s.name }}</button>
                  } @else {
                    <span class="pill is-static">{{ s.name }}</span>
                  }
                </li>
              }
            </ul>
          </section>
        }
      </div>
    } @else {
      <p class="empty">{{ t().views.emptySkills }}</p>
    }
  `,
})
export class SkillsView extends SectionView {
  protected readonly section = 'skills';
}

@Component({
  selector: 'app-contact-view',
  template: `
    @if (store.content().contacts.length) {
      <ul class="contact-list">
        @for (c of store.content().contacts; track c.id) {
          <li>
            @if (c.href) {
              <a class="card" [href]="c.href" [attr.target]="external(c.href) ? '_blank' : null" [attr.rel]="external(c.href) ? 'noopener noreferrer' : null" [attr.tabindex]="ctx.tab()">
                <span class="card-title">{{ c.label }}</span>
                <span class="card-sub"><bdi dir="ltr">{{ c.value }}</bdi></span>
                <span class="card-text">{{ c.note }}@if (external(c.href)) { <span class="visually-hidden"> ({{ t().views.newTab }})</span> }</span>
              </a>
            } @else {
              <button type="button" class="card" [attr.tabindex]="ctx.tab()" (click)="open(c.id, $event)">
                <span class="card-title">{{ c.label }}</span>
                <span class="card-text placeholder">{{ t().views.contactSlot }}</span>
                @if (c.isPreview) { <span class="tag">{{ t().views.placeholder }}</span> }
              </button>
            }
          </li>
        }
      </ul>
    } @else {
      <p class="empty">{{ t().views.emptyContacts }}</p>
    }
  `,
})
export class ContactView extends SectionView {
  protected readonly section = 'contact';
  protected external(href: string): boolean {
    return href.startsWith('https:');
  }
}
