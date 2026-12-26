import { Component, computed, inject } from '@angular/core';
import { SceneBridge } from '../core/scene-bridge';
import { I18n } from '../i18n/i18n';

/** Start-up indicator: one value drives a line that grows from its centre towards both edges. */
@Component({
  selector: 'app-scene-loader',
  host: { role: 'region', '[attr.aria-label]': 't().scene.loading' },
  template: `
    <div class="meter" role="progressbar" aria-valuemin="0" aria-valuemax="100" [attr.aria-valuenow]="value()" [attr.aria-valuetext]="text()" [attr.aria-label]="t().scene.loading">
      <span class="value" aria-hidden="true">{{ text() }}</span>
      <span class="track"><span class="line" [style.transform]="'scaleX(' + value() / 100 + ')'"></span></span>
    </div>
  `,
  styles: `
    :host { position: fixed; inset: 0; z-index: 40; display: grid; place-items: center; background: #0b0908; color: #efece4; }
    .meter { display: grid; justify-items: center; gap: 0.9rem; width: min(22rem, calc(100vw - 4rem)); }
    .value { font: 500 1rem/1 var(--font); font-variant-numeric: tabular-nums; }
    .track { width: 100%; height: 2px; background: rgb(255 255 255 / 0.12); }
    .line { display: block; height: 100%; background: #f0b95f; transform-origin: 50% 50%; transition: transform 0.25s ease-out; }
    :host(.leaving) { pointer-events: none; animation: loader-out 0.45s ease-out both; }
    @keyframes loader-out { to { opacity: 0; } }
    @media (prefers-reduced-motion: reduce) {
      .line { transition: none; }
      :host(.leaving) { animation-duration: 1ms; }
    }
  `,
})
export class SceneLoader {
  private readonly i18n = inject(I18n);
  protected readonly t = this.i18n.t;
  protected readonly value = inject(SceneBridge).progress;
  protected readonly text = computed(() =>
    new Intl.NumberFormat(this.i18n.locale() === 'fa' ? 'fa-IR' : 'en', { style: 'percent' }).format(this.value() / 100),
  );
}
