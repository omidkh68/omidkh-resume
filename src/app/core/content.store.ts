import { Service, computed, inject } from '@angular/core';
import { I18n } from '../i18n/i18n';
import {
  DetailSubject,
  ItemRef,
  PortfolioContent,
  SectionId,
} from '../content/content.model';
import { PORTFOLIO_CONTENT } from '../content/portfolio.content';

/** Single read-only source for portfolio content. */
@Service()
export class ContentStore {
  private readonly i18n = inject(I18n);

  readonly content = computed<PortfolioContent>(() => PORTFOLIO_CONTENT[this.i18n.locale()]);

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
          if (item?.description) return { kind: 'skill', item, category };
        }
        return null;
      case 'contact': {
        const item = c.contacts.find((p) => p.id === id);
        return item ? { kind: 'contact', item } : null;
      }
    }
  }

  /** Display title of a referenced item. */
  titleOf(ref: ItemRef): string {
    const c = this.content();
    if (ref.section === 'projects') return c.projects.find((p) => p.id === ref.id)?.title ?? '';
    return c.experience.find((e) => e.id === ref.id)?.organisation ?? '';
  }
}
