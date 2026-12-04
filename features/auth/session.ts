import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const sessionKey = 'discovery.auth.v1';
const sessionMinutes = 60;

export type Session = { name: string; token: string; expiresAt: number };

async function post(path: string, fields: Record<string, string | number>) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch('https://dummyjson.com' + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(fields),
      signal: controller.signal,
    });
    if (!response.ok) {
      const rejectedLogin = path === '/auth/login' && [400, 401].includes(response.status);
      throw new Error(rejectedLogin
        ? 'Check your username and password.'
        : 'The account service is unavailable. Try again.');
    }
    return await response.json();
  } finally {
    clearTimeout(timeout);
  }
}

export async function signIn(username: string, password: string): Promise<Session> {
  const user = await post('/auth/login', { username, password, expiresInMins: sessionMinutes });
  if (typeof user.accessToken !== 'string' || !user.accessToken) {
    throw new Error('Sign-in did not return a session.');
  }
  const session = {
    name: typeof user.firstName === 'string' && user.firstName ? user.firstName : username,
    token: user.accessToken,
    expiresAt: Date.now() + sessionMinutes * 60000,
  };
  if (Platform.OS !== 'web') await SecureStore.setItemAsync(sessionKey, JSON.stringify(session));
  return session;
}

export async function register(name: string, username: string, password: string) {
  await post('/users/add', { firstName: name, username, password });
}

export async function clearSession() {
  if (Platform.OS !== 'web') await SecureStore.deleteItemAsync(sessionKey);
}

export async function restoreSession(): Promise<Session | null> {
  if (Platform.OS === 'web') return null;
  const value = await SecureStore.getItemAsync(sessionKey);
  if (!value) return null;
  const session: Partial<Session> = JSON.parse(value);
  if (typeof session?.name === 'string' && typeof session.token === 'string'
    && typeof session.expiresAt === 'number' && session.expiresAt > Date.now()) {
    return session as Session;
  }
  await clearSession();
  return null;
}
