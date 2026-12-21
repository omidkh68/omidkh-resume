import { Service, computed, inject } from '@angular/core';
import { I18n } from '../i18n/i18n';
import {
  DetailSubject,
  PortfolioContent,
  SectionId,
} from '../content/content.model';
import { HAS_REAL_CONTENT, PORTFOLIO_CONTENT } from '../content/portfolio.content';
import { PREVIEW_FIXTURE } from '../content/preview.fixture';

/** Single read-only source for portfolio content. */
@Service()
export class ContentStore {
  private readonly i18n = inject(I18n);

  /** Neutral, clearly labelled placeholders are used until real content is supplied (Phase 2). */
  readonly content = computed<PortfolioContent>(() => {
    const locale = this.i18n.locale();
    return HAS_REAL_CONTENT ? PORTFOLIO_CONTENT[locale] : PREVIEW_FIXTURE[locale];
  });

  resolve(section: SectionId, id: string): DetailSubject | null {
    const c = this.content();
    switch (section) {
      case 'projects': {
        const item = c.projects.find((p) => p.id === id);
        return item ? { kind: 'project', item } : null;
      }
      case 'experience': {
        const item = c.experience.find((p) => p.id === id);
        return item ? { kind: 'experience', item } : null;
      }
      case 'skills':
        for (const category of c.skillCategories) {
          const item = category.skills.find((s) => s.id === id);
          if (item) return { kind: 'skill', item, category };
        }
        return null;
      case 'contact': {
        const item = c.contacts.find((p) => p.id === id);
        return item ? { kind: 'contact', item } : null;
      }
    }
  }
}
