import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { routes } from '../app.routes';
import { NavigationService } from './navigation.service';

describe('NavigationService', () => {
  let nav: NavigationService;
  let router: Router;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
    nav = TestBed.inject(NavigationService);
    router = TestBed.inject(Router);
  });

  it('starts at the desk', async () => {
    await router.navigateByUrl('/');
    expect(nav.section()).toBeNull();
    expect(nav.phase()).toBe('desk');
  });

  it('parses section and detail from the URL', async () => {
    await router.navigateByUrl('/projects/preview-project-a');
    expect(nav.section()).toBe('projects');
    expect(nav.detailId()).toBe('preview-project-a');
    expect(nav.phase()).toBe('detail-open');
  });

  it('treats /home as the docked first screen (not the wide desk)', async () => {
    await router.navigateByUrl('/home');
    expect(nav.section()).toBeNull();
    expect(nav.home()).toBe(true);
    expect(nav.focusTarget()).toBe('home');
    expect(nav.phase()).toBe('section-focused');
  });

  it('goHome leaves a section and its detail, keeping the device docked', async () => {
    await router.navigateByUrl('/projects/preview-project-a');
    nav.goHome();
    await new Promise((r) => setTimeout(r));
    expect(router.url).toBe('/home');
    expect(nav.detailId()).toBeNull();
    nav.backToDesk();
    await new Promise((r) => setTimeout(r));
    expect(router.url).toBe('/');
  });

  it('on a phone goHome returns to / (the docked phone menu)', async () => {
    await router.navigateByUrl('/skills');
    nav.goHome(true);
    await new Promise((r) => setTimeout(r));
    expect(router.url).toBe('/');
  });

  it('ignores unknown sections', async () => {
    await router.navigateByUrl('/nonsense/1');
    expect(nav.section()).toBeNull();
    expect(nav.detailId()).toBeNull();
  });

  it('derives approaching / returning from camera movement', async () => {
    await router.navigateByUrl('/skills');
    nav.reportCamera(true, null);
    expect(nav.phase()).toBe('approaching');
    nav.reportCamera(false, 'skills');
    expect(nav.phase()).toBe('section-focused');
    await router.navigateByUrl('/');
    nav.reportCamera(true, 'skills');
    expect(nav.phase()).toBe('returning');
    nav.reportCamera(false, null);
    expect(nav.phase()).toBe('desk');
  });

  it('switching sections while focused keeps the focused phase', async () => {
    await router.navigateByUrl('/skills');
    nav.reportCamera(false, 'skills');
    nav.openSection('contact');
    await new Promise((r) => setTimeout(r));
    expect(nav.section()).toBe('contact');
    expect(nav.phase()).toBe('section-focused');
  });

  it('closeDetail without in-app history replaces the URL with the section', async () => {
    await router.navigateByUrl('/projects/x');
    nav.closeDetail();
    await new Promise((r) => setTimeout(r));
    expect(router.url).toBe('/projects');
  });

  it('backToDesk is a no-op at the desk and navigates home otherwise', async () => {
    await router.navigateByUrl('/contact');
    nav.backToDesk();
    await new Promise((r) => setTimeout(r));
    expect(router.url).toBe('/');
  });

  it('dock opens the device home from the desk only; an open section is kept', async () => {
    await router.navigateByUrl('/');
    nav.dock();
    await new Promise((r) => setTimeout(r));
    expect(router.url).toBe('/home');
    await router.navigateByUrl('/skills');
    nav.dock();
    await new Promise((r) => setTimeout(r));
    expect(router.url).toBe('/skills');
  });
});
