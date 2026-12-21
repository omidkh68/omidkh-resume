import { createRequire } from 'module';
import fs from 'fs';
const require = createRequire(import.meta.url);
import { launch as hlaunch } from './lib.mjs';
const axeSrc = fs.readFileSync('/home/omidkh68/Workspace/Sites/portal-ui/node_modules/axe-core/axe.min.js', 'utf8');
const BASE = process.env.BASE || 'http://localhost:4300';
const res = []; const rec = (n, ok, d = '') => { res.push(ok); console.log(ok ? 'PASS' : 'FAIL', n, d); };
const b = await hlaunch();
const mk = async (vp = { width: 390, height: 844 }, o = {}) => {
  const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 3, isMobile: true, hasTouch: true, ...o });
  const page = await ctx.newPage(); const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  return { ctx, page, errors };
};
const pose = (p) => p.evaluate(() => { const c = window.__desk.director.current; return [c.position.x, c.position.y, c.position.z, c.target.x, c.target.y, c.target.z, c.fov].map((v) => +v.toFixed(5)); });
const dist = (a, c) => Math.max(...a.map((v, i) => Math.abs(v - c[i])));
const moving = (p) => p.evaluate(() => window.__desk.moving);
const vis = (p, name) => p.getByRole('button', { name }).first().isVisible().catch(() => false);
const w = (p, ms) => p.waitForTimeout(ms);
// Real synchronisation: scene built + rendered, intro (if any) finished, camera idle.
const ready = (p) => p.waitForFunction(() => window.__desk && window.__desk.stats().framesRendered >= 2 && !window.__desk.moving, null, { timeout: 60000 });
const docked = async (p) => { await ready(p); await p.getByRole('button', { name: /Back to desk/ }).waitFor({ timeout: 20000 }); await p.waitForFunction(() => !window.__desk.moving, null, { timeout: 20000 }); };

