import { Locale } from '../i18n/messages';
import { PortfolioContent } from './content.model';

const EMPTY: PortfolioContent = {
  profile: { fullName: null, title: null, coreSkills: [], portrait: null },
  projects: [],
  experience: [],
  skillCategories: [],
  contacts: [],
};

/**
 * PHASE 2 HANDOFF: replace each locale's object with the owner's real content (Persian and English).
 * Leaving every collection empty keeps the layouts in their empty states.
 * Portrait / screenshots go in `public/` and are referenced via ImageAsset.
 * Item ids must be identical across locales so URLs stay stable when the language changes.
 */
export const PORTFOLIO_CONTENT: Record<Locale, PortfolioContent> = { en: EMPTY, fa: EMPTY };

/** True once real data exists; the neutral placeholder content is then never used. */
export const HAS_REAL_CONTENT = false;
