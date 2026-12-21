import { Object3D } from 'three';

/** A physical device whose display hosts the portfolio screen. */
export interface DeviceDisplay {
  /** Centre of the display glass; +z is the screen normal, +y is the screen's up. */
  readonly anchor: Object3D;
  /** Display size in metres. */
  readonly width: number;
  readonly height: number;
  /** Active = alpha hole showing the DOM layer; inactive = dark glass. */
  setActive(active: boolean): void;
}

export type DeviceKind = 'laptop' | 'phone';
