import { launch, openPage } from './lib.mjs';
const OUT = (process.env.OUT || '.') + '/';
const b = await launch();
const R = []; const ok = (n, c, d = '') => { R.push(c); console.log(c ? 'PASS' : 'FAIL', n, d); };
const errs = [];
const { ctx, page } = await openPage(b, { w: 1440, h: 900, dpr: 1, lang: 'en' });
page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
await page.waitForFunction(() => window.__desk && window.__desk.stats().framesRendered >= 2 && !window.__desk.moving, null, { timeout: 90000 });
const idle = async () => { await page.waitForTimeout(300); await page.waitForFunction(() => !window.__desk.moving); await page.waitForTimeout(200); };
// wide: EN -> FA with frames
await page.screenshot({ path: OUT + 'locale-wide-0-en.png' });
const pose0 = await page.evaluate(() => window.__desk.poseNow());
await page.locator('button.lang').click();
await page.waitForTimeout(110); await page.screenshot({ path: OUT + 'locale-wide-1-mid-en-to-fa.png' });
await page.waitForTimeout(160); await page.screenshot({ path: OUT + 'locale-wide-2-mid2.png' });
await page.waitForTimeout(700); await page.screenshot({ path: OUT + 'locale-wide-3-fa-settled.png' });
const p1 = await page.evaluate(() => ({ dir: document.documentElement.dir, lang: document.documentElement.lang, pose: window.__desk.poseNow() }));
ok('L1 final dir/lang rtl/fa', p1.dir === 'rtl' && p1.lang === 'fa');
ok('L2 camera pose untouched by language switch', JSON.stringify(p1.pose.position) === JSON.stringify(pose0.position));
ok('L3 both screens show Persian', (await page.locator('#portfolio-screen').getAttribute('lang')) === 'fa' && (await page.locator('#portfolio-screen-phone').getAttribute('lang')) === 'fa');
// focused + drawer + zoom: switch back and forth
await page.getByRole('button', { name: /^پروژه/ }).first().click(); await idle();
await page.locator('#portfolio-screen .card').first().click(); await page.waitForTimeout(800);
await page.getByRole('button', { name: 'بزرگ‌نمایی' }).click(); await idle();
const before = await page.evaluate(() => ({ url: location.pathname, pose: window.__desk.poseNow() }));
await page.locator('button.lang').click();
await page.waitForTimeout(130); await page.screenshot({ path: OUT + 'locale-focused-1-mid-fa-to-en.png' });
await page.waitForTimeout(800); await page.screenshot({ path: OUT + 'locale-focused-2-en-settled.png' });
const after = await page.evaluate(() => ({ url: location.pathname, pose: window.__desk.poseNow(), drawer: !!document.querySelector('app-detail-drawer h2') }));
ok('L4 section/item/zoom preserved across switch', before.url === after.url && JSON.stringify(before.pose) === JSON.stringify(after.pose) && after.drawer, JSON.stringify([before.url, after.url]));
// rapid toggling: last intent wins
for (let i = 0; i < 7; i++) { await page.locator('button.lang').click(); await page.waitForTimeout(40); }
await page.waitForTimeout(1200);
const fin = await page.evaluate(() => ({ lang: document.documentElement.lang, scr: document.querySelector('#portfolio-screen').lang, stored: localStorage.getItem('portfolio.locale'), anims: document.getAnimations().filter((a) => a.constructor.name === 'Animation').length }));
ok('L5 rapid toggling (7x): consistent final state, no running animations', fin.lang === fin.scr && fin.lang === fin.stored && fin.anims === 0, JSON.stringify(fin));
ok('L6 no console errors', errs.length === 0, errs.join(' | ').slice(0, 200));
await ctx.close();
// reduced motion
{
  const c2 = await b.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  await c2.addInitScript(() => localStorage.setItem('portfolio.locale', 'en'));
  const p = await c2.newPage(); await p.goto('http://localhost:4300/'); 
  await p.waitForFunction(() => window.__desk && window.__desk.stats().framesRendered >= 2, null, { timeout: 90000 }); await p.waitForTimeout(800);
  await p.locator('button.lang').click(); await p.waitForTimeout(60);
  const n = await p.evaluate(() => document.getAnimations().filter((a) => a.effect?.getTiming().duration > 200).length);
  ok('L7 reduced motion: no long movement animation', n === 0, 'long animations=' + n);
  await c2.close();
}
console.log(R.filter(Boolean).length + '/' + R.length);
await b.close();
