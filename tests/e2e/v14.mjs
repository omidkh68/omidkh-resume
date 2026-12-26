/** Phase 1.4 acceptance checks. node tests/e2e/v14.mjs [group]   groups: device menu zoom loader content a11y */
import fs from 'fs';
import { launch, openPage, BASE } from './lib.mjs';
const only = process.argv[2]; const run = (g) => !only || only.split(',').includes(g); const OUT = process.env.OUT || '.';
const R = []; const ok = (n, c, d = '') => { R.push(!!c); console.log(c ? 'PASS' : 'FAIL', n, c && !process.env.V ? '' : d); };
const b = await launch();
const live = (p) => p.waitForFunction(() => window.__desk && document.querySelector('app-root.mode-3d') && !document.querySelector('app-scene-loader') && !window.__desk.moving, null, { timeout: 60000 });
const idle = async (p) => { await p.waitForTimeout(350); await p.waitForFunction(() => !window.__desk.moving, null, { timeout: 20000 }); await p.waitForTimeout(150); };
const st = (p) => p.evaluate(() => ({ url: location.pathname, device: window.__desk.view.device, kind: window.__desk.view.kind, main: [...document.querySelectorAll('[role=main]')].map((e) => e.id).join(), focusIn: document.activeElement?.closest('app-screen')?.id ?? null, tabbableHidden: [...document.querySelectorAll('app-screen[aria-hidden] button, app-screen[aria-hidden] a')].filter((e) => e.tabIndex >= 0).length }));
const centre = (p, sel) => p.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, sel);
/** Client position of a world point. */
const project = (p, w) => p.evaluate((w) => { const d = window.__desk; const v = d.director.current.position.clone().set(...w).project(d.camera); return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight]; }, w);
const LAPTOP = 'portfolio-screen', PHONE = 'portfolio-screen-phone';
const jobs = [];

