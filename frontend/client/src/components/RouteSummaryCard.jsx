import { useState, useCallback } from 'react';
import { formatDistance } from '../utils/geo';

/**
 * RouteSummaryCard – compact bottom sheet that appears when a two‑leg taxi
 * trajectory is active.  Glassmorphic, rounded, horizontal scroll‑responsive.
 *
 * Layout (mobile‑first):
 *   Leg 1: Origin → Depot Name – distance & estimated time
 *   Leg 2: Depot Name → Destination Name – distance & estimated time
 *   Total distance & total estimated duration (no fare calculation)
 *   Buttons: "Swap / Pick Another Depot" and "Clear Route"
 */
export default function RouteSummaryCard({
  routeInfo,        // { path: [[lat,lng],...], distanceMeters, minutes, direct }
  leg1,             // { depotName, distanceMeters, minutes }
  leg2,             // { depotName, distanceMeters, minutes }
  onSwapDepot,
  onClearRoute,
}) {
  const totalMeters = (leg1?.distanceMeters ?? 0) + (leg2?.distanceMeters ?? 0);
  const totalMinutes = (leg1?.minutes ?? 0) + (leg2?.minutes ?? 0);
  const totalKm = (totalMeters / 1000).toFixed(1);

  // Helper to format minutes
  const fmt = (m) => `${Math.max(1, Math.round(m))} min`;

  return (
    <div
      className="route-summary-card fixed bottom-0 left-1/2 -translate-x-1/2 z-40 w-full max-w-md backdrop-filter blur-md bg-white/8 border-t border-white/20 rounded-2xl shadow-2xl overflow-hidden transform transition-transform"
      style={{
        // Glassmorphic background
        backdropFilter: 'blur(20px)',
        background: 'rgba(255, 255, 255, 0.7)',
        border: '1px solid rgba(0, 0, 0, 0.1)',
      }}
    >
      {/* Header – collapse button */}
      <div className="flex items-center justify-between p-3 border-b border-white/10">
        <span className="text-sm font-medium text-gray-800">Route</span>
        <button
          type="button"
          className="p-1 rounded-md hover:bg-white/10 transition-colors"
          onClick={onClearRoute}
          aria-label="Clear route"
        >
          ×
        </button>
      </div>

      {/* Leg 1 */}
      {leg1 && (
        <div className="p-3 flex items-start gap-2 border-b border-white/10">
          <div className="w-2 h-2 rounded-full bg-blue-500 shrink-0"></div>
          <div className="flex-1">
            <strong className="text-sm text-gray-600">From where you are</strong>
            <span className="block text-xs text-gray-400">{leg1.depotName}</span>
          </div>
          <div className="text-right">
            <span className="text-xs text-gray-400">{formatDistance(leg1.distanceMeters)}</span>
            <span className="text-xs text-gray-300">·</span>
            <span className="text-xs text-gray-400">{fmt(leg1.minutes)}</span>
          </div>
        </div>
      )}

      {/* Leg 2 */}
      {leg2 && (
        <div className="p-3 flex items-start gap-2 border-b border-white/10">
          <div className="w-2 h-2 rounded-bold-blue shrink-0"></div>
          <div className="flex-1">
            <strong className="text-sm text-gray-600">{leg2.depotName} → Destination</strong>
            <span className="block text-xs text-gray-400">Casaway terminal</span>
          </div>
          <div className="text-right">
            <span className="text-xs text-gray-400">{formatDistance(leg2.distanceMeters)}</span>
            <span className="text-xs text-gray-300">·</span>
            <span className="text-xs text-gray-400">{fmt(leg2.minutes)}</span>
          </div>
        </div>
      )}

      {/* Total summary */}
      {!leg1 || !leg2 || (leg1 && leg2)} && (
        <div className="p-3 border-t border-white/10 flex justify-between items-center">
          <span className="text-sm font-medium text-gray-700">
            Total: {totalKm} km · {fmt(totalMinutes)} min
          </span>
          <span className="text-xs text-gray-500 direct-text">{routeInfo?.direct ? 'direct line' : 'via roads'}</span>
        </div>
      )

      {/* Action buttons */}
      <div className="p-3 border-t border-white/10 flex gap-2">
        <button
          type="button"
          className="flex-1 rounded-md border border-white/20 hover:bg-white/10 transition-colors px-3 py-1.5 text-sm font-medium"
          onClick={onSwapDepot}
        >
          Swap / Pick Another Depot
        </button>
        <button
          type="button"
          className="flex-1 rounded-md border border-white/20 hover:bg-white/10 transition-colors px-3 py-1.5 text-sm font-medium"
          onClick={onClearRoute}
        >
          Clear Route
        </button>
      </div>
    </div>
  );
}