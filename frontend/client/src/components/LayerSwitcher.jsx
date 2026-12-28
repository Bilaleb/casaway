import { useCallback, useEffect, useRef, useState } from 'react';
import { useMap } from 'react-leaflet';
import L from 'leaflet';
import { activeStrings } from '../data/depots.js';
import { escapeHtml } from '../utils/geo.js';
import { keepPopupClear, mapPopupPadding } from '../utils/popupPadding.js';
import {
  LEGEND_CODES,
  TRANSIT_COLORS,
  relevantLinesForDepot,
  stationDisplayName,
  stationLineCodes,
  stationLineName,
  transitColor,
} from '../data/transit.js';
import { loadTransitData } from '../services/transitData.js';

/**
 * LayerSwitcher – transit pill bar, line legend and focus controller.
 *
 * Owns the Tramway, Busway and Casabus map layers:
 * - every line has a white casing under the colored stroke,
 * - stations are uniform hollow circles in the parent line color,
 * - selecting a depot dims unrelated lines and draws a dotted connector
 *   from the nearest station to the depot,
 * - station popups offer "Go to Nearest Depot".
 */
const MODES = ['tramway', 'busway', 'casabus'];

const STATION_RADIUS = 4;
const STATION_HOVER_RADIUS = 6;
// Station circles render as SVG in their own pane above the depot pins
// (marker pane, z-index 600) and below tooltips (tooltip pane, z-index 650),
// so a pin never hides or blocks a station, and tooltips stay on top.
const STATION_PANE = 'transitStations';
const STATION_PANE_Z_INDEX = 640;
const CASING_STYLE = { color: '#ffffff', weight: 6, opacity: 0.85, lineCap: 'round', lineJoin: 'round' };
const LINE_STYLE = { weight: 3.5, opacity: 0.95, lineCap: 'round', lineJoin: 'round' };
const DIM_LINE_OPACITY = 0.15;

function stationAriaLabel(station, t) {
  return `${stationDisplayName(station, t)} — ${stationLineName(station, t)}`;
}

/**
 * Make a station SVG circle keyboard focusable like a depot pin. Enter and
 * Space open its popup; Leaflet's own keypress handler covers Enter only, so
 * handle both keys here. The SVG path is re-created each time a mode is
 * switched on again, so run this after the layer is added to the map.
 */
function makeStationFocusable(layer, station, labelsRef) {
  const path = layer.getElement();
  if (!path || path.dataset.stationKey === 'on') return;
  path.dataset.stationKey = 'on';
  // Disable Leaflet's built-in keypress handler so Enter/Space is handled
  // here with toggle behaviour instead of only opening the popup.
  layer.off('keypress');
  path.setAttribute('tabindex', '0');
  path.setAttribute('role', 'button');
  path.setAttribute('aria-haspopup', 'dialog');
  path.setAttribute('aria-expanded', 'false');
  path.setAttribute(
    'aria-label',
    stationAriaLabel(station, { ...activeStrings(), ...labelsRef.current }),
  );
  // Off-screen SVG circles collapse to an empty path. Pan the focused station
  // into the padded view so keyboard users see its focus ring, like depot pins.
  path.addEventListener('focus', () => {
    const map = layer._map;
    if (!map) return;
    const { topLeft, bottomRight } = mapPopupPadding(map, 0);
    map.panInside(layer.getLatLng(), {
      paddingTopLeft: topLeft,
      paddingBottomRight: bottomRight,
      animate: false,
    });
  });
  path.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ' && event.key !== 'Spacebar') return;
    event.preventDefault();
    event.stopPropagation();
    layer._openedByKey = true;
    if (layer.isPopupOpen()) {
      layer.closePopup();
    } else {
      layer.openPopup();
    }
  });
  // Move focus into the popup when it opens from the keyboard, and return
  // focus to the station circle when it closes.
  layer.on('popupopen', (event) => {
    path.setAttribute('aria-expanded', 'true');
    const popupEl = event.popup?.getElement?.();
    if (popupEl) {
      const onEsc = (ev) => {
        if (ev.key === 'Escape') {
          ev.preventDefault();
          layer.closePopup();
        }
      };
      popupEl.addEventListener('keydown', onEsc);
      layer._popupEscEl = popupEl;
      layer._popupEscHandler = onEsc;
    }
    if (!layer._openedByKey) return;
    layer._openedByKey = false;
    const closeBtn = popupEl?.querySelector('.leaflet-popup-close-button');
    closeBtn?.focus();
  });
  layer.on('popupclose', () => {
    path.setAttribute('aria-expanded', 'false');
    if (layer._popupEscEl && layer._popupEscHandler) {
      layer._popupEscEl.removeEventListener('keydown', layer._popupEscHandler);
      layer._popupEscEl = null;
      layer._popupEscHandler = null;
    }
    if (document.activeElement && (document.activeElement.closest?.('.leaflet-popup') || document.activeElement === document.body)) {
      path.focus();
    }
  });
}

