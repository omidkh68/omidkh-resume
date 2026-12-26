import fs from 'fs';
import { launch, BASE } from './lib.mjs';
const axeSrc = fs.readFileSync('/home/omidkh68/Workspace/Sites/portal-ui/node_modules/axe-core/axe.min.js', 'utf8');
const res = []; const rec = (n, ok, d = '') => { res.push(ok); console.log(ok ? 'PASS' : 'FAIL', n, d); };
const only = process.argv[2]; const run = (n) => !only || only === n;
const b = await launch();
const open = async ({ w = 1440, h = 900, mobile = false, dpr = 1, lang = 'en', locale, path = '/', reduced = false, saved = true } = {}) => {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, isMobile: mobile, hasTouch: mobile, locale: locale ?? (lang === 'fa' ? 'fa-IR' : 'en-US'), reducedMotion: reduced ? 'reduce' : 'no-preference' });
  if (saved) await ctx.addInitScript((l) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('portfolio.locale', l); sessionStorage.setItem('seeded', '1'); } }, lang);
  const page = await ctx.newPage(); const errors = []; const requests = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror ' + e.message));
  page.on('request', (r) => requests.push(r.url()));
  await page.goto(BASE + path);
  return { ctx, page, errors, requests };
};
const ready = (p) => p.waitForFunction(() => window.__desk && window.__desk.stats().framesRendered >= 2 && !window.__desk.moving, null, { timeout: 60000 });
const idle = async (p) => { await p.waitForTimeout(250); await p.waitForFunction(() => !window.__desk.moving, null, { timeout: 30000 }); await p.waitForTimeout(100); };
const pose = (p) => p.evaluate(() => window.__desk.poseNow());
const dmax = (a, c) => Math.max(...a.position.concat(a.target, [a.fov, a.scale]).map((v, i) => Math.abs(v - c.position.concat(c.target, [c.fov, c.scale])[i])));
const btn = (p, n) => p.getByRole('button', { name: n }).first();

