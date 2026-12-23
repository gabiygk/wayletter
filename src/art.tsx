import type { CSSProperties } from 'react';
import { STICKERS, stickerFor, type Sticker } from '../shared/catalog';
import type { Place } from '../shared/model';

const R = '#d42d14', K = '#2a0f14', Y = '#ffc629', P = '#ff8fab', W = '#fffaf2', G = '#1d5b3f', B = '#96492c', C = '#f0ded0';
const o = (x: number, y: number, r: number, q = r) => `M${x - r} ${y}a${r} ${q} 0 1 0 ${2 * r} 0a${r} ${q} 0 1 0 ${-2 * r} 0Z`;

/** Every sticker is a few flat shapes on a 48 x 48 grid. */
const ART: Record<Sticker | 'bed', [d: string, fill: string][]> = {
  bed: [['M36 2a10 10 0 1 0 9 14a9 9 0 0 1-9-14z', Y], ['M3 12h5v31H3zM40 33h5v10h-5z', B], ['M6 29h39v8H6z', W], ['M9 20h12q2 0 2 2v7H9z', P], ['M21 22H38Q45 22 45 30V33H21Z', R]],
  lantern: [['M16 3h16v5H16zM18 40h12v5H18z', K], [o(24, 24, 18, 17), R], ['M7 18h34v3H7zM7 28h34v3H7z', '#a31c2c'], ['M22 14h4v20h-4zM17 18h14v4H17zM18 27h12v4H18z', W]],
  cat: [['M6 6L20 14H28L42 6V28C42 38 34 44 24 44S6 38 6 28Z', Y], ['M6 6L20 14L8 22ZM28 14L42 6L40 22Z', K], [o(16, 27, 3) + o(32, 27, 3), K], ['M21 32h6l-3 4z', R]],
  blossom: [[o(24, 12, 10) + o(36, 21, 10) + o(31, 35, 10) + o(17, 35, 10) + o(12, 21, 10), P], [o(24, 24, 8), R], [o(24, 24, 4), Y]],
  orbs: [[o(17, 18, 14), P], [o(35, 14, 9), Y], [o(34, 34, 12), R], [o(13, 38, 7), G], [o(13, 13, 4) + o(32, 11, 2.5) + o(30, 30, 3.5), W]],
  record: [[o(24, 24, 22), K], ['M24 6a18 18 0 0 1 18 18h-4a14 14 0 0 0-14-14zM24 42a18 18 0 0 1-18-18h4a14 14 0 0 0 14 14z', '#6b3a44'], [o(24, 24, 9), R], [o(24, 24, 2.5), W]],
  sushi: [['M6 28H42V36Q42 42 35 42H13Q6 42 6 36Z', C], ['M2 29C4 14 14 10 26 10C38 10 46 18 46 30C36 25 14 25 2 29Z', R], ['M12 15l5 10h4l-5-12zM24 11l4 13h4l-4-13zM36 13l4 12h4l-3-9z', '#ffb3a0']],
  bridge: [['M2 36C8 14 40 14 46 36H38C34 24 14 24 10 36Z', R], ['M4 24h4v12H4zM15 13h4v12h-4zM29 13h4v12h-4zM40 24h4v12h-4z', K], ['M3 22C12 6 36 6 45 22L42 24C34 11 14 11 6 24Z', R], [o(10, 42, 3) + o(22, 40, 3) + o(35, 43, 3) + o(38, 7, 3), P]],
  koi: [['M34 24L46 12V36Z', R], [o(21, 24, 18, 11), C], ['M8 17C14 11 22 13 22 20S10 26 8 17ZM26 25C34 22 38 28 34 32S24 32 26 25Z', R], [o(9, 24, 2), K], ['M18 13L26 5L28 14ZM18 35L26 43L28 34Z', Y]],
  temple: [['M8 28H40V42H8Z', R], ['M19 30h10v12H19z', K], ['M0 28C10 24 14 16 15 8H33C34 16 38 24 48 28V31H0Z', K], ['M14 5h20v4H14z', Y], ['M4 42h40v4H4z', B]],
  monkey: [[o(7, 22, 6) + o(41, 22, 6), B], [o(24, 24, 19), B], ['M24 18C29 11 40 15 38 26C37 36 31 41 24 41S11 36 10 26C8 15 19 11 24 18Z', P], [o(17, 25, 2.4) + o(31, 25, 2.4), K], ['M18 33h12q-2 4-6 4t-6-4z', K]],
  chestnut: [['M24 3C29 12 45 17 43 31C41 42 33 45 24 45S7 42 5 31C3 17 19 12 24 3Z', B], ['M5 31C12 35 36 35 43 31C41 42 33 45 24 45S7 42 5 31Z', '#f2c48d'], ['M14 18q-5 4-5 9h3q0-5 4-8z', W]],
  cedar: [['M20 36h8v10h-8z', B], ['M24 2L36 20H30L41 38H7L18 20H12Z', G], ['M24 2L32 14L27 12L24 16L21 12L16 14Z', Y]],
  castle: [['M8 32H40V44H8ZM13 20H35V30H13ZM18 10H30V18H18Z', C], ['M3 33Q10 31 12 27H36Q38 31 45 33ZM8 21Q14 19 16 15H32Q34 19 40 21ZM14 10Q20 8 24 2Q28 8 34 10Z', K], ['M20 36h8v8h-8z', R]],
  ramen: [['M30 2h3L24 24h-3zM37 4h3L29 24h-3z', B], [o(24, 24, 20, 7), Y], [o(16, 23, 5, 3), W], [o(16, 23, 2.4, 1.6), R], ['M26 20h8v6h-8z', G], ['M3 25H45C44 37 36 44 24 44S4 37 3 25Z', R], ['M6 30h36v3H7z', W]],
  coffee: [['M34 20h5a7 7 0 0 1 0 14h-6v-4h5a3 3 0 0 0 0-6h-4z', R], ['M6 16H36V32Q36 42 26 42H16Q6 42 6 32Z', R], [o(21, 17, 15, 4), K], ['M14 4q4 3 0 8h3q4-5 0-8zM24 4q4 3 0 8h3q4-5 0-8z', P]],
  onsen: [['M12 4q-5 7 0 13t0 11h5q5-6 0-12t0-12zM22 2q-5 8 0 15t0 13h5q5-7 0-14t0-14zM33 4q-5 7 0 13t0 11h5q5-6 0-12t0-12z', R], ['M7 22C-2 32 6 44 24 44S50 32 41 22C48 38 34 38 24 38S0 38 7 22Z', K]],
  bag: [['M16 16V12a8 8 0 0 1 16 0v4h-4v-4a4 4 0 0 0-8 0v4z', K], ['M6 15H42L45 44H3Z', Y], [o(24, 29, 8), R]],
  torii: [['M10 14h6v32h-6zM32 14h6v32h-6zM7 20h34v5H7z', R], ['M1 5Q24 11 47 5L45 14Q24 17 3 14Z', R], ['M0 3Q24 9 48 3L47 7Q24 12 1 7Z', K], ['M21 13h6v8h-6z', K]],
  deer: [['M14 2h3l1 7 5 5-3 2-5-5zM34 2h-3l-1 7-5 5 3 2 5-5zM8 7l7 3v3l-8-3zM40 7l-7 3v3l8-3z', K], ['M4 17l11 1 3 7-10-1zM44 17l-11 1-3 7 10-1z', B], ['M14 18Q24 10 34 18L30 38Q24 46 18 38Z', B], ['M19 33h10l-2 8q-3 3-6 0z', C], [o(18, 25, 2) + o(30, 25, 2) + o(24, 35, 2.5), K]],
  bamboo: [['M8 2h8v13H8zM8 17h8v14H8zM8 33h8v13H8zM28 2h8v9h-8zM28 13h8v14h-8zM28 29h8v17h-8z', G], ['M16 16q9-8 11 2-7 4-11-2zM28 28q-10-7-11 3 7 3 11-3zM36 12q8-8 11 1-6 5-11-1z', '#7fae6a']],
  tower: [['M22 2h4l2 14 4 14 7 16h-8l-3-8h-8l-3 8H9l7-16 4-14z', R], ['M18 16h12v4H18zM14 29h20v4H14z', K], ['M20 22h8v4h-8z', Y]],
  crane: [['M6 22Q-1 28 3 36Q10 29 20 30Z', K], ['M4 23Q14 10 32 20Q28 34 14 32Q7 30 4 23Z', C], ['M28 22Q40 20 34 10Q33 4 38 3L41 6Q38 8 39 12Q43 26 28 27Z', K], ['M33 5Q36 -1 42 4Z', R], ['M40 4L48 8L40 8Z', Y], ['M16 31h3v15h-3zM22 30h3v16h-3z', K]],
  fuji: [[o(35, 13, 8), R], ['M1 42Q14 34 19 13Q24 10 29 13Q34 34 47 42Z', P], ['M15 24Q18 18 19 13Q24 10 29 13Q31 20 33 24L28 22L24 28L20 22Z', K], ['M16.500 22.500Q18 18 19 13Q24 10 29 13Q30 18 31.500 22.500L28 20L24 26L20 20Z', W], ['M0 42h48v4H0z', G]],
  snowman: [[o(24, 33, 14), C], [o(24, 14, 10), C], ['M12 20h24v5H12zM30 23h6v12h-6z', R], ['M16 1h16v6H16zM12 6h24v3H12z', K], [o(20, 14, 1.8) + o(28, 14, 1.8) + o(24, 32, 2) + o(24, 39, 2), K], ['M24 16l9 2-9 2z', Y]],
  crab: [['M2 8Q2 2 9 3L7 8L13 6Q15 14 8 16Q3 14 2 8ZM46 8Q46 2 39 3L41 8L35 6Q33 14 40 16Q45 14 46 8Z', R], ['M8 14l4 10h-4l-3-9zM40 14l-4 10h4l3-9zM4 30l8-2v4l-8 4zM44 30l-8-2v4l8 4zM8 42l8-8 3 3-8 8zM40 42l-8-8-3 3 8 8z', '#a31c2c'], [o(24, 28, 16, 12), R], [o(18, 22, 3) + o(30, 22, 3), W], [o(18, 22, 1.5) + o(30, 22, 1.5), K], ['M18 32h12q-2 4-6 4t-6-4z', K]],
  wave: [[o(36, 12, 8), Y], ['M0 44V30C6 8 26 4 36 16C28 14 24 20 27 26C32 34 42 32 48 28V44Z', R], ['M0 30C6 8 26 4 36 16C24 8 10 14 8 32Q4 36 0 36Z', P], [o(36, 17, 3) + o(30, 18, 2.5) + o(40, 22, 2), K]],
  fox: [['M4 4L18 14H30L44 4V24Q44 34 24 46Q4 34 4 24Z', '#e8792b'], ['M8 10l7 6-6 5zM40 10l-7 6 6 5z', K], ['M4 25Q14 24 24 38Q34 24 44 25Q43 35 24 46Q5 35 4 25Z', C], [o(16, 24, 2.2) + o(32, 24, 2.2) + o(24, 41, 3), K]],
  waterfall: [['M2 4h44v10H2zM2 14h10v28H2zM36 14h10v28H36z', G], ['M12 8h24v34H12z', P], ['M16 8h3v28h-3zM23 12h3v28h-3zM30 8h3v24h-3z', W], [o(14, 42, 6, 4) + o(24, 43, 8, 4) + o(34, 42, 6, 4), C]],
  ship: [['M3 30H45L38 43H10Z', R], ['M10 20h26v10H10z', C], ['M22 8h8v12h-8z', Y], ['M22 8h8v4h-8zM3 30h42v3H3z', K], ['M14 23h4v4h-4zM22 23h4v4h-4zM30 23h4v4h-4z', K]],
  shirt: [['M16 5L3 12L8 24L13 22V44H35V22L40 24L45 12L32 5Q24 13 16 5Z', R], ['M16 5Q24 13 32 5L29 4Q24 8 19 4Z', K], ['M13 27h22v4H13zM13 34h22v4H13z', W]],
  pencil: [['M33 3L45 15L39 21L27 9Z', P], ['M30 6L42 18L39 21L27 9Z', K], ['M27 9L39 21L18 42L6 30Z', Y], ['M31 13L35 17L14 38L10 34Z', '#f5993d'], ['M6 30L18 42L3 45Z', C], ['M4.500 37.500L10.500 43.500L3 45Z', K]],
  game: [['M13 12H35C44 12 47 24 47 33C47 42 38 42 34 34H14C10 42 1 42 1 33C1 24 4 12 13 12Z', R], ['M12 17h4v4h4v4h-4v4h-4v-4H8v-4h4z', W], [o(33, 19, 2.6) + o(38, 24, 2.6), Y], [o(33, 28, 2.6) + o(28, 24, 2.6), K], ['M21 12V6h6v6z', K]],
  dice: [['M24 2L44 12V35L24 46L4 35V12Z', R], ['M24 2L44 12L24 23L4 12Z', P], ['M24 23L44 12V35L24 46Z', '#a31c2c'], [o(24, 12, 4, 2.4) + o(10, 22, 2.2, 3) + o(18, 35, 2.2, 3) + o(14, 28.500, 2.2, 3) + o(30, 35, 2.2, 3) + o(38, 22, 2.2, 3), W]],
  book: [['M2 10Q14 5 24 11Q34 5 46 10V42Q34 37 24 43Q14 37 2 42Z', G], ['M5 8Q15 4 24 10V39Q15 33 5 37ZM43 8Q33 4 24 10V39Q33 33 43 37Z', C], ['M23 10h2v30h-2zM9 14q6-1 11 2v3q-5-3-11-2zM9 21q6-1 11 2v3q-5-3-11-2zM39 21q-6-1-11 2v3q5-3 11-2z', K], ['M31 6h6v13l-3-3-3 3z', R]],
  beer: [['M34 18h5a6 6 0 0 1 6 6v8a6 6 0 0 1-6 6h-5v-5h4a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-4z', K], ['M7 14H35V45H7Z', Y], ['M13 22h4v17h-4zM25 22h4v17h-4z', '#f5993d'], [o(11, 12, 7) + o(21, 9, 8) + o(31, 12, 7), W], ['M7 12h28v6H7z', W]],
  cake: [['M3 22L38 8Q45 12 45 22V24H3Z', W], ['M3 24H45V42H3Z', '#ffd9a0'], ['M3 22H45V27H3ZM3 33h42v4H3z', P], [o(32, 8, 6), R], ['M31 1h3l2 3-5 1z', G]],
  frame: [['M3 6H45V42H3Z', Y], ['M8 11H40V37H8Z', P], [o(31, 19, 5), R], ['M8 37L19 20L27 31L31 27L40 37Z', G], ['M18 6L24 0L30 6Z', K]],
  gift: [['M6 20H42V45H6Z', R], ['M3 13H45V22H3Z', '#a31c2c'], ['M20 13h8v32h-8z', Y], ['M24 13C12 14 8 2 16 2Q22 3 24 13ZM24 13C36 14 40 2 32 2Q26 3 24 13Z', Y]],
  camera: [['M15 6h14l3 7H12z', K], ['M3 12H45V41H3Z', R], ['M3 18h42v5H3z', K], [o(24, 27, 12), K], [o(24, 27, 8), P], [o(24, 27, 4), K], ['M36 14h6v3h-6z', Y]],
  daruma: [['M24 2C40 2 46 16 46 28C46 41 37 46 24 46S2 41 2 28C2 16 8 2 24 2Z', R], ['M24 10C35 10 40 16 38 23C36 30 30 31 24 31S12 30 10 23C8 16 13 10 24 10Z', C], ['M11 15q6-5 11 0l-1 3q-5-3-9 0zM37 15q-6-5-11 0l1 3q5-3 9 0zM21 27h6v2h-6z', K], [o(17, 21, 3) + o(31, 21, 3), K], ['M22.500 34h3v10h-3zM14 36h3v7h-3zM31 36h3v7h-3z', Y]],
  onigiri: [['M24 4Q30 4 33 10L45 34Q47 43 38 43H10Q1 43 3 34L15 10Q18 4 24 4Z', W], ['M24 4Q30 4 33 10L45 34Q47 43 38 43H10Q1 43 3 34L15 10Q18 4 24 4ZM24 7Q20 7 18 11L6 35Q5 40 10 40H38Q43 40 42 35L30 11Q28 7 24 7Z', C], ['M15 26H33V43H15Z', K], [o(24, 18, 3.5), R]],
  star: [['M24 3L30 17L45 18L33 28L37 43L24 35L11 43L15 28L3 18L18 17Z', R]],
};