if (run('device')) jobs.push(async () => {
  const { page: p, ctx, errors } = await openPage(b, {}); await live(p); await idle(p);
  const wide = await p.evaluate(() => window.__desk.poseNow());
  // Affordance + physical body (stand base, not the display)
  const base = await project(p, [0.252, 0.006, 0.1]);
  await p.mouse.move(...base); await p.waitForTimeout(150);
  ok('D1 pointer cursor over the phone stand', await p.evaluate(() => getComputedStyle(document.querySelector('.css-layer')).cursor === 'pointer'));
  await p.mouse.move(1300, 80); await p.waitForTimeout(150);
  ok('D1 no pointer cursor over the wall', await p.evaluate(() => getComputedStyle(document.querySelector('.css-layer')).cursor !== 'pointer'));
  await p.mouse.move(...base); await p.mouse.down(); await p.mouse.move(base[0] + 60, base[1] - 5, { steps: 4 }); await p.mouse.up(); await idle(p);
  ok('D2 press-drag-release on the phone does not select it', (await st(p)).kind === 'desk');
  await p.mouse.click(...base); await idle(p); let s = await st(p);
  ok('D3 clicking the physical phone docks on it; its screen owns main, focus and tab order', s.device === 'phone' && s.kind === 'focus' && s.url === '/home' && s.main === PHONE && s.focusIn === PHONE && s.tabbableHidden === 0, JSON.stringify(s));
  await p.locator(`#${PHONE} .nav-card`).nth(2).click(); await idle(p); s = await st(p);
  ok('D4 a menu button on the phone opens the section on the phone', s.device === 'phone' && s.url === '/skills' && s.main === PHONE, JSON.stringify(s));
  await p.locator(`#${PHONE} button.pill`).first().click(); await p.waitForTimeout(600); await idle(p);
  const d = await p.evaluate(() => ({ inert: document.querySelector('.drawer').hasAttribute('inert'), phone: document.querySelector('#portfolio-screen-phone').getBoundingClientRect().right, drawer: document.querySelector('.drawer').getBoundingClientRect().left, url: location.pathname }));
  ok('D5 drawer opens beside the phone without covering it', !d.inert && d.phone <= d.drawer && d.url === '/skills/angular', JSON.stringify(d));
  await p.screenshot({ path: `${OUT}/desktop-en-phone-drawer.png` });
  await p.locator('.refs button').first().click(); await p.waitForTimeout(500); ok('D5 a skill links to where it was used', (await st(p)).url === '/experience/zitel');
  await p.goBack(); await p.waitForTimeout(400); ok('D5 Back returns to the skill', (await st(p)).url === '/skills/angular');
  await p.keyboard.press('Escape'); await p.waitForTimeout(500); await idle(p);
  await p.locator(`#${PHONE} .home-tab`).click(); await idle(p); s = await st(p);
  ok('D6 Home on the phone stays on the phone', s.device === 'phone' && s.url === '/home', JSON.stringify(s));
  // phone -> laptop by clicking its visible body, -> phone by keyboard
  await p.mouse.click(120, 640); await idle(p); s = await st(p);
  ok('D7 phone -> laptop by clicking the laptop', s.device === 'laptop' && s.main === LAPTOP && s.tabbableHidden === 0, JSON.stringify(s));
  const use = p.getByRole('button', { name: 'Open phone screen' }); for (let i = 0; i < 12 && !(await use.evaluate((e) => e === document.activeElement)); i++) await p.keyboard.press('Tab'); await p.waitForTimeout(250);
  ok('D8 keyboard device switch is visible when focused', (await use.boundingBox()).y >= 0);
  await p.keyboard.press('Enter'); await idle(p); s = await st(p); ok('D8 laptop -> phone by keyboard', s.device === 'phone' && s.main === PHONE, JSON.stringify(s));
  await p.getByRole('button', { name: 'Zoom in' }).click(); await idle(p); await p.getByRole('button', { name: 'Reset view' }).click(); await idle(p);
  ok('D9 zoom + reset stay on the phone', (await st(p)).device === 'phone' && (await p.evaluate(() => window.__desk.zoomed)) === false);
  await p.getByRole('button', { name: /Back to desk/ }).click(); await idle(p); s = await st(p);
  const back = await p.evaluate(() => window.__desk.poseNow());
  ok('D10 Back to desk restores the exact opening pose', s.kind === 'desk' && s.url === '/' && s.main === LAPTOP && Math.max(...wide.position.map((v, i) => Math.abs(v - back.position[i]))) < 1e-9, JSON.stringify(s));
  await p.mouse.click(...await centre(p, `#${PHONE} .nav-card`)); await idle(p); s = await st(p);
  ok('D11 a button on the phone at the desk navigates and focuses the phone, not the laptop', s.url === '/projects' && s.device === 'phone', JSON.stringify(s));
  await p.goBack(); await idle(p); ok('D12 browser Back -> desk', (await st(p)).kind === 'desk'); await p.goForward(); await idle(p); ok('D12 Forward -> section', (await st(p)).url === '/projects');
  await p.getByRole('button', { name: /Back to desk/ }).click(); await idle(p); await p.locator(`#${LAPTOP} .nav-card`).nth(3).click(); await idle(p); s = await st(p);
  ok('D13 laptop button focuses the laptop', s.device === 'laptop' && s.url === '/contact', JSON.stringify(s));
  ok('D14 no console errors', errors.filter((e) => !/vite/.test(e)).length === 0, errors.join('|')); await ctx.close();
});

