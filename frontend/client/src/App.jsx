import { useMemo, useState, useEffect, useCallback, useRef } from 'react';
import 'leaflet/dist/leaflet.css';
import './App.css';

import MapContainer, { FitBounds, FlyTo, UserMarker, PlaceMarker } from './components/map/MapContainer.jsx';
import DepotMarkers from './components/map/DepotMarkers.jsx';

import {
  Sidebar,
  SidebarSearch,
} from './components/sidebar/Sidebar.jsx';
import PlaceSearch from './components/sidebar/PlaceSearch.jsx';
import TaxiFilter from './components/sidebar/TaxiFilter.jsx';
import DepotList from './components/sidebar/DepotList.jsx';
import EstimatedFare from './components/ui/EstimatedFare.jsx';
import InstallGuide from './components/ui/InstallGuide.jsx';
import LayerSwitcher from './components/LayerSwitcher';
import RouteSummaryCard from './components/RouteSummaryCard';
import LocateButton from './components/LocateButton';
import { fetchRoute } from './services/routing';

import Navbar from './components/header/Navbar.jsx';

import {
  DEFAULT_DEPOTS,
  STRINGS,
  CASA_CENTER,
  basemapFor,
} from './data/depots.js';
import { Polyline, TileLayer } from 'react-leaflet';
import { formatDistance, haversineMeters } from './utils/geo.js';
import { useTheme } from './hooks/useTheme.js';
import { useGeolocation, readStoredLocale } from './hooks/useGeolocation.js';

/**
 * Phone platform for the install sheet: 'ios', 'android' or null.
 * iPadOS reports itself as a Mac, hence the touch-point check.
 */
function detectPlatform() {
  if (typeof navigator === 'undefined') return null;
  const ua = navigator.userAgent || '';
  if (
    /iphone|ipad|ipod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  ) {
    return 'ios';
  }
  if (/android/i.test(ua)) return 'android';
  return null;
}

