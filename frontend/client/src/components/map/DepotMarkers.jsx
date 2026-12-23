import { useEffect, useMemo } from 'react';
import { Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import { haversineMeters, escapeHtml } from '../../utils/geo.js';
import { localizeTaxiType } from '../../data/depots.js';

// Average city speeds used for the per-depot travel estimates.
const WALK_KMH = 4.8;
const DRIVE_KMH = 24;

function travelHtml(text, distanceMeters) {
  if (distanceMeters == null) {
    return `
  <div class="travel-options">
    <b>${escapeHtml(text.travel)}</b>
    <p class="travel-hint">${escapeHtml(text.travelNeedLocation)}</p>
  </div>
`.trim();
  }
  const km = distanceMeters / 1000;
  const walkMinutes = Math.max(1, Math.round((km / WALK_KMH) * 60));
  const driveMinutes = Math.max(1, Math.round((km / DRIVE_KMH) * 60));
  return `
  <div class="travel-options">
    <b>${escapeHtml(text.travel)}</b>
    <div class="travel-item"><span class="travel-icon">🚶</span> ${escapeHtml(text.walk)}: <bdi>${escapeHtml(text.minutes(walkMinutes))}</bdi></div>
    <div class="travel-item"><span class="travel-icon">🚗</span> ${escapeHtml(text.taxi)}: <bdi>${escapeHtml(text.minutes(driveMinutes))}</bdi></div>
    <div class="travel-item"><span class="travel-icon">🚌</span> ${escapeHtml(text.transit)}: ${escapeHtml(text.transitNote)}</div>
  </div>
`.trim();
}

function markerKind(taxiType = '') {
  if (taxiType.includes('&')) return 'mixed';
  if (/petit/i.test(taxiType) && !/grand/i.test(taxiType)) return 'petit';
  return 'grand';
}

/**
 * Depot markers rendered as React-Leaflet `<Marker />` nodes.
 *
 * Marker icons are recomputed only when `depots` changes so we do not
 * recreate divIcons on every parent render and cause marker flicker.
 */
export default function DepotMarkers({ depots, onSelect, onDirections, userPosition, labels = {} }) {
  const map = useMap();

  // Popup bodies are raw HTML, so the in-app Directions button is handled
  // through delegation on the map container instead of React props.
  useEffect(() => {
    if (!map) return undefined;
    const container = map.getContainer();
    const handleClick = (event) => {
      const button = event.target.closest?.('.popup-dir');
      if (!button) return;
      const depot = depots.find((d) => String(d.id) === button.dataset.depotId);
      if (!depot) return;
      map.closePopup();
      onDirections?.(depot);
    };
    container.addEventListener('click', handleClick);
    return () => container.removeEventListener('click', handleClick);
  }, [map, depots, onDirections]);

  // Co-located depots (same rounded coordinate) would stack on top of each
  // other. Spread each such group on a tiny ring so every marker stays
  // clickable; unique depots keep their exact coordinate.
  const positions = useMemo(() => {
    const groups = new Map();
    depots.forEach((depot) => {
      const key = `${depot.coordinates[0].toFixed(5)},${depot.coordinates[1].toFixed(5)}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(depot);
    });
    const result = new Map();
    const RADIUS_DEG = 0.0007; // ~75 m visual offset
    groups.forEach((group) => {
      if (group.length === 1) {
        result.set(group[0].id, group[0].coordinates);
        return;
      }
      const lngScale = Math.max(Math.cos((group[0].coordinates[0] * Math.PI) / 180), 0.2);
      group.forEach((depot, index) => {
        const angle = (2 * Math.PI * index) / group.length - Math.PI / 2;
        result.set(depot.id, [
          depot.coordinates[0] + RADIUS_DEG * Math.cos(angle),
          depot.coordinates[1] + (RADIUS_DEG / lngScale) * Math.sin(angle),
        ]);
      });
    });
    return result;
  }, [depots]);

  const icons = useMemo(() => {
    const map = new Map();
    depots.forEach((depot) => {
      const kind = markerKind(depot.taxiType || '');
      const size = 30;
      map.set(
        depot.id,
        L.divIcon({
          className: '',
          html: `<span class="taxi-marker taxi-marker--${kind}">${depot.id}</span>`,
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2],
          popupAnchor: [0, -size / 2 - 2],
        }),
      );
    });
    return map;
  }, [depots]);

  return (
    <>
      {depots.map((depot) => {
        const distanceMeters =
          userPosition != null
            ? haversineMeters(userPosition, depot.coordinates)
            : null;

        return (
          <Marker
            key={depot.id}
            position={positions.get(depot.id) ?? depot.coordinates}
            icon={icons.get(depot.id)}
            riseOnHover
            eventHandlers={{
              click: () => onSelect?.(depot.id),
            }}
          >
            <Popup maxWidth={270} autoPanPadding={[60, 60]}>
              <div
                dangerouslySetInnerHTML={{
                  __html: popupHtml(depot, distanceMeters, labels),
                }}
              />
            </Popup>
          </Marker>
        );
      })}
    </>
  );
}

function popupHtml(depot, distanceMeters, labels = {}) {
  const text = {
    destinations: labels.destinationsLabel ?? labels.destinations ?? 'Destinations',
    travel: labels.travelOptions ?? labels.travel ?? 'Getting there',
    walk: labels.travelWalking ?? labels.walk ?? 'Walk',
    taxi: labels.travelDriving ?? labels.taxi ?? 'Taxi',
    transit: labels.travelTransit ?? labels.transit ?? 'Bus/tram',
    transitNote:
      labels.travelTransitNote ?? labels.transitNote ?? 'available nearby',
    travelNeedLocation:
      labels.travelNeedLocation ?? 'Allow location to see travel times.',
    minutes: labels.minutes ?? ((n) => `${n} ${n === 1 ? 'min' : 'mins'}`),
  };
  const destinations = (depot.destinations || []).map(escapeHtml).join(' · ');
  const distanceHtml =
    distanceMeters != null && labels.kmFromYou
      ? `<p class="popup-meta"><bdi>${escapeHtml(labels.kmFromYou((distanceMeters / 1000).toFixed(1)))}</bdi></p>`
      : '';
  return `
    <h3 class="popup-title">${escapeHtml(depot.name)}</h3>
    <p class="popup-meta">${escapeHtml(depot.district)} · ${escapeHtml(localizeTaxiType(labels, depot.taxiType))}</p>
    ${distanceHtml}
    <p class="popup-destinations"><b>${escapeHtml(text.destinations)}</b><br>${destinations}</p>
    <button type="button" class="popup-dir" data-depot-id="${escapeHtml(depot.id)}">${escapeHtml(labels.directions ?? 'Directions')} <span class="bidi-arrow" aria-hidden="true">→</span></button>
    ${travelHtml(text, distanceMeters)}
  `.trim();
}