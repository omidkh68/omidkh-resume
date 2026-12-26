import { vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { routes } from './app.routes';
import { App } from './app';
import { signal } from '@angular/core';
import { SceneBridge } from './core/scene-bridge';
import { I18n } from './i18n/i18n';
import { ContentStore } from './core/content.store';
import { PORTFOLIO_CONTENT } from './content/portfolio.content';

describe('App (HTML view, no WebGL)', () => {
  async function setup() {
    TestBed.configureTestingModule({ imports: [App], providers: [provideRouter(routes)] });
    const bridge = TestBed.inject(SceneBridge);
    bridge.fail('webgl'); // jsdom has no WebGL; exercise the automatic accessible HTML path
    TestBed.inject(I18n).set('en');
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    return { fixture, el: fixture.nativeElement as HTMLElement, router: TestBed.inject(Router) };
  }

  it('renders exactly four primary navigation controls and the owner\'s profile', async () => {
    const { el } = await setup();
    const labels = Array.from(el.querySelectorAll('.intro-nav button .nav-label')).map((b) => b.textContent?.trim());
    expect(labels).toEqual(['Projects', 'Work Experience', 'Skills', 'Contact']);
    expect(el.querySelector('h1')?.textContent).toContain('Omid Khosrojerdi');
  });

  it('opens a section, then the drawer from a card click', async () => {
    const { fixture, el, router } = await setup();
    await router.navigateByUrl('/projects');
    await fixture.whenStable();
    expect(el.querySelector('app-screen h1')?.textContent).toContain('Projects');
    el.querySelector<HTMLButtonElement>('.card')!.click();
    await fixture.whenStable();
    expect(router.url).toBe('/projects/iris');
    const drawer = el.querySelector('div.drawer')!;
    expect(drawer.getAttribute('inert')).toBeNull();
    expect(drawer.textContent).toContain('My contribution');
    expect(drawer.textContent).not.toMatch(/slot|placeholder/i); // missing optional parts are omitted, not faked
  });

  it('Escape closes a drawer that was opened directly from a URL', async () => {
    const { fixture, el, router } = await setup();
    await router.navigateByUrl('/projects/security-guardian');
    await fixture.whenStable();
    expect(el.querySelector('div.drawer')!.getAttribute('inert')).toBeNull();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await vi.waitFor(() => expect(router.url).toBe('/projects'));
  });

  it('drops a detail URL that does not resolve', async () => {
    const { fixture, router } = await setup();
    await router.navigateByUrl('/projects/not-real');
    await fixture.whenStable();
    await vi.waitFor(() => expect(router.url).toBe('/projects'));
  });

  it('shows empty states when there is no content', async () => {
    TestBed.overrideProvider(ContentStore, { useValue: { content: signal({ ...PORTFOLIO_CONTENT.en, skillCategories: [] }), resolve: () => null } });
    const { fixture, el, router } = await setup();
    await router.navigateByUrl('/skills');
    await fixture.whenStable();
    expect(el.querySelector('.empty')?.textContent).toContain('No skills have been added yet');
  });

  it('has no Layout preview or Skip 3D controls anywhere', async () => {
    const { el } = await setup();
    const text = el.textContent ?? '';
    expect(text).not.toMatch(/Layout preview|Skip 3D|Show 3D desk/i);
    expect(el.querySelector('.tools button.lang')).not.toBeNull(); // the language switch is the only tool
    expect(el.querySelectorAll('.tools button').length).toBe(1);
  });

  it('switches to Persian: translated labels, rtl, stable URL and section, persisted', async () => {
    const { fixture, el, router } = await setup();
    await router.navigateByUrl('/projects');
    await fixture.whenStable();
    el.querySelector<HTMLButtonElement>('button.lang')!.click();
    await fixture.whenStable();
    expect(document.documentElement.lang).toBe('fa');
    expect(document.documentElement.dir).toBe('rtl');
    expect(el.querySelector('app-screen h1')?.textContent).toContain('پروژه‌ها');
    expect(router.url).toBe('/projects');
    expect(localStorage.getItem('portfolio.locale')).toBe('fa');
    TestBed.inject(I18n).set('en');
  });

  it('shows the real portrait and both exact names', async () => {
    const { fixture, el } = await setup();
    const img = el.querySelector<HTMLImageElement>('.portrait img')!;
    expect(img.getAttribute('src')).toContain('assets/portrait/');
    expect(img.alt).toBe('Portrait of Omid Khosrojerdi');
    TestBed.inject(I18n).set('fa');
    await fixture.whenStable();
    expect(el.querySelector('h1')?.textContent?.trim()).toBe('امید خسروجردی');
    TestBed.inject(I18n).set('en');
  });

  it('gives index, text and arrow of every menu card their own slot', async () => {
    const { el } = await setup();
    for (const card of el.querySelectorAll('.nav-card')) {
      expect([...card.children].map((c) => c.classList[0])).toEqual(['nav-index', 'nav-text', 'nav-arrow']);
    }
  });

  it('opens external contact links safely and never lists a phone number', async () => {
    const { fixture, el, router } = await setup();
    await router.navigateByUrl('/contact');
    await fixture.whenStable();
    const links = [...el.querySelectorAll<HTMLAnchorElement>('.contact-list a')];
    expect(links.length).toBe(4);
    for (const a of links.filter((l) => l.href.startsWith('https:'))) expect(a.rel).toBe('noopener noreferrer');
    expect(links.some((a) => a.href.startsWith('tel:'))).toBe(false);
  });
});
