/** Contrast of every visible text run against the pixels really rendered behind it (text hidden, screenshot, brightest 1% of its box). */
import { launch, openPage, BASE } from './lib.mjs';
const b = await launch(); let bad = 0;
const live = async (p) => { await p.waitForFunction(() => window.__desk && document.querySelector('app-root.mode-3d') && !document.querySelector('app-scene-loader') && !window.__desk.moving, null, { timeout: 60000 }); await p.waitForTimeout(700); };
async function measure(p, name) {
  const runs = await p.evaluate(() => { const out = []; for (const root of document.querySelectorAll('app-screen')) { const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const n = w.currentNode, e = n.parentElement; if (!n.data.trim() || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || e.closest('.visually-hidden')) continue; const r = document.createRange(); r.selectNodeContents(n); let cl = [0, 0, innerWidth, innerHeight]; for (let q = e; q && q !== root; q = q.parentElement) if (getComputedStyle(q).overflowX !== 'visible') { const k = q.getBoundingClientRect(); cl = [Math.max(cl[0], k.left), Math.max(cl[1], k.top), Math.min(cl[2], k.right), Math.min(cl[3], k.bottom)]; } for (const q of r.getClientRects()) { const x = Math.max(cl[0], q.left), y = Math.max(cl[1], q.top), X = Math.min(cl[2], q.right), Y = Math.min(cl[3], q.bottom); if (X - x < 3 || Y - y < 3) continue; const at = document.elementFromPoint((x + X) / 2, (y + Y) / 2); if (!at || !(e.contains(at) || at.contains(e))) continue; const c = getComputedStyle(e); out.push({ x, y, w: X - x, h: Y - y, color: c.color, t: n.data.trim().slice(0, 30), cls: e.className }); } } } return out; });
  await p.addStyleTag({ content: 'app-viewport-controls{visibility:hidden}app-viewport-controls *{visibility:hidden!important}app-screen *{color:transparent!important;transition:none!important}' }).then((h) => (p.__h = h)); await p.waitForTimeout(150);
  const png = (await p.screenshot()).toString('base64'); await p.__h.evaluate((e) => e.remove());
  const res = await p.evaluate(async ({ png, runs }) => { const i = new Image(); i.src = 'data:image/png;base64,' + png; await i.decode(); const k = i.width / innerWidth; const c = Object.assign(document.createElement('canvas'), { width: i.width, height: i.height }); const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0); const lin = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); const lum = (r, gg, bb) => 0.2126 * lin(r) + 0.7152 * lin(gg) + 0.0722 * lin(bb); return runs.map((r) => { const d = g.getImageData(r.x * k, r.y * k, Math.max(1, r.w * k), Math.max(1, r.h * k)).data; const L = []; for (let j = 0; j < d.length; j += 4) L.push(lum(d[j], d[j + 1], d[j + 2])); L.sort((a, z) => a - z); const ink = lum(...r.color.match(/[\d.]+/g).slice(0, 3).map(Number)); const cr = (a, z) => (Math.max(a, z) + 0.05) / (Math.min(a, z) + 0.05); return { ...r, cr: Math.min(cr(ink, L[Math.floor(L.length * 0.99)]), cr(ink, L[Math.floor(L.length * 0.01)])) }; }); }, { png, runs });
  res.sort((a, z) => a.cr - z.cr); const low = res.filter((r) => r.cr < 4.5); bad += low.length;
  console.log(low.length ? 'FAIL' : 'PASS', name, `runs=${res.length} min=${res[0]?.cr.toFixed(2)}`, low.slice(0, 6).map((r) => `${r.t}[${r.cls}] ${r.cr.toFixed(2)}`).join(' | '));
}
await Promise.all((process.argv[2]?.split(',') ?? ['en', 'fa']).map(async (lang) => {
  const { page: p, ctx } = await openPage(b, { lang, dpr: 1 });
  await live(p); await measure(p, `${lang} desk`);
  for (const path of ['/home', '/projects', '/experience', '/skills', '/contact']) { await p.goto(BASE + path); await live(p); await measure(p, `${lang} laptop ${path}`); }
  await ctx.close();
  const m = await openPage(b, { lang, w: 390, h: 844, mobile: true, dpr: 2 });
  for (const path of ['/home', '/projects', '/experience', '/skills', '/contact']) { await m.page.goto(BASE + path); await live(m.page); await measure(m.page, `${lang} phone ${path}`); }
  await m.ctx.close();
}));
await b.close(); process.exit(bad ? 1 : 0);
