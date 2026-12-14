import { expect, it } from 'vitest';
import { shuffled, stickerFor, STICKERS } from '../shared/catalog';

it('gives each kind of place its own picture', () => {
  expect(['Ginza Itoya', 'Uniqlo Ginza Flagship Store', 'JELLY JELLY CAFE Shibuya', 'Nintendo Tokyo', 'Retro Game Cafe', 'Blue Bottle Coffee', 'Meiji Jingu', 'Senso-ji', 'Ichiran'].map((n) => stickerFor(n)))
    .toEqual(['pencil', 'shirt', 'dice', 'game', 'game', 'coffee', 'torii', 'temple', 'ramen']);
});
it("uses the map's word when the name says nothing", () => {
  expect(stickerFor('Abc', 'shop clothes')).toBe('shirt');
  expect(stickerFor('Abc', 'shop stationery')).toBe('pencil');
  expect(stickerFor('Abc', 'amenity cafe')).toBe('coffee');
});
it('is a steady lucky dip for anything else, never a star', () => {
  const names = ['Zzyx', 'Kumo', 'Abc', 'Hoshino', 'Mitsu', '銀座'];
  for (const n of names) { expect(stickerFor(n)).toBe(stickerFor(n)); expect(stickerFor(n)).not.toBe('star'); }
  expect(new Set(names.map((n) => stickerFor(n))).size).toBeGreaterThan(2);
});
it('shuffles to a different one and prefers unused ones', () => {
  for (let i = 0; i < 200; i++) { const s = shuffled('cat', ['cat', 'dice']); expect(['cat', 'dice', 'star']).not.toContain(s); }
  expect(shuffled('cat', [...STICKERS])).not.toBe('cat');
});
