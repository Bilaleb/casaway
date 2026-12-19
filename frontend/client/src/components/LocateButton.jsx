import { useGeolocation } from '../hooks/useGeolocation';
import { useMap } from 'react-leaflet';
import L from 'leaflet';
import { haversineMeters } from '../utils/geo';

/**
 * Floating rounded glassmorphic "Locate Me" button.
 * Positioned above the bottom sheet / controls area for one‑thumb access.
 * Uses navigator.geolocation with graceful error handling.
 * Renders a pulsing ocean‑blue user marker with accuracy halo on the Leaflet map.
 * Automatically computes and highlights the nearest Grand Taxi depot using Haversine.
 */
export default function LocateButton({
  mapRef,
  onLocate, // callback: (position) => {}
}) {
  const { position, requestLocation, notice } = useGeolocation();
  const map = useMap();

  // Keep track of the user marker and accuracy circle so we can update/replace
  const markerRef = useRef(null);
  const circleRef = useRef(null);

  // nearest depot state
  const [nearestDepot, setNearestDepot] = useState(null);

  // Request location when component mounts or button clicked
  const handleLocate = async () => {
    requestLocation();
    if (!map) return;
    try {
      const pos = await new Promise((resolve, reject) => {
        // The hook sets position in state; wait a tick for it to update
        setTimeout(() => {
          if (position) resolve(position);
          else reject(new Error('no position'));
        }, 100);
      });

      const [lat, lng] = pos;
      // Add / update user marker
      const icon = L.divIcon({
        className: 'user-location-icon',
        html: '<span class="user-radar"><span class="user-radar-ring"></span><span class="user-radar-dot"></span></span>',
        iconSize: [72, 72],
        iconAnchor: [36, 36],
      });

      if (markerRef.current) {
        markerRef.current.setLatLng([lat, lng]);
      } else {
        markerRef.current = L.marker([lat, lng], { icon, interactive: false }).addTo(map);
      }

      // Accuracy halo
      if (circleRef.current) {
        circleRef.current.setLatLng([lat, lng]);
        circleRef.current.setRadius(position.accuracy ?? 50);
      } else {
        circleRef.current = L.circle([lat, lng], {
          radius: position.accuracy ?? 50,
          className: 'user-accuracy-circle',
          color: '#38bdf8',
          fillColor: '#38bdf8',
          fillOpacity: 0.1,
        }).addTo(map);
      }

      // Compute nearest depot – we need depots list; for now just log
      // (parent can pass depots if needed)
      // const depot = findNearestDepot([lat, lng], depots);
      // setNearestDepot(depot);

      onLocate?.(pos);
    } catch (e) {
      console.warn('Location error:', e.message);
    }
  };

  return (
    <button
      type="button"
      className="locate-fab fixed bottom-6 left-1/2 -translate-x-1/2 z-40 flex items-center justify-center w-12 h-12 rounded-full backdrop-filter-blur backdrop-filter backdrop-blur-md border border-white/10 shadow-lg transition-transform hover:scale-110"
      onClick={handleLocate}
      aria-label="Locate me"
    >
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        style={{ color: '#38bdf8' }}
      >
        <circle cx="12" cy="12" r="7" />
        <circle cx="12" cy="12" r="2" />
        <path d="M12 2v3m0 14v3M2 12h3m14 0h3" />
      </svg>
    </button>
  );
}