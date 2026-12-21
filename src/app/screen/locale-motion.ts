/**
 * FLIP-style motion for a language switch. `capture()` is called BEFORE the locale changes and records where
 * each moving element sits in layout space (offset* coordinates are unaffected by the CSS3D transform, so the
 * deltas are exact local CSS pixels under any camera pose). The returned `play()` runs after Angular rendered the
 * new language: every element glides from its old place to its new one while its text crossfades.
 */
const MOVERS = '.nav-card, .portrait, .identity, .intro-profile, .tab, .card, .pill, .chips li, h1, .lede';

interface Snapshot {
  readonly el: HTMLElement;
  readonly x: number;
  readonly y: number;
  readonly w: number;
}

const running = new WeakMap<HTMLElement, Animation[]>();

export function captureLocaleMotion(host: HTMLElement, reduced: boolean): () => void {
  for (const a of running.get(host) ?? []) a.cancel(); // last intent wins
  running.delete(host);
  const els = [...host.querySelectorAll<HTMLElement>(MOVERS)];
  const before: Snapshot[] = els.map((el) => ({ el, x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth }));
  return () => {
    if (reduced) {
      host.animate([{ opacity: 0.6 }, { opacity: 1 }], { duration: 120, easing: 'ease-out' });
      return;
    }
    const anims: Animation[] = [];
    for (const s of before) {
      if (!s.el.isConnected) continue;
      const dx = s.x - s.el.offsetLeft;
      const dy = s.y - s.el.offsetTop;
      const moved = Math.abs(dx) > 1 || Math.abs(dy) > 1;
      const frames: Keyframe[] = [
        { transform: moved ? `translate(${dx}px, ${dy}px)` : 'translate(0, 0)', opacity: 0.25 },
        { transform: 'translate(0, 0)', opacity: 1 },
      ];
      anims.push(s.el.animate(frames, { duration: moved ? 460 : 300, easing: 'cubic-bezier(0.22, 0.8, 0.28, 1)', fill: 'backwards' }));
    }
    running.set(host, anims);
  };
}
