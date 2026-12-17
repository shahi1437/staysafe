import React from 'react';
import * as maplibregl from 'maplibre-gl';
import toast from 'react-hot-toast';
import { Loader2, MapPinned, PencilLine, X } from 'lucide-react';

export type AreaPoints = [number, number][];

/** Is the point inside the drawn line? Counts how often a ray crosses it. */
export function isInside(lng: number, lat: number, area: AreaPoints): boolean {
  let inside = false;
  for (let i = 0, j = area.length - 1; i < area.length; j = i++) {
    const [xi, yi] = area[i];
    const [xj, yj] = area[j];
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

const PLACES = [
  { id: 'metro', filter: '["railway"="station"]["station"="subway"]', sign: '🚇', bn: 'মেট্রো', en: 'Metro' },
  { id: 'bus', filter: '["highway"="bus_stop"]', sign: '🚌', bn: 'বাস', en: 'Bus' },
  { id: 'market', filter: '["amenity"="marketplace"]', sign: '🛒', bn: 'বাজার', en: 'Market' },
  { id: 'hospital', filter: '["amenity"~"^(hospital|clinic|pharmacy)$"]', sign: '🏥', bn: 'হাসপাতাল ও ফার্মেসি', en: 'Hospital, pharmacy' },
  { id: 'mosque', filter: '["amenity"="place_of_worship"]', sign: '🕌', bn: 'উপাসনালয়', en: 'Worship' },
];
const MIN_ZOOM = 13;

interface MapExtrasProps {
  mapRef: React.RefObject<maplibregl.Map | null>;
  area: AreaPoints | null;
  onArea: (area: AreaPoints | null) => void;
  isBn: boolean;
}

/** Drawing an area with a finger, and the places people ask about first. */
export const MapExtras: React.FC<MapExtrasProps> = ({ mapRef, area, onArea, isBn }) => {
  const [drawing, setDrawing] = React.useState(false);
  const [line, setLine] = React.useState<AreaPoints>([]);
  const [, redraw] = React.useReducer((n: number) => n + 1, 0);
  const [open, setOpen] = React.useState(false);
  const [loading, setLoading] = React.useState('');
  const markers = React.useRef<maplibregl.Marker[]>([]);

  // The outline is part of the page, not of the map style, so changing the style keeps it.
  React.useEffect(() => {
    const map = mapRef.current;
    if (!map || !area) return;
    map.on('move', redraw);
    return () => void map.off('move', redraw);
  }, [area, mapRef]);
  React.useEffect(() => () => markers.current.forEach((m) => m.remove()), []);

  const toPoint = (e: React.PointerEvent): [number, number] => {
    const box = e.currentTarget.getBoundingClientRect();
    const at = mapRef.current!.unproject([e.clientX - box.left, e.clientY - box.top]);
    return [at.lng, at.lat];
  };
  const finish = () => {
    setDrawing(false);
    if (line.length > 5) onArea(line);
    else toast(isBn ? 'ম্যাপে আঙুল টেনে এলাকাটি ঘিরে দিন।' : 'Drag around the area on the map.');
    setLine([]);
  };

  const showPlaces = async (place: (typeof PLACES)[number]) => {
    const map = mapRef.current;
    if (!map) return;
    markers.current.forEach((m) => m.remove());
    markers.current = [];
    if (map.getZoom() < MIN_ZOOM) {
      toast(isBn ? 'আগে ম্যাপ আরও কাছে আনুন।' : 'Zoom in first.');
      return;
    }
    setLoading(place.id);
    try {
      const b = map.getBounds();
      const query = `[out:json][timeout:12];nwr${place.filter}(${b.getSouth()},${b.getWest()},${b.getNorth()},${b.getEast()});out center 60;`;
      const res = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: new URLSearchParams({ data: query }) });
      if (!res.ok) throw new Error(String(res.status));
      const found: { lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> }[] = (await res.json()).elements ?? [];
      for (const item of found) {
        const lat = item.lat ?? item.center?.lat;
        const lng = item.lon ?? item.center?.lon;
        if (lat == null || lng == null) continue;
        const sign = document.createElement('span');
        sign.className = 'stayspace-place flex h-7 w-7 items-center justify-center rounded-full border border-slate-300 bg-white text-sm shadow';
        sign.textContent = place.sign;
        sign.title = (isBn ? item.tags?.['name:bn'] : undefined) ?? item.tags?.name ?? (isBn ? place.bn : place.en);
        markers.current.push(new maplibregl.Marker({ element: sign }).setLngLat([lng, lat]).addTo(map));
      }
      if (found.length === 0) toast(isBn ? 'এই অংশে কিছু পাওয়া যায়নি।' : 'Nothing found here.');
      setOpen(false);
    } catch {
      toast.error(isBn ? 'এখন তথ্য আনা যাচ্ছে না, একটু পরে চেষ্টা করুন।' : 'Could not load places. Try again later.');
    } finally {
      setLoading('');
    }
  };

  const map = mapRef.current;
  const shown = drawing ? line : area;
  const path = map && shown?.length ? shown.map(([lng, lat], i) => { const p = map.project([lng, lat]); return `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`; }).join('') + (drawing ? '' : 'Z') : '';
  const button = 'inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-teal-700 shadow-md hover:bg-teal-50 cursor-pointer';

  return (
    <>
      {(path || drawing) && (
        <svg
          data-testid="map-drawing"
          className={`absolute inset-0 z-10 h-full w-full ${drawing ? 'cursor-crosshair touch-none' : 'pointer-events-none'}`}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            setLine([toPoint(e)]);
          }}
          onPointerMove={(e) => line.length > 0 && drawing && setLine([...line, toPoint(e)])}
          onPointerUp={finish}
        >
          <path d={path} fill="#0d9488" fillOpacity={drawing ? 0 : 0.12} stroke="#0f766e" strokeWidth="3" strokeLinejoin="round" />
        </svg>
      )}
      <div className="absolute left-3 top-14 z-20 flex flex-col items-start gap-2">
        {area ? (
          <button type="button" className={button} onClick={() => onArea(null)}><X className="h-4 w-4" /> {isBn ? 'আঁকা মুছুন' : 'Clear drawing'}</button>
        ) : (
          <button type="button" className={button} aria-pressed={drawing} onClick={() => setDrawing(!drawing)}><PencilLine className="h-4 w-4" /> {drawing ? (isBn ? 'এলাকাটি ঘিরে দিন' : 'Draw around it') : isBn ? 'এলাকা আঁকুন' : 'Draw an area'}</button>
        )}
        <button type="button" className={button} aria-expanded={open} onClick={() => setOpen(!open)}><MapPinned className="h-4 w-4" /> {isBn ? 'কাছে কী আছে' : 'What is near'}</button>
        {open && (
          <ul className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-md">
            {PLACES.map((p) => (
              <li key={p.id}><button type="button" disabled={Boolean(loading)} className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-teal-50 cursor-pointer" onClick={() => void showPlaces(p)}>{loading === p.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <span>{p.sign}</span>} {isBn ? p.bn : p.en}</button></li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
};
