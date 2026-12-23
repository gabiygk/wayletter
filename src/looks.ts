import type { LookId } from '../shared/model';
import blossom from './scenes/hero.svg?raw';
import maple from './scenes/hero-maple.svg?raw';
import neon from './scenes/hero-neon.svg?raw';
import ramen from './scenes/hero-ramen.svg?raw';
import snow from './scenes/hero-snow.svg?raw';
import wave from './scenes/hero-wave.svg?raw';
import { count } from './dates';

/** A look colors the top of the trip and the tabs. City cards keep their own colors. */
export type Look = {
  name: string; svg: string;
  /** Behind the title, and the words on it. */
  sky: string; ink: string;
  /** The tabs, the words on them, and the darker tabs for the Money page. */
  tab: string; tabInk: string; deep: string;
  /** The last bit of "ten days, two cities, ...". */
  tail: (people: number) => string;
};
const INK = '#2a0f14', CREAM = '#fffaf2';
export const LOOKS: Record<LookId, Look> = {
  blossom: { name: 'Blossom', svg: blossom, sky: '#ffb3c6', ink: INK, tab: '#d42d14', tabInk: '#fff', deep: '#a31c2c', tail: (n) => (n === 1 ? 'all to yourself' : `${count(n, '', '').trim()} of us`) },
  neon: { name: 'Neon night', svg: neon, sky: '#5a0f35', ink: CREAM, tab: '#ff8fab', tabInk: INK, deep: '#8a1746', tail: () => 'no bedtime' },
  snow: { name: 'Snow day', svg: snow, sky: '#bfe3ec', ink: '#143c52', tab: '#1f5673', tabInk: '#fff', deep: '#143c52', tail: () => 'one very warm coat' },
  wave: { name: 'Big wave', svg: wave, sky: '#bdeae4', ink: '#143c52', tab: '#c8431a', tabInk: '#fff', deep: '#8e2c10', tail: () => 'sand in our shoes' },
  maple: { name: 'Maple', svg: maple, sky: '#ffd9a0', ink: '#6d0f1f', tab: '#a31c2c', tabInk: '#fff', deep: '#6d0f1f', tail: () => 'every leaf turning' },
  ramen: { name: 'Hungry', svg: ramen, sky: '#ffc629', ink: INK, tab: '#1d5b3f', tabInk: '#fff', deep: '#123c2a', tail: () => 'one more bowl' },
};
export const lookOf = (id: LookId | undefined) => LOOKS[id ?? 'blossom'];
export const colors = (l: Look) => ({ '--sky': l.sky, '--sky-ink': l.ink, '--tab': l.tab, '--tab-ink': l.tabInk, '--deep': l.deep });
/** Is this background dark enough for a white clock? */
export const isDark = (hex: string) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)); return r * 0.3 + g * 0.59 + b * 0.11 < 128; };