export const toSticker = (s: string): Sticker | 'bed' => (s === 'bed' ? s : (STICKERS as readonly string[]).includes(s) ? (s as Sticker) : 'star');
/** Places you typed in yourself used to all get a star. Those now get a picture that fits. */
export const artOf = (p: Place): Sticker => { const s = toSticker(p.art); return s === 'bed' || (s === 'star' && !p.why) ? stickerFor(p.name) : s; };
/** A small, steady tilt so stickers look stuck on by hand. */
export const tilt = (s: string) => `${(([...s].reduce((n, c) => n + c.charCodeAt(0), 0) * 7) % 17) - 8}deg`;

export const StickerArt = ({ art }: { art: string }) => (
  <svg viewBox="0 0 48 48" aria-hidden="true">{ART[toSticker(art)].map(([d, f], i) => <path key={i} d={d} fill={f} />)}</svg>
);
export const StickerRound = ({ art, name, size }: { art: string; name: string; size: number }) => (
  <span className="sticker" style={{ '--s': `${size}px`, rotate: tilt(name) } as CSSProperties}><StickerArt art={art} /></span>
);
/** The pencil for changing something. */
export const PEN = <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 21l1.200-5.200L15.500 4.500l4 4L8.200 19.800zM17 3l1.200-1.200q1-1 2 0l2 2q1 1 0 2L21 7z" fill="currentColor" /></svg>;