if (run('menu')) for (const [w, h, mobile] of [[1440, 900, 0], [768, 1024, 0], [360, 640, 1], [844, 390, 1]]) jobs.push(async () => {
  const { page: p, ctx } = await openPage(b, { w, h, mobile: !!mobile, lang: 'en' }); await live(p); await idle(p);
  const collide = () => p.evaluate(() => { const bad = []; let n = 0; for (const c of document.querySelectorAll('.nav-card')) { const box = (e) => { let x = e.offsetLeft, y = e.offsetTop; return { l: x, t: y, r: x + e.offsetWidth, b: y + e.offsetHeight }; }; const cr = c.getBoundingClientRect(); const ar = c.querySelector('.nav-arrow').getBoundingClientRect(); const range = document.createRange(); for (const s of c.querySelectorAll('.nav-label, .nav-alt, .nav-blurb')) { if (!s.offsetWidth) continue; range.selectNodeContents(s); n++; for (const r of range.getClientRects()) if (r.right > ar.left + 0.5 && r.left < ar.right - 0.5 && r.bottom > ar.top + 0.5 && r.top < ar.bottom - 0.5) bad.push(s.textContent.trim()); if (s.scrollWidth > s.clientWidth + 1) bad.push('clip ' + s.textContent.trim()); } if (!cr.width) bad.push('zero'); } return { bad, n }; });
  const during = []; await p.locator('button.lang').click(); for (let i = 0; i < 6; i++) { during.push(...(await collide()).bad); await p.waitForTimeout(70); }
  await idle(p); const fa = await collide();
  ok(`M ${w}x${h} fa wide/initial: no arrow/title overlap (also during the switch)`, fa.n > 0 && fa.bad.length === 0 && during.length === 0, [...fa.bad, ...during].join('|'));
  if (mobile || w < 800) await p.screenshot({ path: `${OUT}/menu-fa-${w}x${h}.png` });
  await p.evaluate(() => { for (const l of document.querySelectorAll('.nav-label')) l.textContent = 'سوابق کاری و مسئولیت‌های مدیریتی'; }); const long = await collide();
  ok(`M ${w}x${h} fa long titles wrap clear of the arrow`, long.bad.length === 0, long.bad.join('|')); await ctx.close();
});

if (run('zoom')) for (const [w, h, mobile] of [[1440, 900, 0], [390, 844, 1], [844, 390, 1]]) jobs.push(async () => {
  const { page: p, ctx } = await openPage(b, { w, h, mobile: !!mobile }); await live(p); if (w < 700) await p.waitForSelector('.back'); await idle(p);
  const boxes = () => p.evaluate(() => JSON.stringify([...document.querySelectorAll('.zoom, .zoom button')].map((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map((v) => Math.round(v * 10) / 10); })));
  const en = await boxes(); const seen = new Set(); await p.locator('button.lang').click(); for (let i = 0; i < 8; i++) { seen.add(await boxes()); await p.waitForTimeout(60); }
  await idle(p); seen.add(await boxes()); ok(`Z ${w}x${h} camera controls: identical boxes en/fa, also mid-switch`, seen.size === 1 && seen.has(en), en + ' vs ' + [...seen].join(' ; '));
  await p.locator('.zoom button').first().click(); await idle(p); const z = await boxes(); await p.locator('button.lang').click(); await idle(p); ok(`Z ${w}x${h} identical while zoomed (Zoom out shown)`, z === await boxes() && JSON.parse(z).length === 4, z); await ctx.close();
});

