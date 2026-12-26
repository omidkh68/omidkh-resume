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
import { ScreenAssets } from '../core/screen-assets';
import { DeskRuntime } from './desk-runtime';
import { paintBreak } from './desk-scene';
import { DeviceKind } from './device';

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
  private readonly assets = inject(ScreenAssets);
  private readonly runtime = signal<DeskRuntime | null>(null);
  private destroyed = false;
  private introTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    afterNextRender(() => void this.start());

    effect(() => {
      const rt = this.runtime();
      if (!rt) return;
      const host = this.prefs.device();
      const device = host === 'phone' ? 'phone' : this.bridge.selected();
      rt.setLocale(this.i18n.locale());
      rt.setCompanion(this.companionElement());
      rt.setReducedMotion(this.prefs.reducedMotion());
      // Phone layout: docked while engaged or reading a section. Desktop: docked whenever the URL names a screen.
      const docked = this.nav.focusTarget() !== null || (host === 'phone' && this.bridge.phoneEngaged());
      this.bridge.overview.set(!docked);
      rt.setView({ kind: docked ? 'focus' : 'desk', device: docked ? device : host, host, drawer: this.detail.isOpen() });
      // Same-pose section switches never move the camera: settle immediately.
      if (!rt.moving) this.nav.reportCamera(false, this.nav.focusTarget());
    });

    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      clearTimeout(this.introTimer);
      this.bridge.camera.set(null);
      this.bridge.zoomed.set(false);
      this.bridge.overview.set(false);
      this.runtime()?.dispose();
      this.runtime.set(null);
      this.nav.reportCamera(false, this.nav.focusTarget());
    });
  }

  private async start(): Promise<void> {
    try {
      const screen = this.assets.load().then(() => this.bridge.complete('screen'));
      const rt = await DeskRuntime.create({
        canvas: this.canvas().nativeElement,
        cssHost: this.css().nativeElement,
        sizeSource: this.host.nativeElement,
        screenElement: this.screenElement(),
        initialDevice: this.prefs.device(),
        onMoving: (moving) => this.nav.reportCamera(moving, this.nav.focusTarget()),
        onZoomed: (z) => this.bridge.zoomed.set(z),
        onContext: (state) => (state === 'lost' ? this.bridge.fail('context') : this.bridge.ready()),
        onPickDevice: (kind, onControl) => this.pick(kind, onControl),
        onStage: (stage) => this.bridge.complete(stage),
        cancelled: () => this.destroyed,
      });
      if (this.destroyed) return rt.dispose();
      if (isDevMode()) Object.assign(window, { __desk: rt });
      this.runtime.set(rt); // from here on the DestroyRef owns it
      this.bridge.camera.set({ zoomIn: () => rt.zoomBy(0.8), zoomOut: () => rt.zoomBy(1.25), reset: () => rt.resetView() });
      // Reveal only after the first frames and the screen assets, so the swap is never visible half-done.
      await Promise.all([screen, paintBreak().then(paintBreak)]);
      if (this.destroyed) return;
      this.bridge.complete('frame');
      await paintBreak(); // lets the finished indicator paint before it leaves
      if (this.destroyed || this.bridge.state() !== 'loading') return;
      this.bridge.ready();
      // Phone: hold the composed desk shot briefly, then dock on the phone (once per visit).
      if (this.prefs.device() === 'phone') {
        const delay = this.prefs.reducedMotion() ? 0 : 850;
        this.introTimer = setTimeout(() => this.bridge.playPhoneIntro(), delay);
      }
    } catch (err) {
      if (this.destroyed) return;
      this.bridge.fail(/WebGL/i.test(err instanceof Error ? err.message : '') ? 'webgl' : 'other');
    }
  }

  /** A device was clicked: use it, and dock on it if the visitor is still at the desk. */
  private pick(kind: DeviceKind, onControl: boolean): void {
    if (!this.bridge.active()) return;
    if (this.prefs.device() === 'phone') {
      if (kind === 'phone' && !this.bridge.phoneEngaged()) this.bridge.engagePhone();
      return;
    }
    this.bridge.selected.set(kind);
    if (!onControl) this.nav.dock();
  }
}
