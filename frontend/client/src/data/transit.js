/**
 * Single source of truth for Casaway transit colors and feeder helpers.
 *
 * Tramway, Busway and Casabus lines use these colors on the map polylines,
 * station circles, popups, badges and the legend. Do not add line colors
 * anywhere else.
 */
import { formatDistance, haversineMeters } from '../utils/geo.js';

export const TRANSIT_COLORS = {
  T1: '#dc2626',
  T2: '#7c3aed',
  T3: '#0284c7',
  T4: '#0d9488',
  BW1: '#ea580c',
  BW2: '#d97706',
  CASABUS: '#475569',
};

export const MODE_DEFAULT_COLORS = {
  tramway: TRANSIT_COLORS.T3,
  busway: TRANSIT_COLORS.BW1,
  casabus: TRANSIT_COLORS.CASABUS,
};

/** Line codes shown in the legend for each mode. */
export const LEGEND_CODES = {
  tramway: ['T1', 'T2', 'T3', 'T4'],
  busway: ['BW1', 'BW2'],
  casabus: ['CASABUS'],
};

/** Resolve a line color from the central palette. */
export function transitColor(line, mode) {
  return TRANSIT_COLORS[line] || MODE_DEFAULT_COLORS[mode] || TRANSIT_COLORS.CASABUS;
}

/** Split station codes such as "T1⇆T3" into single line codes. */
export function stationLineCodes(station) {
  const raw = station?.code || station?.line || '';
  return String(raw)
    .split('⇆')
    .map((part) => part.trim())
    .filter(Boolean);
}

/** Localized display name for a station (transfer points have no place name). */
export function stationDisplayName(station, labels = {}) {
  if (!station) return '';
  return station.transfer ? labels.transferPoint ?? 'Transfer point' : station.name;
}

/** Localized line name for a station popup subtitle. */
export function stationLineName(station, labels = {}) {
  const line = station?.line || '';
  if (station?.mode === 'casabus' || line === 'CASABUS') {
    return labels.layerCasabus ?? 'Casabus';
  }
  if (line.startsWith('BW')) return labels.lineBus ? labels.lineBus(line) : `Busway ${line}`;
  return labels.lineTram ? labels.lineTram(line) : `Tramway ${line}`;
}

/** Closest Tramway or Busway station to a [lat, lng] point. */
export function findNearestStation(point, stations) {
  if (!point || !stations?.length) return null;
  let best = null;
  let bestMeters = Infinity;
  stations.forEach((station) => {
    const meters = haversineMeters(point, station.coordinates);
    if (meters < bestMeters) {
      bestMeters = meters;
      best = station;
    }
  });
  return best ? { station: best, meters: bestMeters } : null;
}

/** Shortest planar distance in meters from a point to a [lat, lng] polyline. */
export function distancePointToLineMeters(point, coordinates) {
  if (!point || !coordinates?.length) return Infinity;
  if (coordinates.length === 1) return haversineMeters(point, coordinates[0]);
  const [lat0, lon0] = point;
  const ky = 110540;
  const kx = Math.cos((lat0 * Math.PI) / 180) * 111320;
  let best = Infinity;
  for (let i = 0; i < coordinates.length - 1; i += 1) {
    const a = coordinates[i];
    const b = coordinates[i + 1];
    const ax = (a[1] - lon0) * kx;
    const ay = (a[0] - lat0) * ky;
    const vx = (b[1] - a[1]) * kx;
    const vy = (b[0] - a[0]) * ky;
    const len2 = vx * vx + vy * vy;
    const t = len2 ? Math.max(0, Math.min(1, -(ax * vx + ay * vy) / len2)) : 0;
    const d = Math.hypot(ax + t * vx, ay + t * vy);
    if (d < best) best = d;
  }
  return best;
}

/**
 * Lines that serve a depot: the line of its nearest station plus every line
 * that passes within `radius` meters of the depot.
 */
export function relevantLinesForDepot(point, lines, nearestStation, radius = 800) {
  const relevant = new Set();
  const station = nearestStation?.station;
  if (station) {
    stationLineCodes(station).forEach((code) => relevant.add(code));
    if (station.line) relevant.add(station.line);
  }
  (lines || []).forEach(({ line, coordinates }) => {
    if (distancePointToLineMeters(point, coordinates) <= radius) relevant.add(line);
  });
  return relevant;
}

/** Build the localized "Tram T1 · Lissasfa (~150 m)" badge parts. */
export function nearestTransitParts(nearest, labels = {}) {
  const station = nearest?.station;
  if (!station) return null;
  const color = transitColor(station.line, station.mode);
  const name = stationDisplayName(station, labels);
  const distance = `~${formatDistance(nearest.meters)}`;
  const isCasabus = station.mode === 'casabus' || station.line === 'CASABUS';
  const mode = isCasabus
    ? labels.layerCasabus ?? 'Casabus'
    : station.line?.startsWith('BW')
      ? labels.buswayShort ?? 'Busway'
      : labels.tramShort ?? 'Tram';
  const codes = isCasabus ? '' : stationLineCodes(station).join('/');
  const text = codes
    ? `${mode} ${codes} · ${name} (${distance})`
    : `${mode} · ${name} (${distance})`;
  return { color, mode, codes, name, distance, text };
}
