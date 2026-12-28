import L from 'leaflet';

const POPUP_SIDE_PADDING = 16;
const POPUP_OVERLAY_GAP = 10;
// The map credit only counts as a bottom overlay when it sits near the
// bottom of the map; lifted (phone widths) it must not pad the popup.
const ATTRIBUTION_BOTTOM_THRESHOLD = 100;
const TOP_OVERLAYS = '.map-actions, .transit-bar, .route-card';
const BOTTOM_OVERLAYS = '.map-chip, .leaflet-control-attribution, .route-summary-card';

// The action buttons and the map chip sit outside `.map-wrap`, so search
// from the outer layout, not the map wrap.
function overlayRoot(container) {
  return container.closest('.main-layout') ?? container.parentElement;
}

/**
 * Leaflet pans the map so a new popup fits inside the padded view. Measure the
 * overlays that float over the map (action buttons, pill bar and legend, route
 * card, map chip, map credit, route summary) and return paddings that keep a popup clear of
 * them at any screen width.
 *
 * `minRoom` is the vertical room the popup needs. On shorter maps the top
 * padding is reduced so the popup overlaps the top overlays (it draws above
 * them) instead of being clipped.
 */
export function mapPopupPadding(map, minRoom = 0) {
  const container = map.getContainer();
  const mapRect = container.getBoundingClientRect();
  const root = overlayRoot(container);
  const topLeft = L.point(POPUP_SIDE_PADDING, POPUP_SIDE_PADDING);
  const bottomRight = L.point(POPUP_SIDE_PADDING, POPUP_SIDE_PADDING);
  if (!root) return { topLeft, bottomRight };
  root.querySelectorAll(`${TOP_OVERLAYS}, ${BOTTOM_OVERLAYS}`).forEach((el) => {
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const isTop = el.matches(TOP_OVERLAYS);
    // The map credit counts only when it sits near the bottom of the map;
    // lifted (phone widths) it must not pad the popup.
    if (el.classList.contains('leaflet-control-attribution') && rect.top < mapRect.bottom - ATTRIBUTION_BOTTOM_THRESHOLD) {
      return;
    }
    if (isTop) {
      topLeft.y = Math.max(
        topLeft.y,
        Math.ceil(rect.bottom - mapRect.top) + POPUP_OVERLAY_GAP,
      );
    } else {
      bottomRight.y = Math.max(
        bottomRight.y,
        Math.ceil(mapRect.bottom - rect.top) + POPUP_OVERLAY_GAP,
      );
    }
  });
  const maxTop = mapRect.height - bottomRight.y - minRoom;
  if (topLeft.y > maxTop) topLeft.y = Math.max(POPUP_SIDE_PADDING, Math.floor(maxTop));
  return { topLeft, bottomRight };
}

/**
 * Refresh a popup's auto-pan paddings every time Leaflet pans it into view.
 * Leaflet fires no public event before the pan, so wrap `_adjustPan` and
 * measure the popup's own height there. This covers every open path: a pin
 * or station click, and a popup opened from code. A ResizeObserver re-checks
 * the padding when an overlay grows while the popup is open, for example the
 * transit legend that appears when selecting a depot pin.
 */
export function keepPopupClear(popup, map) {
  if (!popup || popup._clearWithMapPadding) return popup;
  popup._clearWithMapPadding = true;
  const adjustPan = popup._adjustPan;
  popup._adjustPan = function adjustPanClearOfOverlays() {
    const container = this._container;
    const marginBottom = container
      ? parseFloat(getComputedStyle(container).marginBottom) || 0
      : 0;
    const room = container ? container.offsetHeight + marginBottom : 0;
    const { topLeft, bottomRight } = mapPopupPadding(map, room);
    this.options.autoPanPaddingTopLeft = topLeft;
    this.options.autoPanPaddingBottomRight = bottomRight;
    return adjustPan.call(this);
  };
  if (typeof ResizeObserver !== 'undefined') {
    let observer = null;
    popup.on('add', () => {
      observer?.disconnect();
      const root = overlayRoot(map.getContainer());
      if (!root) return;
      observer = new ResizeObserver(() => {
        if (popup._map && popup._container) popup._adjustPan();
      });
      root
        .querySelectorAll(`${TOP_OVERLAYS}, ${BOTTOM_OVERLAYS}`)
        .forEach((el) => observer.observe(el));
    });
    popup.on('remove', () => {
      observer?.disconnect();
      observer = null;
    });
  }
  return popup;
}
