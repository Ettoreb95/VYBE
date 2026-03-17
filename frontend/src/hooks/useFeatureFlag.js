import { useEffect, useState } from 'react';

export default function useFeatureFlag(flagName) {
  const [enabled, setEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!flagName) return;
    let cancelled = false;
    setLoading(true);
    setError(null);

    const url = `/api/flags/${encodeURIComponent(flagName)}`;
    fetch(url, { credentials: 'include' })
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        return res.json();
      })
      .then((data) => {
        if (cancelled) return;
        setEnabled(Boolean(data?.enabled));
      })
      .catch(() => {
        if (cancelled) return;
        setEnabled(false);
        setError('unavailable');
      })
      .finally(() => {
        if (cancelled) return;
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [flagName]);

  return { enabled, loading, error };
}
