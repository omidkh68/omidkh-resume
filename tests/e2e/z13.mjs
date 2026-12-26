import { launch, openPage } from './lib.mjs';
const b = await launch();
const { page } = await openPage(b, { w: 1440, h: 900, dpr: 1, lang: 'en' });
await page.waitForFunction(() => window.__desk && window.__desk.stats().framesRendered >= 2 && !window.__desk.moving, null, { timeout: 90000 });
const idle = async () => { await page.waitForTimeout(250); await page.waitForFunction(() => !window.__desk.moving, null, { timeout: 20000 }); await page.waitForTimeout(150); };
const R = [];
const ok = (n, c, d = '') => { R.push(c); console.log(c ? 'PASS' : 'FAIL', n, d); };
const zoomOutBtn = page.getByRole('button', { name: 'Zoom out' });
ok('Z1 zoom-out hidden at canonical', (await zoomOutBtn.count()) === 0);
const p0 = await page.evaluate(() => window.__desk.poseNow());
await page.mouse.move(300, 200); await page.mouse.wheel(0, 400); await idle(); // wheel out at default
const p1 = await page.evaluate(() => window.__desk.poseNow());
ok('Z2 wheel-out at canonical is ignored', JSON.stringify(p0) === JSON.stringify(p1));
await page.mouse.move(300, 200); // empty area (wall / notebook side)
for (let i = 0; i < 4; i++) { await page.mouse.wheel(0, -300); await page.waitForTimeout(120); } await idle();
const p2 = await page.evaluate(() => ({ pose: window.__desk.poseNow(), screen: document.querySelector('app-screen').getBoundingClientRect().toJSON() }));
ok('Z3 zoom-in over empty space converges on the laptop (screen centre near viewport centre, bigger)', Math.abs(p2.screen.x + p2.screen.width / 2 - 720) < 260 && p2.screen.width > 600, JSON.stringify({ cx: p2.screen.x + p2.screen.width / 2, w: p2.screen.width }));
ok('Z4 zoom-out button appears after zooming in', (await zoomOutBtn.count()) === 1);
await page.screenshot({ path: (process.env.OUT || '.') + '/z13-zoomed.png' });
// drag
const before = await page.evaluate(() => window.__desk.poseNow().target);
await page.mouse.move(700, 700); await page.mouse.down(); await page.mouse.move(520, 650, { steps: 8 }); await page.mouse.up(); await idle();
const after = await page.evaluate(() => window.__desk.poseNow().target);
ok('Z5 drag pans the target', Math.hypot(...after.map((v, i) => v - before[i])) > 0.01, JSON.stringify({ before, after }));
await page.screenshot({ path: (process.env.OUT || '.') + '/z13-dragged.png' });
for (let i = 0; i < 40; i++) { await page.mouse.move(700, 700); await page.mouse.down(); await page.mouse.move(100, 700, { steps: 4 }); await page.mouse.up(); }
await idle();
const far = await page.evaluate(() => window.__desk.poseNow().target);
ok('Z6 drag is bounded', far[0] >= -0.5 - 1e-6 && far[0] <= 0.5 + 1e-6, JSON.stringify(far));
// zoom out all the way
for (let i = 0; i < 30; i++) { await page.mouse.wheel(0, 300); await page.waitForTimeout(60); } await idle();
const p3 = await page.evaluate(() => window.__desk.poseNow());
ok('Z7 zooming out stops exactly at canonical', JSON.stringify(p3.position.map((v) => +v.toFixed(5))) === JSON.stringify(p0.position.map((v) => +v.toFixed(5))), JSON.stringify([p0.position, p3.position]));
ok('Z8 zoom-out hidden again', (await zoomOutBtn.count()) === 0);
// reset clears drag
await page.getByRole('button', { name: 'Zoom in' }).click(); await page.mouse.move(700, 700); await page.mouse.down(); await page.mouse.move(600, 650, { steps: 5 }); await page.mouse.up();
await page.getByRole('button', { name: 'Reset view' }).click(); await idle();
const p4 = await page.evaluate(() => window.__desk.poseNow());
ok('Z9 reset restores canonical incl. drag', JSON.stringify(p4.position.map((v) => +v.toFixed(5))) === JSON.stringify(p0.position.map((v) => +v.toFixed(5))));
// click not swallowed when not dragging
await page.getByRole('button', { name: /^Projects/ }).click(); await idle();
ok('Z10 click navigation works', page.url().includes('/projects'));
console.log(R.filter(Boolean).length + '/' + R.length);
await b.close();