if (run('zoom')) {
  const { ctx, page, errors } = await open();
  await ready(page);
  const base = await pose(page);
  rec('Z0 desk view starts at scale 1', base.scale === 1);
  await page.mouse.move(300, 650);
  await page.mouse.wheel(0, -400); await idle(page);
  const z1 = await pose(page);
  rec('Z1 wheel over the scene zooms in (camera dolly, fov unchanged)', z1.scale < 0.95 && z1.fov === base.fov, `scale=${z1.scale.toFixed(3)}`);
  const dir = (p) => { const v = p.target.map((t, i) => t - p.position[i]); const l = Math.hypot(...v); return v.map((x) => x / l); };
  rec('Z1 view direction preserved (pure dolly)', dmax({ position: dir(base), target: [0, 0, 0], fov: 0, scale: 0 }, { position: dir(z1), target: [0, 0, 0], fov: 0, scale: 0 }) < 1e-6);
  await page.mouse.wheel(0, 600); await page.mouse.wheel(0, 600); await idle(page);
  const zo = await pose(page);
  rec('Z2 wheel out is bounded (max 1.35x of canonical distance)', zo.scale <= 1.0001, `scale=${zo.scale.toFixed(3)}`);
  await page.keyboard.down('Control'); await page.mouse.wheel(0, -500); await page.keyboard.up('Control'); await idle(page);
  const zc = await pose(page);
  rec('Z3 Ctrl+wheel (browser zoom) is not intercepted', Math.abs(zc.scale - zo.scale) < 1e-9);
  const prevented = await page.evaluate(() => { const e = new WheelEvent('wheel', { deltaY: -200, ctrlKey: true, cancelable: true, bubbles: true }); document.body.dispatchEvent(e); return e.defaultPrevented; });
  rec('Z3 Ctrl+wheel default not prevented (native browser zoom keeps working)', prevented === false);
  // buttons + min distance
  await btn(page, /Reset view/).click(); await idle(page);
  for (let i = 0; i < 60; i++) await btn(page, /^Zoom in$/).click();
  await idle(page);
  const zmin = await pose(page);
  rec('Z4 maximum zoom stays above the desk and inside the room', zmin.position[1] >= 0.044 && zmin.position[2] >= -0.42 && zmin.scale > 0.02, JSON.stringify(zmin.position.map((v) => +v.toFixed(3))) + ' scale=' + zmin.scale.toFixed(3));
  const stats = await page.evaluate(() => window.__desk.stats());
  rec('Z4 close inspection renders (no GL errors)', stats.drawCalls > 0);
  await page.screenshot({ path: (process.env.OUT || '.') + '/zoom-max.png' });
  // reset exactness
  for (let k = 0; k < 5; k++) {
    await page.mouse.move(200 + k * 150, 500 + k * 30); await page.mouse.wheel(0, -300 - k * 100);
    await btn(page, /^Zoom in$/).click();
    await btn(page, /Reset view/).click(); await idle(page);
    const r = await pose(page);
    if (dmax(r, base) > 1e-9) { rec('Z5 repeated reset returns the exact canonical pose', false, `cycle ${k} diff=${dmax(r, base)}`); break; }
    if (k === 4) rec('Z5 5 x (zoom, zoom, reset) returns the exact canonical pose each time', true);
  }
  // reset during animation
  await btn(page, /^Zoom in$/).click(); await btn(page, /^Zoom in$/).click(); await btn(page, /Reset view/).click(); await idle(page);
  rec('Z6 Reset view during a zoom animation lands on the canonical pose', dmax(await pose(page), base) < 1e-9);
  // keyboard
  await page.locator('body').click({ position: { x: 5, y: 5 } }).catch(() => {});
  await page.keyboard.press('+'); await idle(page);
  const kz = await pose(page);
  await page.keyboard.press('0'); await idle(page);
  rec('Z7 keyboard + zooms in, 0 resets', kz.scale < 1 && dmax(await pose(page), base) < 1e-9);
  // navigation retargets from the zoomed pose and ends canonical
  await btn(page, /^Zoom in$/).click(); await btn(page, /^Zoom in$/).click(); await idle(page);
  await btn(page, /Projects/).click(); await idle(page);
  const focusP = await pose(page);
  rec('Z8 navigating while zoomed drops the inspection offset and settles on the section pose', focusP.scale === 1 && !(await page.evaluate(() => window.__desk.moving)));
  // wheel over the UI does not zoom
  const s0 = (await pose(page)).scale;
  await page.mouse.move(700, 450); await page.mouse.wheel(0, -500); await idle(page);
  rec('Z9 wheel over the HTML screen scrolls the UI and does not zoom', (await pose(page)).scale === s0);
  // section/drawer retained across zoom + reset
  await page.locator('#portfolio-screen .card').first().click(); await page.waitForTimeout(900); await idle(page);
  const url0 = await page.evaluate(() => location.pathname);
  await btn(page, /^Zoom in$/).click(); await btn(page, /Reset view/).click(); await idle(page);
  const st = await page.evaluate(() => ({ url: location.pathname, drawer: !document.querySelector('div.drawer').hasAttribute('inert') }));
  rec('Z10 Reset view keeps the section and the open drawer', st.url === url0 && st.drawer, JSON.stringify(st));
  const wheelOverDrawer = await page.evaluate(() => { const d = document.querySelector('.drawer-body'); const e = new WheelEvent('wheel', { deltaY: -200, cancelable: true, bubbles: true }); d.dispatchEvent(e); return e.defaultPrevented; });
  rec('Z11 wheel over the drawer is not intercepted', wheelOverDrawer === false);
  // Back to desk is a distinct action from Reset view
  await btn(page, /^Zoom in$/).click(); await btn(page, /Back to desk/).click(); await idle(page);
  const wideAgain = await pose(page);
  rec('Z12 Back to desk returns to the canonical wide pose (and clears zoom)', dmax(wideAgain, base) < 1e-9);
  // resize while zoomed
  await btn(page, /^Zoom in$/).click(); await idle(page);
  await page.setViewportSize({ width: 1200, height: 800 }); await idle(page);
  rec('Z13 resize while zoomed clears the offset deterministically', (await pose(page)).scale === 1);
  rec('zoom suite no console errors', errors.filter((e) => !/vite/.test(e)).length === 0, errors.join('||').slice(0, 200));
  await ctx.close();
}