function stationPopupHtml(station, t) {
  const color = transitColor(station.line, station.mode);
  const name = stationDisplayName(station, t);
  const lineName = stationLineName(station, t);
  const code = station.code || station.line || '';
  return `
    <div class="station-popup">
      <div class="station-popup-head">
        <span class="transit-code-badge" style="--line-color:${color}"><bdi dir="ltr">${escapeHtml(code)}</bdi></span>
        <strong class="station-popup-name">${escapeHtml(name)}</strong>
      </div>
      <p class="station-popup-line"><span class="transit-pill-dot" style="--line-color:${color}" aria-hidden="true"></span>${escapeHtml(lineName)}</p>
      <button type="button" class="popup-dir popup-station-depot"
        data-lat="${station.coordinates[0]}"
        data-lng="${station.coordinates[1]}"
        data-line="${escapeHtml(station.line)}"
        data-code="${escapeHtml(code)}"
        data-mode="${escapeHtml(station.mode)}"
        data-name="${escapeHtml(station.name)}"
        data-transfer="${station.transfer ? '1' : ''}">
        ${escapeHtml(t.goToNearestDepot)} <span class="bidi-arrow" aria-hidden="true">→</span>
      </button>
    </div>
  `.trim();
}

export default function LayerSwitcher({
  onLayerToggle,
  labels = {},
  focusDepot = null,
  focusNearest = null,
  onGoToNearestDepot,
}) {
  const map = useMap();
  const t = { ...activeStrings(), ...labels };
  const [active, setActive] = useState({
    tramway: false,
    busway: false,
    casabus: false,
  });

  const containerRef = useRef(null);
  const activeRef = useRef(active);
  activeRef.current = active;
  const labelsRef = useRef(labels);
  labelsRef.current = labels;
  const goRef = useRef(onGoToNearestDepot);
  goRef.current = onGoToNearestDepot;
  const focusRef = useRef({ focusDepot, focusNearest });
  focusRef.current = { focusDepot, focusNearest };

  // All built Leaflet layers, keyed by mode.
  const layersRef = useRef({});
  // Normalized GeoJSON data shared with the sidebar.
  const dataRef = useRef(null);

  // Stop map drag/click handlers from firing when the switcher is touched.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;
    L.DomEvent.disableClickPropagation(el);
    L.DomEvent.disableScrollPropagation(el);
    return undefined;
  }, []);

  /**
   * Apply active visibility, focus dimming and the feeder connector in one
   * pass. Called after build, on toggle, and when the focused depot changes.
   */
  const applyStyles = useCallback(() => {
    const built = layersRef.current.modes;
    const data = dataRef.current;
    if (!map || !built || !data) return;

    const { focusDepot: depot, focusNearest: nearest } = focusRef.current;
    const focusing = !!depot;
    const relevant = focusing
      ? relevantLinesForDepot(depot.coordinates, data.lines, nearest, 800)
      : null;

    MODES.forEach((mode) => {
      const modeBuilt = built[mode];
      if (!modeBuilt) return;
      const isActive = !!activeRef.current[mode];

      modeBuilt.lineLayers.forEach(({ colored, casings }, line) => {
        const related = !focusing || relevant.has(line);
        const coloredOpacity = !isActive
          ? 0
          : focusing
            ? related
              ? 1
              : DIM_LINE_OPACITY
            : LINE_STYLE.opacity;
        colored.forEach((layer) => layer.setStyle({ opacity: coloredOpacity, weight: LINE_STYLE.weight }));
        // Hide casings while focusing unrelated lines, and when the mode is off.
        const casingOpacity = !isActive
          ? 0
          : focusing
            ? related
              ? CASING_STYLE.opacity
              : 0
            : CASING_STYLE.opacity;
        casings.forEach((casing) => casing.setStyle({ opacity: casingOpacity, weight: CASING_STYLE.weight }));
      });

      modeBuilt.stationLayers.forEach(({ layer, line, codes, station }) => {
        if (!isActive) {
          if (modeBuilt.group.hasLayer(layer)) modeBuilt.group.removeLayer(layer);
          return;
        }
        if (!modeBuilt.group.hasLayer(layer)) modeBuilt.group.addLayer(layer);
        makeStationFocusable(layer, station, labelsRef);
        const related =
          !focusing || relevant.has(line) || codes.some((code) => relevant.has(code));
        const opacity = related ? 1 : 0.25;
        layer.setStyle({
          radius: STATION_RADIUS,
          weight: 2.5,
          color: transitColor(line, mode),
          fillColor: '#ffffff',
          fillOpacity: opacity,
          opacity,
        });
      });
    });

    const connector = layersRef.current.connector;
    if (!connector) return;
    if (focusing && nearest?.station) {
      const station = nearest.station;
      connector.setLatLngs([station.coordinates, depot.coordinates]);
      connector.setStyle({
        color: transitColor(station.line, station.mode),
        dashArray: '4, 6',
        weight: 2.5,
        opacity: 0.95,
      });
      if (!map.hasLayer(connector)) connector.addTo(map);
    } else if (map.hasLayer(connector)) {
      map.removeLayer(connector);
    }
  }, [map]);

  // Build every transit layer once. Casings render first, then colored
  // lines, then station circles, then the feeder connector.
  useEffect(() => {
    if (!map) return undefined;
    let cancelled = false;

    const stationPane =
      map.getPane(STATION_PANE) ?? map.createPane(STATION_PANE);
    stationPane.style.zIndex = String(STATION_PANE_Z_INDEX);
    const stationRenderer = L.svg({ pane: STATION_PANE });

    const casingsGroup = L.layerGroup().addTo(map);
    const linesGroup = L.layerGroup().addTo(map);
    const stationsGroup = L.layerGroup().addTo(map);
    const connector = L.polyline([], {
      color: TRANSIT_COLORS.CASABUS,
      weight: 2.5,
      dashArray: '4, 6',
      opacity: 0.95,
      interactive: false,
      lineCap: 'round',
    });

    loadTransitData().then((data) => {
      if (cancelled || !data) return;
      dataRef.current = data;
      const modes = {};
      const pendingCasings = [];
      const pendingLines = [];

      Object.entries(data.modes).forEach(([mode, modeData]) => {
        const lineLayers = new Map();
        modeData.lines.forEach(({ line, coordinates }) => {
          const color = transitColor(line, mode);
          let entry = lineLayers.get(line);
          if (!entry) {
            entry = { color, casings: [], colored: [] };
            lineLayers.set(line, entry);
          }
          const casing = L.polyline(coordinates, { ...CASING_STYLE, opacity: 0 });
          const colored = L.polyline(coordinates, {
            ...LINE_STYLE,
            color: entry.color,
            opacity: 0,
            interactive: false,
          });
          entry.casings.push(casing);
          entry.colored.push(colored);
          pendingCasings.push(casing);
          pendingLines.push(colored);
        });

        const stationLayers = modeData.stations.map((station) => {
          const color = transitColor(station.line, mode);
          const layer = L.circleMarker(station.coordinates, {
            renderer: stationRenderer,
            radius: STATION_RADIUS,
            color,
            weight: 2.5,
            fillColor: '#ffffff',
            fillOpacity: 1,
            opacity: 1,
          });
          layer.on('mouseover', () => layer.setRadius(STATION_HOVER_RADIUS));
          layer.on('mouseout', () => layer.setRadius(STATION_RADIUS));
          layer.bindPopup(() => {
            const text = { ...activeStrings(), ...labelsRef.current };
            return stationPopupHtml(station, text);
          });
          keepPopupClear(layer.getPopup(), map);
          return { layer, line: station.line, codes: stationLineCodes(station), station };
        });

        modes[mode] = {
          lineLayers,
          stationLayers,
          group: stationsGroup,
        };
      });

      // Order matters for the canvas renderer: casings first, then colored
      // lines. Station circles draw in their own SVG pane above the canvas.
      pendingCasings.forEach((casing) => casingsGroup.addLayer(casing));
      pendingLines.forEach((colored) => linesGroup.addLayer(colored));
      layersRef.current = {
        modes,
        casingsGroup,
        linesGroup,
        stationsGroup,
        connector,
      };
      applyStyles();
    });

    return () => {
      cancelled = true;
      if (connector && map.hasLayer(connector)) map.removeLayer(connector);
      [casingsGroup, linesGroup, stationsGroup].forEach((group) => {
        if (map.hasLayer(group)) map.removeLayer(group);
      });
      if (map.hasLayer(stationRenderer)) map.removeLayer(stationRenderer);
      layersRef.current = {};
      dataRef.current = null;
    };
  }, [map, applyStyles]);

  // Re-apply visibility, focus dimming and connector on every state change.
  useEffect(() => {
    applyStyles();
  }, [active, focusDepot, focusNearest, applyStyles]);

  // Rebuild station popups when the locale changes.
  useEffect(() => {
    const modes = layersRef.current.modes;
    if (!modes) return;
    MODES.forEach((mode) => {
      modes[mode]?.stationLayers.forEach(({ layer, station }) => {
        layer.setPopupContent(stationPopupHtml(station, t));
        layer.getElement()?.setAttribute('aria-label', stationAriaLabel(station, t));
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [labels]);

  // Feeder transit is the way to reach a depot: switch both layers on when
  // a depot is selected so focus mode has lines to highlight.
  useEffect(() => {
    if (!focusDepot) return;
    setActive((prev) =>
      prev.tramway && prev.busway ? prev : { ...prev, tramway: true, busway: true },
    );
  }, [focusDepot]);

  // Station popup action: "Go to Nearest Depot".
  useEffect(() => {
    if (!map) return undefined;
    const container = map.getContainer();
    const handleClick = (event) => {
      const button = event.target.closest?.('.popup-station-depot');
      if (!button) return;
      const station = {
        mode: button.dataset.mode,
        line: button.dataset.line,
        code: button.dataset.code,
        name: button.dataset.name,
        transfer: button.dataset.transfer === '1',
        coordinates: [Number(button.dataset.lat), Number(button.dataset.lng)],
      };
      map.closePopup();
      goRef.current?.(station);
    };
    container.addEventListener('click', handleClick);
    return () => container.removeEventListener('click', handleClick);
  }, [map]);

  const handleToggle = (key) => {
    setActive((prev) => ({ ...prev, [key]: !prev[key] }));
    onLayerToggle?.('toggle', key);
  };

  const activeModes = MODES.filter((mode) => active[mode]);

  return (
    <div ref={containerRef} className="transit-bar">
      <div
        className="layer-switcher flex gap-1 overflow-x-auto md:gap-2 md:overflow-visible"
        role="group"
        aria-label={t.transitLayers}
      >
        {MODES.map((mode) => {
          const label =
            mode === 'tramway'
              ? t.layerTramway
              : mode === 'busway'
                ? t.layerBusway
                : t.layerCasabus;
          const codes = LEGEND_CODES[mode].filter((code) => code !== 'CASABUS');
          return (
            <button
              key={mode}
              type="button"
              className={`pill ${active[mode] ? 'pill-active' : ''}`}
              onClick={() => handleToggle(mode)}
              aria-pressed={active[mode]}
              title={label}
            >
              <span className="pill-dots" aria-hidden="true">
                {(codes.length ? codes : ['CASABUS']).map((code) => (
                  <i
                    key={code}
                    style={{ background: TRANSIT_COLORS[code] || TRANSIT_COLORS.CASABUS }}
                  />
                ))}
              </span>
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {activeModes.length > 0 && (
        <div className="transit-legend" aria-label={t.legendTitle}>
          {activeModes.flatMap((mode) =>
            LEGEND_CODES[mode].map((code) => {
              const isCasabus = code === 'CASABUS';
              const label = isCasabus
                ? t.layerCasabus
                : mode === 'busway'
                  ? t.lineBus(code)
                  : t.lineTram(code);
              return (
                <span key={`${mode}-${code}`} className="transit-legend-chip" title={label}>
                  <i aria-hidden="true" style={{ background: TRANSIT_COLORS[code] }} />
                  {isCasabus ? <span>{label}</span> : <bdi dir="ltr">{code}</bdi>}
                </span>
              );
            }),
          )}
        </div>
      )}
    </div>
  );
}
