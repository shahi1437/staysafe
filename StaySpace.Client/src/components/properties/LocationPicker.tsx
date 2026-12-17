import React, { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import mapWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { LocateFixed, Search } from 'lucide-react';
import { attachAreaNames } from '../../lib/areaNames';
import { placeCredit } from '../../lib/geoPlace';
import { errorText, getData } from '../../lib/apiHelpers';
import type { CommutePlace } from '../../types/community.types';

maplibregl.setWorkerUrl(mapWorkerUrl);

export interface Pin {
  latitude: number;
  longitude: number;
}

interface LocationPickerProps {
  value: Pin | null;
  onChange: (pin: Pin) => void;
  isBn: boolean;
  /** The area and city already typed in the form. */
  hint?: string;
  /** The map cannot run here, so a pin must not be demanded. */
  onUnavailable?: () => void;
}

const STREETS = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}';
const round = (n: number) => Number(n.toFixed(6));
export const isInBangladesh = (p: Pin) => p.latitude > 20.3 && p.latitude < 26.8 && p.longitude > 87.9 && p.longitude < 92.8;

/** Lets the owner put the pin on the actual house. Without it a listing sits in the middle of its district. */
const LocationPicker: React.FC<LocationPickerProps> = ({ value, onChange, isBn, hint = '', onUnavailable }) => {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const [text, setText] = useState(hint);
  const [places, setPlaces] = useState<CommutePlace[]>([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const put = (pin: Pin, zoom?: number) => {
    if (!isInBangladesh(pin)) {
      setMessage(isBn ? 'পিনটি বাংলাদেশের ভেতরে দিন।' : 'Please put the pin inside Bangladesh.');
      return;
    }
    setMessage('');
    onChangeRef.current({ latitude: round(pin.latitude), longitude: round(pin.longitude) });
    if (zoom) mapRef.current?.flyTo({ center: [pin.longitude, pin.latitude], zoom });
  };
  const putRef = useRef(put);
  putRef.current = put;

  useEffect(() => {
    if (!boxRef.current) return;
    try {
      const map = new maplibregl.Map({
        container: boxRef.current,
        style: {
          version: 8,
          sources: { base: { type: 'raster', tiles: [STREETS], tileSize: 256, maxzoom: 19, attribution: '© Esri, HERE, Garmin, OpenStreetMap contributors' } },
          layers: [{ id: 'base', type: 'raster', source: 'base' }],
        },
        center: value ? [value.longitude, value.latitude] : [90.35, 23.7],
        zoom: value ? 15 : 6,
        attributionControl: { compact: true },
      });
      map.on('click', (e) => putRef.current({ latitude: e.lngLat.lat, longitude: e.lngLat.lng }));
      mapRef.current = map;
    } catch {
      setFailed(true);
      onUnavailable?.();
    }
    return () => {
      mapRef.current?.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    // A name only brings the owner close; the pin itself still goes on the house.
    return attachAreaNames(map, isBn, (a) => map.flyTo({ center: [a.lng, a.lat], zoom: 16 }));
  }, [isBn]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !value) return;
    if (!markerRef.current) {
      const marker = new maplibregl.Marker({ color: '#0d9488', draggable: true });
      marker.on('dragend', () => {
        const at = marker.getLngLat();
        putRef.current({ latitude: at.lat, longitude: at.lng });
      });
      markerRef.current = marker.setLngLat([value.longitude, value.latitude]).addTo(map);
    } else {
      markerRef.current.setLngLat([value.longitude, value.latitude]);
    }
  }, [value]);

  const find = async () => {
    if (text.trim().length < 2) return;
    setBusy(true);
    setMessage('');
    try {
      const found = await getData<CommutePlace[]>('/client/commute/places', { q: text.trim() });
      setPlaces(found);
      if (found.length === 0) setMessage(isBn ? 'জায়গাটি পাওয়া যায়নি। ম্যাপে চাপ দিয়ে পিন দিন।' : 'Not found. Tap the map to place the pin.');
    } catch (error) {
      setPlaces([]);
      setMessage(errorText(error, isBn));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    // Offers the typed area at once, so the owner does not start from the whole country.
    if (!value && hint) void find();
  }, []);

  const useMyPlace = () =>
    navigator.geolocation?.getCurrentPosition(
      (pos) => put({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }, 17),
      () => setMessage(isBn ? 'লোকেশনের অনুমতি পাওয়া যায়নি।' : 'Location permission was not given.'),
      { timeout: 8000, enableHighAccuracy: true },
    );

  if (failed)
    return (
      <p className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
        {isBn ? 'এই ব্রাউজারে ম্যাপ চলছে না। পিন ছাড়াও বাসা যোগ করা যাবে।' : 'The map does not work in this browser. You can add the home without a pin.'}
      </p>
    );

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <div className="flex min-w-0 flex-1 items-center rounded-xl border border-slate-200 bg-white pl-3 pr-1 focus-within:border-teal-500">
          <input
            value={text}
            maxLength={100}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return;
              // This box sits inside the listing form, which Enter would send.
              e.preventDefault();
              void find();
            }}
            aria-label={isBn ? 'জায়গার নাম' : 'Place name'}
            placeholder={isBn ? 'কাছের জায়গার নাম' : 'A place nearby'}
            className="min-w-0 flex-1 bg-transparent py-2.5 text-sm text-slate-800 focus:outline-none"
          />
          <button type="button" onClick={() => void find()} disabled={busy} aria-label={isBn ? 'খুঁজুন' : 'Find'} className="rounded-lg p-2 text-teal-700 hover:bg-teal-50 disabled:opacity-50 cursor-pointer">
            <Search className="h-4 w-4" />
          </button>
        </div>
        <button type="button" onClick={useMyPlace} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-teal-700 hover:bg-teal-50 cursor-pointer">
          <LocateFixed className="h-4 w-4" /> {isBn ? 'আমি এখন বাসায় আছি' : 'I am at the home now'}
        </button>
      </div>
      {places.length > 0 && (
        <ul className="overflow-hidden rounded-xl border border-slate-200 bg-white text-sm">
          {places.map((place) => (
            <li key={`${place.latitude},${place.longitude}`}>
              <button
                type="button"
                className="w-full px-4 py-2.5 text-left text-slate-700 hover:bg-teal-50 cursor-pointer"
                onClick={() => {
                  setPlaces([]);
                  put(place, 16);
                }}
              >
                {place.name}
              </button>
            </li>
          ))}
          <li className="px-4 py-1.5 text-[11px] text-slate-500">{placeCredit(places)}</li>
        </ul>
      )}
      <div ref={boxRef} data-testid="location-map" className="h-72 w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100" />
      <p className="text-xs text-slate-600" role="status">
        {message ||
          (value
            ? isBn ? 'পিন বসানো হয়েছে। টেনে সরাতে পারবেন।' : 'Pin placed. Drag it to adjust.'
            : isBn ? 'বাসাটি যেখানে, ম্যাপে সেখানে চাপ দিন।' : 'Tap the map where the home is.')}
      </p>
    </div>
  );
};

export default LocationPicker;
