import { AttributionControl, LngLatBounds, Map as MapLibre, Marker, NavigationControl, setWorkerUrl, type LayerSpecification, type StyleSpecification } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { StickerArt, tilt } from './art';

setWorkerUrl(workerUrl);

export type Pin = { id: string; name: string; art: string; lat: number; lng: number; saved: boolean; home?: boolean };
type Props = { pins: Pin[]; hot: string; onPick: (id: string) => void; center: { lat: number; lng: number } | null; hills: boolean; view: string };

const INK = '#2a0f14', PAPER = '#fffaf2';
const isRoad = (...c: string[]) => ['in', ['get', 'class'], ['literal', c]];

/** Free OpenStreetMap streets (OpenFreeMap), in our own colors. */
function style(hills: boolean): StyleSpecification {
  const c = hills ? { land: '#a9c98f', park: '#7fae6a', road: '#c9deb6', house: '#9dbf82' } : { land: '#ff9db3', park: '#f2849f', road: '#ffc6d3', house: '#fb8fa8' };
  const name = ['coalesce', ['get', 'name:en'], ['get', 'name:latin'], ['get', 'name']];
  const line = (id: string, filter: unknown, color: string, width: unknown, more: object = {}, minzoom = 0) =>
    ({ id, type: 'line', source: 'map', 'source-layer': 'transportation', filter, minzoom, layout: { 'line-join': 'round' }, paint: { 'line-color': color, 'line-width': width, ...more } });
  const words = (id: string, layer: string, filter: unknown, size: unknown, minzoom = 0, maxzoom = 24) =>
    ({ id, type: 'symbol', source: 'map', 'source-layer': layer, filter, minzoom, maxzoom, layout: { 'text-field': name, 'text-font': ['Noto Sans Bold'], 'text-size': size, 'text-max-width': 8 }, paint: { 'text-color': INK, 'text-halo-color': c.land, 'text-halo-width': 1.5 } });
  const wide = (a: number, b: number) => ['interpolate', ['exponential', 1.5], ['zoom'], 9, a, 16, b];
  const rail = ['==', ['get', 'class'], 'rail'];
  return {
    version: 8,
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: { map: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' } },
    layers: [
      { id: 'land', type: 'background', paint: { 'background-color': c.land } },
      { id: 'green', type: 'fill', source: 'map', 'source-layer': 'landcover', filter: isRoad('wood', 'grass'), paint: { 'fill-color': c.park, 'fill-opacity': 0.6 } },
      { id: 'park', type: 'fill', source: 'map', 'source-layer': 'park', paint: { 'fill-color': c.park, 'fill-opacity': 0.35 } },
      { id: 'water', type: 'fill', source: 'map', 'source-layer': 'water', paint: { 'fill-color': PAPER } },
      { id: 'river', type: 'line', source: 'map', 'source-layer': 'waterway', paint: { 'line-color': PAPER, 'line-width': wide(1, 6) } },
      { id: 'house', type: 'fill', source: 'map', 'source-layer': 'building', minzoom: 14, paint: { 'fill-color': c.house } },
      line('lane', isRoad('minor', 'service', 'tertiary'), c.road, wide(0.2, 7), {}, 12.5),
      line('road', isRoad('primary', 'secondary', 'trunk', 'motorway'), c.road, wide(0.8, 14)),
      line('rail', rail, INK, wide(1.6, 6), {}, 8),
      line('rail-dash', rail, PAPER, wide(0.8, 3.4), { 'line-dasharray': [5, 5] }, 9),
      words('street-name', 'transportation_name', ['!=', ['get', 'class'], 'motorway'], 11, 15),
      words('water-name', 'water_name', ['has', 'name'], 12, 9),
      words('area', 'place', isRoad('suburb', 'quarter', 'neighbourhood', 'village'), 11, 12.5),
      words('town', 'place', isRoad('city', 'town'), ['interpolate', ['linear'], ['zoom'], 7, 11, 13, 15], 6, 15),
    ] as unknown as LayerSpecification[],
  };
}

export function TripMap({ pins, hot, onPick, center, hills, view }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibre | null>(null);
  const shown = useRef(new Map<string, { marker: Marker; el: HTMLElement }>());
  const [els, setEls] = useState<{ pin: Pin; el: HTMLElement }[]>([]);
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    let m: MapLibre;
    try {
      m = new MapLibre({ container: box.current!, style: style(hills), center: center ?? { lat: 36, lng: 138.5 }, zoom: 10, attributionControl: false, cooperativeGestures: true, dragRotate: false, pitchWithRotate: false });
    } catch { setBroken(true); return; }
    m.touchZoomRotate.disableRotation();
    m.addControl(new AttributionControl({ compact: true }), 'bottom-left');
    m.addControl(new NavigationControl({ showCompass: false }), 'top-right');
    map.current = m;
    const marks = shown.current;
    return () => { marks.clear(); m.remove(); map.current = null; };
    // One map for as long as the page is open.
  }, []);

  const wasHills = useRef(hills);
  useEffect(() => { if (wasHills.current !== hills) { wasHills.current = hills; map.current?.setStyle(style(hills)); } }, [hills]);

  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const keep = new Set(pins.map((p) => p.id));
    for (const [id, { marker }] of shown.current) if (!keep.has(id)) { marker.remove(); shown.current.delete(id); }
    for (const p of pins) {
      const old = shown.current.get(p.id);
      if (old) { old.marker.setLngLat([p.lng, p.lat]); continue; }
      const el = document.createElement('div');
      shown.current.set(p.id, { el, marker: new Marker({ element: el }).setLngLat([p.lng, p.lat]).addTo(m) });
    }
    setEls(pins.map((pin) => ({ pin, el: shown.current.get(pin.id)!.el })));
  }, [JSON.stringify(pins)]);

  const now = useRef({ pins, center });
  now.current = { pins, center };
  const moved = useRef(false); // true once someone drags or zooms by hand

  /** Show every sticker. Jumps rather than glides, so it can't be stopped halfway. */
  const fit = () => {
    const m = map.current;
    const { pins, center } = now.current;
    if (!m) return;
    moved.current = false;
    if (!pins.length) { if (center) m.jumpTo({ center, zoom: 11 }); return; }
    const b = new LngLatBounds();
    for (const p of pins) b.extend([p.lng, p.lat]);
    m.fitBounds(b, { padding: 46, maxZoom: 14, animate: false });
  };

  useEffect(() => {
    const m = map.current;
    if (!m) return;
    m.on('movestart', (e) => { if (e.originalEvent) moved.current = true; });
    m.on('resize', () => { if (!moved.current) fit(); });
  }, []);

  // Fit when the day changes, but leave the map alone while you're poking at it.
  useEffect(fit, [view]);

  useEffect(() => {
    const p = pins.find((x) => x.id === hot);
    if (p && map.current && !map.current.getBounds().contains([p.lng, p.lat])) fit();
  }, [hot]);

  return (
    <div className="map">
      <div ref={box} className="map-box" />
      {broken && <p className="pad">The map can't run in this browser, but the lists below still work.</p>}
      {els.map(({ pin, el }) => createPortal(
        <button className={`pin${pin.saved ? ' on' : ''}${pin.home ? ' home' : ''}${pin.id === hot ? ' hot' : ''}`} style={{ rotate: pin.home ? undefined : tilt(pin.name) }} aria-label={pin.name} onClick={(e) => { e.stopPropagation(); onPick(pin.id); }}><StickerArt art={pin.art} />{pin.home && <span className="tag">Hotel</span>}</button>,
        el, pin.id))}
    </div>
  );
}
