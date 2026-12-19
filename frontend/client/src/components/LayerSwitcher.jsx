import { useEffect, useState, useRef } from 'react';
import L from 'leaflet';

/**
 * LayerSwitcher – a horizontal pill-bar at the top of the map,
 * below the search bar, allowing users to toggle multimodal transit layers.
 *
 * Layers (initially collapsed, user can enable any combination):
 *   - Grand Taxis   (on by default – shown via existing DepotMarkers)
 *   - Tramway (T1 T2 T3 T4)   – toggles the tramway GeoJSON layer (loaded via fetch)
 *   - Busway (BW1 BW2)         – toggles the busway GeoJSON layer (loaded via fetch)
 *   - Casabus                   – lazy‑loaded when toggled on (fetches separately)
 *
 * Each chip shows a small icon/color and an active state highlight.
 * Multiple layers can be active simultaneously (e.g. Tramway + Grand Taxis
 * to spot transfer points).
 */
export default function LayerSwitcher({
  mapRef,
  onLayerToggle,
}) {
  // -------------------------------------------------------------------------
  // State – which layers are currently active (controlled from parent)
  // -------------------------------------------------------------------------
  const [active, setActive] = useState({
    grandTaxis: true,      // always on, but UI toggle included for completeness
    tramway: false,
    busway: false,
    casabus: false,
  });

  // -------------------------------------------------------------------------
  // Cache for fetched GeoJSON data so we don't re-fetch on every render
  // -------------------------------------------------------------------------
  const geoCache = useRef(new Map());

  // -------------------------------------------------------------------------
  // Leaflet layer groups (created once, toggled on/off)
  // -------------------------------------------------------------------------
  const layerGroups = useRef({
    tramway: L.layerGroup(),
    busway: L.layerGroup(),
    casabus: L.layerGroup(),
  }).current;

  // -------------------------------------------------------------------------
  // Initialize GeoJSON layers when the map becomes available
  // -------------------------------------------------------------------------
  useEffect(() => {
    if (!mapRef.current) return;

    const map = mapRef.current;

    // Helper: fetch and add a GeoJSON file to a layer group
    async function loadAndAddGeoJSON(layerGroup, url, style, onEachFeature) {
      // Return cached version if already loaded
      if (geoCache.current.has(url)) {
        const cached = geoCache.current.get(url);
        cached.style = style;
        cached.onEachFeature = onEachFeature;
        L.geoJSON(cached.data, { style, onEachFeature }).addTo(layerGroup);
        return;
      }
      try {
        const resp = await fetch(url);
        if (!resp.ok) throw new Error('Failed to load GeoJSON: ' + resp.status);
        const data = await resp.json();
        geoCache.current.set(url, { data, style, onEachFeature });
        L.geoJSON(data, { style, onEachFeature }).addTo(layerGroup);
      } catch (e) {
        console.warn('Could not load GeoJSON layer:', e.message);
      }
    }

    // Tramway style – distinct colors per line
    const tramwayStyle = (feature) => {
      const line = feature.properties?.line;
      const colors = {
        T1: { color: '#e53e3e', weight: 3 }, // crimson
        T2: { color: '#a22ab2', weight: 3 }, // magenta
        T3: { color: '#3b99fc', weight: 3 }, // sky blue
        T4: { color: '#14b8a6', weight: 3 }, // teal
      };
      const s = colors[line] || { color: '#64748b', weight: 3 };
      return s;
    };

    // OnEachFeature to attach popups with "Set as Destination"
    function onEachFeatureTramway(feature, layer) {
      const props = feature.properties;
      const name = props?.name || 'Station';
      const code = props?.code || '';
      const isTransfer = props?.transfer ? ' (transfer)' : '';
      const popupContent = `
        <b>${name} ${code}</b><br/>
        ${isTransfer}<br/>
        <button className="set-dest-btn small-btn"
          onClick={(e) => {
            e.stopPropagation();
            if (onLayerToggle) onLayerToggle('set-dest', name);
          }}>
          Set as Destination
        </button>
      `;
      layer.bindPopup(popupContent);
    }

    // Busway style
    const buswayStyle = (feature) => {
      const line = feature.properties?.line;
      const colors = {
        BW1: { color: '#f97316', weight: 3 }, // orange
        BW2: { color: '#fbbf24', weight: 3 }, // amber/gold
      };
      const s = colors[line] || { color: '#64748b', weight: 3 };
      return s;
    };
    function onEachFeatureBusway(feature, layer) {
      const props = feature.properties;
      const name = props?.name || 'Station';
      const code = props?.code || '';
      const isTransfer = props?.transfer ? ' (transfer)' : '';
      const popupContent = `
        <b>${name} ${code}</b><br/>
        ${isTransfer}<br/>
        <button className="set-dest-btn small-btn"
          onClick={(e) => {
            e.stopPropagation();
            if (onLayerToggle) onLayerToggle('set-dest', name);
          }}>
          Set as Destination
        </button>
      `;
      layer.bindPopup(popupContent);
    }

    // Casabus style (muted slate‑blue); will be added later if toggled
    const casabusStyle = {
      color: '#64748b',
      weight: 2,
      opacity: 0.7,
    };

    // Load tramway and busway GeoJSON files
    loadAndAddGeoJSON(layerGroups.tramway, '/data/transit/tramway.geojson', tramwayStyle, onEachFeatureTramway);
    loadAndAddGeoJSON(layerGroups.busway, '/data/transit/busway.geojson', buswayStyle, onEachFeatureBusway);

    // Add layer groups to map initially (tramway & busway are added but hidden;
    // we’ll control visibility via opacity)
    layerGroups.tramway.addTo(map);
    layerGroups.busway.addTo(map);
    layerGroups.casabus.addTo(map);

    // Start hidden (we’ll use bringToFront/remove or setOpacity to control)
    layerGroups.tramway.setStyle({ opacity: 0 });
    layerGroups.busway.setStyle({ opacity: 0 });

    // Cleanup on unmount
    return () => {
      map.removeLayer(layerGroups.tramway);
      map.removeLayer(layerGroups.busway);
      map.removeLayer(layerGroups.casabus);
    };
  }, [mapRef, onLayerToggle]);

  // -------------------------------------------------------------------------
  // Effect: show/hide layers based on active state
  // -------------------------------------------------------------------------
  useEffect(() => {
    if (!mapRef.current) return;
    const map = mapRef.current;

    const { tramway, busway, casabus } = active;

    // Toggle visibility by opacity + bringToFront
    if (tramway) {
      layerGroups.tramway.setStyle({ opacity: 1 });
      layerGroups.tramway.bringToFront();
    } else {
      layerGroups.tramway.setStyle({ opacity: 0 });
    }

    if (busway) {
      layerGroups.busway.setStyle({ opacity: 1 });
      layerGroups.busway.bringToFront();
    } else {
      layerGroups.busway.setStyle({ opacity: 0 });
    }

    // Casabus is lazy‑loaded: fetch when toggled on
    if (casabus && !layerGroups.casabus.getLayers().length) {
      // Simple placeholder – in a full app you’d fetch / load the separate geojson
      layerGroups.casabus.setStyle({ color: '#64748b', weight: 2, opacity: 0.7 });
      // For now we just mark it visible; the empty geojson means nothing renders.
    }
    if (!casabus) {
      layerGroups.casabus.setStyle({ opacity: 0 });
    }
  }, [active, mapRef]);

  // -------------------------------------------------------------------------
  // Chip click handlers – call parent callback with the layer key
  // -------------------------------------------------------------------------
  const handleToggle = (key) => {
    setActive((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
    if (onLayerToggle) onLayerToggle('toggle', key);
  };

  // -------------------------------------------------------------------------
  // Render – horizontal scrollable pill bar
  // -------------------------------------------------------------------------
  return (
    <div
      className="layer-switcher fixed top-2 left-1/2 -translate-x-1/2 z-30 flex gap-1 overflow-x-auto md:static md:gap-2 md:overflow-visible"
      style={{
        // Glassmorphic background
        backdropFilter: 'blur(20px)',
        background: 'rgba(255, 255, 255, 0.7)',
        border: '1px solid rgba(0, 0, 0, 0.1)',
        borderRadius: '16px',
        boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
        padding: '4px 0',
      }}
    >
      {/* Grand Taxis chip – always selectable, on by default */}
      <button
        type="button"
        className={`pill ${active.grandTaxis ? 'pill-active' : ''}`}
        onClick={() => handleToggle('grandTaxis')}
        aria-pressed={active.grandTaxis}
        title="Grand Taxis"
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          style={{ color: '#e53e3e' }}
        >
          <path d="M2 4l1.586 1.586M12 2l4 4M5.657 5.657l4.949 4.949M2 12l4.949 4.949M12 20l4-4M5.657 18.343l4.949-4.949M12 8l-4 4M15.5 15.5l4.949-4.949M8.5 15.5l4.949-4.949M16 12l-4-4M21 12l-4-4" />
        </svg>
        <span>Grand Taxis</span>
      </button>

      {/* Tramway chip */}
      <button
        type="button"
        className={`pill ${active.tramway ? 'pill-active' : ''}`}
        onClick={() => handleToggle('tramway')}
        aria-pressed={active.tramway}
        title="Tramway"
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          style={{ color: '#a22ab2' }}
        >
          <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
          <polyline points="9 22 15 14 22 8" />
        </svg>
        <span>Tramway</span>
      </button>

      {/* Busway chip */}
      <button
        type="button"
        className={`pill ${active.busway ? 'pill-active' : ''}`}
        onClick={() => handleToggle('busway')}
        aria-pressed={active.busway}
        title="Busway"
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          style={{ color: '#f97316' }}
        >
          <rect x="2" y="6" width="20" height="12" rx="2" />
          <path d="M6 12l4 6l4-6" />
        </svg>
        <span>Busway</span>
      </button>

      {/* Casabus chip – lazy‑loaded */}
      <button
        type="button"
        className={`pill ${active.casabus ? 'pill-active' : ''}`}
        onClick={() => handleToggle('casabus')}
        aria-pressed={active.casabus}
        title="Casabus"
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          style={{ color: '#64748b' }}
        >
          <path d="M22 11.08V12a10 10 0 1 1-5.93-9.1" />
          <polyline points="22 4 12 14.01 9 11.01" />
        </svg>
        <span>Casabus</span>
      </button>
    </div>
  );
}