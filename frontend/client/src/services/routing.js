/**
 * Open Source Routing Machine (OSRM) routing service.
 * Free, no API key required. Queries https://router.project-osrm.org.
 *
 * Exported functions return promises that resolve to { path: [[lat,lng],...],
 * distanceMeters, minutes } or null on failure.
 */

export async function fetchRoute(fromLatLng, toLatLng, profile = 'driving') {
  const [fromLat, fromLng] = fromLatLng;
  const [toLat, toLng] = toLatLng;
  const url = `https://router.project-osrm.org/route/v1/${profile}/${fromLng},${fromLat};${toLng},${toLat}?overview=full&geometries=geojson`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);

  try {
    const resp = await fetch(url, { signal: controller.signal });
    if (!resp.ok) throw new Error('OSRM error ' + resp.status);
    const data = await resp.json();
    const route = data?.routes?.[0];
    if (!route?.geometry?.coordinates?.length) return null;

    // Convert GeoJSON polyline (lon, lat) to [lat, lng] arrays
    const coordinates = route.geometry.coordinates.map(([lon, lat]) => [lat, lon]);

    return {
      path: coordinates,
      distanceMeters: route.distance,
      minutes: Math.max(1, Math.round(route.duration / 60)),
    };
  } catch (e) {
    console.warn('OSRM route fetch failed:', e.message);
    return null;
  } finally {
    clearTimeout(timer);
    controller.abort();
  }
}

/**
 * Fallback: straight-line (geodesic) estimate between two points,
 * useful when offline or OSRM fails.
 */
export function fallbackGeodesic(fromLatLng, toLatLng) {
  const [lat1, lng1] = fromLatLng;
  const [lat2, lng2] = toLatLng;
  const meters = haversineMeters(fromLatLng, toLatLng);
  const minutes = Math.max(1, Math.round((meters / 1000 / 24) * 60));
  return {
    path: [fromLatLng, toLatLng],
    distanceMeters: meters,
    minutes,
    direct: true,
  };
}

/** Pure Haversine helper (shared with geo.js) */
function haversineMeters([lat1, lon1], [lat2, lon2]) {
  const R = 6371000;
  const toRad = (v) => (v * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export { haversineMeters };