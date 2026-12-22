import { useEffect, useRef, useState } from 'react';
import { useMap } from 'react-leaflet';
import L from 'leaflet';
import { activeStrings } from '../data/depots.js';

/**
 * LayerSwitcher – a horizontal pill bar over the map.
 * Toggles the multimodal transit layers (Tramway, Busway, Casabus).
 * Each layer is a Leaflet GeoJSON layer that is fetched once and
 * added to or removed from the map on toggle. Labels come from the
 * active locale dictionary.
 */
const LAYER_URLS = {
  tramway: '/data/transit/tramway.geojson',
  busway: '/data/transit/busway.geojson',
  casabus: '/data/transit/casabus.geojson',
};

const TRAM_COLORS = { T1: '#e53e3e', T2: '#a22ab2', T3: '#3b99fc', T4: '#14b8a6' };
const BUS_COLORS = { BW1: '#f97316', BW2: '#fbbf24' };

function lineStyle(feature, palette, fallback) {
  return {
    color: palette[feature.properties?.line] || fallback,
    weight: 4,
    opacity: 0.85,
    lineCap: 'round',
    lineJoin: 'round',
  };
}

function pointToLayer(feature, latlng, palette) {
  const color = palette[feature.properties?.line] || '#64748b';
  return L.circleMarker(latlng, {
    radius: 5,
    color: '#ffffff',
    weight: 1.5,
    fillColor: color,
    fillOpacity: 1,
  });
}

function bindStationPopup(t) {
  return (feature, layer) => {
    const props = feature.properties || {};
    const code = props.code || '';
    let title;
    if (props.type === 'line') {
      title = props.line?.startsWith('BW') ? t.lineBus(code) : t.lineTram(code);
    } else if (props.transfer) {
      title = `${t.transferPoint} ${code}`;
    } else {
      title = `${props.name || t.stationDefault} ${code}`;
    }
    layer.bindPopup(`<b>${title}</b>`);
  };
}

export default function LayerSwitcher({ onLayerToggle, labels = {} }) {
  const map = useMap();
  const t = { ...activeStrings(), ...labels };
  const [active, setActive] = useState({
    tramway: false,
    busway: false,
    casabus: false,
  });

  // Loaded Leaflet layers per key, plus a ref so toggles can add/remove them.
  const layersRef = useRef({});
  const containerRef = useRef(null);
  const activeRef = useRef(active);
  activeRef.current = active;

  // Stop map drag/click handlers from firing when a pill is touched.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;
    L.DomEvent.disableClickPropagation(el);
    L.DomEvent.disableScrollPropagation(el);
    return undefined;
  }, []);

  // Create one GeoJSON layer per transit mode. Data is fetched once per locale.
  useEffect(() => {
    if (!map) return undefined;
    let cancelled = false;
    const popupBinder = bindStationPopup(t);

    async function loadLayer(key, palette, fallback) {
      try {
        const resp = await fetch(LAYER_URLS[key]);
        if (!resp.ok) return;
        const data = await resp.json();
        if (cancelled) return;
        const layer = L.geoJSON(data, {
          style: (feature) => lineStyle(feature, palette, fallback),
          pointToLayer: (feature, latlng) => pointToLayer(feature, latlng, palette),
          onEachFeature: popupBinder,
        });
        layersRef.current[key] = layer;
        if (activeRef.current[key]) layer.addTo(map);
      } catch (error) {
        console.warn(`Could not load ${key} layer:`, error.message);
      }
    }

    loadLayer('tramway', TRAM_COLORS, '#64748b');
    loadLayer('busway', BUS_COLORS, '#64748b');
    // Casabus is lazy-loaded: only fetched when the user turns it on.
    if (activeRef.current.casabus) loadLayer('casabus', {}, '#64748b');

    return () => {
      cancelled = true;
      Object.values(layersRef.current).forEach((layer) => {
        if (map.hasLayer(layer)) map.removeLayer(layer);
      });
      layersRef.current = {};
    };
    // Reload when the locale changes so popups use the new language.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, labels]);

  // Add or remove layers when the active set changes.
  useEffect(() => {
    if (!map) return;

    Object.entries(active).forEach(([key, on]) => {
      if (on && !layersRef.current[key]) {
        // Casabus was not loaded yet: fetch it now.
        fetch(LAYER_URLS[key])
          .then((resp) => (resp.ok ? resp.json() : null))
          .then((data) => {
            if (!data) return;
            const layer = L.geoJSON(data, {
              style: () => ({ color: '#64748b', weight: 2, opacity: 0.7 }),
              pointToLayer: (feature, latlng) => pointToLayer(feature, latlng, {}),
              onEachFeature: bindStationPopup(t),
            });
            layersRef.current[key] = layer;
            if (activeRef.current[key]) layer.addTo(map);
          })
          .catch((error) => console.warn(`Could not load ${key} layer:`, error.message));
        return;
      }
      const layer = layersRef.current[key];
      if (!layer) return;
      if (on) {
        if (!map.hasLayer(layer)) layer.addTo(map);
      } else if (map.hasLayer(layer)) {
        map.removeLayer(layer);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, map]);

  const handleToggle = (key) => {
    setActive((prev) => ({ ...prev, [key]: !prev[key] }));
    onLayerToggle?.('toggle', key);
  };

  return (
    <div
      ref={containerRef}
      className="layer-switcher flex gap-1 overflow-x-auto md:gap-2 md:overflow-visible"
      role="group"
      aria-label={t.transitLayers}
    >
      <button
        type="button"
        className={`pill ${active.tramway ? 'pill-active' : ''}`}
        onClick={() => handleToggle('tramway')}
        aria-pressed={active.tramway}
        title={t.layerTramway}
      >
        <span
          aria-hidden="true"
          style={{
            display: 'inline-block',
            width: 10,
            height: 10,
            borderRadius: '50%',
            background: '#a22ab2',
            marginInlineEnd: 6,
          }}
        />
        <span>{t.layerTramway}</span>
      </button>

      <button
        type="button"
        className={`pill ${active.busway ? 'pill-active' : ''}`}
        onClick={() => handleToggle('busway')}
        aria-pressed={active.busway}
        title={t.layerBusway}
      >
        <span
          aria-hidden="true"
          style={{
            display: 'inline-block',
            width: 10,
            height: 10,
            borderRadius: '50%',
            background: '#f97316',
            marginInlineEnd: 6,
          }}
        />
        <span>{t.layerBusway}</span>
      </button>

      <button
        type="button"
        className={`pill ${active.casabus ? 'pill-active' : ''}`}
        onClick={() => handleToggle('casabus')}
        aria-pressed={active.casabus}
        title={t.layerCasabus}
      >
        <span
          aria-hidden="true"
          style={{
            display: 'inline-block',
            width: 10,
            height: 10,
            borderRadius: '50%',
            background: '#64748b',
            marginInlineEnd: 6,
          }}
        />
        <span>{t.layerCasabus}</span>
      </button>
    </div>
  );
}
