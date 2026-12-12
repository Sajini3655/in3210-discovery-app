import { beforeEach, expect, jest, test } from '@jest/globals';
import * as SecureStore from 'expo-secure-store';
import { restoreSession } from './session';

jest.mock('expo-secure-store', () => ({
  deleteItemAsync: jest.fn(),
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
}));
jest.mock('react-native', () => ({ Platform: { OS: 'ios' } }));

beforeEach(() => { jest.clearAllMocks(); });

test('restores a valid, unexpired native session', async () => {
  const session = { name: 'Emily', token: 'access-token', expiresAt: Date.now() + 60_000 };
  jest.mocked(SecureStore.getItemAsync).mockResolvedValueOnce(JSON.stringify(session));

  await expect(restoreSession()).resolves.toEqual(session);
  expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
});

test('clears malformed and invalid native sessions before returning to sign in', async () => {
  jest.mocked(SecureStore.getItemAsync).mockResolvedValueOnce('{');
  await expect(restoreSession()).resolves.toBeNull();

  jest.mocked(SecureStore.getItemAsync).mockResolvedValueOnce(JSON.stringify({
    name: '',
    token: 'access-token',
    expiresAt: Date.now() + 60_000,
  }));
  await expect(restoreSession()).resolves.toBeNull();

  jest.mocked(SecureStore.getItemAsync).mockResolvedValueOnce(JSON.stringify({
    name: 'Emily',
    token: 'expired-token',
    expiresAt: Date.now() - 1,
  }));
  await expect(restoreSession()).resolves.toBeNull();

  expect(SecureStore.deleteItemAsync).toHaveBeenCalledTimes(3);
  expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith('discovery.auth.v1');
});

test('does not silently hide SecureStore read or cleanup failures', async () => {
  jest.mocked(SecureStore.getItemAsync).mockRejectedValueOnce(new Error('SecureStore unavailable'));
  await expect(restoreSession()).rejects.toThrow('SecureStore unavailable');

  jest.mocked(SecureStore.getItemAsync).mockResolvedValueOnce('invalid JSON');
  jest.mocked(SecureStore.deleteItemAsync).mockRejectedValueOnce(new Error('SecureStore delete failed'));
  await expect(restoreSession()).rejects.toThrow('SecureStore delete failed');
});
