import { NgComponentOutlet } from '@angular/common';
import {
  Component,
  ElementRef,
  Injector,
  Type,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { I18n } from './i18n/i18n';
import { NavigationService } from './core/navigation.service';
import { Preferences } from './core/preferences';
import { SceneBridge } from './core/scene-bridge';
import { DetailDrawer } from './drawer/detail-drawer';
import { ScreenUi } from './screen/screen-ui';
import { SceneLoader } from './shell/scene-loader';
import { ViewportControls } from './shell/viewport-controls';

/** No finished stage for this long means the 3D view is stuck; the HTML view then takes over. */
const STALL_MS = 30_000;

@Component({
  selector: 'app-root',
  imports: [NgComponentOutlet, ScreenUi, DetailDrawer, SceneLoader, ViewportControls],
  templateUrl: './app.html',
  styleUrl: './app.css',
  host: { '[class.mode-3d]': 'scene.active()' },
})
export class App {
  protected readonly scene = inject(SceneBridge);
  protected readonly prefs = inject(Preferences);
  protected readonly i18n = inject(I18n);
  private readonly nav = inject(NavigationService);
  private readonly injector = inject(Injector);
  protected readonly t = this.i18n.t;

  private readonly screen = viewChild.required(ScreenUi);
  private readonly slot = viewChild.required<ElementRef<HTMLElement>>('slot');

  /** Lazily imported 3D feature (keeps three.js out of the initial bundle). */
  protected readonly canvasCmp = signal<Type<unknown> | null>(null);
  protected readonly showCanvas = computed(
    () => this.scene.state() !== 'unavailable' && this.canvasCmp() !== null,
  );
  private readonly companion = viewChild<ScreenUi>('companion');
  /** Desktop: the visitor is using the iPhone, so its screen owns focus and the accessibility tree. */
  protected readonly companionInUse = computed(
    () =>
      this.scene.active() &&
      this.prefs.device() === 'laptop' &&
      this.scene.selected() === 'phone' &&
      this.nav.focusTarget() !== null,
  );
  protected readonly canvasInputs = computed(() => ({
    screenElement: this.screen().host.nativeElement,
    companionElement: this.companion()?.host.nativeElement ?? null,
  }));

  constructor() {
    void this.loadScene();

    // A stalled download or build must not keep the loader over a perfectly usable page.
    effect((onCleanup) => {
      this.scene.progress();
      if (this.scene.state() !== 'loading') return;
      const timer = setTimeout(() => this.scene.fail('timeout'), STALL_MS);
      onCleanup(() => clearTimeout(timer));
    });

    // Focus follows the device and the section in use whenever the focused control left with the old one.
    let last: string | null = null;
    effect(() => {
      const key = `${this.companionInUse()}/${this.nav.focusTarget() ?? ''}`;
      const first = last === null;
      if (key === last) return;
      last = key;
      if (first || untracked(() => this.nav.detailId())) return;
      afterNextRender(() => this.recoverFocus(), { injector: this.injector });
    });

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
      this.scene.complete('code');
      this.canvasCmp.set(m.DeskCanvas);
    } catch {
      this.scene.fail('chunk');
    }
  }

  protected retry(): void {
    this.scene.begin();
    if (this.canvasCmp()) this.scene.complete('code');
    else void this.loadScene();
  }

  protected skipToContent(): void {
    this.screenInUse().focusPrimary();
  }

  private screenInUse(): ScreenUi {
    return (this.companionInUse() ? this.companion() : null) ?? this.screen();
  }

  private recoverFocus(): void {
    const el = document.activeElement;
    if (el && el !== document.body && !el.closest('app-screen[aria-hidden]')) return;
    this.screenInUse().focusPrimary();
  }
}
