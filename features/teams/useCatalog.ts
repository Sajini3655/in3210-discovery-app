import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNetworkState } from 'expo-network';
import { useEffect, useState } from 'react';
import { loadTeams, type Team } from './api';

const cacheKey = 'discovery:teams:v1';

export function useCatalog() {
  const { isConnected, isInternetReachable } = useNetworkState();
  const offline = isConnected === false || isInternetReachable === false;
  const [teams, setTeams] = useState<Team[]>([]);
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [request, setRequest] = useState(0);

  useEffect(() => {
    let active = true;
    async function hydrate() {
      try {
        const cached = await AsyncStorage.getItem(cacheKey);
        if (active && cached) {
          const data = JSON.parse(cached);
          if (Array.isArray(data)) setTeams(data);
        }
      } catch {
        // A fresh online request can replace an unreadable cache.
      } finally {
        if (active) setReady(true);
      }
    }
    void hydrate();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!ready) return;
    if (offline) {
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError('');
    async function refresh() {
      try {
        const result = await loadTeams(controller.signal);
        if (!active) return;
        setTeams(result);
        try {
          await AsyncStorage.setItem(cacheKey, JSON.stringify(result));
        } catch {
          if (active) setError('Teams loaded, but offline storage could not be updated.');
        }
      } catch {
        if (active) setError('Could not refresh teams. Try again.');
      } finally {
        if (active) setLoading(false);
      }
    }
    void refresh();
    return () => {
      active = false;
      controller.abort();
    };
  }, [ready, offline, request]);

  return { teams, offline, loading: !ready || loading, error, retry: () => setRequest((value) => value + 1) };
}
