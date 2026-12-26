import { createRequire } from 'module';
import fs from 'fs';
import { launch as hlaunch } from './lib.mjs';
const require = createRequire(import.meta.url);
const axeSrc = fs.readFileSync('/home/omidkh68/Workspace/Sites/portal-ui/node_modules/axe-core/axe.min.js', 'utf8');
const out = (process.env.OUT || '.') + '/';
const BASE = process.env.BASE || 'http://localhost:4300';
const results = [];
const rec = (name, ok, detail = '') => { results.push({ name, ok, detail }); console.log(ok ? 'PASS' : 'FAIL', name, detail); };
const launch = (extra = []) => hlaunch(extra);
const only = process.argv[2];
const run = (n) => !only || only === n;

async function fresh(browser, vp = { width: 1440, height: 900 }, opts = {}) {
  const ctx = await browser.newContext({ viewport: vp, ...opts });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  return { ctx, page, errors };
}
// Interactive = scene revealed, loader gone (it has a 0.45 s exit), first frames drawn, camera idle.
const ready = (p) => p.waitForFunction(() => window.__desk && document.querySelector('app-root.mode-3d') && !document.querySelector('app-scene-loader') && window.__desk.stats().framesRendered >= 2 && !window.__desk.moving, null, { timeout: 60000 });
// State-synchronised settle: a short minimum wait (lets effects run), then wait for the real camera-idle signal.
const settle = async (page, ms = 1500) => {
  await page.waitForTimeout(Math.min(ms, 500));
  await page.waitForFunction(() => !window.__desk || !window.__desk.moving, null, { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(150);
};
const state = (page) => page.evaluate(() => ({
  url: location.pathname,
  moving: window.__desk?.moving,
  h2: document.querySelector('#portfolio-screen .view h1')?.textContent?.trim() ?? null,
  active: document.activeElement?.tagName + '.' + (document.activeElement?.className || document.activeElement?.id),
  scrollW: document.documentElement.scrollWidth, innerW: innerWidth,
}));

const browser = await launch();

if (run('flow')) {
  const { ctx, page, errors } = await fresh(browser);
  await page.goto(BASE + '/'); await ready(page);
  const navLabels = await page.locator('#portfolio-screen .intro-nav .nav-label').allTextContents();
  rec('1 four primary nav controls', JSON.stringify(navLabels) === JSON.stringify(['Projects', 'Work Experience', 'Skills', 'Contact']), navLabels.join('|'));
  rec('1 no Layout preview / Skip 3D controls', (await page.getByRole('button', { name: /Layout preview|Skip 3D/i }).count()) === 0);
  rec('1 no OS chrome (dock/menubar)', (await page.locator('[class*=dock],[class*=menubar]').count()) === 0);
  await page.mouse.move(720, 450); await settle(page, 900);
  await page.screenshot({ path: out + 'v-desk-first.png' });
  const camOf = () => page.evaluate(() => { const c = window.__desk.director.current; return [c.position.x, c.position.y, c.position.z, c.target.x, c.target.y, c.target.z, c.fov]; });
  const camFirst = await camOf();

  for (const [label, h2] of [['Projects', 'Projects'], ['Work Experience', 'Work Experience'], ['Skills', 'Skills'], ['Contact', 'Contact']]) {
    await page.getByRole('button', { name: new RegExp(label) }).first().click();
    if (label === 'Projects') { await page.waitForTimeout(420); await page.screenshot({ path: out + 'v-mid-flight.png' }); }
    await settle(page, 1600);
    const s = await state(page);
    rec(`2 ${label}: focused + camera settled`, s.h2 === h2 && s.moving === false && s.url.length > 1, JSON.stringify(s));
    await page.getByRole('button', { name: 'Back to desk' }).click();
    await settle(page, 1600);
  }
  await page.mouse.move(720, 450); await settle(page, 900);
  await page.screenshot({ path: out + 'v-desk-after.png' });
  const camAfter = await camOf();
  const maxDiff = Math.max(...camFirst.map((v, i) => Math.abs(v - camAfter[i])));
  rec('4 back to desk restores the original camera pose (max component diff < 1e-6)', maxDiff < 1e-6, 'maxDiff=' + maxDiff + ' first=' + JSON.stringify(camFirst.map((v) => +v.toFixed(4))) + ' after=' + JSON.stringify(camAfter.map((v) => +v.toFixed(4))));

  // Section switch keeps focus pose.
  await page.getByRole('button', { name: /Projects/ }).first().click(); await settle(page, 1600);
  await page.locator('#portfolio-screen .tab', { hasText: 'Skills' }).click();
  const s1 = await state(page);
  rec('3 section switch does not move camera', s1.moving === false && s1.url === '/skills', JSON.stringify(s1));
  await settle(page, 500);
  await page.locator('#portfolio-screen .tab', { hasText: 'Projects' }).click(); await settle(page, 500);

  // Detail drawer.
  const card = page.locator('#portfolio-screen .card').first();
  await card.focus(); await card.press('Enter'); await settle(page, 1500);
  const d1 = await page.evaluate(() => {
    const dr = document.querySelector('div.drawer'); const r = dr.getBoundingClientRect();
    const body = dr.querySelector('.drawer-body');
    return { left: r.left, right: r.right, vw: innerWidth, active: document.activeElement?.id, inert: dr.hasAttribute('inert'), scrollable: body.scrollHeight > body.clientHeight, url: location.pathname };
  });
  rec('3 drawer slides in from the right, focus moves to its heading', d1.right === d1.vw && d1.left < d1.vw && d1.active === 'drawer-title' && !d1.inert, JSON.stringify(d1));
  await page.screenshot({ path: out + 'v-drawer.png' });
  await page.locator('.drawer-body').evaluate((el) => { el.scrollTop = 200; });
  const st = await page.locator('.drawer-body').evaluate((el) => el.scrollTop);
  rec('3 drawer body scrolls (or fits)', st > 0 || !d1.scrollable, 'scrollTop=' + st + ' scrollable=' + d1.scrollable);
  await page.keyboard.press('Escape'); await settle(page, 1200);
  const d2 = await state(page);
  rec('3/5 Escape closes drawer, restores section + focus to opener', d2.url === '/projects' && /card/.test(d2.active), JSON.stringify(d2));
  {
    const h = await fresh(browser);
    const p2 = h.page;
    await p2.goto(BASE + '/'); await ready(p2);
    await p2.getByRole('button', { name: /Projects/ }).first().click(); await settle(p2, 1600);
    await p2.locator('#portfolio-screen .card').first().click(); await settle(p2, 1200);
    rec('5 detail URL pushed', (await state(p2)).url === '/projects/iris');
    await p2.goBack(); await settle(p2, 1200);
    const d3 = await state(p2);
    rec('5 browser Back closes detail (stays in section)', d3.url === '/projects' && (await p2.evaluate(() => document.querySelector('div.drawer').hasAttribute('inert'))), JSON.stringify(d3));
    await p2.goBack(); await settle(p2, 1800);
    const d4 = await state(p2);
    rec('5 browser Back again returns to desk', d4.url === '/' && d4.h2 === null && d4.moving === false, JSON.stringify(d4));
    await p2.goForward(); await settle(p2, 1800);
    rec('5 browser Forward re-enters section', (await state(p2)).url === '/projects');
    await p2.getByRole('button', { name: /Back to desk/ }).click(); await settle(p2, 1500);
    await p2.goto(BASE + '/skills/angular'); await ready(p2);
    const dl = await state(p2);
    rec('5 deep link opens section + drawer', dl.h2 === 'Skills' && dl.url === '/skills/angular' && dl.moving === false, JSON.stringify(dl));
    await h.ctx.close();
  }
  rec('flow no console errors', errors.filter((e) => !/vite|favicon/.test(e)).length === 0, errors.join(' || ').slice(0, 400));
  await ctx.close();
}

if (run('rapid')) {
  const { ctx, page, errors } = await fresh(browser);
  await page.goto(BASE + '/'); await ready(page);
  const btn = (n) => page.getByRole('button', { name: new RegExp(n) }).first();
  await btn('Projects').click();
  await page.waitForTimeout(150);
  await page.getByRole('button', { name: 'Back to desk' }).click();
  await page.waitForTimeout(120);
  await page.locator('#portfolio-screen .tab', { hasText: 'Skills' }).click().catch(() => {});
  await page.waitForTimeout(100);
  await btn('Skills').click({ timeout: 2000 }).catch(() => {});
  await page.getByRole('button', { name: 'Back to desk' }).click().catch(() => {});
  await page.waitForTimeout(90);
  await btn('Contact').click({ timeout: 2000 }).catch(() => {});
  await settle(page, 2200);
  let s = await state(page);
  rec('4 rapid: last intent wins (Contact focused, camera idle)', s.h2 === 'Contact' && s.moving === false, JSON.stringify(s));
  await page.getByRole('button', { name: 'Back to desk' }).click();
  await page.waitForTimeout(250);
  await btn('Skills').click({ timeout: 2000 }).catch(() => {});
  await page.waitForTimeout(250);
  await page.getByRole('button', { name: 'Back to desk' }).click();
  await settle(page, 2200);
  s = await state(page);
  rec('4 rapid: ends at desk, no stuck state', s.url === '/' && s.moving === false && s.h2 === null, JSON.stringify(s));
  // resize while focused
  await btn('Projects').click(); await settle(page, 1500);
  await page.setViewportSize({ width: 1000, height: 700 }); await settle(page, 500);
  await page.setViewportSize({ width: 1440, height: 900 }); await settle(page, 500);
  await page.getByRole('button', { name: 'Back to desk' }).click(); await settle(page, 1800);
  rec('4 resize during focus then return', (await state(page)).url === '/');
  rec('rapid no console errors', errors.filter((e) => !/vite|favicon/.test(e)).length === 0, errors.join(' || ').slice(0, 400));
  await ctx.close();
}

if (run('cycles')) {
  const { ctx, page, errors } = await fresh(browser);
  await page.goto(BASE + '/'); await ready(page);
  const snap = () => page.evaluate(async () => ({ stats: window.__desk?.stats(), heap: performance.memory?.usedJSHeapSize, nodes: document.getElementsByTagName('*').length }));
  // The first docking uploads what the wide shot never drew; leaks are measured from there on.
  await page.getByRole('button', { name: /Projects/ }).first().click(); await settle(page); await page.getByRole('button', { name: 'Back to desk' }).click(); await settle(page);
  const before = await snap();
  const secs = ['Projects', 'Work Experience', 'Skills', 'Contact'];
  const samples = [];
  for (let i = 0; i < 20; i++) {
    await page.getByRole('button', { name: new RegExp(secs[i % 4]) }).first().click();
    await page.waitForTimeout(1100);
    const item = page.locator('#portfolio-screen .card, #portfolio-screen .pill').first();
    if (await item.count()) { await item.click(); await page.waitForTimeout(700); await page.keyboard.press('Escape'); await page.waitForTimeout(500); }
    await page.getByRole('button', { name: 'Back to desk' }).click();
    await page.waitForTimeout(1100);
    if (i % 5 === 4) { await page.evaluate(() => window.gc && window.gc()); samples.push(await snap()); }
  }
  const after = await snap();
  console.log('CYCLES before', JSON.stringify(before)); samples.forEach((s, i) => console.log('CYCLES sample', (i + 1) * 5, JSON.stringify(s))); console.log('CYCLES after', JSON.stringify(after));
  const a = before.stats, b = after.stats;
  rec('7 20 cycles: geometries/textures/programs constant', a.geometries === b.geometries && a.textures === b.textures && a.programs === b.programs, `geo ${a.geometries}->${b.geometries} tex ${a.textures}->${b.textures} prog ${a.programs}->${b.programs}`);
  rec('7 20 cycles: DOM node count stable', Math.abs(after.nodes - before.nodes) < 40, `${before.nodes}->${after.nodes}`);
  rec('7 cycles no console errors', errors.filter((e) => !/vite|favicon/.test(e)).length === 0, errors.join(' || ').slice(0, 300));
  await ctx.close();
}

if (run('perf')) {
  const { ctx, page } = await fresh(browser);
  await page.goto(BASE + '/'); await ready(page);
  const frames = (label, action) => page.evaluate(async ([label, action]) => {
    const ts = []; let go = true;
    const loop = (t) => { ts.push(t); if (go) requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
    await new Promise((r) => setTimeout(r, 200));
    document.querySelector(action).click();
    await new Promise((r) => setTimeout(r, 1300)); go = false;
    const d = ts.slice(1).map((t, i) => t - ts[i]).filter((x) => x < 400);
    d.sort((a, b) => a - b);
    return { label, frames: d.length, medianMs: +d[Math.floor(d.length / 2)].toFixed(1), p95Ms: +d[Math.floor(d.length * 0.95)].toFixed(1), stats: window.__desk.stats() };
  }, [label, action]);
  console.log('PERF desk->focus', JSON.stringify(await frames('desk->focus', '.nav-card')));
  await page.waitForTimeout(500);
  console.log('PERF focus->desk', JSON.stringify(await frames('focus->desk', '.back')));
  const idle = await page.evaluate(async () => { const a = window.__desk.stats().framesRendered; await new Promise((r) => setTimeout(r, 2000)); return window.__desk.stats().framesRendered - a; });
  rec('6 idle render loop is quiet (frames in 2s idle)', idle === 0, 'frames=' + idle);
  await ctx.close();
}

if (run('motion')) {
  const { ctx, page } = await fresh(browser, { width: 1440, height: 900 }, { reducedMotion: 'reduce' });
  await page.goto(BASE + '/'); await ready(page);
  await page.getByRole('button', { name: /Skills/ }).first().click();
  await page.waitForTimeout(200);
  const s = await state(page);
  rec('5 reduced motion: camera jumps (not moving after 200ms)', s.h2 === 'Skills' && s.moving === false, JSON.stringify(s));
  await ctx.close();
}

if (run('viewports')) {
  for (const [w, h] of [[1440, 900], [1280, 720], [768, 1024], [390, 844], [844, 390]]) {
    const { ctx, page, errors } = await fresh(browser, { width: w, height: h }, w < 800 ? { hasTouch: true, isMobile: true } : {});
    await page.goto(BASE + '/'); await ready(page);
    await page.screenshot({ path: out + `v-${w}x${h}-desk.png` });
    await page.getByRole('button', { name: /Projects/ }).first().tap?.().catch(() => {});
    await page.getByRole('button', { name: /Projects/ }).first().click().catch(() => {});
    await settle(page, 1800);
    await page.screenshot({ path: out + `v-${w}x${h}-projects.png` });
    await page.locator('#portfolio-screen .card').first().click().catch(() => {}); await settle(page, 1500);
    await page.screenshot({ path: out + `v-${w}x${h}-detail.png` });
    const s = await state(page);
    rec(`5 viewport ${w}x${h}: no horizontal overflow`, s.scrollW <= s.innerW, `scrollW=${s.scrollW} innerW=${s.innerW}`);
    rec(`5 viewport ${w}x${h}: no console errors`, errors.filter((e) => !/vite|favicon/.test(e)).length === 0, errors.join('|').slice(0, 200));
    await ctx.close();
  }
}

if (run('axe')) {
  for (const [name, mode] of [['3D desk', 'desk'], ['3D projects+drawer', 'drawer']]) {
    const { ctx, page } = await fresh(browser);
    await page.goto(BASE + '/'); await ready(page);
    if (mode === 'drawer') { await page.getByRole('button', { name: /Projects/ }).first().click(); await settle(page, 1500); await page.locator('#portfolio-screen .card').first().click(); await settle(page, 1500); }
    await page.evaluate(axeSrc);
    const r = await page.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'] }));
    rec(`8 axe ${name}`, r.violations.length === 0, r.violations.map((v) => `${v.id}(${v.nodes.length}): ${v.nodes[0].html.slice(0, 120)}`).join(' ;; '));
    await ctx.close();
  }
}
await browser.close();

if (run('nogl') || run('failchunk') || run('ctxloss')) {
  if (run('nogl')) {
    const b = await launch(['--disable-gpu', '--disable-3d-apis']);
    const { ctx, page, errors } = await fresh(b);
    await page.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : g.call(this, t, ...a); }; });
    await page.goto(BASE + '/'); await settle(page, 2500);
    const info = await page.evaluate(() => ({ notice: document.querySelector('.notice')?.textContent?.trim(), flat: document.querySelector('app-screen')?.classList.contains('flat'), canvas: !!document.querySelector('canvas'), navButtons: document.querySelectorAll('.intro-nav button').length }));
    rec('6 no WebGL: HTML fallback with 4 nav buttons + notice', info.flat && !info.canvas && info.navButtons === 4 && /unavailable/.test(info.notice || ''), JSON.stringify(info));
    await page.getByRole('button', { name: /Projects/ }).first().click(); await settle(page, 300);
    await page.locator('#portfolio-screen .card').first().click(); await settle(page, 800);
    const f = await page.evaluate(() => ({ h2: document.querySelector('#portfolio-screen .view h1')?.textContent, drawer: !document.querySelector('div.drawer').hasAttribute('inert') }));
    rec('6 no WebGL: sections + drawer work', f.h2 === 'Projects' && f.drawer, JSON.stringify(f));
    await page.screenshot({ path: out + 'v-fallback.png' });
    await page.evaluate(axeSrc);
    const r = await page.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'] }));
    rec('8 axe fallback', r.violations.length === 0, r.violations.map((v) => `${v.id}: ${v.nodes[0].html.slice(0, 100)}`).join(' ;; '));
    await ctx.close(); await b.close();
  }
  if (run('failchunk')) {
    const b = await launch(); const { ctx, page } = await fresh(b);
    await page.route(/chunk-.*\.js/, async (r) => { const resp = await r.fetch(); const body = await resp.text(); if (/WebGLRenderer/.test(body)) return r.abort(); return r.fulfill({ response: resp, body }); });
    await page.goto(BASE + '/'); await settle(page, 2500);
    const info = await page.evaluate(() => ({ notice: document.querySelector('.notice')?.textContent?.trim(), nav: document.querySelectorAll('.intro-nav button').length, loader: !!document.querySelector('.loader') }));
    rec('6 failed 3D chunk: fallback + notice, no stuck loader', info.nav === 4 && /failed to load/.test(info.notice || '') && !info.loader, JSON.stringify(info));
    await ctx.close(); await b.close();
  }
  if (run('ctxloss')) {
    const b = await launch(); const { ctx, page } = await fresh(b);
    await page.goto(BASE + '/'); await ready(page);
    await page.evaluate(() => { const c = document.querySelector('canvas'); const gl = c.getContext('webgl2') || c.getContext('webgl'); gl.getExtension('WEBGL_lose_context').loseContext(); });
    await settle(page, 800);
    const info = await page.evaluate(() => ({ notice: document.querySelector('.notice')?.textContent?.trim(), nav: document.querySelectorAll('.intro-nav button').length, canvas: !!document.querySelector('canvas') }));
    rec('6 WebGL context loss -> HTML fallback', /graphics context was lost/.test(info.notice || '') && info.nav === 4 && !info.canvas, JSON.stringify(info));
    await page.getByRole('button', { name: 'Try 3D again' }).click(); await page.waitForFunction(() => document.querySelector('app-root.mode-3d canvas'), null, { timeout: 30000 }).catch(() => {}); await settle(page);
    const back = await page.evaluate(() => ({ canvas: !!document.querySelector('canvas'), flat: document.querySelector('app-screen').classList.contains('flat') }));
    rec('6 retry after context loss restores 3D', back.canvas && !back.flat, JSON.stringify(back));
    await ctx.close(); await b.close();
  }
}
fs.writeFileSync((process.env.OUT || '.') + '/results-' + (only || 'all') + '.json', JSON.stringify(results, null, 1));
console.log(`\n${results.filter((r) => r.ok).length}/${results.length} passed`);
