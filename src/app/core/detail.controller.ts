import { Service, computed, inject, linkedSignal } from '@angular/core';
import { DetailSubject, SectionId } from '../content/content.model';
import { ContentStore } from './content.store';
import { NavigationService } from './navigation.service';

/** Resolves the URL's item id to a drawer subject and remembers the element to refocus on close. */
@Service()
export class DetailController {
  private readonly nav = inject(NavigationService);
  private readonly store = inject(ContentStore);
  private trigger: HTMLElement | null = null;

  /** Subject for the current URL, or null when closed / unresolved. */
  readonly subject = computed<DetailSubject | null>(() => {
    const section = this.nav.section();
    const id = this.nav.detailId();
    return section && id ? this.store.resolve(section, id) : null;
  });

  readonly isOpen = computed(() => this.subject() !== null);

  /** Keeps the last subject while the drawer slides out so content does not vanish mid-animation. */
  readonly displayed = linkedSignal<DetailSubject | null, DetailSubject | null>({
    source: this.subject,
    computation: (next, previous) => next ?? previous?.value ?? null,
  });

  open(section: SectionId, id: string, trigger: HTMLElement): void {
    this.trigger = trigger;
    this.nav.openDetail(section, id);
  }

  close(): void {
    this.nav.closeDetail();
  }

  /** Restore focus to the opener (or fall back to the supplied element). */
  restoreFocus(fallback: HTMLElement | null): void {
    const target = this.trigger?.isConnected ? this.trigger : fallback;
    target?.focus({ preventScroll: true });
  }
}
