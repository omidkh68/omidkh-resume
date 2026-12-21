import { Component, inject } from '@angular/core';
import { NgOptimizedImage } from '@angular/common';
import { I18n } from '../i18n/i18n';
import { ContentStore } from '../core/content.store';
import { DetailController } from '../core/detail.controller';
import { SectionId } from '../content/content.model';

/** Shared plumbing for the four section views. */
abstract class SectionView {
  protected readonly store = inject(ContentStore);
  protected readonly t = inject(I18n).t;
  protected readonly detail = inject(DetailController);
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
      <ul class="card-grid">
        @for (p of store.content().projects; track p.id) {
          <li>
            <button type="button" class="card" (click)="open(p.id, $event)">
              <span class="card-media" [class.empty]="!p.cover">
                @if (p.cover; as img) {
                  <img [ngSrc]="img.src" [alt]="img.alt" [width]="img.width" [height]="img.height" />
                } @else {
                  <span class="media-label">{{ t().views.imageSlot }}</span>
                }
              </span>
              <span class="card-title">{{ p.title }}</span>
              <span class="card-text">{{ p.summary }}</span>
              @if (p.isPreview) { <span class="tag">{{ t().views.placeholder }}</span> }
            </button>
          </li>
        }
      </ul>
    } @else {
      <p class="empty">{{ t().views.emptyProjects }}</p>
    }
  `,
})
export class ProjectsView extends SectionView {
  protected readonly section = 'projects';
}

@Component({
  selector: 'app-experience-view',
  template: `
    @if (store.content().experience.length) {
      <ol class="timeline">
        @for (e of store.content().experience; track e.id) {
          <li>
            <button type="button" class="card timeline-item" (click)="open(e.id, $event)">
              <span class="card-meta">{{ e.period }}</span>
              <span class="card-title">{{ e.role }}</span>
              <span class="card-sub">{{ e.organisation }}</span>
              <span class="card-text">{{ e.summary }}</span>
              @if (e.isPreview) { <span class="tag">{{ t().views.placeholder }}</span> }
            </button>
          </li>
        }
      </ol>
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
          <section [attr.aria-labelledby]="'cat-' + c.id" class="skill-group">
            <h2 [id]="'cat-' + c.id">
              {{ c.name }}
              @if (c.isPreview) { <span class="tag">{{ t().views.placeholder }}</span> }
            </h2>
            <ul class="skill-list">
              @for (s of c.skills; track s.id) {
                <li><button type="button" class="pill" (click)="open(s.id, $event)">{{ s.name }}</button></li>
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
            <button type="button" class="card" (click)="open(c.id, $event)">
              <span class="card-title">{{ c.label }}</span>
              <span class="card-text" [class.placeholder]="!c.value">{{ c.value ?? t().views.contactSlot }}</span>
              @if (c.isPreview) { <span class="tag">{{ t().views.placeholder }}</span> }
            </button>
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
}
