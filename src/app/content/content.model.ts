/**
 * Typed content boundary. The owner's data lives in `portfolio.content.ts`; nothing in the scene or camera
 * code reads these types. Null / empty optional parts are simply not rendered.
 */
export type SectionId = 'projects' | 'experience' | 'skills' | 'contact';

export interface ImageAsset {
  readonly src: string;
  readonly alt: string;
  readonly width: number;
  readonly height: number;
}

export interface Profile {
  readonly fullName: string | null;
  readonly title: string | null;
  /** Two or three sentences for the home screen. */
  readonly summary: string | null;
  readonly coreSkills: readonly string[];
  readonly portrait: ImageAsset | null;
}

export interface ProjectLink {
  readonly label: string;
  readonly url: string;
}

/** Pointer to another item, e.g. where a skill was applied. */
export interface ItemRef {
  readonly section: 'projects' | 'experience';
  readonly id: string;
}

export interface ProjectGroup {
  readonly id: string;
  readonly name: string;
}

export interface ProjectItem {
  readonly id: string;
  /** Id of a ProjectGroup. */
  readonly group: string;
  readonly organisation: string | null;
  readonly title: string;
  readonly summary: string;
  readonly cover: ImageAsset | null;
  readonly gallery: readonly ImageAsset[];
  readonly overview: string;
  readonly contribution: string | null;
  readonly technologies: readonly string[];
  readonly outcomes: readonly string[];
  readonly links: readonly ProjectLink[];
  /** True only for synthetic layout-test entries. */
  readonly isPreview: boolean;
}

export interface ExperienceItem {
  readonly id: string;
  readonly role: string;
  readonly organisation: string;
  readonly period: string;
  readonly summary: string;
  readonly responsibilities: readonly string[];
  readonly achievements: readonly string[];
  readonly technologies: readonly string[];
  readonly isPreview: boolean;
}

export interface EducationItem {
  readonly id: string;
  readonly degree: string;
  readonly school: string;
  readonly period: string;
}

export interface SkillItem {
  readonly id: string;
  readonly name: string;
  /** Null: the skill is listed without a detail view. */
  readonly description: string | null;
  readonly usedIn: readonly ItemRef[];
}

export interface SkillCategory {
  readonly id: string;
  readonly name: string;
  readonly skills: readonly SkillItem[];
  readonly isPreview: boolean;
}

export interface ContactMethod {
  readonly id: string;
  readonly label: string;
  /** Display value, e.g. an address or handle. Null until supplied. */
  readonly value: string | null;
  /** Action target (mailto:, https:, tel:). Null until supplied. */
  readonly href: string | null;
  readonly note: string;
  readonly isPreview: boolean;
}

export interface PortfolioContent {
  readonly profile: Profile;
  readonly projectGroups: readonly ProjectGroup[];
  readonly projects: readonly ProjectItem[];
  readonly experience: readonly ExperienceItem[];
  readonly education: readonly EducationItem[];
  readonly skillCategories: readonly SkillCategory[];
  readonly contacts: readonly ContactMethod[];
}

export interface SectionMeta {
  readonly id: SectionId;
}

/** Stable, language-independent section identifiers (also the URL segments). Labels live in the i18n catalogue. */
export const SECTIONS: readonly SectionMeta[] = [
  { id: 'projects' },
  { id: 'experience' },
  { id: 'skills' },
  { id: 'contact' },
];

export function isSectionId(value: string | undefined | null): value is SectionId {
  return SECTIONS.some((s) => s.id === value);
}

/** A resolved drawer subject. */
export type DetailSubject =
  | { readonly kind: 'project'; readonly item: ProjectItem }
  | { readonly kind: 'experience'; readonly item: ExperienceItem }
  | { readonly kind: 'skill'; readonly item: SkillItem; readonly category: SkillCategory }
  | { readonly kind: 'contact'; readonly item: ContactMethod };
