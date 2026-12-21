import { Service, computed, signal } from '@angular/core';

export type SceneState = 'loading' | 'ready' | 'unavailable';
export type SceneFailure = 'chunk' | 'context' | 'webgl' | 'other';

/** Camera-level controls exposed by the running 3D scene (absent in the HTML fallback). */
export interface CameraControls {
  zoomIn(): void;
  zoomOut(): void;
  reset(): void;
}

/**
 * Meaningful 3D status only (never per-frame data). The accessible HTML view is used automatically whenever
 * the scene is still loading or unavailable (no WebGL, failed assets, lost context).
 */
@Service()
export class SceneBridge {
  readonly state = signal<SceneState>('loading');
  /** Why the scene is unavailable; localised by the view. */
  readonly failure = signal<SceneFailure | null>(null);
  /**
   * Phone mode only: the camera is docked on the phone display (true) or on the wide desk shot (false).
   * Starts false so the visit opens on the composed desk shot, then the intro engages it once.
   */
  readonly phoneEngaged = signal(false);
  /** The camera is on the wide desk shot: the device screen shows its large, low-density overview. */
  readonly overview = signal(false);
  private introPlayed = false;
  /** Set by the 3D scene while it is alive; drives the zoom / reset buttons. */
  readonly camera = signal<CameraControls | null>(null);
  /** The visitor has zoomed in past the canonical pose; Zoom out is only offered while true. */
  readonly zoomed = signal(false);

  /** True while the DOM screen lives inside the 3D scene. */
  readonly active = computed(() => this.state() === 'ready');
  readonly showing3dLoader = computed(() => this.state() === 'loading');

  begin(): void {
    this.state.set('loading');
    this.failure.set(null);
  }
  ready(): void {
    this.state.set('ready');
    this.failure.set(null);
  }
  fail(reason: SceneFailure): void {
    this.state.set('unavailable');
    this.failure.set(reason);
  }
  /** Automatic first approach; runs at most once per page visit. */
  playPhoneIntro(): boolean {
    if (this.introPlayed) return false;
    this.introPlayed = true;
    this.phoneEngaged.set(true);
    return true;
  }
  engagePhone(): void {
    this.introPlayed = true;
    this.phoneEngaged.set(true);
  }
  leavePhone(): void {
    this.introPlayed = true; // an explicit Back to desk must never retrigger the intro
    this.phoneEngaged.set(false);
  }
}
