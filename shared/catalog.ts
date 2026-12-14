/** Pictures a place can have. Drawn in src/art.tsx. */
export const STICKERS = ['lantern', 'cat', 'blossom', 'orbs', 'record', 'sushi', 'bridge', 'koi', 'temple', 'monkey', 'chestnut', 'cedar', 'castle', 'ramen', 'coffee', 'onsen', 'bag', 'torii', 'deer', 'bamboo', 'tower', 'crane', 'fuji', 'snowman', 'crab', 'wave', 'fox', 'waterfall', 'ship', 'shirt', 'pencil', 'game', 'dice', 'book', 'beer', 'cake', 'frame', 'gift', 'camera', 'daruma', 'onigiri', 'star'] as const;
export type Sticker = (typeof STICKERS)[number];

/** What a place's name, or the map's word for it, says about the picture. The first match wins, so "game cafe" is a game. */
const HINTS: [RegExp, Sticker][] = [
  [/board ?game|tabletop|\bdice\b|jelly jelly/i, 'dice'],
  [/\bgam(e|es|ing)\b|arcade|nintendo|pok[eé]mon|playstation|\bsega\b|\bgigo\b|taito station|super potato|video_games/i, 'game'],
  [/stationer|itoya|pencil|\bpens?\b|washi|kakimori|sekaido|traveler'?s (factory|company)/i, 'pencil'],
  [/uniqlo|\bgu\b|cloth|fashion|vintage|boutique|beams|kimono|tailor|shirt|denim|apparel|second_hand|onitsuka|shoe|muji|\bzara\b/i, 'shirt'],
  [/\bcats?\b|neko/i, 'cat'],
  [/records?\b|vinyl|music|jazz|karaoke/i, 'record'],
  [/camera|\bphoto|yodobashi|\bbic\b/i, 'camera'],
  [/book|tsutaya|manga|library|kinokuniya/i, 'book'],
  [/museum|galler|\bart\b|teamlab|exhibition/i, 'frame'],
  [/ramen|noodle|soba|udon|tsukemen|ichiran|ippudo/i, 'ramen'],
  [/sushi|sashimi/i, 'sushi'],
  [/\bcrab|\bkani\b|seafood/i, 'crab'],
  [/onigiri|konbini|7-eleven|lawson|familymart|convenience|supermarket/i, 'onigiri'],
  [/cake|bakery|pastr|patisserie|dessert|sweets|donut|ice.cream|confectionery|parfait/i, 'cake'],
  [/coffee|caf[eé]|kissa|tea ?(house|room)|matcha|starbucks|blue bottle/i, 'coffee'],
  [/\bbeer|brew|\bbars?\b|\bpub\b|izakaya|sake|whisky|golden gai/i, 'beer'],
  [/onsen|\bspa\b|sento|hot.?spring|public_bath/i, 'onsen'],
  [/shrine|jingu|jinja|taisha/i, 'torii'],
  [/temple|-ji\b|pagoda/i, 'temple'],
  [/castle/i, 'castle'],
  [/tower|sky ?tree|observat|viewpoint/i, 'tower'],
  [/garden|gyoen|blossom|sakura|\bpark\b/i, 'blossom'],
  [/aquarium/i, 'koi'],
  [/\bzoo\b/i, 'monkey'],
  [/waterfall|\bfalls\b/i, 'waterfall'],
  [/beach|coast/i, 'wave'],
  [/ferry|cruise|harbou?r|\bport\b/i, 'ship'],
  [/\bfuji\b/i, 'fuji'],
  [/forest|\bski\b/i, 'cedar'],
  [/don quijote|donki|souvenir|\bgifts?\b|\btoys?\b|kiddy ?land|\bloft\b|\bhands\b|character street/i, 'gift'],
  [/izakaya|yokocho|restaurant|fast_food|food_court/i, 'lantern'],
  [/market|\bshop\b|\bstore\b|\bmall\b|department|ginza six|parco/i, 'bag'],
];
/** For places nothing is known about: pictures that suit anywhere. */
const ANY: Sticker[] = ['daruma', 'lantern', 'cat', 'orbs', 'koi', 'fox', 'crane', 'blossom', 'gift', 'camera', 'bag', 'frame'];

/** A picture that fits, or a lucky dip that stays the same for the same name. */
export function stickerFor(name: string, kind = ''): Sticker {
  const hit = HINTS.find(([re]) => re.test(name)) ?? HINTS.find(([re]) => re.test(kind));
  return hit?.[1] ?? ANY[[...name].reduce((n, c) => (n * 31 + c.codePointAt(0)!) % 9973, 7) % ANY.length];
}
/** A random other picture, leaving out ones already on the trip while there are fresh ones. */
export function shuffled(now: Sticker, used: Sticker[], random = Math.random): Sticker {
  const all = STICKERS.filter((s) => s !== now && s !== 'star'), fresh = all.filter((s) => !used.includes(s));
  const from = fresh.length ? fresh : all;
  return from[Math.floor(random() * from.length)];
}

/** The big picture behind each stop. Drawn in src/scenes. */
export type Scene = 'city' | 'mountain' | 'temple' | 'snow' | 'coast' | 'lake' | 'harbor' | 'festival';
export type City = { name: string; kanji: string; lat: number; lng: number; scene: Scene };
export const CITIES: City[] = [
  { name: 'Tokyo', kanji: '東京', lat: 35.6812, lng: 139.7671, scene: 'city' },
  { name: 'Nagano', kanji: '長野', lat: 36.6431, lng: 138.1887, scene: 'mountain' },
  { name: 'Kyoto', kanji: '京都', lat: 34.9858, lng: 135.7588, scene: 'temple' },
  { name: 'Osaka', kanji: '大阪', lat: 34.7025, lng: 135.4959, scene: 'city' },
  { name: 'Nara', kanji: '奈良', lat: 34.6851, lng: 135.8048, scene: 'temple' },
  { name: 'Hiroshima', kanji: '広島', lat: 34.3978, lng: 132.4753, scene: 'city' },
  { name: 'Kanazawa', kanji: '金沢', lat: 36.5781, lng: 136.6481, scene: 'temple' },
  { name: 'Takayama', kanji: '高山', lat: 36.1412, lng: 137.2517, scene: 'mountain' },
  { name: 'Matsumoto', kanji: '松本', lat: 36.2309, lng: 137.9643, scene: 'mountain' },
  { name: 'Hakone', kanji: '箱根', lat: 35.2324, lng: 139.1069, scene: 'lake' },
  { name: 'Nikko', kanji: '日光', lat: 36.748, lng: 139.619, scene: 'mountain' },
  { name: 'Yokohama', kanji: '横浜', lat: 35.4657, lng: 139.6223, scene: 'harbor' },
  { name: 'Sapporo', kanji: '札幌', lat: 43.0687, lng: 141.3508, scene: 'snow' },
  { name: 'Fukuoka', kanji: '福岡', lat: 33.5902, lng: 130.4017, scene: 'festival' },
  { name: 'Hakodate', kanji: '函館', lat: 41.7743, lng: 140.7262, scene: 'harbor' },
  { name: 'Otaru', kanji: '小樽', lat: 43.1907, lng: 140.9947, scene: 'harbor' },
  { name: 'Furano', kanji: '富良野', lat: 43.3423, lng: 142.3835, scene: 'snow' },
  { name: 'Niseko', kanji: 'ニセコ', lat: 42.8048, lng: 140.6874, scene: 'snow' },
  { name: 'Hokkaido', kanji: '北海道', lat: 43.0687, lng: 141.3508, scene: 'snow' },
  { name: 'Sendai', kanji: '仙台', lat: 38.2601, lng: 140.8824, scene: 'festival' },
  { name: 'Izu', kanji: '伊豆', lat: 34.9766, lng: 138.9469, scene: 'coast' },
  { name: 'Atami', kanji: '熱海', lat: 35.1039, lng: 139.0778, scene: 'coast' },
  { name: 'Kamakura', kanji: '鎌倉', lat: 35.3191, lng: 139.5508, scene: 'coast' },
  { name: 'Okinawa', kanji: '沖縄', lat: 26.2124, lng: 127.6792, scene: 'coast' },
  { name: 'Kawaguchiko', kanji: '河口湖', lat: 35.4983, lng: 138.7688, scene: 'lake' },
  { name: 'Kobe', kanji: '神戸', lat: 34.6795, lng: 135.178, scene: 'harbor' },
  { name: 'Nagasaki', kanji: '長崎', lat: 32.7526, lng: 129.8699, scene: 'harbor' },
];
export const cityOf = (name: string) => CITIES.find((c) => new RegExp(`\\b${c.name}`, 'i').test(name));

/** A picture for anywhere: a place we know, or else whatever suits the nearest one. */
export function sceneOf(name: string, at?: { lat: number | null; lng: number | null }): Scene {
  const known = cityOf(name);
  if (known) return known.scene;
  if (at?.lat == null || at.lng == null) return 'city';
  const { lat, lng } = at;
  if (lat > 41.35) return 'snow';
  const far = (c: City) => (c.lat - lat) ** 2 + ((c.lng - lng) * 0.8) ** 2;
  return CITIES.reduce((a, b) => (far(b) < far(a) ? b : a)).scene;
}

export type Idea = { name: string; why: string; art: Sticker; lat: number | null; lng: number | null };
const i = (name: string, art: Sticker, why: string, lat: number | null, lng: number | null): Idea => ({ name, art, why, lat, lng });
export const IDEAS: Record<string, Idea[]> = {
  Tokyo: [
    i('Senso-ji', 'lantern', 'Temple in Asakusa, calmest early or after dark', 35.7148, 139.7967),
    i('Yanaka Ginza', 'cat', 'Old shopping street with snacks and cats', 35.7276, 139.7656),
    i('Shinjuku Gyoen', 'blossom', 'Big garden with many kinds of cherry tree', 35.6852, 139.71),
    i('teamLab Planets', 'orbs', 'Walk-through digital art, book tickets ahead', 35.6491, 139.7898),
    i('Shimokitazawa', 'record', 'Vintage shops, coffee and small venues', 35.6613, 139.668),
    i('Tsukiji Outer Market', 'sushi', 'Seafood breakfast, best in the morning', 35.6654, 139.7707),
    i('Nakameguro', 'bridge', 'Canal walk lined with cherry trees', 35.644, 139.699),
    i('Kiyosumi Garden', 'koi', 'Quiet pond garden near good coffee roasters', 35.6803, 139.798),
    i('Meiji Jingu', 'torii', 'Forest shrine right beside Harajuku', 35.6764, 139.6993),
  ],
  Nagano: [
    i('Zenko-ji', 'temple', "Nagano's great temple, walkable from the station", 36.6617, 138.1877),
    i('Jigokudani Monkey Park', 'monkey', 'Macaques bathing in a hot spring', 36.7327, 138.4622),
    i('Obuse', 'chestnut', 'Small town with a Hokusai museum and chestnut sweets', 36.6935, 138.318),
    i('Togakushi Shrine', 'cedar', 'Cedar forest shrines and soba, snowy into spring', 36.7655, 138.062),
    i('Matsushiro', 'castle', 'Former castle town with samurai houses', 36.565, 138.197),
    i('Shibu Onsen', 'onsen', 'Old hot spring street with wooden inns', 36.7385, 138.433),
  ],
  Kyoto: [
    i('Fushimi Inari', 'torii', 'Thousands of red gates, go early or at dusk', 34.9671, 135.7727),
    i('Arashiyama Bamboo Grove', 'bamboo', 'Bamboo path beside a river and gardens', 35.017, 135.6717),
    i('Nishiki Market', 'sushi', 'Narrow covered food market', 35.005, 135.7649),
    i("Philosopher's Path", 'blossom', 'Canal walk between temples', 35.0268, 135.7945),
    i('Kiyomizu-dera', 'temple', 'Hillside temple with a huge wooden stage', 34.9949, 135.785),
  ],
  Osaka: [
    i('Dotonbori', 'ramen', 'Neon canal and street food', 34.6687, 135.5013),
    i('Osaka Castle', 'castle', 'Castle in a big park', 34.6873, 135.5262),
    i('Shinsekai', 'tower', 'Retro streets under Tsutenkaku tower', 34.6525, 135.5063),
    i('Nakazakicho', 'coffee', 'Old houses turned into cafes', 34.7069, 135.5053),
  ],
  Nara: [
    i('Nara Park', 'deer', 'Deer that bow for crackers', 34.685, 135.843),
    i('Todai-ji', 'temple', 'Giant bronze Buddha in a vast hall', 34.689, 135.8398),
  ],
  Hokkaido: [
    i('Asahiyama Zoo', 'snowman', 'Known for penguins and polar bears up close', 43.7686, 142.4793),
    i('Shirogane Blue Pond', 'cedar', 'Bare trees standing in a milky pond near Biei', 43.4935, 142.6141),
    i('Otaru Canal', 'ship', 'Stone warehouses and glass shops', 43.202, 141.0006),
    i('Nijo Market', 'crab', "Sapporo's old seafood market", 43.0582, 141.3585),
    i('Noboribetsu Jigokudani', 'onsen', 'Steaming volcanic valley by an onsen town', 42.4964, 141.1453),
    i('Mount Hakodate', 'star', 'Ropeway up to a famous night view', 41.7593, 140.704),
  ],
  Hakodate: [
    i('Mount Hakodate', 'star', 'Ropeway up to a famous night view', 41.7593, 140.704),
    i('Hakodate Morning Market', 'crab', 'Crab, squid and seafood bowls by the station', 41.7722, 140.7248),
    i('Red Brick Warehouses', 'ship', 'Old harbor warehouses full of shops and cafes', 41.7665, 140.717),
    i('Goryokaku Tower', 'tower', 'Looks down on a star-shaped fort', 41.7946, 140.754),
  ],
  Sapporo: [
    i('Nijo Market', 'crab', 'Old seafood market in the middle of town', 43.0582, 141.3585),
    i('Susukino', 'ramen', 'Neon streets and miso ramen', 43.0554, 141.3534),
    i('Sapporo Beer Museum', 'tower', 'Red brick brewery with a beer hall next door', 43.0714, 141.369),
    i('Moerenuma Park', 'orbs', 'Park shaped by the sculptor Isamu Noguchi', 43.122, 141.4285),
    i('Otaru Canal', 'ship', 'Stone warehouses, an easy train ride away', 43.202, 141.0006),
  ],
  Izu: [
    i('Shuzenji Temple', 'temple', 'Old temple at the heart of an onsen town', 34.9715, 138.9276),
    i('Shuzenji Bamboo Path', 'bamboo', 'Short riverside walk through bamboo', null, null),
    i('Joren Falls', 'waterfall', 'Mossy waterfall with wasabi fields beside it', 34.8719, 138.9221),
    i('Jogasaki Coast', 'wave', 'Lava cliffs and a suspension bridge over the sea', 34.8904, 139.1386),
    i('Dogashima', 'ship', 'Sea caves and small islands on the west coast', 34.7826, 138.7672),
  ],
  Hakone: [
    i('Hakone Shrine', 'torii', 'Red gate standing in Lake Ashi', 35.204, 139.0256),
    i('Hakone Open-Air Museum', 'orbs', 'Sculptures on a hillside, with a Picasso hall', 35.2443, 139.0521),
    i('Owakudani', 'onsen', 'Ropeway over steaming vents, black eggs to eat', 35.2474, 139.0242),
    i('Lake Ashi Cruise', 'ship', 'Pirate ship ride with Fuji on a clear day', null, null),
  ],
  Sendai: [
    i('Zuihoden', 'temple', 'Colorful mausoleum up a cedar-lined path', 38.2506, 140.8664),
    i('Sendai Castle Site', 'castle', 'Hilltop ruins looking over the city', 38.2526, 140.8559),
    i('Matsushima', 'wave', 'Bay full of tiny pine-covered islands', 38.3802, 141.0671),
    i('Yamadera', 'cedar', 'Mountain temple up about a thousand steps', 38.3096, 140.4347),
  ],
};
