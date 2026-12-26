import { Component, computed, inject } from '@angular/core';
import { DetailController } from '../core/detail.controller';
import { NavigationService } from '../core/navigation.service';
import { Preferences } from '../core/preferences';
import { SceneBridge } from '../core/scene-bridge';
import { I18n } from '../i18n/i18n';

/** Viewport-level controls that stay legible regardless of camera pose. */
@Component({
  selector: 'app-viewport-controls',
  host: { role: 'region', '[attr.aria-label]': 't().controls.region', '[class.drawer-open]': 'detail.isOpen()' },
  styleUrl: './viewport-controls.css',
  template: `
    @if (docked()) {
      <button type="button" class="pill back" (click)="backToDesk()">
        <span aria-hidden="true">←</span> {{ scene.active() ? t().controls.backToDesk : t().controls.backToStart }}
      </button>
    } @else if (scene.active() && isPhone()) {
      <button type="button" class="pill open-phone" (click)="scene.engagePhone()">{{ t().controls.openPhone }}</button>
    }
    @if (scene.active() && !isPhone()) {
      <!-- Keyboard equivalent of clicking a device; appears only while focused. -->
      @if (usingPhone()) {
        <button type="button" class="pill use-device" (click)="use('laptop')">{{ t().controls.openLaptop }}</button>
      } @else {
        <button type="button" class="pill use-device" (click)="use('phone')">{{ t().controls.openPhone }}</button>
      }
    }

    <div class="tools">
      <button
        type="button"
        class="pill ghost lang"
        [attr.lang]="i18n.locale() === 'en' ? 'fa' : 'en'"
        [attr.aria-label]="t().language.switchToLabel"
        (click)="i18n.toggle()"
      >{{ t().language.switchTo }}</button>
    </div>

    @if (scene.camera(); as cam) {
      <div class="zoom" role="group" [attr.aria-label]="t().controls.zoomGroup">
        <button type="button" class="pill round" (click)="cam.zoomIn()" [attr.aria-label]="t().controls.zoomIn" [title]="t().controls.zoomIn">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
        </button>
        @if (scene.zoomed()) {
        <button type="button" class="pill round" (click)="cam.zoomOut()" [attr.aria-label]="t().controls.zoomOut" [title]="t().controls.zoomOut">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14" /></svg>
        </button>
        }
        <button type="button" class="pill round reset" (click)="cam.reset()" [attr.aria-label]="t().controls.reset" [title]="t().controls.reset">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.6-5.9M4 4v4.5h4.5" /></svg>
          <span class="reset-text">{{ t().controls.reset }}</span>
        </button>
      </div>
    }
  `,
})
export class ViewportControls {
  protected readonly nav = inject(NavigationService);
  protected readonly scene = inject(SceneBridge);
  protected readonly detail = inject(DetailController);
  protected readonly i18n = inject(I18n);
  protected readonly t = this.i18n.t;
  private readonly prefs = inject(Preferences);
  protected readonly isPhone = computed(() => this.prefs.device() === 'phone');
  /** A device display is the focus: a section is open, or the phone is docked. */
  protected readonly docked = computed(
    () => this.nav.focusTarget() !== null || (this.scene.active() && this.isPhone() && this.scene.phoneEngaged()),
  );

  protected readonly usingPhone = computed(() => this.scene.selected() === 'phone' && this.nav.focusTarget() !== null);

  protected use(device: 'laptop' | 'phone'): void {
    this.scene.selected.set(device);
    this.nav.dock();
  }

  protected backToDesk(): void {
    this.scene.selected.set('laptop');
    this.scene.leavePhone();
    this.nav.backToDesk();
  }
}
