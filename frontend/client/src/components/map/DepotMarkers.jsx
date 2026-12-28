import { useEffect, useMemo, useRef } from 'react';
import { Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import { haversineMeters, escapeHtml } from '../../utils/geo.js';
import { keepPopupClear } from '../../utils/popupPadding.js';
import { localizeTaxiType } from '../../data/depots.js';
import { nearestTransitParts } from '../../data/transit.js';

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

function nearestHtml(nearest, labels) {
  const parts = nearestTransitParts(nearest, labels);
  if (!parts) return '';
  const label = labels.nearestTransit ?? 'Nearest transit';
  return `
    <div class="popup-transit">
      <span class="popup-transit-label">${escapeHtml(label)}</span>
      <span class="transit-pill" style="--line-color:${parts.color}">
        <span class="transit-pill-dot" aria-hidden="true"></span>
        <bdi dir="ltr">${escapeHtml(parts.text)}</bdi>
      </span>
    </div>
  `.trim();
}

/**
 * Depot markers rendered as React-Leaflet `<Marker />` nodes.
 *
 * Every Grand Taxi depot uses the same ocean-blue circular pin. Marker icons
 * are recomputed only when `depots` changes so divIcons stay stable.
 */
export default function DepotMarkers({
  depots,
  selectedId = null,
  popupRequest = null,
  nearestByDepot,
  onSelect,
  onDirections,
  userPosition,
  labels = {},
}) {
  const map = useMap();
  const markerRefs = useRef(new Map());

  // Popup bodies are raw HTML, so the in-app Directions button is handled
  // through delegation on the map container instead of React props.
  useEffect(() => {
    if (!map) return undefined;
    const container = map.getContainer();
    const handleClick = (event) => {
      const button = event.target.closest?.('.popup-dir');
      if (!button || button.classList.contains('popup-station-depot')) return;
      const depot = depots.find((d) => String(d.id) === button.dataset.depotId);
      if (!depot) return;
      map.closePopup();
      onDirections?.(depot);
    };
    container.addEventListener('click', handleClick);
    return () => container.removeEventListener('click', handleClick);
  }, [map, depots, onDirections]);

  // Toggle the selected ring on the existing pin DOM without rebuilding icons.
  useEffect(() => {
    if (!map) return;
    const container = map.getContainer();
    container.querySelectorAll('.taxi-marker').forEach((el) => {
      el.classList.toggle('is-active', String(el.dataset.depotId) === String(selectedId));
    });
  }, [map, selectedId, depots]);

  // Open the popup for a depot requested from a transit station popup.
  useEffect(() => {
    if (!popupRequest || !map) return;
    const marker = markerRefs.current.get(popupRequest.id);
    if (marker) marker.openPopup();
  }, [popupRequest, map, depots]);

  // Accessible names and keyboard focus handling for depot pins.
  useEffect(() => {
    if (!map) return undefined;
    const cleanups = [];
    depots.forEach((depot) => {
      const marker = markerRefs.current.get(depot.id);
      const icon = marker?._icon;
      if (!icon) return;
      icon.setAttribute('aria-label', depot.name);
      icon.setAttribute('title', depot.name);
      icon.setAttribute('aria-haspopup', 'dialog');
      const onKey = (event) => {
        if (event.key !== 'Enter' && event.key !== ' ' && event.key !== 'Spacebar') return;
        marker._openedByKey = true;
      };
      icon.addEventListener('keydown', onKey);
      cleanups.push(() => icon.removeEventListener('keydown', onKey));
      marker.on('popupopen', (event) => {
        icon.setAttribute('aria-expanded', 'true');
        const popupEl = event.popup?.getElement?.();
        if (popupEl) {
          const onEsc = (ev) => {
            if (ev.key === 'Escape') {
              ev.preventDefault();
              marker.closePopup();
            }
          };
          popupEl.addEventListener('keydown', onEsc);
          marker._popupEscEl = popupEl;
          marker._popupEscHandler = onEsc;
        }
        if (!marker._openedByKey) return;
        marker._openedByKey = false;
        const closeBtn = popupEl?.querySelector('.leaflet-popup-close-button');
        closeBtn?.focus();
      });
      marker.on('popupclose', () => {
        icon.setAttribute('aria-expanded', 'false');
        if (marker._popupEscEl && marker._popupEscHandler) {
          marker._popupEscEl.removeEventListener('keydown', marker._popupEscHandler);
          marker._popupEscEl = null;
          marker._popupEscHandler = null;
        }
        if (document.activeElement && (document.activeElement.closest?.('.leaflet-popup') || document.activeElement === document.body)) {
          icon.focus();
        }
      });
    });
    return () => cleanups.forEach((fn) => fn());
  }, [map, depots]);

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
      const size = 30;
      map.set(
        depot.id,
        L.divIcon({
          className: '',
          html: `<span class="taxi-marker" data-depot-id="${depot.id}">${depot.id}</span>`,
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
        const selected = depot.id === selectedId;

        return (
          <Marker
            key={depot.id}
            ref={(marker) => {
              if (marker) markerRefs.current.set(depot.id, marker);
              else markerRefs.current.delete(depot.id);
            }}
            position={positions.get(depot.id) ?? depot.coordinates}
            icon={icons.get(depot.id)}
            title={depot.name}
            zIndexOffset={selected ? 1000 : 0}
            riseOnHover
            eventHandlers={{
              click: () => onSelect?.(depot.id),
            }}
          >
            <Popup
              ref={(popup) => keepPopupClear(popup, map)}
              maxWidth={270}
            >
              <div
                dangerouslySetInnerHTML={{
                  __html: popupHtml(depot, distanceMeters, nearestByDepot?.get(depot.id), labels),
                }}
              />
            </Popup>
          </Marker>
        );
      })}
    </>
  );
}

function popupHtml(depot, distanceMeters, nearest, labels = {}) {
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
    ${nearestHtml(nearest, labels)}
    <p class="popup-destinations"><b>${escapeHtml(text.destinations)}</b><br>${destinations}</p>
    <button type="button" class="popup-dir" data-depot-id="${escapeHtml(depot.id)}">${escapeHtml(labels.directions ?? 'Directions')} <span class="bidi-arrow" aria-hidden="true">→</span></button>
    ${travelHtml(text, distanceMeters)}
  `.trim();
}
