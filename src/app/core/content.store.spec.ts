import { TestBed } from '@angular/core/testing';
import { I18n } from '../i18n/i18n';
import { ContentStore } from './content.store';

describe('ContentStore', () => {
  it('serves labelled placeholder data while no real content exists', () => {
    const store = TestBed.inject(ContentStore);
    expect(store.content().projects.length).toBeGreaterThan(0);
    expect(store.content().projects.every((p) => p.isPreview)).toBe(true);
    expect(store.content().profile.fullName).toBeNull();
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

  it('resolves items for each section and returns null for unknown ids', () => {
    const store = TestBed.inject(ContentStore);
    expect(store.resolve('projects', 'preview-project-a')?.kind).toBe('project');
    expect(store.resolve('experience', 'preview-role-a')?.kind).toBe('experience');
    expect(store.resolve('skills', 'preview-skill-a1')?.kind).toBe('skill');
    expect(store.resolve('contact', 'preview-contact-a')?.kind).toBe('contact');
    expect(store.resolve('projects', 'nope')).toBeNull();
  });

  it('never bundles contact values or links', () => {
    const store = TestBed.inject(ContentStore);
    for (const c of store.content().contacts) {
      expect(c.value).toBeNull();
      expect(c.href).toBeNull();
    }
  });
});
