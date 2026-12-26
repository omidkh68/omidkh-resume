import { Injectable, computed, signal } from '@angular/core';

let instances = 0;

/**
 * Per-screen facts shared with the views inside one `<app-screen>`. Two screens can be live at once (MacBook and
 * iPhone); only the one in use is in the tab order and the accessibility tree, the other stays clickable.
 */
@Injectable()
export class ScreenContext {
  /** Prefix that keeps element ids unique across both screens. */
  readonly uid = `screen-${++instances}`;
  readonly interactive = signal(true);
  /** `tabindex` for every control on this screen. */
  readonly tab = computed(() => (this.interactive() ? null : -1));
}
