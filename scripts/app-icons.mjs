// Draws the phone icons and opening screens from public/icon.svg. Run again after changing the icon.
import { readFileSync } from 'node:fs';
import { globSync } from 'node:fs';
import sharp from 'sharp';
const art = readFileSync('public/icon.svg', 'utf8').replace(/^<svg[^>]*>|<\/svg>\s*$/g, '').replace(/<rect[^>]*\/>/, '');
const PINK = '#ffb3c6', INK = '#2a0f14';
/** `room` is how much of the square the picture fills. */
const svg = (w, h, room, back, round = 0) => {
  const size = Math.min(w, h) * room, at = `translate(${(w - size) / 2} ${(h - size) / 2}) scale(${size / 48})`;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${back ? `<rect width="${w}" height="${h}" rx="${round * w}" fill="${back}"/>` : ''}<g transform="${at}"><svg width="48" height="48" viewBox="0 0 48 48"><rect width="48" height="48" rx="10" fill="${PINK}"/>${art}</svg></g></svg>`);
};
/** Android crops the picture into a circle or square, so the mountain has to reach the bottom edge. */
const cropped = (w, h) => {
  const k = (w * 0.66) / 48, off = (w - w * 0.66) / 2;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="${PINK}"/><rect y="${off + 43.5 * k}" width="${w}" height="${h}" fill="#f2849f"/><g transform="translate(${off} ${off}) scale(${k})">${art}</g></svg>`);
};
const size = async (f) => { const m = await sharp(f).metadata(); return [m.width, m.height]; };
const save = async (f, buf, flat) => { const s = sharp(buf); await (flat ? s.flatten({ background: flat }) : s).png().toFile(f); };
for (const f of globSync('ios/App/App/Assets.xcassets/AppIcon.appiconset/*.png')) await save(f, svg(...(await size(f)), 1, PINK), PINK);
for (const f of globSync('android/app/src/main/res/mipmap-*/ic_launcher*.png')) {
  const [w, h] = await size(f);
  await save(f, f.includes('foreground') ? cropped(w, h) : svg(w, h, f.includes('round') ? 0.8 : 1, PINK, f.includes('round') ? 0.5 : 0.2));
}
for (const f of [...globSync('ios/App/App/Assets.xcassets/Splash.imageset/*.png'), ...globSync('android/app/src/main/res/drawable*/splash.png')]) await save(f, svg(...(await size(f)), 0.2, INK), INK);