if (run('loader')) {
  for (const lang of ['en', 'fa']) jobs.push(async () => {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
    await ctx.addInitScript((l) => { localStorage.setItem('portfolio.locale', l); window.__log = []; const tick = () => { const m = document.querySelector('app-scene-loader [role=progressbar]'); if (m) { const L = m.querySelector('.line').getBoundingClientRect(), T = m.querySelector('.track').getBoundingClientRect(); window.__log.push([+m.getAttribute('aria-valuenow'), m.querySelector('.value').textContent, L.left - T.left, T.right - L.right, !!document.querySelector('app-root.mode-3d')]); } setTimeout(tick, 15); }; tick(); }, lang);
    const p = await ctx.newPage(); await p.goto(BASE + '/', { waitUntil: 'commit' });
    const shot = async (min, n) => { await p.waitForFunction((m) => +(document.querySelector('app-scene-loader [role=progressbar]')?.getAttribute('aria-valuenow') ?? -1) >= m, min, { timeout: 20000, polling: 10 }); await p.screenshot({ path: `${OUT}/loader-${lang}-${n}.png` }).catch(() => {}); };
    await shot(14, 'mid'); await live(p); const log = await p.evaluate(() => window.__log); const v = [...new Set(log.map((x) => x[0]))];
    ok(`P1 ${lang} progress is monotonic with several real steps and ends at 100`, v.length >= 5 && v.every((x, i) => !i || x > v[i - 1]) && v.at(-1) === 100, v.join());
    ok(`P2 ${lang} line is symmetric about the centre in every sample`, log.every((x) => Math.abs(x[2] - x[3]) < 0.6));
    ok(`P3 ${lang} the scene is never revealed before 100`, log.every((x) => !x[4] || x[0] === 100)); ok(`P4 ${lang} numeric percentage in the locale's digits`, lang === 'fa' ? /[۰-۹]/.test(log[0][1]) : /^\d+%$/.test(log[0][1]), log[0][1]);
    ok(`P5 ${lang} old copy gone`, !(await p.evaluate(() => /Preparing|Choose a section|آماده‌سازی میز|یکی از بخش‌ها/.test(document.body.innerHTML)))); await ctx.close();
  });
  jobs.push(async () => { // slow and failed assets
    const ctx = await b.newContext({ viewport: { width: 1000, height: 700 }, reducedMotion: 'reduce' }); const p = await ctx.newPage();
    await p.route(/assets\/(portrait|wallpaper)/, (r) => r.abort()); await p.route(/IRANSans|OpenSans/, async (r) => { await new Promise((x) => setTimeout(x, 1500)); await r.continue().catch(() => {}); });
    await p.goto(BASE + '/'); await live(p); ok('P6 failed images + slow fonts: loader still completes (reduced motion)', true); await ctx.close();
  });
  jobs.push(async () => { // failed scene chunk
    const ctx = await b.newContext({ viewport: { width: 1000, height: 700 } }); const p = await ctx.newPage(); let hit = 0;
    await p.route(/\.js/, async (r) => { const res = await r.fetch(); const t = await res.text(); if (/WebGLRenderer/.test(t.slice(0, 400000)) && /desk-canvas/.test(t.slice(0, 5000) + r.request().url()) || /class DeskRuntime|DeskRuntime = class/.test(t)) { hit++; return r.abort(); } return r.fulfill({ response: res, body: t }); });
    await p.goto(BASE + '/'); await p.waitForSelector('.notice', { timeout: 20000 }).catch(() => {}); await p.waitForTimeout(600);
    ok('P7 failed scene chunk: fallback, notice, no stuck loader', hit > 0 && await p.evaluate(() => !!document.querySelector('.notice') && !document.querySelector('app-scene-loader') && document.querySelectorAll('.nav-card').length === 4), 'aborted=' + hit); await ctx.close();
  });
  jobs.push(async () => { // stalled chunk: watchdog (30 s) hands over to the HTML view. The page clock is driven, not waited for.
    const ctx = await b.newContext({ viewport: { width: 1000, height: 700 } }); const p = await ctx.newPage(); await p.clock.install();
    await p.route(/\.js/, async (r) => { const res = await r.fetch(); const t = await res.text(); if (/class DeskRuntime|DeskRuntime = class/.test(t)) return; return r.fulfill({ response: res, body: t }).catch(() => {}); });
    await p.goto(BASE + '/', { waitUntil: 'commit' }); await p.waitForSelector('app-scene-loader', { timeout: 20000 }); await p.clock.runFor(29000); const before = await p.locator('app-scene-loader').count(); await p.clock.runFor(3000); await p.waitForSelector('.notice', { timeout: 5000 }).catch(() => {}); await p.clock.runFor(1000);
    ok('P8 stalled download: loader yields to the HTML view after 30 s', before === 1 && (await p.locator('.notice').count()) === 1, `before=${before}`); await ctx.close();
  });
}

