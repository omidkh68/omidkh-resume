import { NgComponentOutlet } from '@angular/common';
import {
  Component,
  ElementRef,
  Type,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { I18n } from './i18n/i18n';
import { Preferences } from './core/preferences';
import { SceneBridge } from './core/scene-bridge';
import { DetailDrawer } from './drawer/detail-drawer';
import { ScreenUi } from './screen/screen-ui';
import { ViewportControls } from './shell/viewport-controls';

@Component({
  selector: 'app-root',
  imports: [NgComponentOutlet, ScreenUi, DetailDrawer, ViewportControls],
  templateUrl: './app.html',
  styleUrl: './app.css',
  host: { '[class.mode-3d]': 'scene.active()' },
})
export class App {
  protected readonly scene = inject(SceneBridge);
  protected readonly prefs = inject(Preferences);
  protected readonly i18n = inject(I18n);
  protected readonly t = this.i18n.t;

  private readonly screen = viewChild.required(ScreenUi);
  private readonly slot = viewChild.required<ElementRef<HTMLElement>>('slot');

  /** Lazily imported 3D feature (keeps three.js out of the initial bundle). */
  protected readonly canvasCmp = signal<Type<unknown> | null>(null);
  protected readonly showCanvas = computed(
    () => this.scene.state() !== 'unavailable' && this.canvasCmp() !== null,
  );
  private readonly companion = viewChild<ScreenUi>('companion');
  protected readonly canvasInputs = computed(() => ({
    screenElement: this.screen().host.nativeElement,
    companionElement: this.companion()?.host.nativeElement ?? null,
  }));

  constructor() {
    void this.loadScene();

    // Whenever the 3D layer is not hosting the screen, make sure the element is back in normal flow.
    effect(() => {
      const hosted = this.scene.active();
      const showing = this.showCanvas();
      if (hosted || showing) return;
      queueMicrotask(() => {
        const el = this.screen().host.nativeElement;
        const slot = this.slot().nativeElement;
        if (el.parentElement !== slot) slot.append(el);
      });
    });
  }

  private async loadScene(): Promise<void> {
    try {
      const m = await import('./scene/desk-canvas');
      this.canvasCmp.set(m.DeskCanvas);
    } catch {
      this.scene.fail('chunk');
    }
  }

  protected retry(): void {
    this.scene.begin();
    if (!this.canvasCmp()) void this.loadScene();
  }

  protected skipToContent(): void {
    this.screen().focusPrimary();
  }
}
