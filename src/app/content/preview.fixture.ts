import { Locale } from '../i18n/messages';
import { PortfolioContent } from './content.model';

interface Words {
  readonly project: string;
  readonly projectSummary: string;
  readonly projectSummaryB: string;
  readonly projectSummaryC: string;
  readonly overview: string;
  readonly contribution: string;
  readonly tech: string;
  readonly outcome: string;
  readonly outcomeB: string;
  readonly role: string;
  readonly org: string;
  readonly period: string;
  readonly summary: string;
  readonly summaryB: string;
  readonly responsibility: string;
  readonly achievement: string;
  readonly category: string;
  readonly skill: string;
  readonly skillText: string;
  readonly contact: string;
  readonly contactB: string;
  readonly noteA: string;
  readonly noteB: string;
}

const WORDS: Record<Locale, Words> = {
  en: {
    project: 'Placeholder project', projectSummary: 'Placeholder card used to exercise the grid and drawer.',
    projectSummaryB: 'A second placeholder to show multi-card layout.', projectSummaryC: 'A third placeholder card.',
    overview: 'Overview slot. Describe the project goal and context here.',
    contribution: 'Contribution slot. Describe your role and responsibilities.',
    tech: 'Technology slot', outcome: 'Outcome slot: a measurable result.', outcomeB: 'Outcome slot: another result.',
    role: 'Role title slot', org: 'Organisation slot', period: 'Period slot',
    summary: 'Summary slot for this position.', summaryB: 'Summary slot for a second position.',
    responsibility: 'Responsibility slot.', achievement: 'Achievement slot.',
    category: 'Category slot', skill: 'Skill slot', skillText: 'Context for this skill goes here.',
    contact: 'Contact method slot', contactB: 'Another contact slot',
    noteA: 'No real contact data is bundled yet.', noteB: 'Reserved for a link or address.',
  },
  fa: {
    project: 'پروژه نمونه', projectSummary: 'کارت نمونه برای بررسی چیدمان شبکه و کشوی جزئیات.',
    projectSummaryB: 'کارت نمونه دوم برای نمایش چیدمان چندکارتی.', projectSummaryC: 'کارت نمونه سوم.',
    overview: 'جایگاه معرفی. هدف و زمینه پروژه را اینجا بنویسید.',
    contribution: 'جایگاه نقش. نقش و مسئولیت‌های خود را اینجا شرح دهید.',
    tech: 'جایگاه فناوری', outcome: 'جایگاه نتیجه: یک دستاورد قابل‌اندازه‌گیری.', outcomeB: 'جایگاه نتیجه: دستاورد دیگر.',
    role: 'جایگاه عنوان شغلی', org: 'جایگاه سازمان', period: 'جایگاه دوره',
    summary: 'جایگاه خلاصه این موقعیت شغلی.', summaryB: 'جایگاه خلاصه موقعیت شغلی دوم.',
    responsibility: 'جایگاه مسئولیت.', achievement: 'جایگاه دستاورد.',
    category: 'جایگاه دسته', skill: 'جایگاه مهارت', skillText: 'توضیح این مهارت اینجا قرار می‌گیرد.',
    contact: 'جایگاه راه ارتباطی', contactB: 'جایگاه راه ارتباطی دیگر',
    noteA: 'هنوز اطلاعات تماس واقعی افزوده نشده است.', noteB: 'محل قرارگیری پیوند یا نشانی.',
  },
};

/**
 * SYNTHETIC LAYOUT PLACEHOLDERS. Not the owner's resume: every entry is flagged `isPreview` and rendered with a
 * visible "Placeholder" label. Used while HAS_REAL_CONTENT is false. Ids are identical in every language.
 */
function build(w: Words, n: (i: number) => string): PortfolioContent {
  const proj = (id: string, i: number, summary: string, full: boolean) => ({
    id, title: `${w.project} ${n(i)}`, summary, cover: null, gallery: [],
    overview: full ? w.overview : w.overview.split('.')[0] + '.',
    contribution: full ? w.contribution : w.contribution.split('.')[0] + '.',
    technologies: full ? [w.tech, w.tech, w.tech] : [w.tech],
    outcomes: full ? [w.outcome, w.outcomeB] : [w.outcome],
    links: [], isPreview: true,
  });
  return {
    profile: { fullName: null, title: null, coreSkills: [], portrait: null },
    projects: [
      proj('preview-project-a', 1, w.projectSummary, true),
      proj('preview-project-b', 2, w.projectSummaryB, false),
      proj('preview-project-c', 3, w.projectSummaryC, false),
    ],
    experience: [
      { id: 'preview-role-a', role: w.role, organisation: w.org, period: w.period, summary: w.summary,
        responsibilities: [w.responsibility, w.responsibility], achievements: [w.achievement], technologies: [w.tech], isPreview: true },
      { id: 'preview-role-b', role: w.role, organisation: w.org, period: w.period, summary: w.summaryB,
        responsibilities: [w.responsibility], achievements: [w.achievement], technologies: [w.tech], isPreview: true },
    ],
    skillCategories: [
      { id: 'preview-cat-a', name: `${w.category} ${n(1)}`, isPreview: true, skills: [
        { id: 'preview-skill-a1', name: w.skill, description: w.skillText },
        { id: 'preview-skill-a2', name: w.skill, description: w.skillText } ] },
      { id: 'preview-cat-b', name: `${w.category} ${n(2)}`, isPreview: true, skills: [
        { id: 'preview-skill-b1', name: w.skill, description: w.skillText } ] },
    ],
    contacts: [
      { id: 'preview-contact-a', label: w.contact, value: null, href: null, note: w.noteA, isPreview: true },
      { id: 'preview-contact-b', label: w.contactB, value: null, href: null, note: w.noteB, isPreview: true },
    ],
  };
}

const latin = (i: number) => ['', 'A', 'B', 'C'][i];
const persian = (i: number) => ['', '۱', '۲', '۳'][i];

export const PREVIEW_FIXTURE: Record<Locale, PortfolioContent> = {
  en: build(WORDS.en, latin),
  fa: build(WORDS.fa, persian),
};
