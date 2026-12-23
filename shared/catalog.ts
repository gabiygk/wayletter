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
export type Scene = 'city' | 'mountain' | 'temple' | 'snow' | 'coast' | 'lake' | 'harbor' | 'festival' | 'canal' | 'deer' | 'gate' | 'castle' | 'village' | 'onsen' | 'island' | 'volcano' | 'park' | 'pine';
export type Region = 'tokyo' | 'kansai' | 'central' | 'north' | 'west' | 'south';
export const REGIONS: [Region, string][] = [['tokyo', 'Around Tokyo'], ['kansai', 'Around Kyoto'], ['central', 'The middle'], ['north', 'The north'], ['west', 'The west'], ['south', 'The south and islands']];
export type City = { name: string; kanji: string; lat: number; lng: number; scene: Scene; region: Region; say: string };
export const CITIES: City[] = [
  { name: 'Tokyo', kanji: '東京', lat: 35.6812, lng: 139.7671, scene: 'city', region: 'tokyo', say: 'Neon, tiny bars, huge parks' },
  { name: 'Yokohama', kanji: '横浜', lat: 35.4657, lng: 139.6223, scene: 'harbor', region: 'tokyo', say: 'Harbor walks and Chinatown' },
  { name: 'Kamakura', kanji: '鎌倉', lat: 35.3191, lng: 139.5508, scene: 'coast', region: 'tokyo', say: 'A giant Buddha by the beach' },
  { name: 'Hakone', kanji: '箱根', lat: 35.2324, lng: 139.1069, scene: 'lake', region: 'tokyo', say: 'Hot springs and a lake shrine' },
  { name: 'Chiba', kanji: '千葉', lat: 35.6074, lng: 140.1065, scene: 'park', region: 'tokyo', say: 'The bay, Disney and big shows' },
  { name: 'Narita', kanji: '成田', lat: 35.7767, lng: 140.3183, scene: 'temple', region: 'tokyo', say: 'An old temple street by the airport' },
  { name: 'Nikko', kanji: '日光', lat: 36.748, lng: 139.619, scene: 'mountain', region: 'tokyo', say: 'Golden shrines in cedar woods' },
  { name: 'Kusatsu', kanji: '草津', lat: 36.6229, lng: 138.5966, scene: 'onsen', region: 'tokyo', say: 'Steaming hot spring square' },
  { name: 'Kawaguchiko', kanji: '河口湖', lat: 35.4983, lng: 138.7688, scene: 'lake', region: 'tokyo', say: 'The best seat for Mount Fuji' },
  { name: 'Atami', kanji: '熱海', lat: 35.1039, lng: 139.0778, scene: 'coast', region: 'tokyo', say: 'Seaside hot springs' },
  { name: 'Izu', kanji: '伊豆', lat: 34.9766, lng: 138.9469, scene: 'coast', region: 'tokyo', say: 'Sea cliffs and quiet inns' },
  { name: 'Nagoya', kanji: '名古屋', lat: 35.1709, lng: 136.8815, scene: 'castle', region: 'central', say: 'A castle, trains and miso everything' },
  { name: 'Nagano', kanji: '長野', lat: 36.6431, lng: 138.1887, scene: 'mountain', region: 'central', say: 'Snow monkeys and a great temple' },
  { name: 'Matsumoto', kanji: '松本', lat: 36.2309, lng: 137.9643, scene: 'castle', region: 'central', say: 'A black castle under the Alps' },
  { name: 'Hakuba', kanji: '白馬', lat: 36.6982, lng: 137.8619, scene: 'mountain', region: 'central', say: 'Skiing in the Alps' },
  { name: 'Karuizawa', kanji: '軽井沢', lat: 36.3427, lng: 138.6351, scene: 'mountain', region: 'central', say: 'Cool woods and cafes' },
  { name: 'Takayama', kanji: '高山', lat: 36.1412, lng: 137.2517, scene: 'village', region: 'central', say: 'Old wooden streets and sake' },
  { name: 'Shirakawa-go', kanji: '白川郷', lat: 36.2572, lng: 136.9063, scene: 'village', region: 'central', say: 'Steep thatched farmhouses' },
  { name: 'Kanazawa', kanji: '金沢', lat: 36.5781, lng: 136.6481, scene: 'pine', region: 'central', say: 'A famous garden, gold leaf and crab' },
  { name: 'Ise', kanji: '伊勢', lat: 34.4911, lng: 136.7094, scene: 'temple', region: 'central', say: "Japan's most sacred shrine" },
  { name: 'Kyoto', kanji: '京都', lat: 34.9858, lng: 135.7588, scene: 'temple', region: 'kansai', say: 'Temples, gardens and tea' },
  { name: 'Osaka', kanji: '大阪', lat: 34.7025, lng: 135.4959, scene: 'canal', region: 'kansai', say: 'Street food under big signs' },
  { name: 'Nara', kanji: '奈良', lat: 34.6851, lng: 135.8048, scene: 'deer', region: 'kansai', say: 'Bowing deer and a giant Buddha' },
  { name: 'Kobe', kanji: '神戸', lat: 34.6795, lng: 135.178, scene: 'harbor', region: 'kansai', say: 'Beef, bakeries and harbor lights' },
  { name: 'Himeji', kanji: '姫路', lat: 34.8266, lng: 134.6906, scene: 'castle', region: 'kansai', say: 'The white heron castle' },
  { name: 'Uji', kanji: '宇治', lat: 34.8903, lng: 135.8007, scene: 'temple', region: 'kansai', say: 'The home of matcha' },
  { name: 'Koyasan', kanji: '高野山', lat: 34.2125, lng: 135.5862, scene: 'temple', region: 'kansai', say: 'Sleep in a mountain temple' },
  { name: 'Shirahama', kanji: '白浜', lat: 33.6781, lng: 135.3482, scene: 'island', region: 'kansai', say: 'White sand and sea hot springs' },
  { name: 'Kinosaki', kanji: '城崎', lat: 35.6245, lng: 134.8133, scene: 'onsen', region: 'kansai', say: 'Bath hopping in a robe' },
  { name: 'Hiroshima', kanji: '広島', lat: 34.3978, lng: 132.4753, scene: 'city', region: 'west', say: 'Peace Park and layered okonomiyaki' },
  { name: 'Miyajima', kanji: '宮島', lat: 34.2972, lng: 132.3198, scene: 'gate', region: 'west', say: 'The gate that stands in the sea' },
  { name: 'Okayama', kanji: '岡山', lat: 34.6664, lng: 133.9185, scene: 'castle', region: 'west', say: 'A wide garden and white peaches' },
  { name: 'Kurashiki', kanji: '倉敷', lat: 34.6019, lng: 133.7659, scene: 'canal', region: 'west', say: 'Willow canal and white storehouses' },
  { name: 'Onomichi', kanji: '尾道', lat: 34.4049, lng: 133.1933, scene: 'harbor', region: 'west', say: 'Cats, hills and an island bike ride' },
  { name: 'Matsue', kanji: '松江', lat: 35.464, lng: 133.0637, scene: 'castle', region: 'west', say: 'Lake sunsets and an old castle' },
  { name: 'Izumo', kanji: '出雲', lat: 35.3609, lng: 132.7568, scene: 'temple', region: 'west', say: 'The shrine for finding love' },
  { name: 'Tottori', kanji: '鳥取', lat: 35.4941, lng: 134.2257, scene: 'coast', region: 'west', say: 'Sand dunes by the sea' },
  { name: 'Takamatsu', kanji: '高松', lat: 34.3508, lng: 134.0467, scene: 'pine', region: 'west', say: 'Udon and a garden of pines' },
  { name: 'Naoshima', kanji: '直島', lat: 34.4597, lng: 133.9957, scene: 'island', region: 'west', say: 'An island full of art' },
  { name: 'Matsuyama', kanji: '松山', lat: 33.8402, lng: 132.7512, scene: 'onsen', region: 'west', say: "One of Japan's oldest baths" },
  { name: 'Tokushima', kanji: '徳島', lat: 34.0745, lng: 134.5514, scene: 'festival', region: 'west', say: 'Whirlpools and a giant dance' },
  { name: 'Fukuoka', kanji: '福岡', lat: 33.5902, lng: 130.4017, scene: 'festival', region: 'south', say: 'Ramen stalls by the river' },
  { name: 'Beppu', kanji: '別府', lat: 33.2794, lng: 131.5004, scene: 'onsen', region: 'south', say: 'A whole town steaming' },
  { name: 'Yufuin', kanji: '由布院', lat: 33.2634, lng: 131.3553, scene: 'onsen', region: 'south', say: 'A quiet hot spring valley' },
  { name: 'Nagasaki', kanji: '長崎', lat: 32.7526, lng: 129.8699, scene: 'harbor', region: 'south', say: 'Hills, harbor and history' },
  { name: 'Kumamoto', kanji: '熊本', lat: 32.7898, lng: 130.6888, scene: 'castle', region: 'south', say: 'A mighty castle and Mount Aso' },
  { name: 'Aso', kanji: '阿蘇', lat: 32.937, lng: 131.08, scene: 'volcano', region: 'south', say: 'Grasslands around a live crater' },
  { name: 'Kagoshima', kanji: '鹿児島', lat: 31.5838, lng: 130.5411, scene: 'volcano', region: 'south', say: 'A smoking volcano across the bay' },
  { name: 'Yakushima', kanji: '屋久島', lat: 30.4289, lng: 130.5695, scene: 'mountain', region: 'south', say: 'Mossy forest and ancient cedars' },
  { name: 'Okinawa', kanji: '沖縄', lat: 26.2124, lng: 127.6792, scene: 'island', region: 'south', say: 'Beaches and an old island kingdom' },
  { name: 'Naha', kanji: '那覇', lat: 26.2124, lng: 127.6792, scene: 'island', region: 'south', say: 'Markets, castles and island food' },
  { name: 'Ishigaki', kanji: '石垣', lat: 24.3406, lng: 124.1557, scene: 'island', region: 'south', say: 'Reefs, rays and bright water' },
  { name: 'Miyakojima', kanji: '宮古島', lat: 24.8055, lng: 125.2811, scene: 'island', region: 'south', say: 'Some of the clearest sea in Japan' },
  { name: 'Sapporo', kanji: '札幌', lat: 43.0687, lng: 141.3508, scene: 'snow', region: 'north', say: 'Miso ramen, beer and the snow festival' },
  { name: 'Hokkaido', kanji: '北海道', lat: 43.0687, lng: 141.3508, scene: 'snow', region: 'north', say: 'Wide skies, snow and seafood' },
  { name: 'Otaru', kanji: '小樽', lat: 43.1907, lng: 140.9947, scene: 'harbor', region: 'north', say: 'A lamplit canal and sushi' },
  { name: 'Niseko', kanji: 'ニセコ', lat: 42.8048, lng: 140.6874, scene: 'snow', region: 'north', say: 'Deep powder snow' },
  { name: 'Furano', kanji: '富良野', lat: 43.3423, lng: 142.3835, scene: 'snow', region: 'north', say: 'Lavender in July, snow in winter' },
  { name: 'Asahikawa', kanji: '旭川', lat: 43.7629, lng: 142.3584, scene: 'snow', region: 'north', say: 'Penguins on parade' },
  { name: 'Noboribetsu', kanji: '登別', lat: 42.4519, lng: 141.1807, scene: 'onsen', region: 'north', say: 'A valley that boils' },
  { name: 'Hakodate', kanji: '函館', lat: 41.7743, lng: 140.7262, scene: 'harbor', region: 'north', say: 'A night view over two bays' },
  { name: 'Aomori', kanji: '青森', lat: 40.8287, lng: 140.7344, scene: 'festival', region: 'north', say: 'Glowing giant floats and apples' },
  { name: 'Sendai', kanji: '仙台', lat: 38.2601, lng: 140.8824, scene: 'festival', region: 'north', say: 'Star festival and grilled beef tongue' },
  { name: 'Ginzan Onsen', kanji: '銀山温泉', lat: 38.5702, lng: 140.5306, scene: 'onsen', region: 'north', say: 'Gas lamps on a snowy river' },
];
/** Shown first when picking. In the order of the prefectures foreign visitors went to most in 2025 (Japan Tourism Agency), with the towns people go to there. */
export const POPULAR = ['Tokyo', 'Osaka', 'Chiba', 'Kyoto', 'Fukuoka', 'Yokohama', 'Hakone', 'Kamakura', 'Nara', 'Kawaguchiko', 'Sapporo', 'Nagoya', 'Okinawa', 'Hiroshima'];
/** The longest name wins, so Izumo isn't taken for Izu. */
export const cityOf = (name: string) => CITIES.filter((c) => new RegExp(`\\b${c.name}`, 'i').test(name)).reduce<City | undefined>((a, b) => (a && a.name.length >= b.name.length ? a : b), undefined);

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
  'Hiroshima': [
    i('Peace Memorial Park', 'crane', 'The museum and the dome, give it a morning', 34.3927, 132.4523),
    i('Okonomimura', 'ramen', 'Floors of okonomiyaki counters', 34.3916, 132.4616),
    i('Shukkei-en', 'koi', 'Small garden with tiny bridges', 34.4004, 132.4676),
    i('Hiroshima Castle', 'castle', 'Rebuilt castle inside a moat', 34.4027, 132.459),
  ],
  'Miyajima': [
    i('Itsukushima Shrine', 'torii', 'Shrine on stilts, best at high tide', 34.296, 132.3198),
    i('Mount Misen', 'cedar', 'Ropeway and trail to views over the Inland Sea', 34.2796, 132.3194),
    i('Daisho-in', 'temple', 'Hillside temple with hundreds of small statues', 34.2918, 132.3186),
    i('Omotesando Street', 'deer', 'Grilled oysters, maple cakes and deer', null, null),
  ],
  'Kanazawa': [
    i('Kenroku-en', 'blossom', "One of Japan's three famous gardens", 36.5621, 136.6627),
    i('21st Century Museum', 'frame', 'Round glass museum with a swimming pool you stand under', 36.5609, 136.6582),
    i('Omicho Market', 'crab', 'Crab and seafood bowls', 36.5719, 136.6562),
    i('Higashi Chaya', 'coffee', 'Old teahouse street with gold leaf shops', 36.5725, 136.6667),
  ],
  'Takayama': [
    i('Sanmachi', 'beer', 'Old wooden streets and sake breweries', 36.1408, 137.2593),
    i('Miyagawa Morning Market', 'bag', 'Riverside stalls, gone by noon', 36.1437, 137.2587),
    i('Hida Folk Village', 'cedar', 'Thatched farmhouses moved to one hillside', 36.1326, 137.2355),
  ],
  'Shirakawa-go': [
    i('Ogimachi Viewpoint', 'camera', 'The view over all the roofs', 36.2629, 136.9075),
    i('Wada House', 'temple', 'The biggest farmhouse, open to visit', 36.2594, 136.9071),
  ],
  'Matsumoto': [
    i('Matsumoto Castle', 'castle', 'Black castle with its original keep', 36.2387, 137.969),
    i('Nakamachi Street', 'bag', 'White storehouses with craft shops', 36.2341, 137.9723),
    i('Kamikochi', 'waterfall', 'Alpine valley walk, closed in winter', 36.2489, 137.6379),
  ],
  'Nikko': [
    i('Toshogu Shrine', 'temple', 'Gold carvings, and the three wise monkeys', 36.7581, 139.5989),
    i('Shinkyo Bridge', 'bridge', 'Red bridge over a clear river', 36.7533, 139.604),
    i('Kegon Falls', 'waterfall', 'Tall falls beside Lake Chuzenji', 36.738, 139.503),
  ],
  'Yokohama': [
    i('Cup Noodles Museum', 'ramen', 'Make your own cup noodles', 35.4554, 139.6389),
    i('Chinatown', 'lantern', 'Dumplings and bright gates', 35.4433, 139.6459),
    i('Red Brick Warehouse', 'ship', 'Shops and events on the harbor', 35.4526, 139.6429),
    i('Sankei-en', 'blossom', 'Garden with old buildings from all over Japan', 35.4169, 139.6601),
  ],
  'Kamakura': [
    i('Great Buddha', 'temple', 'Bronze Buddha sitting in the open air', 35.3168, 139.5357),
    i('Hase-dera', 'blossom', 'Hillside temple with a sea view', 35.3125, 139.5332),
    i('Enoshima', 'wave', 'Small island with caves and shrines', 35.2997, 139.4801),
    i('Tsurugaoka Hachimangu', 'torii', 'The big shrine at the top of the main street', 35.3261, 139.5565),
  ],
  'Kawaguchiko': [
    i('Chureito Pagoda', 'fuji', 'The red pagoda and Fuji view, go early', 35.5013, 138.8014),
    i('Oishi Park', 'blossom', 'Flowers along the lake with Fuji behind', 35.5237, 138.7447),
    i('Mount Fuji Panoramic Ropeway', 'fuji', 'Short ride up to a wide view', 35.499, 138.7737),
    i('Oshino Hakkai', 'koi', 'Clear spring ponds in a small village', 35.4602, 138.8325),
  ],
  'Chiba': [
    i('Tokyo Disneyland', 'star', 'Book tickets ahead, and arrive early', 35.6329, 139.8804),
    i('Tokyo DisneySea', 'ship', 'The only one of its kind, great at night', 35.6267, 139.8851),
    i('Nokogiriyama', 'temple', 'Cliff edge lookout and a giant stone Buddha', 35.156, 139.8327),
    i('Kamogawa Sea World', 'koi', 'Orcas and belugas on the coast', 35.1155, 140.1206),
  ],
  'Narita': [
    i('Naritasan Shinsho-ji', 'temple', 'Great temple and garden, easy on a layover', 35.7861, 140.3182),
    i('Omotesando Street', 'lantern', 'Grilled eel shops all the way to the temple', null, null),
  ],
  'Nagoya': [
    i('Nagoya Castle', 'castle', 'Golden dolphins on the roof', 35.1856, 136.8997),
    i('Atsuta Shrine', 'torii', 'Old shrine in a quiet forest', 35.1273, 136.9087),
    i('Toyota Commemorative Museum', 'frame', 'From weaving looms to cars', 35.183, 136.8765),
    i('Osu Shopping Street', 'bag', 'Covered arcades with vintage and snacks', 35.159, 136.903),
    i('Ghibli Park', 'cedar', 'Walk into the films, tickets sell out early', 35.1749, 137.0886),
  ],
  'Fukuoka': [
    i('Nakasu Food Stalls', 'ramen', 'Ramen and skewers by the river at night', 33.5926, 130.407),
    i('Ohori Park', 'koi', 'Lake loop with a cafe on the water', 33.586, 130.3763),
    i('Dazaifu Tenmangu', 'torii', 'Plum tree shrine for students, a train ride away', 33.5215, 130.5349),
    i('Canal City', 'bag', 'Shopping with fountain shows', 33.5898, 130.411),
  ],
  'Beppu': [
    i('Hells of Beppu', 'onsen', 'Hot springs in red, blue and white', 33.3155, 131.469),
    i('Takegawara Onsen', 'onsen', 'Old bathhouse with hot sand baths', 33.2776, 131.5055),
  ],
  'Yufuin': [
    i('Lake Kinrin', 'koi', 'Mist on the water early in the morning', 33.2666, 131.3691),
    i('Yunotsubo Street', 'cake', 'Snacks, sweets and small shops', 33.2659, 131.3622),
  ],
  'Nagasaki': [
    i('Mount Inasa', 'star', 'Night view over the harbor', 32.7533, 129.8497),
    i('Glover Garden', 'blossom', 'Old merchant houses on the hill', 32.7343, 129.8686),
    i('Peace Park', 'crane', 'The park and the museum nearby', 32.7762, 129.8637),
    i('Dejima', 'ship', 'Once the only door to Europe', 32.7434, 129.8729),
  ],
  'Kumamoto': [
    i('Kumamoto Castle', 'castle', 'Huge stone walls, rebuilt after the quake', 32.8062, 130.7058),
    i('Suizenji Garden', 'koi', 'Garden shaped like a road trip, with its own Fuji', 32.7911, 130.7347),
  ],
  'Kagoshima': [
    i('Sakurajima', 'fuji', 'Take the ferry to a live volcano', 31.593, 130.657),
    i('Sengan-en', 'blossom', 'Clifftop garden facing the volcano', 31.6176, 130.5768),
    i('Ibusuki Sand Baths', 'onsen', 'Get buried in warm sand by the sea', 31.229, 130.651),
  ],
  'Okinawa': [
    i('Churaumi Aquarium', 'koi', 'Whale sharks in a giant tank', 26.6943, 127.878),
    i('Shurijo Castle', 'castle', 'Seat of the old island kingdom, being rebuilt', 26.217, 127.7195),
    i('Kokusai Street', 'bag', 'Snacks, shirts and island music', 26.2155, 127.686),
    i('Kouri Island', 'wave', 'A long bridge over bright water', 26.702, 128.021),
    i('Makishi Market', 'crab', 'Pick a fish and have it cooked upstairs', 26.2147, 127.6886),
  ],
  'Naha': [
    i('Kokusai Street', 'bag', 'Snacks, shirts and island music', 26.2155, 127.686),
    i('Shurijo Castle', 'castle', 'Seat of the old island kingdom, being rebuilt', 26.217, 127.7195),
    i('Makishi Market', 'crab', 'Pick a fish and have it cooked upstairs', 26.2147, 127.6886),
    i('Tsuboya Pottery Street', 'cat', 'Workshops and lion dogs on the roofs', 26.2126, 127.6922),
  ],
  'Ishigaki': [
    i('Kabira Bay', 'wave', 'Glass bottom boats over a bright bay', 24.461, 124.144),
    i('Taketomi Island', 'ship', 'Sandy lanes and red roofs, a short ferry away', 24.331, 124.087),
  ],
  'Kobe': [
    i('Kitano', 'cake', 'Old foreign houses and bakeries', 34.701, 135.19),
    i('Nunobiki Herb Gardens', 'blossom', 'Ropeway up to gardens and a view', 34.714, 135.191),
    i('Arima Onsen', 'onsen', 'Golden hot springs behind the mountain', 34.797, 135.248),
    i('Meriken Park', 'ship', 'Harbor walk with the red tower', 34.682, 135.188),
  ],
  'Himeji': [
    i('Himeji Castle', 'castle', 'The finest castle still standing', 34.8394, 134.6939),
    i('Koko-en', 'koi', 'Nine small gardens beside the castle', 34.8382, 134.6896),
    i('Engyo-ji', 'temple', 'Mountain temple reached by ropeway', 34.891, 134.658),
  ],
  'Uji': [
    i('Byodo-in', 'temple', 'The temple on the 10 yen coin', 34.8893, 135.8077),
    i('Uji Tea Street', 'coffee', 'Matcha everything', null, null),
  ],
  'Takamatsu': [
    i('Ritsurin Garden', 'koi', 'Pines, ponds and a teahouse', 34.329, 134.044),
    i('Udon Crawl', 'ramen', 'Small shops, each a little different', null, null),
  ],
  'Naoshima': [
    i('Chichu Art Museum', 'frame', 'Built into the hill, book ahead', 34.446, 133.986),
    i('Art House Project', 'frame', 'Empty village houses turned into art', 34.459, 134.0),
  ],
  'Matsuyama': [
    i('Dogo Onsen', 'onsen', 'Grand old bathhouse', 33.852, 132.7864),
    i('Matsuyama Castle', 'castle', 'Chairlift up to a hilltop castle', 33.8455, 132.7656),
  ],
  'Kurashiki': [
    i('Bikan Quarter', 'bridge', 'Willows, canal boats and white storehouses', 34.596, 133.7716),
    i('Ohara Museum of Art', 'frame', 'European paintings behind Greek columns', 34.596, 133.7705),
  ],
  'Aomori': [
    i('Nebuta Museum', 'lantern', 'The giant glowing floats, all year round', 40.83, 140.736),
    i('Aomori Museum of Art', 'frame', 'Home of a very large white dog', 40.808, 140.701),
  ],
  'Otaru': [
    i('Otaru Canal', 'ship', 'Stone warehouses, best at dusk', 43.202, 141.0006),
    i('Sakaimachi Street', 'orbs', 'Glass, music boxes and sweets', 43.196, 141.004),
  ],
  'Asahikawa': [
    i('Asahiyama Zoo', 'snowman', 'Penguin walks in winter', 43.7686, 142.4793),
    i('Shirogane Blue Pond', 'cedar', 'Bare trees standing in a milky pond', 43.4935, 142.6141),
  ],
};

/** The far southern islands. No train goes there, so getting there means flying. */
export const isFarIsland = (name: string) => (cityOf(name)?.lat ?? 99) < 31;
