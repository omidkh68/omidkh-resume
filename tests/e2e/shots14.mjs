/** Phase 1.4 captures. node tests/e2e/shots14.mjs <outDir> [group...]   groups: desk macro phone sections fallback */
import { launch, openPage } from './lib.mjs';
const O = process.argv[2]; const groups = process.argv.slice(3); const run = (g) => !groups.length || groups.includes(g);
const b = await launch(); const t0 = Date.now(); const errs = [];
const live = (p) => p.waitForFunction(() => window.__desk && document.querySelector('app-root.mode-3d') && !document.querySelector('app-scene-loader') && !window.__desk.moving, null, { timeout: 60000 });
const idle = async (p) => { await p.waitForTimeout(350); await p.waitForFunction(() => !window.__desk.moving); await p.waitForTimeout(500); };
const cam = async (p, pos, tgt, fov = 30) => { await p.evaluate(([a, t, f]) => { const d = window.__desk; const c = d.director.current; const V = c.position.constructor; d.director.jump({ position: new V(...a), target: new V(...t), up: new V(0, 1, 0), fov: f }); d.invalidate(); }, [pos, tgt, fov]); await p.waitForTimeout(350); };
const page = async (o) => { const r = await openPage(b, o); r.done = async () => { errs.push(...r.errors); await r.ctx.close(); }; return r; };
const jobs = [];
for (const lang of ['en', 'fa']) {
  if (run('desk')) jobs.push(async () => {
    const { page: p, done } = await page({ lang }); await live(p); await idle(p); await p.screenshot({ path: `${O}/desktop-${lang}-wide.png` });
    await p.mouse.click(...(await p.evaluate(() => { const r = document.querySelector('#portfolio-screen-phone').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height * 0.12]; }))); await idle(p);
    await p.screenshot({ path: `${O}/desktop-${lang}-phone-focus.png` });
    await p.goto('about:blank'); await done();
    const q = await page({ lang, path: '/home' }); await live(q.page); await idle(q.page); await q.page.screenshot({ path: `${O}/desktop-${lang}-laptop-home.png` }); await q.done();
  });
  if (run('sections')) jobs.push(async () => {
    const { page: p, done } = await page({ lang, path: '/projects' }); await live(p); await idle(p); await p.screenshot({ path: `${O}/desktop-${lang}-projects.png` });
    for (const [i, s] of [[2, 'experience'], [3, 'skills'], [4, 'contact']]) { await p.locator('#portfolio-screen .tab').nth(i).click(); await idle(p); await p.screenshot({ path: `${O}/desktop-${lang}-${s}.png` }); }
    await p.locator('#portfolio-screen .tab').nth(2).click(); await p.waitForTimeout(400); await p.locator('#portfolio-screen .card').first().click(); await p.waitForTimeout(700); await idle(p); await p.screenshot({ path: `${O}/desktop-${lang}-experience-drawer.png` });
    await done();
  });
  if (run('phone')) jobs.push(async () => {
    const { page: p, done } = await page({ w: 390, h: 844, dpr: 2, mobile: true, lang }); await live(p); await p.waitForTimeout(150); await p.screenshot({ path: `${O}/mobile-${lang}-wide.png` });
    await p.waitForSelector('.back', { timeout: 20000 }); await idle(p); await p.screenshot({ path: `${O}/mobile-${lang}-docked.png` });
    await p.locator('#portfolio-screen .nav-card').nth(1).click(); await idle(p); await p.screenshot({ path: `${O}/mobile-${lang}-experience.png` }); await done();
  });
}
if (run('macro')) jobs.push(async () => {
  const { page: p, done } = await page({}); await live(p); await idle(p);
  for (const [n, a, t, f] of [
    ['homepod-macro', [-0.18, 0.24, 0.15], [-0.33, 0.09, -0.2], 26], ['homepod-shoulder', [-0.27, 0.2, 0.0], [-0.33, 0.14, -0.2], 22],
    ['notch-front', [0, 0.245, 0.2], [0, 0.236, -0.15], 16], ['notch-oblique', [0.1, 0.27, 0.14], [0, 0.235, -0.14], 20], ['notch-steep', [-0.2, 0.29, -0.03], [0, 0.235, -0.15], 16],
    ['laptop-side', [0.2, 0.045, 0.42], [0.06, 0.03, 0.03], 24], ['laptop-corner', [0.1, 0.09, 0.32], [0.17, 0.01, 0.13], 16], ['laptop-left-ports', [-0.42, 0.05, 0.1], [-0.17, 0.01, 0.03], 16],
    ['stand-front', [0.2, 0.13, 0.42], [0.25, 0.08, 0.07], 26], ['stand-side', [0.55, 0.12, 0.13], [0.25, 0.075, 0.06], 26], ['stand-rear', [0.42, 0.17, -0.18], [0.25, 0.07, 0.06], 26], ['stand-contact', [0.33, 0.06, 0.22], [0.252, 0.035, 0.09], 20],
  ]) { await cam(p, a, t, f); await p.screenshot({ path: `${O}/${n}.png` }); }
  console.log(JSON.stringify(await p.evaluate(() => window.__desk.stats()))); await done();
});
if (run('fallback')) for (const lang of ['en', 'fa']) for (const [w, h] of [[1280, 800], [390, 844]]) jobs.push(async () => {
  const ctx = await b.newContext({ viewport: { width: w, height: h } });
  await ctx.addInitScript((l) => { localStorage.setItem('portfolio.locale', l); const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : g.call(this, t, ...a); }; }, lang);
  const p = await ctx.newPage(); await p.goto((process.env.BASE || 'http://localhost:4300') + '/'); await p.waitForSelector('.notice', { timeout: 30000 }); await p.waitForTimeout(700);
  await p.screenshot({ path: `${O}/fallback-${lang}-${w}.png` }); await ctx.close();
});
// Three pages at a time: enough to be quick without starving the GPU.
const worker = async () => { for (let j = jobs.shift(); j; j = jobs.shift()) await j(); };
await Promise.all([worker(), worker(), worker()]);
console.log('errors', errs.filter((e) => !/vite/.test(e)).slice(0, 5), 's', (Date.now() - t0) / 1000); await b.close();
