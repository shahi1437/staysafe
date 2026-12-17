import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import mapWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import {
  LocateFixed,
  Plus,
  Minus,
  Search,
  Sparkles,
  ShieldCheck,
  MapPin,
  X,
  ArrowRight,
  Layers,
} from 'lucide-react';
import { MapExtras, type AreaPoints } from './MapExtras';
import { attachAreaNames, type AreaName } from '../../../lib/areaNames';
import { resolveMediaUrl } from '../../../lib/apiClient';
import { useThemeStore } from '../../../store/themeStore';
import { useI18nStore } from '../../../store/i18nStore';
import type { PropertySearchResult } from '../../../types/property.types';
import { cn } from '../../../lib/cn';

// The map draws shapes such as the radius circle in this worker. Without its built
// address the library looks for a file that is not part of the site.
maplibregl.setWorkerUrl(mapWorkerUrl);

/** The whole country, from Teknaf to Tetulia. A zoom below 7 in `center` asks the map to show exactly this. */
const BANGLADESH_BOUNDS: [[number, number], [number, number]] = [[88.0, 20.55], [92.7, 26.65]];
export const BANGLADESH_VIEW = { lat: 23.7, lng: 90.35, zoom: 6 };

export type MapVisualTheme = 'light' | 'dark' | 'teal' | 'satellite';

function buildRasterStyle(theme: MapVisualTheme): maplibregl.StyleSpecification {
  if (theme === 'dark') {
    return {
      version: 8,
      sources: {
        base: {
          type: 'raster',
          tiles: [
            'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
          ],
          tileSize: 256,
          attribution: '© Esri, OpenStreetMap contributors',
          maxzoom: 16,
        },
        labels: {
          type: 'raster',
          tiles: [
            'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
          ],
          tileSize: 256,
          maxzoom: 16,
        },
      },
      layers: [
        { id: 'base-layer', type: 'raster', source: 'base' },
        { id: 'labels-layer', type: 'raster', source: 'labels' },
      ],
    };
  }

  if (theme === 'satellite') {
    const esri = (name: string) => `https://server.arcgisonline.com/ArcGIS/rest/services/${name}/MapServer/tile/{z}/{y}/{x}`;
    return {
      version: 8,
      sources: {
        base: { type: 'raster', tiles: [esri('World_Imagery')], tileSize: 256, attribution: '© Esri, Maxar, Earthstar Geographics', maxzoom: 18 },
        labels: { type: 'raster', tiles: [esri('Reference/World_Boundaries_and_Places')], tileSize: 256, maxzoom: 18 },
      },
      layers: [
        { id: 'base-layer', type: 'raster', source: 'base' },
        { id: 'labels-layer', type: 'raster', source: 'labels' },
      ],
    };
  }

  if (theme === 'teal') {
    return {
      version: 8,
      sources: {
        base: {
          type: 'raster',
          tiles: [
            'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
          ],
          tileSize: 256,
          attribution: '© Esri, HERE, Garmin, OpenStreetMap contributors',
          maxzoom: 19,
        },
      },
      layers: [
        {
          id: 'base-layer',
          type: 'raster',
          source: 'base',
          paint: {
            'raster-saturation': -0.22,
            'raster-hue-rotate': 12,
            'raster-contrast': 0.08,
          },
        },
      ],
    };
  }

  // Light clean minimalist aesthetic (matching Google Maps Light / Airbnb clean contrast)
  return {
    version: 8,
    sources: {
      base: {
        type: 'raster',
        tiles: [
          'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',
        ],
        tileSize: 256,
        attribution: '© Esri, OpenStreetMap contributors',
        maxzoom: 16,
      },
      labels: {
        type: 'raster',
        tiles: [
          'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
        ],
        tileSize: 256,
        maxzoom: 16,
      },
    },
    layers: [
      { id: 'base-layer', type: 'raster', source: 'base' },
      { id: 'labels-layer', type: 'raster', source: 'labels' },
    ],
  };
}

const PLACEHOLDER_IMG = 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=400&q=60';

function radiusInDegrees(lat: number, radiusKm: number): [number, number] {
  return [radiusKm / (111.32 * Math.max(0.2, Math.cos((lat * Math.PI) / 180))), radiusKm / 110.574];
}

