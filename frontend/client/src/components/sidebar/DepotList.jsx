import { haversineMeters } from '../../utils/geo.js';
import { activeStrings } from '../../data/depots.js';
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
  nearestByDepot,
  activeFilter = 'all',
  noResultsMessage,
  showDestinations = false,
  destinationsLabel,
  directionsLabel,
  nearestTransitLabel,
  tramShort,
  buswayShort,
  transferPoint,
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
        {noResultsMessage ?? activeStrings().noResults}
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
          nearestTransit={nearestByDepot?.get(depot.id) ?? null}
          onSelect={() => onSelect(depot.id)}
          onDirections={onDirections ? () => onDirections(depot) : undefined}
          showDestinations={showDestinations}
          destinationsLabel={destinationsLabel}
          directionsLabel={directionsLabel}
          nearestTransitLabel={nearestTransitLabel}
          tramShort={tramShort}
          buswayShort={buswayShort}
          transferPoint={transferPoint}
          taxiTypes={taxiTypes}
        />
      ))}
    </div>
  );
}