if (run('content')) for (const lang of ['en', 'fa']) jobs.push(async () => {
  const { page: p, ctx, errors } = await openPage(b, { lang, path: '/projects' }); await live(p); await idle(p);
  const imgs = await p.evaluate(() => [...document.images].map((i) => [new URL(i.src).pathname, i.naturalWidth]));
  const text = []; for (let i = 1; i <= 4; i++) { await p.locator(`#${LAPTOP} .tab`).nth(i).click(); await p.waitForTimeout(250); text.push(await p.locator(`#${LAPTOP} .view`).innerText()); const o = await p.evaluate(() => { const s = document.querySelector('#portfolio-screen .screen-body'); s.scrollTop = 1e5; return { over: s.scrollWidth - s.clientWidth, end: Math.abs(s.scrollHeight - s.clientHeight - s.scrollTop) < 2 }; }); ok(`C1 ${lang} section ${i}: scrolls to the end, no sideways overflow`, o.over <= 1 && o.end, JSON.stringify(o)); }
  await p.locator(`#${LAPTOP} .home-tab`).click(); await idle(p); text.push(await p.locator(`#${LAPTOP}`).innerText());
  const all = text.join('\n'); ok(`C2 ${lang} exact name, no placeholder copy, no private data`, all.includes(lang === 'fa' ? 'امید خسروجردی' : 'Omid Khosrojerdi') && !/placeholder|slot|goes here|جایگاه|نمونه جایگزین/i.test(all) && !/935|09\d{9}|JV-/.test(all), (all.match(/placeholder|slot|جایگاه/gi) || []).join());
  const pic = await p.evaluate(() => [...document.querySelectorAll('.portrait img')].map((i) => [i.naturalWidth, i.complete, Math.abs(i.clientWidth - i.clientHeight) < 1])); ok(`C3 ${lang} portrait decoded and undistorted on both devices`, pic.length === 2 && pic.every((x) => x[0] === 400 && x[1] && x[2]), JSON.stringify(pic)); ok(`C4 ${lang} every image loaded`, imgs.every((i) => i[1] > 0), JSON.stringify(imgs));
  await p.locator(`#${PHONE} .nav-card`).nth(3).evaluate((e) => e.click()); await idle(p); for (let i = 1; i <= 4; i++) { await p.locator(`#${PHONE} .tab`).nth(i).evaluate((e) => e.click()); await p.waitForTimeout(250); ok(`C8 ${lang} phone: current tab ${i} is fully inside the strip`, await p.evaluate(() => { const s = document.querySelector('#portfolio-screen-phone .tabs').getBoundingClientRect(), t = document.querySelector('#portfolio-screen-phone [aria-current]').getBoundingClientRect(); return t.left >= s.left - 1 && t.right <= s.right + 1; })); } await p.locator(`#${PHONE} .home-tab`).evaluate((e) => e.click()); await idle(p);
  ok(`C5 ${lang} phone home fits without clipping`, await p.evaluate(() => { const s = document.querySelector('#portfolio-screen-phone app-intro'); return s.scrollHeight <= s.clientHeight + 1; })); ok(`C6 ${lang} title/lang`, (await p.title()).startsWith(lang === 'fa' ? 'امید' : 'Omid')); ok(`C7 ${lang} no console errors`, errors.filter((e) => !/vite/.test(e)).length === 0, errors.join('|')); await ctx.close();
});

if (run('a11y')) {
  const axe = fs.readFileSync('/home/omidkh68/Workspace/Sites/portal-ui/node_modules/axe-core/axe.min.js', 'utf8');
  const check = async (p, n) => { await p.evaluate(axe); const r = await p.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'] })); ok('A ' + n, r.violations.length === 0, r.violations.map((v) => `${v.id}(${v.nodes.length}): ${v.nodes[0].html.slice(0, 140)}`).join(';;')); };
  for (const lang of ['en', 'fa']) jobs.push(async () => {
    const { page: p, ctx } = await openPage(b, { lang }); await live(p); await idle(p); await check(p, `${lang} desk`);
    await p.mouse.click(...await project(p, [0.252, 0.006, 0.1])); await idle(p); await check(p, `${lang} phone home`);
    for (const path of ['/projects/iris', '/experience', '/skills/angular', '/contact']) { await p.goto(BASE + path); await live(p); await idle(p); await check(p, `${lang} ${path}`); }
    await ctx.close();
  });
}
const worker = async () => { for (let j = jobs.shift(); j; j = jobs.shift()) await j().catch((e) => ok('job crashed', false, String(e).slice(0, 400))); };
await Promise.all([worker(), worker()]);
console.log(`${only ?? 'all'}: ${R.filter(Boolean).length}/${R.length} passed`); await b.close(); process.exit(R.every(Boolean) ? 0 : 1);