export default function App() {
  const { theme } = useTheme();
  const { position, notice, requestLocation } = useGeolocation();
  const [depots, setDepots] = useState(DEFAULT_DEPOTS);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [selectedId, setSelectedId] = useState(null);
  const [locale, setLocale] = useState(readStoredLocale());
  const [installGuideOpen, setInstallGuideOpen] = useState(false);
  const platform = useMemo(() => detectPlatform(), []);
  const [showDestinations, setShowDestinations] = useState(false);
  const [fareOpen, setFareOpen] = useState(false);
  const [routeTarget, setRouteTarget] = useState(null);
  const [leg1, setLeg1] = useState(null);
  const [leg2, setLeg2] = useState(null);
  // The depot list starts hidden on phones: the map is the entry point and
  // the menu button reveals the list on demand.
  const [panelOpen, setPanelOpen] = useState(
    () => !window.matchMedia?.('(max-width: 900px)').matches,
  );
  const [placeCenter, setPlaceCenter] = useState(null);
  const placeSearchRef = useRef(null);
  const mapRef = useRef(null);

  const tr = STRINGS[locale] ?? STRINGS.en;

  useEffect(() => {
    const root = document.documentElement;
    root.lang = locale;
    root.dir = locale === 'ar' ? 'rtl' : 'ltr';
    document.title = tr.docTitle;
    try {
      localStorage.setItem('casaway-locale', locale);
    } catch {
      /* private mode */
    }
    return () => {
      // Restore the static defaults from index.html.
      root.lang = 'en';
      root.dir = 'ltr';
    };
  }, [locale, tr.docTitle]);

  useEffect(() => {
    fetch('/api/stations')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (Array.isArray(data) && data.length) setDepots(data);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!platform) return undefined;
    try {
      const standalone =
        window.matchMedia?.('(display-mode: standalone)').matches ||
        window.navigator.standalone;
      // Once per browsing session, so the sheet reappears on a new visit.
      const prompted = sessionStorage.getItem('casaway-install-prompted') === 'true';
      if (prompted || standalone) return undefined;
    } catch {
      /* private mode */
    }
    const timer = setTimeout(() => setInstallGuideOpen(true), 1500);
    return () => clearTimeout(timer);
  }, [platform]);

  const closeInstallGuide = () => {
    setInstallGuideOpen(false);
    try {
      sessionStorage.setItem('casaway-install-prompted', 'true');
    } catch {
      /* private mode */
    }
  };

  const visibleDepots = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = depots.filter(
      (d) =>
        `${d.name} ${d.district} ${(d.destinations || []).join(' ')}`.toLowerCase().includes(q),
    );

    if (filter === 'grand') list = list.filter((d) => /grand/i.test(d.taxiType));
    else if (filter === 'petit') list = list.filter((d) => /petit/i.test(d.taxiType));
    else if (filter === 'downtown')
      list = list.filter((d) => ['Centre Ville', 'Casa-Port', 'Casa-Voyageurs', 'Derb Omar', 'Medina', 'Bourgogne'].includes(d.district));
    else if (filter === 'near' && position && !placeCenter) {
      list = list
        .map((d) => ({ ...d, distanceMeters: haversineMeters(position, d.coordinates) }))
        .sort((a, b) => a.distanceMeters - b.distanceMeters)
        .slice(0, 6);
    }

    // A searched place becomes the reference point: show the depots nearest
    // to it (respecting the active taxi-type filter above).
    if (placeCenter) {
      const center = [placeCenter.lat, placeCenter.lng];
      list = list
        .map((d) => ({ ...d, distanceMeters: haversineMeters(center, d.coordinates) }))
        .sort((a, b) => a.distanceMeters - b.distanceMeters)
        .slice(0, 6);
    }

    return list;
  }, [depots, query, filter, position, placeCenter]);

  const basemap = useMemo(() => basemapFor(theme), [theme]);

  const handleFilter = useCallback(
    (id) => {
      setFilter(id);
      if (id === 'near' && !position) requestLocation();
    },
    [position, requestLocation],
  );

  const handleSelected = useCallback((id) => {
    setSelectedId(id);
  }, []);

  /** Draw the route to a depot inside the app map — no external redirect. */
  const handleDirections = useCallback(
    (depot) => {
      setSelectedId(depot.id);
      setRouteTarget(depot);
      if (!position) requestLocation();
      if (window.matchMedia?.('(max-width: 900px)').matches) setPanelOpen(false);
    },
    [position, requestLocation],
  );

  // Two-leg journey: leg1 = user → nearest depot, leg2 = nearest depot → destination.
  // Each leg is fetched from OSRM once; a straight-line estimate is the fallback.
  useEffect(() => {
    if (!routeTarget || !position) {
      setLeg1(null);
      setLeg2(null);
      return undefined;
    }
    let cancelled = false;

    // Find the nearest depot to the user.
    let nearestDepot = null;
    let nearestDist = Infinity;
    depots.forEach((d) => {
      const dist = haversineMeters(position, d.coordinates);
      if (dist < nearestDist) {
        nearestDist = dist;
        nearestDepot = d;
      }
    });
    if (!nearestDepot) {
      setLeg1(null);
      setLeg2(null);
      return undefined;
    }

    const buildLeg = async (from, to) => {
      const route = await fetchRoute(from, to);
      if (route) return route;
      const meters = haversineMeters(from, to);
      return {
        path: [from, to],
        distanceMeters: meters,
        minutes: Math.max(1, Math.round((meters / 1000 / 24) * 60)),
        direct: true,
      };
    };

    const depotPos = nearestDepot.coordinates;
    const destPos = routeTarget.coordinates;
    const samePoint = haversineMeters(depotPos, destPos) < 1;

    Promise.all([
      buildLeg(position, depotPos),
      samePoint
        ? Promise.resolve({
            path: [depotPos, destPos],
            distanceMeters: 0,
            minutes: 0,
            direct: true,
          })
        : buildLeg(depotPos, destPos),
    ]).then(([first, second]) => {
      if (cancelled) return;
      setLeg1({ depotName: nearestDepot.name, ...first });
      setLeg2({
        depotName: nearestDepot.name,
        destinationName: routeTarget.name,
        ...second,
      });
    });

    return () => {
      cancelled = true;
    };
  }, [routeTarget, position, depots]);

  // The map draws both legs: dashed for leg 1, solid for leg 2.
  const routeInfo = useMemo(() => {
    if (!leg1 || !leg2) return null;
    return {
      path: [...leg1.path, ...leg2.path],
      meters: leg1.distanceMeters + leg2.distanceMeters,
      minutes: leg1.minutes + leg2.minutes,
      direct: leg1.direct || leg2.direct,
    };
  }, [leg1, leg2]);

  const openSearch = useCallback(() => {
    setPanelOpen(true);
    requestAnimationFrame(() => {
      document.querySelector('.search-box input')?.focus();
    });
  }, []);

  const resetView = () => {
    const map = mapRef.current;
    if (!map) return;
    map.fitBounds(
      depots.map((d) => d.coordinates),
      { padding: [35, 35], maxZoom: 12, duration: 0.65 },
    );
  };

  /**
   * Blue locate button: centre the map on the user and list the depots
   * around them, nearest first (the panel opens so the list is visible).
   */
  const locateMe = () => {
    requestLocation();
    setFilter('near');
    setPanelOpen(true);
    if (position && mapRef.current) {
      mapRef.current.flyTo(position, 15, { duration: 0.7 });
    }
  };

  return (
    <div className={`casaway-app ${panelOpen ? '' : 'panel-closed'}`}>
      <Navbar
        brandMark="CW"
        depotCount={depots.length}
        locale={locale}
        onLocaleChange={setLocale}
        tagline={tr.tagline}
        labels={tr}
        menuOpen={panelOpen}
        onMenuToggle={() => setPanelOpen((open) => !open)}
        onSearchOpen={openSearch}
      />

      <div className="main-layout">
        <Sidebar
          eyebrow={tr.atlasLabel}
          heading={tr.heroTitle}
          description={position ? tr.locating : tr.heroBody}
          onClose={() => setPanelOpen(false)}
          closeLabel={tr.closePanel}
          ariaLabel={tr.sidebarAria}
        >
          <SidebarSearch
            query={query}
            onQueryChange={setQuery}
            placeholder={tr.searchPlaceholder}
            label={tr.searchLabel}
            clearLabel={tr.searchClear}
            showClear={true}
            onClear={() => setQuery('')}
          />

          <PlaceSearch
            ref={placeSearchRef}
            locale={locale}
            labels={{
              label: tr.placeSearchLabel,
              placeholder: tr.placeSearchPlaceholder,
              noResults: tr.placeSearchNoResults,
              clear: tr.placeSearchClear,
            }}
            onSelect={(place) => setPlaceCenter(place)}
            onClear={() => setPlaceCenter(null)}
          />

          {placeCenter && (
            <p className="place-search-status">
              {tr.placeNear(placeCenter.name)}
              <button
                type="button"
                className="place-search-clear-status"
                onClick={() => placeSearchRef.current?.clear()}
              >
                {tr.placeSearchClear}
              </button>
            </p>
          )}

          <TaxiFilter
            filters={[
              { id: 'all', label: tr.pillAll },
              { id: 'near', label: tr.pillNear },
              { id: 'grand', label: tr.pillGrand },
              { id: 'petit', label: tr.pillPetit },
              { id: 'downtown', label: tr.pillDowntown },
            ]}
            value={filter}
            onFilterChange={handleFilter}
            onNear={() => {
              setFilter('near');
              requestLocation();
            }}
            nearAvailable={!!position}
            labels={tr}
          />

          <div className="list-tools">
            <button
              type="button"
              className={`dest-toggle ${showDestinations ? 'is-on' : ''}`}
              onClick={() => setShowDestinations((on) => !on)}
              aria-pressed={showDestinations}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11z" />
                <circle cx="12" cy="10" r="2.4" />
              </svg>
              {showDestinations ? tr.hideDestinations : tr.showDestinations}
            </button>

            <button
              type="button"
              className={`dest-toggle ${fareOpen ? 'is-on' : ''}`}
              onClick={() => setFareOpen((open) => !open)}
              aria-expanded={fareOpen}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <rect x="3" y="6" width="18" height="12" rx="3" />
                <circle cx="12" cy="12" r="2.5" />
              </svg>
              {tr.fareTitle}
            </button>
          </div>

          <DepotList
            depots={visibleDepots}
            selectedId={selectedId}
            onSelect={handleSelected}
            userPosition={position}
            activeFilter={filter}
            noResultsMessage={tr.noResults}
            showDestinations={showDestinations}
            destinationsLabel={tr.destinationsLabel}
            directionsLabel={tr.directions}
            taxiTypes={tr.taxiTypes}
            onDirections={handleDirections}
          />
        </Sidebar>

        <section className="map-wrap" aria-label={tr.mapLabel}>
          <MapContainer
            center={CASA_CENTER}
            zoom={14}
            mapRef={mapRef}
            zoomControl={false}
            preferCanvas={true}
          >
            <TileLayer
              key={theme}
              url={basemap.url}
              attribution={basemap.attribution}
              maxZoom={19}
            />
            {basemap.labelUrl && (
              <TileLayer
                key={`${theme}-labels`}
                url={basemap.labelUrl}
                maxZoom={19}
                opacity={1}
              />
            )}
            <LayerSwitcher labels={tr} />
            <FlyTo position={placeCenter ? [placeCenter.lat, placeCenter.lng] : position} />
            <UserMarker position={position} />
            <PlaceMarker position={placeCenter ? [placeCenter.lat, placeCenter.lng] : null} />
            <DepotMarkers
              depots={depots}
              _selectedId={selectedId}
              onSelect={handleSelected}
              onDirections={handleDirections}
              userPosition={placeCenter ? [placeCenter.lat, placeCenter.lng] : position}
              labels={{
                destinationsLabel: tr.destinationsLabel,
                directions: tr.directions,
                travel: tr.travelOptions,
                walk: tr.travelWalking,
                walkTime: tr.travelWalkingTime,
                taxi: tr.travelDriving,
                taxiTime: tr.travelDrivingTime,
                transit: tr.travelTransit,
                transitNote: tr.travelTransitNote,
                travelNeedLocation: tr.travelNeedLocation,
                minutes: tr.minutes,
                kmFromYou: tr.kmFromYou,
                taxiTypes: tr.taxiTypes,
              }}
            />

            {leg1?.path && (
              <>
                <Polyline
                  positions={leg1.path}
                  pathOptions={{ color: '#ffffff', weight: 9, opacity: 0.9 }}
                />
                <Polyline
                  positions={leg1.path}
                  pathOptions={{ color: '#2f93c8', weight: 5, dashArray: '10 10' }}
                />
              </>
            )}
            {leg2?.path && leg2.distanceMeters > 0 && (
              <>
                <Polyline
                  positions={leg2.path}
                  pathOptions={{ color: '#ffffff', weight: 9, opacity: 0.9 }}
                />
                <Polyline
                  positions={leg2.path}
                  pathOptions={{ color: '#1c6ea4', weight: 5 }}
                />
              </>
            )}
            {routeInfo && <FitBounds positions={routeInfo.path} />}
          </MapContainer>

          {routeTarget && (
            <div className="route-card" role="status">
              <span className="route-icon" aria-hidden="true">➤</span>
              <div className="route-copy">
                <strong>{routeTarget.name}</strong>
                <span>
                  {routeInfo ? (
                    routeInfo.meters < 1 ? (
                      tr.routeAtThisDepot
                    ) : (
                      <bdi dir="ltr">
                        {formatDistance(routeInfo.meters)} · {tr.minutes(routeInfo.minutes)}
                        {routeInfo.direct ? ` · ${tr.routeDirect}` : ''}
                      </bdi>
                    )
                  ) : position ? (
                    tr.routeLoading
                  ) : (
                    tr.routeNeedLocation
                  )}
                </span>
              </div>
              {!position && (
                <button type="button" className="route-locate" onClick={requestLocation}>
                  {tr.fareLocate}
                </button>
              )}
              <button
                type="button"
                className="route-close"
                onClick={() => setRouteTarget(null)}
                aria-label={tr.routeClear}
              >
                ×
              </button>
            </div>
          )}

          {routeInfo && leg1 && leg2 && (
            <RouteSummaryCard
              routeInfo={routeInfo}
              leg1={leg1}
              leg2={leg2}
              labels={tr}
              onSwapDepot={() => setPanelOpen(true)}
              onClearRoute={() => setRouteTarget(null)}
            />
          )}
        </section>

        <div className="map-chip">{tr.cityChip}</div>

        <div className="map-actions">
          <button type="button" onClick={resetView} title={tr.mapReset} aria-label={tr.mapReset}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <path d="M20 11a8 8 0 1 0 1 4M20 4v7h-7" />
              <path d="M12 8v4l3 2" />
            </svg>
          </button>
          {/* Locate Me button in the map action row */}
          <LocateButton onLocate={locateMe} label={tr.locateAria} />
        </div>
      </div>

      <footer className="app-footer">{tr.footer}</footer>

      {fareOpen && (
        <div
          className="fare-modal"
          role="dialog"
          aria-modal="true"
          aria-label={tr.fareTitle}
          onClick={() => setFareOpen(false)}
        >
          <div
            className="fare-modal-card"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="modal-close"
              onClick={() => setFareOpen(false)}
              aria-label={tr.closePanel}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>

            <EstimatedFare
              onLocate={requestLocation}
              locating={notice === 'locating'}
              notice={notice === 'locationDenied' ? tr.locationDenied : ''}
              labels={{
                title: tr.fareTitle,
                day: tr.fareDay,
                night: tr.fareNight,
                from: tr.fareFrom,
                to: tr.fareTo,
                perSeat: tr.farePerSeat,
                whole: tr.fareWhole,
                noMatch: tr.fareNoMatch,
                hint: tr.fareHint,
                locate: tr.fareLocate,
                locating: tr.fareLocating,
                estimate: tr.fareEstimate,
              }}
            />
          </div>
        </div>
      )}

      {installGuideOpen && platform && (
        <InstallGuide labels={tr} platform={platform} onClose={closeInstallGuide} />
      )}
    </div>
  );
}