if (run('pinch')) {
  const { ctx, page } = await open({ w: 390, h: 844, mobile: true, dpr: 3 });
  await ready(page);
  await btn(page, /Back to desk/).waitFor(); await btn(page, /Back to desk/).click(); await idle(page);
  const base = await pose(page);
  const cdp = await ctx.newCDPSession(page);
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
  await touch('touchStart', [[150, 640], [240, 640]]);
  for (let i = 1; i <= 8; i++) await touch('touchMove', [[150 - i * 12, 640], [240 + i * 12, 640]]);
  await touch('touchEnd', []);
  await idle(page);
  const zi = await pose(page);
  rec('Z14 touch pinch-out zooms in on the phone desk view', zi.scale < 0.8, 'scale=' + zi.scale.toFixed(3));
  await touch('touchStart', [[20, 250], [370, 250]]);
  for (let i = 1; i <= 8; i++) await touch('touchMove', [[20 + i * 20, 250], [370 - i * 20, 250]]);
  await touch('touchEnd', []);
  await idle(page);
  const zo = await pose(page);
  rec('Z14 touch pinch-in zooms back out (bounded)', zo.scale > zi.scale && zo.scale <= 1.0001, 'scale=' + zo.scale.toFixed(3));
  await btn(page, /Reset view/).click(); await idle(page);
  rec('Z15 Reset view restores the exact mobile wide pose', dmax(await pose(page), base) < 1e-9);
  // pinch starting on the phone screen UI is left to the UI
  await btn(page, /Open phone screen/).click(); await idle(page);
  const docked = await pose(page);
  const bx = await page.evaluate(() => [...document.querySelectorAll('#portfolio-screen button')].slice(0, 2).map((e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }));
  await touch('touchStart', bx);
  for (let i = 1; i <= 6; i++) await touch('touchMove', bx.map(([x, y], k) => [x + (k ? 1 : -1) * i * 12, y]));
  await touch('touchEnd', []); await idle(page);
  rec('Z16 two-finger gesture on the phone screen UI does not move the camera', dmax(await pose(page), docked) < 1e-9);
  await ctx.close();
}

