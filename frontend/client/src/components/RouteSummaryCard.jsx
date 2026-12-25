import { formatDistance } from '../utils/geo';
import { activeStrings } from '../data/depots.js';
import { stationDisplayName, stationLineCodes, transitColor } from '../data/transit.js';

/**
 * RouteSummaryCard – compact bottom sheet that appears when a two-leg taxi
 * trajectory is active, or when a feeder route runs from a transit station
 * to its nearest depot. Shows legs, totals, and action buttons.
 * All copy comes from the active locale.
 */
export default function RouteSummaryCard({
  routeInfo,
  leg1,
  leg2,
  onSwapDepot,
  onClearRoute,
  labels = {},
}) {
  const t = { ...activeStrings(), ...labels };
  const totalMeters = (leg1?.distanceMeters ?? 0) + (leg2?.distanceMeters ?? 0);
  const totalMinutes = (leg1?.minutes ?? 0) + (leg2?.minutes ?? 0);
  const totalKm = (totalMeters / 1000).toFixed(1);

  const fmt = (m) => t.minutes(Math.max(1, Math.round(m)));
  // A feeder route starts at the transit station stored on leg 1.
  const feeder = !!leg1?.station;
  // When the nearest depot is the chosen destination, leg 2 has no distance.
  const atDepot = !feeder && !!leg2 && (leg2.distanceMeters ?? 0) < 1;
  const atLeg1Depot = !feeder && !!leg1 && (leg1.distanceMeters ?? 0) < 1;

  return (
    <div
      className="route-summary-card absolute bottom-0 left-1/2 -translate-x-1/2 z-[1000] w-full max-w-md backdrop-blur-md border-t border-white/20 rounded-2xl shadow-2xl overflow-hidden"
      style={{
        backdropFilter: 'blur(20px)',
        background: 'rgba(255, 255, 255, 0.85)',
        border: '1px solid rgba(0, 0, 0, 0.1)',
      }}
    >
      <div className="flex items-center justify-between p-3 border-b border-black/10">
        <span className="text-sm font-medium text-gray-800">
          {feeder ? t.shortWalkToDepot : t.routeTitle}
        </span>
        <button
          type="button"
          className="p-1 rounded-md hover:bg-black/5 text-gray-600"
          onClick={onClearRoute}
          aria-label={t.routeClear}
        >
          ×
        </button>
      </div>

      {feeder && (
        <div className="p-1.5 flex items-start gap-1.5 border-b border-black/10">
          <span
            className="w-2 h-2 mt-1.5 rounded-full shrink-0"
            style={{ background: leg1.stationColor || transitColor(leg1.station.line, leg1.station.mode) }}
          />
          <div className="flex-1 min-w-0">
            <strong className="text-[13px] leading-tight text-gray-700">
              <span className="inline-flex items-center gap-1 me-1 align-middle">
                <bdi dir="ltr" className="text-[10px] font-bold">
                  {stationLineCodes(leg1.station).join('/')}
                </bdi>
              </span>
              {stationDisplayName(leg1.station, t)}{' '}
              <span className="bidi-arrow" aria-hidden="true">
                →
              </span>{' '}
              {leg1.depotName}
            </strong>
            <span className="block text-[11px] leading-snug text-gray-500">
              {t.shortWalkToDepot}
            </span>
          </div>
          <div className="text-end text-[11px] text-gray-600 whitespace-nowrap">
            <bdi dir="ltr">
              {formatDistance(leg1.distanceMeters)} · {fmt(leg1.minutes)}
            </bdi>
          </div>
        </div>
      )}

      {!feeder && leg1 && (
        <div className="p-1.5 flex items-start gap-1.5 border-b border-black/10">
          <div className="w-2 h-2 mt-1.5 rounded-full bg-blue-500 shrink-0" />
          <div className="flex-1 min-w-0">
            <strong className="text-[13px] leading-tight text-gray-700">
              {t.routeLeg1} · {t.routeLeg1From}
            </strong>
            <span className="block text-[11px] leading-snug text-gray-500">
              {t.routeLeg1To(leg1.depotName)}
            </span>
          </div>
          <div className="text-end text-[11px] text-gray-600 whitespace-nowrap">
            {atLeg1Depot ? (
              t.routeYouAreHere
            ) : (
              <bdi dir="ltr">
                {formatDistance(leg1.distanceMeters)} · {fmt(leg1.minutes)}
              </bdi>
            )}
          </div>
        </div>
      )}

      {!feeder && leg2 && !atDepot && (
        <div className="p-1.5 flex items-start gap-1.5 border-b border-black/10">
          <div className="w-2 h-2 mt-1.5 rounded-full bg-blue-700 shrink-0" />
          <div className="flex-1 min-w-0">
            <strong className="text-[13px] leading-tight text-gray-700">
              {t.routeLeg2} · {leg2.depotName}{' '}
              <span className="bidi-arrow" aria-hidden="true">
                →
              </span>{' '}
              {t.routeDestination}
            </strong>
            <span className="block text-[11px] leading-snug text-gray-500">
              {leg2.destinationName || t.routeSelectedDestination}
            </span>
          </div>
          <div className="text-end text-[11px] text-gray-600 whitespace-nowrap">
            <bdi dir="ltr">
              {formatDistance(leg2.distanceMeters)} · {fmt(leg2.minutes)}
            </bdi>
          </div>
        </div>
      )}

      {!feeder && atDepot && (
        <div className="p-1.5 flex items-start gap-1.5 border-b border-black/10">
          <div className="w-2 h-2 mt-1.5 rounded-full bg-blue-700 shrink-0" />
          <div className="flex-1 min-w-0">
            <strong className="text-[13px] leading-tight text-gray-700">
              {t.routeAlreadyAtDepot}
            </strong>
            <span className="block text-[11px] leading-snug text-gray-500">
              {t.routeNoSecondLeg(leg2.destinationName || leg2.depotName)}
            </span>
          </div>
        </div>
      )}

      <div className="p-1.5 flex justify-between items-center gap-2">
        <span className="text-[13px] font-medium text-gray-700 text-start">
          {atDepot
            ? t.routeAtThisDepot
            : t.routeTotal(totalKm, fmt(totalMinutes))}
        </span>
        <span className="text-xs text-gray-500 shrink-0">
          {routeInfo?.direct ? t.routeDirect : t.routeViaRoads}
        </span>
      </div>

      <div className="p-1.5 border-t border-black/10 flex gap-2">
        <button
          type="button"
          className="flex-1 rounded-md border border-black/10 hover:bg-black/5 px-2 py-1 text-xs leading-tight font-medium text-gray-700"
          onClick={onSwapDepot}
        >
          {t.routeSwapDepot}
        </button>
        <button
          type="button"
          className="flex-1 rounded-md border border-black/10 hover:bg-black/5 px-2 py-1 text-xs leading-tight font-medium text-gray-700"
          onClick={onClearRoute}
        >
          {t.routeClearRoute}
        </button>
      </div>
    </div>
  );
}