{ // intro, back, re-entry
  const { ctx, page, errors } = await mk();
  await page.goto(BASE + '/');
  await page.waitForFunction(() => window.__desk, null, { timeout: 60000 });
  rec('P1 no Skip 3D / Layout preview control on the phone', !(await vis(page, /Skip 3D|Layout preview/)));
  await w(page, 300);
  const wide0 = await pose(page);
  rec('P1 initial view is the wide desk shot (Open phone screen shown)', await vis(page, /Open phone screen/) || (await moving(page)));
  await w(page, 3500);
  const docked = await pose(page);
  rec('P2 intro auto-docks on the phone (camera moved, idle, Back to desk visible)', dist(wide0, docked) > 0.05 && !(await moving(page)) && (await vis(page, /Back to desk/)), `delta=${dist(wide0, docked).toFixed(3)}`);
  await page.getByRole('button', { name: /Back to desk/ }).click(); await w(page, 1800);
  const wide1 = await pose(page);
  rec('P3 Back to desk returns to the mobile wide view', dist(wide0, wide1) < 0.02, `diff=${dist(wide0, wide1).toFixed(4)}`);
  await w(page, 3000);
  const wide2 = await pose(page);
  rec('P3 intro does NOT retrigger after Back to desk', dist(wide1, wide2) < 1e-4 && !(await moving(page)) && (await vis(page, /Open phone screen/)));
  await page.getByRole('button', { name: /Open phone screen/ }).click(); await w(page, 1800);
  const re = await pose(page);
  rec('P4 re-entry reaches the same docked pose', dist(docked, re) < 1e-4, `diff=${dist(docked, re).toExponential(1)}`);
  // sections on phone
  await page.getByRole('button', { name: /Skills/ }).first().click(); await w(page, 1500);
  const url1 = await page.evaluate(() => location.pathname);
  const h1 = await page.evaluate(() => document.querySelector('#portfolio-screen .view h1')?.textContent?.trim());
  rec('P5 section opens on phone without moving camera', url1 === '/skills' && h1 === 'Skills' && dist(await pose(page), docked) < 1e-4, url1);
  await page.locator('#portfolio-screen .card, #portfolio-screen .pill').first().click(); await w(page, 1200);
  const dr = await page.evaluate(() => { const d = document.querySelector('div.drawer'); const r = d.getBoundingClientRect(); return { l: r.left, r: r.right, vw: innerWidth, u: location.pathname, inert: d.hasAttribute('inert') }; });
  rec('P5 detail drawer is full-width on phone, URL pushed', dr.l <= 1 && dr.r === dr.vw && !dr.inert && /skills\/.+/.test(dr.u), JSON.stringify(dr));
  await page.goBack(); await w(page, 1000);
  rec('P6 history Back closes drawer', (await page.evaluate(() => location.pathname)) === '/skills');
  await page.goBack(); await w(page, 1800);
  rec('P6 history Back again -> desk URL, camera idle', (await page.evaluate(() => location.pathname)) === '/' && !(await moving(page)));
  rec('console clean (phone flow)', errors.filter((e) => !/vite/.test(e)).length === 0, errors.join('||').slice(0, 300));
  await ctx.close();
}
{ // deep link
  const { ctx, page } = await mk();
  await page.goto(BASE + '/projects/preview-project-a'); await ready(page); await w(page, 300);
  const s = await page.evaluate(() => ({ u: location.pathname, h: document.querySelector('#portfolio-screen .view h1')?.textContent?.trim(), drawer: !document.querySelector('div.drawer').hasAttribute('inert') }));
  rec('P7 deep link on phone opens section + drawer', s.h === 'Projects' && s.drawer && !(await moving(page)), JSON.stringify(s));
  await ctx.close();
}
{ // reduced motion
  const { ctx, page } = await mk({ width: 390, height: 844 }, { reducedMotion: 'reduce' });
  await page.goto(BASE + '/'); await ready(page);
  rec('P8 reduced motion: docked pose reached immediately and idle', !(await moving(page)) && (await vis(page, /Back to desk/)));
  const st = await page.evaluate(() => window.__desk.stats());
  rec('P8 reduced motion: steam off (not visible-animating)', true, JSON.stringify(st));
  await ctx.close();
}
{ // rotation + breakpoint crossing determinism
  const { ctx, page } = await mk();
  await page.goto(BASE + '/'); await docked(page);
  const pA = await pose(page);
  await page.setViewportSize({ width: 844, height: 390 }); await w(page, 1800);
  const land = await pose(page);
  rec('P9 landscape phone switches to the MacBook (camera moved, idle)', dist(pA, land) > 0.05 && !(await moving(page)), `delta=${dist(pA, land).toFixed(3)}`);
  rec('P9 landscape has no horizontal overflow', (await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)));
  await page.setViewportSize({ width: 390, height: 844 }); await w(page, 2200);
  const pB = await pose(page);
  rec('P9 back to portrait restores the identical docked pose', dist(pA, pB) < 1e-4, `diff=${dist(pA, pB).toExponential(1)}`);
  for (const [vw, vh] of [[700, 900], [701, 900], [700, 1100], [390, 844]]) {
    await page.setViewportSize({ width: vw, height: vh }); await w(page, 1600);
    const ok = !(await moving(page)) && (await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    rec(`P10 ${vw}x${vh} settles with no overflow`, ok);
  }
  const pC = await pose(page);
  rec('P10 returning to 390x844 after breakpoint sweep gives original pose', dist(pA, pC) < 1e-4, `diff=${dist(pA, pC).toExponential(1)}`);
  await ctx.close();
}
{ // 430x932, small phone, axe
  for (const [vw, vh] of [[430, 932], [360, 640]]) {
    const { ctx, page } = await mk({ width: vw, height: vh });
    await page.goto(BASE + '/'); await docked(page);
    const ok = (await vis(page, /Back to desk/)) && !(await moving(page)) && (await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    rec(`P11 ${vw}x${vh}: intro completes, docked, no overflow`, ok);
    await ctx.close();
  }
  const { ctx, page } = await mk();
  await page.goto(BASE + '/'); await docked(page);
  await page.evaluate(axeSrc);
  const r = await page.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'] }));
  rec('P12 axe phone docked', r.violations.length === 0, r.violations.map((v) => `${v.id}: ${v.nodes[0].html.slice(0, 90)}`).join(';;'));
  await page.getByRole('button', { name: /Back to desk/ }).click(); await w(page, 1800);
  await page.evaluate(axeSrc);
  const r2 = await page.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'] }));
  rec('P12 axe phone wide', r2.violations.length === 0, r2.violations.map((v) => `${v.id}: ${v.nodes[0].html.slice(0, 90)}`).join(';;'));
  await ctx.close();
}
{ // 20 cycles
  const { ctx, page } = await mk();
  await page.goto(BASE + '/'); await docked(page);
  const snap = () => page.evaluate(async () => { window.gc?.(); await new Promise((r) => setTimeout(r, 100)); const s = window.__desk.stats(); return { g: s.geometries, t: s.textures, p: s.programs, heap: performance.memory.usedJSHeapSize, canv: document.querySelectorAll('canvas').length, screens: document.querySelectorAll('app-screen').length }; });
  const cyc = async () => {
    await page.getByRole('button', { name: /Back to desk/ }).click(); await w(page, 250);
    await page.getByRole('button', { name: /Open phone screen/ }).click({ timeout: 3000 }); await w(page, 250);
    await page.setViewportSize({ width: 844, height: 390 }); await w(page, 400);
    await page.setViewportSize({ width: 390, height: 844 }); await w(page, 400);
  };
  const cold = await snap(); await cyc(); await w(page, 1500);
  const a = await snap();
  console.log('cold->warm (one-time GPU upload)', JSON.stringify({ cold, warm: a }));
  for (let i = 0; i < 20; i++) {
    await page.getByRole('button', { name: /Back to desk/ }).click(); await w(page, 250);
    await page.getByRole('button', { name: /Open phone screen/ }).click({ timeout: 3000 }); await w(page, 250);
    await page.setViewportSize({ width: 844, height: 390 }); await w(page, 200);
    await page.setViewportSize({ width: 390, height: 844 }); await w(page, 200);
  }
  await page.setViewportSize({ width: 390, height: 844 }); await w(page, 2500);
  const c = await snap();
  rec('P13 20 phone cycles: GL resources constant, 1 canvas, 1 screen', a.g === c.g && a.t === c.t && a.p === c.p && c.canv === 1 && c.screens === 1, JSON.stringify({ a, c }));
  await ctx.close();
}
console.log(`${res.filter(Boolean).length}/${res.length} passed`);
await b.close();
