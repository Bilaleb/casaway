import { useState, useEffect, useRef, useCallback, forwardRef, useImperativeHandle } from 'react';

const CASA_VIEWBOX = '-7.75,33.70,-7.45,33.45';

/**
 * Search a place inside Casablanca (Nominatim, viewbox-restricted) and hand
 * the chosen coordinates back to the parent, which then lists the depots
 * nearest to that place.
 */
const PlaceSearch = forwardRef(function PlaceSearch({ locale, labels, onSelect, onClear }, ref) {
  const containerRef = useRef(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const timerRef = useRef(null);
  const abortRef = useRef(null);
  const justSelectedRef = useRef(false);

  const search = useCallback(
    async (q) => {
      if (justSelectedRef.current) {
        justSelectedRef.current = false;
        return;
      }
      const term = q.trim();
      if (term.length < 3) {
        setResults([]);
        setOpen(false);
        return;
      }
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setLoading(true);
      try {
        const lang = locale === 'ar' ? 'ar' : locale === 'fr' ? 'fr' : 'en';
        const url =
          'https://nominatim.openstreetmap.org/search?format=jsonv2' +
          `&q=${encodeURIComponent(term)}` +
          `&viewbox=${CASA_VIEWBOX}&bounded=1&limit=6&addressdetails=1` +
          `&accept-language=${lang}`;
        const res = await fetch(url, {
          signal: controller.signal,
          headers: { 'Accept-Language': lang },
        });
        if (!res.ok) throw new Error('search failed');
        const data = await res.json();
        const filtered = (Array.isArray(data) ? data : []).filter((r) => {
          const lat = parseFloat(r.lat);
          const lon = parseFloat(r.lon);
          return (
            Number.isFinite(lat) &&
            Number.isFinite(lon) &&
            lat >= 33.45 &&
            lat <= 33.70 &&
            lon >= -7.75 &&
            lon <= -7.45
          );
        });
        setResults(filtered);
        setOpen(true);
      } catch (e) {
        if (e && e.name !== 'AbortError') {
          setResults([]);
          setOpen(true);
        }
      } finally {
        setLoading(false);
      }
    },
    [locale],
  );

  useEffect(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => search(query), 300);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [query, search]);

  const select = (r) => {
    const name = (r.display_name || '').split(',')[0].trim() || r.display_name;
    justSelectedRef.current = true;
    onSelect({ lat: parseFloat(r.lat), lng: parseFloat(r.lon), name });
    setQuery(name);
    setOpen(false);
    setResults([]);
  };

  const clear = () => {
    setQuery('');
    setResults([]);
    setOpen(false);
    onClear?.();
  };

  useEffect(() => {
    const handle = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handle);
    return () => document.removeEventListener('mousedown', handle);
  }, []);

  useImperativeHandle(ref, () => ({
    clear: () => {
      setQuery('');
      setResults([]);
      setOpen(false);
      onClear?.();
    },
  }));

  return (
    <div className="place-search" ref={containerRef}>
      <label className="search-box">
        <svg width="15" height="15" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <circle cx="8.8" cy="8.8" r="5.8" stroke="currentColor" strokeWidth="1.5" />
          <path d="m13.2 13.2 4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
        <input
          type="search"
          placeholder={labels.placeholder}
          autoComplete="off"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => {
            if (results.length) setOpen(true);
          }}
          aria-label={labels.label}
        />
        {loading && <span className="place-search-spinner" aria-hidden="true" />}
        {query && !loading && (
          <button
            type="button"
            className="search-clear"
            onClick={clear}
            aria-label={labels.clear}
          >
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
              <path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
        )}
      </label>

      {open && (
        <ul className="place-search-results" role="listbox">
          {!loading && results.length === 0 && (
            <li className="place-search-empty">{labels.noResults}</li>
          )}
          {results.map((r) => (
            <li key={r.place_id}>
              <button type="button" onClick={() => select(r)}>
                <strong>{(r.display_name || '').split(',')[0]}</strong>
                <span>{r.display_name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
});

export default PlaceSearch;
