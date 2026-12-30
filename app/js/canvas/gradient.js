import { color } from './color.js';

export const LINEAR = 0, RADIAL = 1;

export class Gradient {
  constructor(kind, geometry) {
    this.kind = kind;
    this.geometry = geometry; // six numbers
    this.stops = []; // place, r, g, b, a
  }

  addColorStop(place, css) {
    this.stops.push(place, ...color(css));
  }
}
