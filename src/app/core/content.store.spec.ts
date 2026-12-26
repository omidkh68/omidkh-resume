import { TestBed } from '@angular/core/testing';
import { I18n } from '../i18n/i18n';
import { PortfolioContent } from '../content/content.model';
import { PORTFOLIO_CONTENT } from '../content/portfolio.content';
import { ContentStore } from './content.store';

describe('ContentStore', () => {
  it('serves the real profile, with nothing marked as placeholder', () => {
    const c = TestBed.inject(ContentStore).content();
    expect(c.profile.fullName).not.toBeNull();
    expect([...c.projects, ...c.experience, ...c.skillCategories, ...c.contacts].some((i) => i.isPreview)).toBe(false);
  });

  it('keeps item ids identical across languages so URLs survive a language switch', () => {
    const store = TestBed.inject(ContentStore);
    const i18n = TestBed.inject(I18n);
    i18n.set('en');
    const en = store.content().projects.map((p) => p.id);
    i18n.set('fa');
    const fa = store.content().projects.map((p) => p.id);
    expect(fa).toEqual(en);
    expect(store.content().projects[0].title).not.toBe('');
    i18n.set('en');
  });

  it('resolves items for each section and returns null for unknown or detail-less ids', () => {
    const store = TestBed.inject(ContentStore);
    expect(store.resolve('projects', 'iris')?.kind).toBe('project');
    expect(store.resolve('experience', 'zitel')?.kind).toBe('experience');
    expect(store.resolve('skills', 'angular')?.kind).toBe('skill');
    expect(store.resolve('contact', 'email')?.kind).toBe('contact');
    expect(store.resolve('projects', 'nope')).toBeNull();
    expect(store.resolve('skills', 'typescript')).toBeNull();
  });

  it('is consistent: same structure in both languages, unique ids, every reference and group resolves', () => {
    const { en, fa } = PORTFOLIO_CONTENT;
    const ids = (c: PortfolioContent) => [c.projects, c.experience, c.education, c.contacts, c.skillCategories, ...c.skillCategories.map((k) => k.skills)].map((l) => l.map((i) => i.id));
    expect(ids(fa)).toEqual(ids(en));
    for (const list of ids(en)) expect(new Set(list).size).toBe(list.length);
    const skills = en.skillCategories.flatMap((k) => k.skills);
    expect(new Set(skills.map((s) => s.id)).size).toBe(skills.length);
    const groups = new Set(en.projectGroups.map((g) => g.id));
    expect(en.projects.every((p) => groups.has(p.group))).toBe(true);
    for (const ref of skills.flatMap((s) => s.usedIn)) expect(en[ref.section].some((i) => i.id === ref.id)).toBe(true);
  });

  it('never bundles private CV data', () => {
    const text = JSON.stringify(PORTFOLIO_CONTENT);
    expect(text).not.toMatch(/\+?98\s?9\d\d|09\d{9}|JV-\d+|\.pdf|salary|marital|حقوق|متاهل|سربازی/i);
    expect(text).not.toContain('tel:');
  });
});
