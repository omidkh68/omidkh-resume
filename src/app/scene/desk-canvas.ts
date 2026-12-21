import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  effect,
  inject,
  input,
  isDevMode,
  signal,
  viewChild,
} from '@angular/core';
import { DetailController } from '../core/detail.controller';
import { NavigationService } from '../core/navigation.service';
import { I18n } from '../i18n/i18n';
import { Preferences } from '../core/preferences';
import { SceneBridge } from '../core/scene-bridge';
import { DeskRuntime } from './desk-runtime';

/**
 * Angular integration boundary for the Three.js runtime. It is loaded lazily, creates the runtime
 * after first render, forwards *meaningful* state (view, compact, reduced motion) and reports
 * status. Nothing per-frame crosses this boundary.
 */
@Component({
  selector: 'app-desk-canvas',
  styleUrl: './desk-canvas.css',
  host: { class: 'stage' },
  template: `
    <div class="css-layer" #css></div>
    <canvas #canvas aria-hidden="true"></canvas>
  `,
})
export class DeskCanvas {
  readonly screenElement = input.required<HTMLElement>();
  /** Second live screen, hosted on the iPhone display while the laptop is active (desktop wide view). */
  readonly companionElement = input<HTMLElement | null>(null);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly css = viewChild.required<ElementRef<HTMLElement>>('css');
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly nav = inject(NavigationService);
  private readonly detail = inject(DetailController);
  private readonly bridge = inject(SceneBridge);
  private readonly prefs = inject(Preferences);
  private readonly i18n = inject(I18n);
  private readonly runtime = signal<DeskRuntime | null>(null);
  private introTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    afterNextRender(() => this.start());

    effect(() => {
      const rt = this.runtime();
      if (!rt) return;
      const device = this.prefs.device();
      rt.setLocale(this.i18n.locale());
      rt.setCompanion(this.companionElement());
      rt.setReducedMotion(this.prefs.reducedMotion());
      // Phone: docked on the display while engaged or reading a section; laptop: only for a section.
      const docked = this.nav.focusTarget() !== null || (device === 'phone' && this.bridge.phoneEngaged());
      this.bridge.overview.set(!docked);
      rt.setView({ kind: docked ? 'focus' : 'desk', device, drawer: this.detail.isOpen() });
      // Same-pose section switches never move the camera: settle immediately.
      if (!rt.moving) this.nav.reportCamera(false, this.nav.focusTarget());
    });

    inject(DestroyRef).onDestroy(() => {
      clearTimeout(this.introTimer);
      this.bridge.camera.set(null);
      this.bridge.zoomed.set(false);
      this.bridge.overview.set(false);
      this.runtime()?.dispose();
      this.runtime.set(null);
      this.nav.reportCamera(false, this.nav.focusTarget());
    });
  }

  private start(): void {
    try {
      const rt = new DeskRuntime({
        canvas: this.canvas().nativeElement,
        cssHost: this.css().nativeElement,
        sizeSource: this.host.nativeElement,
        screenElement: this.screenElement(),
        initialDevice: this.prefs.device(),
        onMoving: (moving) => this.nav.reportCamera(moving, this.nav.focusTarget()),
        onZoomed: (z) => this.bridge.zoomed.set(z),
        onContext: (state) => (state === 'lost' ? this.bridge.fail('context') : this.bridge.ready()),
      });
      if (isDevMode()) Object.assign(window, { __desk: rt });
      rt.setReducedMotion(this.prefs.reducedMotion());
      this.runtime.set(rt);
      this.bridge.camera.set({ zoomIn: () => rt.zoomBy(0.8), zoomOut: () => rt.zoomBy(1.25), reset: () => rt.resetView() });
      // Report ready only after the first frames so the HTML->3D swap is never visible.
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          if (this.runtime() !== rt) return;
          this.bridge.ready();
          // Phone: hold the composed desk shot briefly, then dock on the phone (once per visit).
          if (this.prefs.device() === 'phone') {
            const delay = this.prefs.reducedMotion() ? 0 : 850;
            this.introTimer = setTimeout(() => this.bridge.playPhoneIntro(), delay);
          }
        }),
      );
    } catch (err) {
      this.bridge.fail(/WebGL/i.test(err instanceof Error ? err.message : '') ? 'webgl' : 'other');
    }
  }
}
