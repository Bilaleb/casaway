import { useEffect, useState } from 'react';
import { loadTransitData } from '../services/transitData.js';

/** Returns the normalized transit lines and stations, or null while loading. */
export function useTransitData() {
  const [data, setData] = useState(null);

  useEffect(() => {
    let cancelled = false;
    loadTransitData().then((result) => {
      if (!cancelled) setData(result);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return data;
}
