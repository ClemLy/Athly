jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

import { rememberPendingEmail, readPendingEmail, clearPendingEmail } from '../pendingEmail';

it('garde l\'adresse à confirmer jusqu\'à son effacement', async () => {
  expect(await readPendingEmail()).toBe('');
  rememberPendingEmail('a@b.fr');
  expect(await readPendingEmail()).toBe('a@b.fr');
  clearPendingEmail();
  expect(await readPendingEmail()).toBe('');
});