function createGeoJsonCircle(lng: number, lat: number, radiusKm: number, points = 64) {
  const coords: [number, number][] = [];
  const [distanceX, distanceY] = radiusInDegrees(lat, radiusKm);

  for (let i = 0; i < points; i++) {
    const theta = (i / points) * (2 * Math.PI);
    coords.push([lng + distanceX * Math.cos(theta), lat + distanceY * Math.sin(theta)]);
  }
  coords.push(coords[0]);

  return {
    type: 'FeatureCollection' as const,
    features: [
      {
        type: 'Feature' as const,
        properties: {},
        geometry: {
          type: 'Polygon' as const,
          coordinates: [coords],
        },
      },
    ],
  };
}

function formatCompactPrice(rent: number): string {
  if (rent >= 1000) {
    const k = rent / 1000;
    return `৳${Number.isInteger(k) ? k : k.toFixed(1)}k`;
  }
  return `৳${rent}`;
}

/** Labels closer than this on the screen would cover each other. */
const GROUP_PIXELS = 58;
/** From here on every home is shown by itself, also when several share a building. */
const GROUP_UNTIL_ZOOM = 15.5;
const GROUP_FROM = 3;
const PINS_PER_COLUMN = 6;

function groupByScreen(map: maplibregl.Map, homes: PropertySearchResult[]): PropertySearchResult[][] {
    const groups: { x: number; y: number; homes: PropertySearchResult[] }[] = [];
  for (const home of homes) {
    if (home.latitude == null || home.longitude == null) continue;
    const { x, y } = map.project([home.longitude, home.latitude]);
    const near = groups.find((g) => Math.abs(g.x - x) <= GROUP_PIXELS && Math.abs(g.y - y) <= GROUP_PIXELS);
    if (near) near.homes.push(home);
    else groups.push({ x, y, homes: [home] });
  }
  return groups.map((g) => g.homes);
}

interface InteractivePropertyMapProps {
  properties: PropertySearchResult[];
  center: { lat: number; lng: number; zoom: number };
  radiusKm?: number;
  showRadius?: boolean;
  isUserGps?: boolean;
  /** Device error in metres, shown beside "You". */
  gpsAccuracy?: number;
  onMoveUser: (lat: number, lng: number) => void;
  onPickArea: (area: AreaName) => void;
  onAreas: (areas: AreaName[]) => void;
  hoveredId: string | null;
  selectedId: string | null;
  onHoverProperty: (id: string | null) => void;
  onSelectProperty: (id: string | null) => void;
  onSearchBounds: (lat: number, lng: number, radiusKm: number) => void;
  onTriggerGps: () => void;
  onShowCountry: () => void;
  area: AreaPoints | null;
  onArea: (area: AreaPoints | null) => void;
}