if (run('i18n')) {
  // Default language from the browser when nothing is saved
  {
    const { ctx, page } = await open({ locale: 'fa-IR', saved: false }); await ready(page);
    rec('L1 browser language fa -> Persian by default', (await page.evaluate(() => document.documentElement.lang)) === 'fa');
    await ctx.close();
    const o = await open({ locale: 'de-DE', saved: false }); await ready(o.page);
    rec('L1 unsupported browser language -> English fallback', (await o.page.evaluate(() => document.documentElement.lang)) === 'en');
    await o.ctx.close();
  }
  const { ctx, page, requests, errors } = await open({ path: '/skills/angular' });
  await ready(page);
  const snap = () => page.evaluate(() => ({ lang: document.documentElement.lang, dir: document.documentElement.dir, title: document.title, url: location.pathname, drawer: !document.querySelector('div.drawer').hasAttribute('inert'), h1: document.querySelector('#portfolio-screen .view h1')?.textContent?.trim(), saved: localStorage.getItem('portfolio.locale'), font: getComputedStyle(document.querySelector('app-screen')).fontFamily.split(',')[0] }));
  const en = await snap();
  rec('L2 English: lang=en dir=ltr, OpenSans', en.lang === 'en' && en.dir === 'ltr' && /OpenSans/.test(en.font) && en.h1 === 'Skills', JSON.stringify(en));
  const poseEn = await pose(page);
  await page.locator('button.lang').click(); await page.waitForTimeout(600);
  const fa = await snap();
  rec('L2 switch keeps URL, drawer and section; sets fa/rtl; IranSans; persists', fa.lang === 'fa' && fa.dir === 'rtl' && fa.url === en.url && fa.drawer && /IranSans/.test(fa.font) && fa.saved === 'fa' && fa.h1 === 'مهارت‌ها', JSON.stringify(fa));
  rec('L2 camera pose is untouched by a language switch', dmax(await pose(page), poseEn) < 1e-9);
  const fontsOk = await page.evaluate(async () => { await document.fonts.ready; return [document.fonts.check('16px IranSans'), document.fonts.check('600 16px IranSans'), [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family + ' ' + f.weight)]; });
  rec('L3 IranSans loaded from the site itself', fontsOk[0] && fontsOk[1], JSON.stringify(fontsOk[2]));
  const origin = new URL(BASE).origin;
  rec('L3 no request leaves the origin (no CDN / sibling-project paths)', requests.every((u) => u.startsWith(origin) || u.startsWith('data:') || u.startsWith('blob:')), requests.filter((u) => !u.startsWith(origin)).join(','));
  rec('L3 font files come from /fonts/', requests.filter((u) => /\.ttf/.test(u)).every((u) => u.includes('/fonts/')) && requests.some((u) => /IRANSans/.test(u)));
  // every visible string localised (Persian mode): no Latin words except the language switch label
  const latinLeft = await page.evaluate(() => {
    const out = [];
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const el = n.parentElement; if (!el || ['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(el.tagName)) continue;
      if (el.closest('.alt, .nav-alt, [aria-hidden=true]') || el.closest('[inert],[hidden]') || getComputedStyle(el).display === 'none') continue;
      const t = n.textContent.trim(); if (el.closest('.chips, .pill, .card-title, .card-sub, .card-link, .refs, .drawer h2')) continue; /* CV proper nouns: technologies, products, employers, addresses */ if (/[A-Za-z]{2,}/.test(t) && !/[\u0600-\u06ff]/.test(t) && !el.classList.contains('lang')) out.push(t);
    }
    document.querySelectorAll('[aria-label],[title],[alt]').forEach((e) => { for (const a of ['aria-label', 'title', 'alt']) { const v = e.getAttribute(a); if (v && /[A-Za-z]{2,}/.test(v) && !e.classList.contains('lang')) out.push(a + ':' + v); } });
    return out;
  });
  rec('L4 Persian: every visible string and accessible label is localised', latinLeft.length === 0, latinLeft.slice(0, 6).join(' | '));
  const d = await page.evaluate(() => { const r = document.querySelector('div.drawer').getBoundingClientRect(); return { right: r.right, vw: innerWidth, dir: getComputedStyle(document.querySelector('.drawer-body')).direction }; });
  rec('L5 drawer still enters from the right in RTL; its content reads RTL', d.right === d.vw && d.dir === 'rtl', JSON.stringify(d));
  // back to English
  await page.locator('button.lang').click(); await page.waitForTimeout(500);
  const en2 = await snap();
  const arabicLeft = await page.evaluate(() => /[\u0600-\u06FF]/.test(document.body.innerText.replace(/فارسی/g, '')));
  rec('L6 switching back to English restores ltr, OpenSans, English strings', en2.lang === 'en' && en2.dir === 'ltr' && /OpenSans/.test(en2.font) && !arabicLeft && en2.url === en.url && en2.drawer, JSON.stringify(en2));
  // persistence across reload
  await page.locator('button.lang').click(); await page.waitForTimeout(300);
  await page.reload(); await ready(page);
  rec('L7 chosen language persists across reload', (await page.evaluate(() => document.documentElement.lang)) === 'fa');
  rec('L8 no Layout preview / Skip 3D anywhere (English + Persian)', (await page.getByRole('button', { name: /Layout preview|Skip 3D|Show 3D|پیش‌نمایش|رد کردن/i }).count()) === 0 && !(await page.evaluate(() => /Layout preview|Skip 3D/i.test(document.body.innerHTML))));
  // axe in Persian, section + drawer
  await page.evaluate(axeSrc);
  const r = await page.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'] }));
  rec('L9 axe (Persian, section + drawer)', r.violations.length === 0, r.violations.map((v) => `${v.id}: ${v.nodes[0].html.slice(0, 90)}`).join(';;'));
  rec('i18n no console errors', errors.filter((e) => !/vite/.test(e)).length === 0, errors.join('||').slice(0, 200));
  await ctx.close();
  // Persian on a narrow phone: no overflow / clipping
  const m = await open({ w: 360, h: 640, mobile: true, dpr: 3, lang: 'fa' });
  await ready(m.page);
  await m.page.getByRole('button', { name: /بازگشت به میز/ }).waitFor({ timeout: 20000 });
  await idle(m.page);
  const clip = await m.page.evaluate(() => ({ overflow: document.documentElement.scrollWidth > innerWidth, clipped: [...document.querySelectorAll('#portfolio-screen button, app-screen h1, .pill')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent.trim().slice(0, 20)) }));
  rec('L10 Persian on 360x640: no overflow, no clipped labels', !clip.overflow && clip.clipped.length === 0, JSON.stringify(clip));
  await m.ctx.close();
}
console.log(`${res.filter(Boolean).length}/${res.length} passed`);
await b.close();
