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

  it('renders exactly four primary navigation controls and labelled placeholders', async () => {
    const { el } = await setup();
    const labels = Array.from(el.querySelectorAll('.intro-nav button .nav-label')).map((b) => b.textContent?.trim());
    expect(labels).toEqual(['Projects', 'Work Experience', 'Skills', 'Contact']);
    expect(el.querySelector('h1')?.textContent).toContain('Full name goes here');
  });

  it('opens a section, then the drawer from a card click', async () => {
    const { fixture, el, router } = await setup();
    await router.navigateByUrl('/projects');
    await fixture.whenStable();
    expect(el.querySelector('app-screen h1')?.textContent).toContain('Projects');
    el.querySelector<HTMLButtonElement>('.card')!.click();
    await fixture.whenStable();
    expect(router.url).toBe('/projects/preview-project-a');
    const drawer = el.querySelector('div.drawer')!;
    expect(drawer.getAttribute('inert')).toBeNull();
    expect(drawer.textContent).toContain('Screenshot slot');
  });

  it('Escape closes a drawer that was opened directly from a URL', async () => {
    const { fixture, el, router } = await setup();
    await router.navigateByUrl('/projects/preview-project-b');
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
    TestBed.overrideProvider(ContentStore, { useValue: { content: signal(PORTFOLIO_CONTENT.en), resolve: () => null } });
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
});