export const InteractivePropertyMap: React.FC<InteractivePropertyMapProps> = ({
  area,
  onArea,
  properties,
  center,
  radiusKm = 5,
  showRadius = false,
  isUserGps = false,
  gpsAccuracy,
  onMoveUser,
  onPickArea,
  onAreas,
  hoveredId,
  selectedId,
  onHoverProperty,
  onSelectProperty,
  onSearchBounds,
  onTriggerGps,
  onShowCountry,
}) => {
  const { theme } = useThemeStore();
  const { lang } = useI18nStore();
  const isBn = lang === 'bn';

  const initialMapTheme: MapVisualTheme =
    theme === 'dark' ? 'dark' : 'teal';
  const [mapTheme, setMapTheme] = useState<MapVisualTheme>(initialMapTheme);
  const [mapMoved, setMapMoved] = useState(false);
  const [webglError, setWebglError] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const appliedThemeRef = useRef<MapVisualTheme>(initialMapTheme);
  const markerMapRef = useRef<Map<string, { marker: maplibregl.Marker; el: HTMLButtonElement }>>(new Map());
  const groupMarkersRef = useRef<maplibregl.Marker[]>([]);
  const [pinVersion, setPinVersion] = useState(0);
  const centerMarkerRef = useRef<maplibregl.Marker | null>(null);
  // "Search this area" keeps the zoom the person chose instead of fitting the circle.
  const keepZoomAtRef = useRef('');

  const callbacksRef = useRef({ onMoveUser, onPickArea, onAreas });
  callbacksRef.current = { onMoveUser, onPickArea, onAreas };

  const radiusDataRef = useRef({ lat: center.lat, lng: center.lng, radiusKm, showRadius });
  radiusDataRef.current = { lat: center.lat, lng: center.lng, radiusKm, showRadius };

  useEffect(() => {
    // The street map is the one that shows lanes and places; the plain one stays a click away.
    setMapTheme(theme === 'dark' ? 'dark' : 'teal');
  }, [theme]);

  const drawRadiusCircle = (map: maplibregl.Map) => {
    const { lat, lng, radiusKm: rKm, showRadius: active } = radiusDataRef.current;
    const existingSource = map.getSource('stayspace-radius') as maplibregl.GeoJSONSource | undefined;
    const data = active
      ? createGeoJsonCircle(lng, lat, rKm)
      : { type: 'FeatureCollection' as const, features: [] };

    if (existingSource) {
      existingSource.setData(data);
    } else {
      map.addSource('stayspace-radius', { type: 'geojson', data });
      map.addLayer({
        id: 'stayspace-radius-fill',
        type: 'fill',
        source: 'stayspace-radius',
        paint: {
          'fill-color': '#14b8a6',
          'fill-opacity': 0.14,
        },
      });
      map.addLayer({
        id: 'stayspace-radius-line',
        type: 'line',
        source: 'stayspace-radius',
        paint: {
          'line-color': '#0d9488',
          'line-width': 2.2,
          'line-opacity': 0.85,
        },
      });
    }
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;

    let resizeObserver: ResizeObserver | null = null;
    try {
      const startTheme = mapTheme;
      appliedThemeRef.current = startTheme;
      const map = new maplibregl.Map({
        container,
        style: buildRasterStyle(startTheme),
        ...(center.zoom < 7
          ? { bounds: BANGLADESH_BOUNDS, fitBoundsOptions: { padding: 12 } }
          : { center: [center.lng, center.lat] as [number, number], zoom: center.zoom }),
        attributionControl: { compact: true },
        trackResize: false, // The observer below does this.
      });

      map.on('load', () => {
        map.resize({ automatic: true });
      });

      // Also runs after a theme change, which removes the circle from the map.
      map.on('styledata', () => {
        if (!map.getSource('stayspace-radius')) drawRadiusCircle(map);
      });

      map.on('moveend', (event) => {
        if (!('automatic' in event)) setMapMoved(true);
      });

      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(() => {
          map.resize({ automatic: true });
        });
        resizeObserver.observe(container);
      }

      mapRef.current = map;
    } catch {
      setWebglError(true);
    }

    return () => {
      resizeObserver?.disconnect();
      markerMapRef.current.forEach(({ marker }) => marker.remove());
      markerMapRef.current.clear();
      centerMarkerRef.current?.remove();
      centerMarkerRef.current = null;
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || appliedThemeRef.current === mapTheme) return;
    appliedThemeRef.current = mapTheme;
    map.setStyle(buildRasterStyle(mapTheme));
  }, [mapTheme]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    setMapMoved(false);
    const move = { essential: true, duration: 700 };
    const automatic = { automatic: true };
    if (showRadius && center.zoom >= 14) {
      // One exact spot: show the streets around it, not the whole search circle.
      map.flyTo({ ...move, center: [center.lng, center.lat], zoom: center.zoom }, automatic);
    } else if (showRadius && keepZoomAtRef.current !== `${center.lat},${center.lng},${radiusKm}`) {
      keepZoomAtRef.current = '';
      const [dx, dy] = radiusInDegrees(center.lat, radiusKm);
      map.fitBounds(
        [[center.lng - dx, center.lat - dy], [center.lng + dx, center.lat + dy]],
        { ...move, padding: 24 },
        automatic,
      );
    } else if (!showRadius && center.zoom < 7) {
      map.fitBounds(BANGLADESH_BOUNDS, { ...move, padding: 12 }, automatic);
    } else {
      const zoom = showRadius ? map.getZoom() : center.zoom;
      map.flyTo({ ...move, center: [center.lng, center.lat], zoom }, automatic);
    }
  }, [center.lat, center.lng, center.zoom, radiusKm, showRadius]);

  useEffect(() => {
    const map = mapRef.current;
    // Before the first style is ready there is nothing to update; 'styledata' draws it then.
    if (map?.getSource('stayspace-radius')) drawRadiusCircle(map);
  }, [radiusKm, showRadius, center.lat, center.lng]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    centerMarkerRef.current?.remove();
    centerMarkerRef.current = null;

    if (!showRadius) return;

    const el = document.createElement('div');
    el.className = 'relative flex items-center justify-center';
    el.innerHTML = `
      <span class="absolute h-8 w-8 rounded-full bg-teal-500/35 animate-ping"></span>
      <span class="relative flex h-4 w-4 items-center justify-center rounded-full border-2 border-white bg-teal-600 shadow-md"></span>
      <span class="absolute -top-7 whitespace-nowrap rounded-full bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-white shadow">${
        isUserGps
          ? `${isBn ? 'আপনি' : 'You'}${gpsAccuracy ? ` ±${gpsAccuracy >= 1000 ? `${Math.round(gpsAccuracy / 1000)} km` : `${gpsAccuracy} m`}` : ''}`
          : `${radiusKm} km`
      }</span>
    `;

    const marker = new maplibregl.Marker({ element: el, draggable: isUserGps })
      .setLngLat([center.lng, center.lat])
      .addTo(map);
    if (isUserGps) {
      el.style.cursor = 'grab';
      el.style.zIndex = '40';
      el.title = isBn ? 'টেনে ঠিক জায়গায় বসান' : 'Drag to your exact place';
      marker.on('dragend', () => {
        const at = marker.getLngLat();
        callbacksRef.current.onMoveUser(Number(at.lat.toFixed(5)), Number(at.lng.toFixed(5)));
      });
    }
    centerMarkerRef.current = marker;
  }, [center.lat, center.lng, showRadius, isUserGps, gpsAccuracy, radiusKm, isBn]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    return attachAreaNames(
      map,
      isBn,
      (picked) => callbacksRef.current.onPickArea(picked),
      (areas) => callbacksRef.current.onAreas(areas),
    );
  }, [isBn]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const clear = () => {
      markerMapRef.current.forEach(({ marker }) => marker.remove());
      markerMapRef.current.clear();
      groupMarkersRef.current.forEach((marker) => marker.remove());
      groupMarkersRef.current = [];
    };

    const draw = () => {
      clear();
      for (const group of groupByScreen(map, properties)) {
        if (group.length >= GROUP_FROM && map.getZoom() < GROUP_UNTIL_ZOOM) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className =
            'stayspace-group flex h-11 min-w-11 cursor-pointer items-center justify-center rounded-full border-2 border-white bg-teal-700 px-2 text-sm font-extrabold text-white shadow-lg';
          btn.textContent = group.length.toLocaleString(isBn ? 'bn-BD' : 'en-US');
          btn.setAttribute('aria-label', isBn ? `${btn.textContent}টি বাসা, কাছে দেখুন` : `${group.length} homes, zoom in`);
          btn.style.zIndex = '20';
          const bounds = new maplibregl.LngLatBounds();
          group.forEach((p) => bounds.extend([p.longitude!, p.latitude!]));
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            map.easeTo({ center: bounds.getCenter(), zoom: Math.min(GROUP_UNTIL_ZOOM, map.getZoom() + 2.5), duration: 500 });
          });
          groupMarkersRef.current.push(new maplibregl.Marker({ element: btn }).setLngLat(bounds.getCenter()).addTo(map));
          continue;
        }
        group.forEach((prop, i) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.dataset.propId = prop.id;
          btn.className =
            'stayspace-pin cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-extrabold shadow-md transition-colors duration-150 whitespace-nowrap select-none';
          btn.textContent = formatCompactPrice(prop.baseRent);

          btn.addEventListener('mouseenter', () => onHoverProperty(prop.id));
          btn.addEventListener('mouseleave', () => onHoverProperty(null));
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            onSelectProperty(prop.id);
          });

          // Homes without their own pin share one point. Set side by side, each of them stays within reach.
          const before = group.slice(0, i).filter((p) => p.latitude === prop.latitude && p.longitude === prop.longitude).length;
          const offset: [number, number] = [Math.floor(before / PINS_PER_COLUMN) * 68, -(before % PINS_PER_COLUMN) * 30];
          const marker = new maplibregl.Marker({ element: btn, anchor: 'bottom', offset })
            .setLngLat([prop.longitude!, prop.latitude!])
            .addTo(map);
          markerMapRef.current.set(prop.id, { marker, el: btn });
        });
      }
      setPinVersion((v) => v + 1);
    };

    draw();
    map.on('zoomend', draw);
    return () => {
      map.off('zoomend', draw);
      clear();
    };
  }, [properties, isBn]);

  useEffect(() => {
    markerMapRef.current.forEach(({ el }, id) => {
      const isSelected = id === selectedId;
      const isHovered = id === hoveredId;
      const prop = properties.find((p) => p.id === id);

      if (isSelected) {
        el.style.zIndex = '30';
        el.style.scale = '1.16';
        el.style.backgroundColor = '#0f172a';
        el.style.color = '#ffffff';
        el.style.borderColor = '#14b8a6';
      } else if (isHovered) {
        el.style.zIndex = '25';
        el.style.scale = '1.12';
        el.style.backgroundColor = '#0d9488';
        el.style.color = '#ffffff';
        el.style.borderColor = '#ffffff';
      } else if (prop?.isBoosted) {
        el.style.zIndex = '15';
        el.style.scale = '1';
        el.style.backgroundColor = '#f59e0b';
        el.style.color = '#ffffff';
        el.style.borderColor = '#ffffff';
      } else {
        el.style.zIndex = '10';
        el.style.scale = '1';
        el.style.backgroundColor = mapTheme === 'dark' ? '#1e293b' : '#ffffff';
        el.style.color = mapTheme === 'dark' ? '#f8fafc' : '#0f172a';
        el.style.borderColor = mapTheme === 'dark' ? '#334155' : '#cbd5e1';
      }
    });
  }, [hoveredId, selectedId, mapTheme, properties, pinVersion]);

  const selectedProperty = properties.find((p) => p.id === selectedId) ?? null;

  const handleSearchThisArea = () => {
    const map = mapRef.current;
    if (!map) return;
    const c = map.getCenter();
    // As far as the corner of the visible map, so every place on the screen is searched. The server allows 500 km.
    const km = c.distanceTo(map.getBounds().getNorthEast()) / 1000;
    const estimatedKm = Math.min(450, Math.max(2, Math.ceil(km)));
    setMapMoved(false);
    const lat = Number(c.lat.toFixed(5));
    const lng = Number(c.lng.toFixed(5));
    keepZoomAtRef.current = `${lat},${lng},${estimatedKm}`;
    onSearchBounds(lat, lng, estimatedKm);
  };

  if (webglError) {
    return (
      <div className="flex h-full min-h-[480px] flex-col items-center justify-center rounded-2xl border border-slate-200 bg-slate-100 p-8 text-center">
        <MapPin className="h-10 w-10 text-teal-600 mb-3" />
        <p className="text-sm font-bold text-slate-800">Interactive Map Unavailable</p>
        <p className="text-xs text-slate-500 mt-1 max-w-xs">
          Your browser disabled WebGL acceleration. Listings on the left remain fully searchable with GPS radius filtering.
        </p>
      </div>
    );
  }

  return (
    <div className="relative isolate h-full min-h-[500px] w-full overflow-hidden rounded-2xl border border-slate-200 shadow-sm bg-slate-100">
      <div ref={containerRef} className="h-full min-h-[500px] w-full" />

      {/* Top-Center: Search This Area Pill */}
      {mapMoved && (
        <div className="absolute top-36 sm:top-3 left-1/2 -translate-x-1/2 z-20">
          <button
            type="button"
            onClick={handleSearchThisArea}
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-bold text-slate-900 shadow-lg border border-slate-200 hover:bg-teal-50 hover:text-teal-700 transition-all cursor-pointer"
          >
            <Search className="h-3.5 w-3.5 text-teal-600" />
            <span>{isBn ? 'এই এলাকায় খুঁজুন' : 'Search as I move map'}</span>
          </button>
        </div>
      )}

      {/* Top-Right: 3 Map Theme Switcher (Light | Dark | Streets/Teal) */}
      <MapExtras mapRef={mapRef} area={area} onArea={onArea} isBn={isBn} />
      <div className="absolute top-3 right-3 z-20 inline-flex items-center gap-1 rounded-xl border border-slate-200/80 bg-white/95 backdrop-blur p-1 shadow-md">
        <Layers className="h-3.5 w-3.5 text-slate-400 ml-1.5 hidden sm:block" />
        {(
          [
            { id: 'light', labelEn: 'Light', labelBn: 'লাইট' },
            { id: 'dark', labelEn: 'Dark', labelBn: 'ডার্ক' },
            { id: 'teal', labelEn: 'Streets', labelBn: 'স্ট্রিট' },
            { id: 'satellite', labelEn: 'Satellite', labelBn: 'স্যাটেলাইট' },
          ] as const
        ).map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setMapTheme(m.id)}
            className={cn(
              'rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer',
              mapTheme === m.id
                ? 'bg-teal-600 text-white shadow-2xs'
                : 'text-slate-600 hover:bg-slate-100',
            )}
          >
            {isBn ? m.labelBn : m.labelEn}
          </button>
        ))}
      </div>

      {/* Bottom-Left: the whole country */}
      <button
        type="button"
        onClick={() => {
          // Also works when the search is already country-wide and only the map was moved.
          mapRef.current?.fitBounds(BANGLADESH_BOUNDS, { padding: 12, duration: 700 }, { automatic: true });
          setMapMoved(false);
          onShowCountry();
        }}
        className="absolute bottom-6 left-3 z-20 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[11px] font-bold text-teal-700 shadow-md hover:bg-teal-50 transition-colors cursor-pointer"
      >
        {isBn ? 'সারা বাংলাদেশ' : 'All Bangladesh'}
      </button>

      {/* Bottom-Right: GPS Recenter & Zoom Controls */}
      <div className="absolute bottom-6 right-3 z-20 flex flex-col gap-1.5">
        <button
          type="button"
          onClick={onTriggerGps}
          title={isBn ? 'আমার কাছাকাছি খুঁজুন' : 'Center on my GPS location'}
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-teal-700 shadow-md hover:bg-teal-50 transition-colors cursor-pointer"
        >
          <LocateFixed className="h-4 w-4" />
        </button>
        <div className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-md">
          <button
            type="button"
            onClick={() => mapRef.current?.zoomIn()}
            aria-label="Zoom in"
            className="flex h-8 w-9 items-center justify-center text-slate-700 hover:bg-slate-100 border-b border-slate-100 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => mapRef.current?.zoomOut()}
            aria-label="Zoom out"
            className="flex h-8 w-9 items-center justify-center text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <Minus className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Selected Property Mini Preview Card (Bottom Left of Map) */}
      {selectedProperty && (
        <div className="absolute bottom-4 left-3 right-14 sm:right-auto sm:w-80 z-30 rounded-2xl border border-slate-200 bg-white p-3 shadow-2xl">
          <button
            type="button"
            onClick={() => onSelectProperty(null)}
            aria-label="Close preview"
            className="absolute top-2 right-2 flex h-6 w-6 items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
          <div className="flex gap-3">
            <img
              src={resolveMediaUrl(selectedProperty.coverImageUrl) ?? PLACEHOLDER_IMG}
              alt={selectedProperty.title}
              onError={(e) => {
                (e.target as HTMLImageElement).src = PLACEHOLDER_IMG;
              }}
              className="h-20 w-24 rounded-xl object-cover shrink-0 bg-slate-100"
            />
            <div className="min-w-0 flex-1 pr-4">
              <div className="flex items-center gap-1.5 mb-0.5">
                {selectedProperty.isBoosted && (
                  <span className="inline-flex items-center gap-0.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                    <Sparkles className="h-2.5 w-2.5" /> Boost
                  </span>
                )}
                {selectedProperty.isVerified && (
                  <ShieldCheck className="h-3.5 w-3.5 text-teal-600 shrink-0" />
                )}
                <span className="text-[10px] font-bold text-teal-700">{selectedProperty.propertyType}</span>
              </div>
              <h4 className="text-xs font-bold text-slate-900 truncate">{selectedProperty.title}</h4>
              <p className="text-[11px] text-slate-500 truncate">
                {selectedProperty.area}, {selectedProperty.city}
                {selectedProperty.distanceKm != null ? ` · ${selectedProperty.distanceKm} km` : ''}
              </p>
              <div className="mt-2 flex items-center justify-between">
                <span className="text-sm font-black text-teal-700">
                  ৳{selectedProperty.baseRent.toLocaleString()}
                  <span className="text-[10px] font-normal text-slate-400">/mo</span>
                </span>
                <Link
                  to={`/property/${selectedProperty.id}`}
                  className="inline-flex items-center gap-1 rounded-lg bg-teal-600 hover:bg-teal-700 px-2.5 py-1 text-[11px] font-bold text-white"
                >
                  {isBn ? 'দেখুন' : 'Details'} <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
