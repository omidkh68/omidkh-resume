import { createRequire } from 'module';
const require = createRequire(import.meta.url);
export const { chromium } = require('/home/omidkh68/Workspace/Sites/iris-frontend/node_modules/playwright-core');
export const BASE = process.env.BASE || 'http://localhost:4300';
export const GPU_ARGS = ['--headless=new', '--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--enable-precise-memory-info', '--js-flags=--expose-gc', '--mute-audio', '--no-first-run'];
export const launch = (extra = []) => chromium.launch({
  executablePath: '/home/omidkh68/.cache/ms-playwright/chromium-1248/chrome-linux64/chrome',
  headless: true, args: [...GPU_ARGS, ...extra],
});
export async function openPage(b, { w = 1440, h = 900, dpr = 1, mobile = false, lang = 'en', reduced = false, path = '/' } = {}) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, isMobile: mobile, hasTouch: mobile, reducedMotion: reduced ? 'reduce' : 'no-preference', locale: lang === 'fa' ? 'fa-IR' : 'en-US' });
  await ctx.addInitScript((l) => { try { localStorage.setItem('portfolio.locale', l); } catch {} }, lang);
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(BASE + path);
  return { ctx, page, errors };
}
