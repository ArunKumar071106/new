// Tiny observable store shared by every component.
import { menu } from '../data/menu.js';

const listeners = new Set();

export const store = {
  /** Index of the selected dish in `menu`. */
  index: 0,
  /** 'start' | 'viewer' | 'ar' */
  mode: 'start',
  /** Direction of the last change: -1 (previous), 1 (next) or 0 (jump). */
  direction: 0,

  get item() {
    return menu[this.index];
  },

  select(index, direction = 0) {
    const next = (index + menu.length) % menu.length;
    if (next === this.index) return;
    this.direction = direction || Math.sign(next - this.index);
    this.index = next;
    emit('item');
  },

  step(delta) {
    this.select(this.index + delta, Math.sign(delta));
  },

  setMode(mode) {
    if (mode === this.mode) return;
    this.mode = mode;
    emit('mode');
  },

  on(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
};

function emit(type) {
  for (const fn of listeners) fn(type, store);
}
