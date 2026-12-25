/**
 * Loads the static transit GeoJSON files once and normalizes them.
 *
 * Coordinates in the source files are GeoJSON [lng, lat]; every layer and
 * helper in the app expects Leaflet [lat, lng].
 */
import { transitColor } from '../data/transit.js';

const LAYER_URLS = {
  tramway: '/data/transit/tramway.geojson',
  busway: '/data/transit/busway.geojson',
  casabus: '/data/transit/casabus.geojson',
};

const MODE_KEYS = ['tramway', 'busway', 'casabus'];

let cachePromise = null;

async function fetchMode(key) {
  try {
    const resp = await fetch(LAYER_URLS[key]);
    if (!resp.ok) return null;
    return await resp.json();
  } catch (error) {
    console.warn(`Could not load ${key} layer:`, error.message);
    return null;
  }
}

async function fetchAll() {
  const results = await Promise.all(MODE_KEYS.map((key) => fetchMode(key)));
  const modes = {};
  const lines = [];
  const stations = [];

  MODE_KEYS.forEach((key, index) => {
    const data = results[index];
    const modeLines = [];
    const modeStations = [];

    (data?.features || []).forEach((feature) => {
      const props = feature.properties || {};
      const geom = feature.geometry || {};

      if (geom.type === 'LineString' || geom.type === 'MultiLineString') {
        const parts = geom.type === 'LineString' ? [geom.coordinates] : geom.coordinates;
        const line = props.line || (key === 'casabus' ? 'CASABUS' : '');
        parts.forEach((raw) => {
          const coordinates = raw.map(([lng, lat]) => [lat, lng]);
          const entry = { mode: key, line, coordinates };
          modeLines.push(entry);
          lines.push(entry);
        });
      } else if (geom.type === 'Point') {
        const [lng, lat] = geom.coordinates;
        const line = props.line || (key === 'casabus' ? 'CASABUS' : '');
        const station = {
          mode: key,
          line,
          code: props.code || line,
          name: props.name || '',
          transfer: !!props.transfer,
          coordinates: [lat, lng],
          color: transitColor(line, key),
        };
        modeStations.push(station);
        stations.push(station);
      }
    });

    modes[key] = { lines: modeLines, stations: modeStations };
  });

  return { modes, lines, stations };
}

/** Shared promise so map layers and the sidebar read the same data. */
export function loadTransitData() {
  if (!cachePromise) cachePromise = fetchAll();
  return cachePromise;
}
