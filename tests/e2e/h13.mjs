import { launch, openPage, BASE } from './lib.mjs';
const b = await launch();
const R = []; const ok = (n, c, d = '') => { R.push(c); console.log(c ? 'PASS' : 'FAIL', n, d); };
const idle = async (p) => { await p.waitForTimeout(300); await p.waitForFunction(() => !window.__desk || !window.__desk.moving, null, { timeout: 30000 }); await p.waitForTimeout(200); };
for (const lang of ['en', 'fa']) {
  const L = lang === 'en' ? { proj: /^Projects/, home: /^Home/, desk: /Back to desk/ } : { proj: /^پروژه/, home: /^خانه/, desk: /بازگشت به میز/ };
  const { ctx, page } = await openPage(b, { w: 1440, h: 900, dpr: 1, lang });
  await page.waitForFunction(() => window.__desk && window.__desk.stats().framesRendered >= 2 && !window.__desk.moving, null, { timeout: 90000 });
  await page.getByRole('button', { name: L.proj }).first().click(); await idle(page);
  const docked = await page.evaluate(() => window.__desk.poseNow().position);
  ok(`${lang} home button present in section nav`, (await page.locator('#portfolio-screen .home-tab').count()) === 1);
  // open a drawer item then Home
  await page.locator('#portfolio-screen .card').first().click(); await page.waitForTimeout(700);
  ok(`${lang} drawer open before Home`, await page.locator('app-detail-drawer').evaluate((e) => !!e.querySelector('[role=dialog], .drawer, h2') ));
  await page.locator('#portfolio-screen .home-tab').click(); await idle(page);
  ok(`${lang} Home -> /home`, new URL(page.url()).pathname === '/home', page.url());
  ok(`${lang} intro (profile + 4 menu cards) shown`, (await page.locator('#portfolio-screen app-intro .nav-card').count()) === 4);
  const after = await page.evaluate(() => window.__desk.poseNow().position);
  ok(`${lang} camera stays docked on the laptop (no wide flight)`, Math.hypot(...after.map((v, i) => v - docked[i])) < 0.35, JSON.stringify([docked, after]));
  ok(`${lang} drawer closed`, !(await page.evaluate(() => { const d = document.querySelector('app-detail-drawer'); return !!d && d.getBoundingClientRect().width > 0 && getComputedStyle(d).visibility !== 'hidden' && d.querySelector('h2') !== null; })));
  // Back -> section, Forward -> home
  await page.goBack(); await idle(page); ok(`${lang} Back returns to a section/drawer`, new URL(page.url()).pathname.startsWith('/projects'), page.url());
  await page.goForward(); await idle(page); ok(`${lang} Forward -> /home`, new URL(page.url()).pathname === '/home');
  // Home -> menu card -> Home x rapid
  await page.locator('#portfolio-screen app-intro .nav-card').nth(2).click(); await idle(page);
  await page.locator('#portfolio-screen .home-tab').waitFor();
  for (let i = 0; i < 4; i++) { if (await page.locator('#portfolio-screen .home-tab').count()) await page.locator('#portfolio-screen .home-tab').click({ force: true, timeout: 2000 }).catch(() => {}); }
  await idle(page); ok(`${lang} rapid Home taps settle at /home`, new URL(page.url()).pathname === '/home');
  // Back to desk stays separate
  await page.getByRole('button', { name: L.desk }).click(); await idle(page);
  ok(`${lang} Back to desk -> /`, new URL(page.url()).pathname === '/');
  // deep link to /home
  await page.goto(BASE + '/home'); await page.waitForFunction(() => window.__desk && window.__desk.stats().framesRendered >= 2 && !window.__desk.moving, null, { timeout: 90000 });
  await idle(page); ok(`${lang} deep link /home shows intro docked`, (await page.locator('#portfolio-screen app-intro .nav-card').count()) === 4);
  await page.screenshot({ path: `${process.env.OUT || '.'}/h13-home-${lang}.png` });
  await ctx.close();
}
// fallback
for (const lang of ['en', 'fa']) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx.addInitScript((l) => { localStorage.setItem('portfolio.locale', l); const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : g.call(this, t, ...a); }; }, lang);
  const page = await ctx.newPage(); await page.goto(BASE + '/skills'); await page.waitForTimeout(2500);
  await page.locator('#portfolio-screen .home-tab').click(); await page.waitForTimeout(500);
  ok(`fallback ${lang} Home shows intro`, (await page.locator('#portfolio-screen app-intro .nav-card').count()) === 4, page.url());
  await ctx.close();
}
console.log(R.filter(Boolean).length + '/' + R.length);
await b.close();
