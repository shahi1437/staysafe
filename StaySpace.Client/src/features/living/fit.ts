import type { CommutePlace } from '../../types/community.types';
import type { PropertySearchResult } from '../../types/property.types';

const WORK_DAYS = 22;
/** Roads are longer than the straight line between two points. */
const ROAD_FACTOR = 1.3;

export function distanceKm(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((bLat - aLat) * rad) / 2) ** 2 + Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(((bLng - aLng) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

export interface AreaFit {
  area: string;
  homes: number;
  rent: number;
  travel: number;
  total: number;
  km: number;
}

const middle = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const half = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
};

/** Rent plus a month of travel to every place the household goes to, cheapest area first. */
export function rankAreas(homes: PropertySearchResult[], places: CommutePlace[], farePerKm: number): AreaFit[] {
  const groups = new Map<string, { area: string; rent: number[]; travel: number[]; km: number[] }>();
  for (const home of homes) {
    if (home.latitude == null || home.longitude == null) continue;
    const km = places.map((p) => distanceKm(home.latitude!, home.longitude!, p.latitude, p.longitude) * ROAD_FACTOR);
    const key = home.area.trim().toLowerCase();
    const group = groups.get(key) ?? { area: home.area.trim(), rent: [], travel: [], km: [] };
    group.rent.push(home.baseRent);
    group.travel.push(km.reduce((sum, k) => sum + k * 2 * WORK_DAYS * farePerKm, 0));
    group.km.push(km[0] ?? 0);
    groups.set(key, group);
  }
  return [...groups.values()]
    .map((g) => {
      const rent = middle(g.rent);
      const travel = middle(g.travel);
      return { area: g.area, homes: g.rent.length, rent, travel, total: rent + travel, km: middle(g.km) };
    })
    .sort((a, b) => a.total - b.total);
}
