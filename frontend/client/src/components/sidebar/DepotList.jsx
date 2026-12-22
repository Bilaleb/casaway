import { formatDistance, haversineMeters } from '../../utils/geo.js';
import { STRINGS } from '../../data/depots.js';
import DepotCard from './DepotCard.jsx';

/**
 * Scrollable depot list bound to the sidebar filters and search.
 *
 * If `userPosition` is available, distances are recomputed and the list is
 * sorted nearest-first when the `near` filter is active.
 */
export default function DepotList({
  depots,
  selectedId,
  onSelect,
  onDirections,
  userPosition,
  activeFilter = 'all',
  noResultsMessage,
  showDestinations = false,
  destinationsLabel,
  directionsLabel,
  taxiTypes,
}) {
  const list = [...depots];

  if (activeFilter === 'near' && userPosition) {
    list.sort((a, b) => {
      const da = haversineMeters(userPosition, a.coordinates);
      const db = haversineMeters(userPosition, b.coordinates);
      return da - db;
    });
  }

  if (list.length === 0) {
    return (
      <div className="no-results">
        {noResultsMessage ?? STRINGS.en.noResults}
      </div>
    );
  }

  return (
    <div className="station-list" aria-live="polite">
      {list.map((depot) => (
        <DepotCard
          key={depot.id}
          depot={depot}
          selected={depot.id === selectedId}
          userPosition={userPosition}
          onSelect={() => onSelect(depot.id)}
          onDirections={onDirections ? () => onDirections(depot) : undefined}
          showDestinations={showDestinations}
          destinationsLabel={destinationsLabel}
          directionsLabel={directionsLabel}
          taxiTypes={taxiTypes}
        />
      ))}
    </div>
  );
}

/** Nearest-station chip used in the geosearch banner. */
export function NearestChip({ station, userPosition }) {
  const distanceMeters =
    userPosition != null
      ? haversineMeters(userPosition, station.coordinates)
      : station.distanceMeters;

  if (distanceMeters == null) return null;

  return (
    <div className="geosearch-nearest">
      <span>Nearest station:</span>
      <b>{station.name}</b>
      <span className="distance-badge">
        {formatDistance(distanceMeters)} away
      </span>
    </div>
  );
}
