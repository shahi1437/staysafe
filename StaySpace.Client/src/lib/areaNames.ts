import * as maplibregl from 'maplibre-gl';

export interface AreaName {
  name: string;
  lat: number;
  lng: number;
}

const SOURCE = 'stayspace-places';
const MIN_ZOOM = 11;
const MAX_LABELS = 45;
// Smaller number = kept first when two names would cover each other.
const ORDER: Record<string, number> = { town: 0, suburb: 1, quarter: 2, neighbourhood: 3, village: 3, hamlet: 4, isolated_dwelling: 5 };

/**
 * Writes the names of neighbourhoods and villages on any map style. They come from OpenStreetMap
 * through OpenFreeMap (free, no key). The names are page text and not map text, because the map
 * library cannot join Bangla letters correctly. If the service is down the map works without them.
 */
export function attachAreaNames(
  map: maplibregl.Map,
  isBn: boolean,
  onPick: (area: AreaName) => void,
  onAreas?: (areas: AreaName[]) => void,
): () => void {
  let markers: maplibregl.Marker[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;
  let drawnKey = '';

  const addSource = () => {
    if (map.getSource(SOURCE)) return;
    map.addSource(SOURCE, { type: 'vector', url: 'https://tiles.openfreemap.org/planet' });
    // Nothing is painted; a layer is what makes the map load the names.
    map.addLayer({ id: SOURCE, type: 'circle', source: SOURCE, 'source-layer': 'place', minzoom: MIN_ZOOM, paint: { 'circle-radius': 0, 'circle-opacity': 0 } });
  };

  const draw = () => {
    const bounds = map.getBounds();
    const found = new Map<string, AreaName & { order: number }>();
    if (map.getZoom() >= MIN_ZOOM && map.getSource(SOURCE)) {
      for (const f of map.querySourceFeatures(SOURCE, { sourceLayer: 'place' })) {
        const order = ORDER[String(f.properties.class)];
        if (order === undefined || f.geometry.type !== 'Point') continue;
        const [lng, lat] = f.geometry.coordinates;
        const p = f.properties;
        const name = String((isBn ? p['name:bn'] || p.name : p['name:en'] || p.name_en || p['name:latin'] || p.name) ?? '').trim();
        if (!name || !bounds.contains([lng, lat])) continue;
        // Neighbouring tiles repeat the same place.
        found.set(`${name}|${lat.toFixed(3)}|${lng.toFixed(3)}`, { name, lat, lng, order });
      }
    }
    const areas = [...found.values()].sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
    const key = `${map.getZoom().toFixed(1)};${areas.map((a) => `${a.name}${a.lat}`).join()}`;
    if (key === drawnKey) return;
    drawnKey = key;

    markers.forEach((m) => m.remove());
    markers = [];
    const used: { x: number; y: number; w: number }[] = [];
    for (const area of areas) {
      if (markers.length >= MAX_LABELS) break;
      const { x, y } = map.project([area.lng, area.lat]);
      const w = area.name.length * 7 + 20;
      if (used.some((u) => Math.abs(u.x - x) < (u.w + w) / 2 && Math.abs(u.y - y) < 26)) continue;
      used.push({ x, y, w });
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'stayspace-area cursor-pointer whitespace-nowrap px-1.5 py-1 text-xs font-bold';
      btn.textContent = area.name;
      btn.title = isBn ? `${area.name}: এখানে বাসা দেখুন` : `Homes in ${area.name}`;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        onPick({ name: area.name, lat: Number(area.lat.toFixed(5)), lng: Number(area.lng.toFixed(5)) });
      });
      markers.push(new maplibregl.Marker({ element: btn }).setLngLat([area.lng, area.lat]).addTo(map));
    }
    onAreas?.(areas.map(({ name, lat, lng }) => ({ name, lat, lng })));
  };

  const soon = () => {
    clearTimeout(timer);
    timer = setTimeout(draw, 150);
  };
  const onData = (e: maplibregl.MapSourceDataEvent) => {
    if (e.sourceId === SOURCE) soon();
  };

  if (map.isStyleLoaded()) addSource();
  map.on('styledata', addSource);
  map.on('sourcedata', onData);
  map.on('moveend', soon);
  return () => {
    clearTimeout(timer);
    map.off('styledata', addSource);
    map.off('sourcedata', onData);
    map.off('moveend', soon);
    markers.forEach((m) => m.remove());
  };
}
