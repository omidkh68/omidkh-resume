/**
 * Required initialisation stages and their share of the measured start-up time (desktop iGPU, production build;
 * see ARCHITECTURE.md). Each is reported when it has really finished; nothing is interpolated or timed.
 * Byte progress is not used: the browser exposes none for a dynamic `import()`, which is the largest download.
 */
const WEIGHTS = {
  /** Three.js + scene code downloaded and evaluated. */
  code: 14,
  /** Interface fonts, portrait and wallpapers decoded. */
  screen: 8,
  environment: 5,
  /** Procedural wood maps: by far the longest single task. */
  surfaces: 34,
  room: 7,
  laptop: 7,
  phone: 4,
  props: 13,
  shaders: 6,
  /** First composed frames are on screen. */
  frame: 2,
} as const;

export type LoadStage = keyof typeof WEIGHTS;
export const LOAD_STAGES = Object.keys(WEIGHTS) as readonly LoadStage[];
const TOTAL = Object.values(WEIGHTS).reduce((a, b) => a + b, 0);

export function loadProgress(finished: ReadonlySet<LoadStage>): number {
  let sum = 0;
  for (const stage of finished) sum += WEIGHTS[stage];
  return finished.size === LOAD_STAGES.length ? 100 : Math.floor((sum / TOTAL) * 100);
}
