import { isUnlocked } from "kissunlocklib";
import { useCallback, useEffect, useState } from "react";

export function useUnlocked() {
  const [unlocked, setUnlocked] = useState(false);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      setUnlocked(await isUnlocked());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    void isUnlocked().then((result) => {
      if (cancelled) return;
      setUnlocked(result);
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  return { unlocked, loading, refresh };
}
