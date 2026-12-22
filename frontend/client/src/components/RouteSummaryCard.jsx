import { formatDistance } from '../utils/geo';

/**
 * RouteSummaryCard – compact bottom sheet that appears when a two-leg taxi
 * trajectory is active. Shows both legs, totals, and action buttons.
 * No fare calculation is shown.
 */
export default function RouteSummaryCard({
  routeInfo,
  leg1,
  leg2,
  onSwapDepot,
  onClearRoute,
}) {
  const totalMeters = (leg1?.distanceMeters ?? 0) + (leg2?.distanceMeters ?? 0);
  const totalMinutes = (leg1?.minutes ?? 0) + (leg2?.minutes ?? 0);
  const totalKm = (totalMeters / 1000).toFixed(1);

  const fmt = (m) => `${Math.max(1, Math.round(m))} min`;
  // When the nearest depot is the chosen destination, leg 2 has no distance.
  const atDepot = !!leg2 && (leg2.distanceMeters ?? 0) < 1;
  const atLeg1Depot = !!leg1 && (leg1.distanceMeters ?? 0) < 1;

  return (
    <div
      className="route-summary-card fixed bottom-0 left-1/2 -translate-x-1/2 z-40 w-full max-w-md backdrop-blur-md border-t border-white/20 rounded-2xl shadow-2xl overflow-hidden"
      style={{
        backdropFilter: 'blur(20px)',
        background: 'rgba(255, 255, 255, 0.85)',
        border: '1px solid rgba(0, 0, 0, 0.1)',
      }}
    >
      <div className="flex items-center justify-between p-3 border-b border-black/10">
        <span className="text-sm font-medium text-gray-800">Route</span>
        <button
          type="button"
          className="p-1 rounded-md hover:bg-black/5 text-gray-600"
          onClick={onClearRoute}
          aria-label="Clear route"
        >
          ×
        </button>
      </div>

      {leg1 && (
        <div className="p-3 flex items-start gap-2 border-b border-black/10">
          <div className="w-2 h-2 mt-1.5 rounded-full bg-blue-500 shrink-0" />
          <div className="flex-1">
            <strong className="text-sm text-gray-700">
              Leg 1 · From where you are
            </strong>
            <span className="block text-xs text-gray-500">
              to {leg1.depotName}
            </span>
          </div>
          <div className="text-right text-xs text-gray-600 whitespace-nowrap">
            {atLeg1Depot ? 'You are here' : `${formatDistance(leg1.distanceMeters)} · ${fmt(leg1.minutes)}`}
          </div>
        </div>
      )}

      {leg2 && !atDepot && (
        <div className="p-3 flex items-start gap-2 border-b border-black/10">
          <div className="w-2 h-2 mt-1.5 rounded-full bg-blue-700 shrink-0" />
          <div className="flex-1">
            <strong className="text-sm text-gray-700">
              Leg 2 · {leg2.depotName} → Destination
            </strong>
            <span className="block text-xs text-gray-500">
              {leg2.destinationName || 'Selected destination'}
            </span>
          </div>
          <div className="text-right text-xs text-gray-600 whitespace-nowrap">
            {formatDistance(leg2.distanceMeters)} · {fmt(leg2.minutes)}
          </div>
        </div>
      )}

      {atDepot && (
        <div className="p-3 flex items-start gap-2 border-b border-black/10">
          <div className="w-2 h-2 mt-1.5 rounded-full bg-blue-700 shrink-0" />
          <div className="flex-1">
            <strong className="text-sm text-gray-700">
              Already at the depot
            </strong>
            <span className="block text-xs text-gray-500">
              {leg2.destinationName || leg2.depotName} is your nearest depot. No second leg needed.
            </span>
          </div>
        </div>
      )}

      <div className="p-3 flex justify-between items-center">
        <span className="text-sm font-medium text-gray-700">
          {atDepot ? 'You are at this depot' : `Total: ${totalKm} km · ${fmt(totalMinutes)}`}
        </span>
        <span className="text-xs text-gray-500">
          {routeInfo?.direct ? 'direct line' : 'via roads'}
        </span>
      </div>

      <div className="p-3 border-t border-black/10 flex gap-2">
        <button
          type="button"
          className="flex-1 rounded-md border border-black/10 hover:bg-black/5 px-3 py-1.5 text-sm font-medium text-gray-700"
          onClick={onSwapDepot}
        >
          Swap / Pick Another Depot
        </button>
        <button
          type="button"
          className="flex-1 rounded-md border border-black/10 hover:bg-black/5 px-3 py-1.5 text-sm font-medium text-gray-700"
          onClick={onClearRoute}
        >
          Clear Route
        </button>
      </div>
    </div>
  );
}
