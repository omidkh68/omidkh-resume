import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  viewChild,
} from '@angular/core';
import { DetailSubject } from '../content/content.model';
import { DetailController } from '../core/detail.controller';
import { NavigationService } from '../core/navigation.service';
import { I18n } from '../i18n/i18n';
import { DetailBody } from './detail-body';

function titleOf(s: DetailSubject): string {
  switch (s.kind) {
    case 'project': return s.item.title;
    case 'experience': return s.item.role;
    case 'skill': return s.item.name;
    case 'contact': return s.item.label;
  }
}

/** Right-hand, non-modal detail drawer (full-width on compact viewports). */
@Component({
  selector: 'app-detail-drawer',
  imports: [DetailBody],
  styleUrl: './detail-drawer.css',
  host: {
    '[class.open]': 'detail.isOpen()',
    '(document:keydown.escape)': 'onEscape($event)',
  },
  template: `
    <div
      class="drawer"
      role="dialog"
      aria-modal="false"
      aria-labelledby="drawer-title"
      [attr.inert]="detail.isOpen() ? null : ''"
      [attr.aria-hidden]="detail.isOpen() ? null : 'true'"
    >
      <header class="drawer-head">
        <h2 id="drawer-title" tabindex="-1" #title>{{ heading() }}</h2>
        <button type="button" class="close" (click)="detail.close()" [attr.aria-label]="t().drawer.closeLabel">
          <span aria-hidden="true">✕</span><span class="label">{{ t().drawer.close }}</span>
        </button>
      </header>
      <div class="drawer-body" tabindex="0" role="region" [attr.aria-label]="t().drawer.region">
        @if (detail.displayed(); as subject) {
          <app-detail-body [subject]="subject" />
        }
      </div>
    </div>
  `,
})
export class DetailDrawer {
  protected readonly detail = inject(DetailController);
  protected readonly t = inject(I18n).t;
  private readonly nav = inject(NavigationService);
  private readonly injector = inject(Injector);
  private readonly titleEl = viewChild<ElementRef<HTMLElement>>('title');
  protected readonly heading = computed(() => {
    const s = this.detail.displayed();
    return s ? titleOf(s) : this.t().drawer.details;
  });
  private wasOpen = false;

  constructor() {
    effect(() => {
      const open = this.detail.isOpen();
      if (open && !this.wasOpen) {
        afterNextRender(() => this.titleEl()?.nativeElement.focus({ preventScroll: true }), {
          injector: this.injector,
        });
      } else if (!open && this.wasOpen) {
        this.detail.restoreFocus(document.querySelector<HTMLElement>('app-screen:not([aria-hidden]) h1'));
      }
      this.wasOpen = open;
    });

    // A URL naming an item that does not exist (stale link, preview data switched off) is dropped.
    effect(() => {
      const section = this.nav.section();
      if (section && this.nav.detailId() && !this.detail.subject()) this.nav.dropUnresolvedDetail();
    });
  }

  protected onEscape(event: Event): void {
    if (!this.detail.isOpen()) return;
    event.preventDefault();
    this.detail.close();
  }
}
