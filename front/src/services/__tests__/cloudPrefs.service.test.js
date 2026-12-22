jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('../../api/api', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), put: jest.fn() } }));

import AsyncStorage from '@react-native-async-storage/async-storage';
import { prefsCloud, savePref, seedFromProfile } from '../cloudPrefs.service';

const user = { equippedFrame: { shapeId: 'hex', colorId: null }, showcasedAchievements: ['a', 'b', 'c', 'd'] };

beforeEach(() => AsyncStorage.clear());

it('reprend le cadre et la vitrine du compte sur un nouvel appareil', async () => {
  expect(await seedFromProfile(user)).toEqual({ frame: true, featured: true });
  expect(await AsyncStorage.getItem('athly:avatarShape:v1')).toBe('hex');
  expect(await AsyncStorage.getItem('athly:avatarColor:v1')).toBe('none');
  expect(JSON.parse(await AsyncStorage.getItem('athly:pref:featuredTrophies:v1'))).toEqual(['a', 'b', 'c']);
});

it('ne remplace pas ce qui est déjà choisi sur l\'appareil', async () => {
  await AsyncStorage.setItem('athly:avatarShape:v1', 'crown');
  await AsyncStorage.setItem('athly:pref:featuredTrophies:v1', '[]');
  expect(await seedFromProfile(user)).toEqual({ frame: false, featured: false });
  expect(await AsyncStorage.getItem('athly:avatarShape:v1')).toBe('crown');
});

it('ne fait rien sans profil', async () => {
  expect(await seedFromProfile(null)).toEqual({ frame: false, featured: false });
  expect(await seedFromProfile({})).toEqual({ frame: false, featured: false });
});

it('transmet au compte les préférences connues seulement', async () => {
  const markPut = jest.spyOn(prefsCloud, 'markPut').mockResolvedValue();
  await savePref('inconnue', 'x');
  expect(markPut).not.toHaveBeenCalled();
  await savePref('practice', 3);
  expect(markPut).toHaveBeenCalledWith({ id: 'practice', value: '3' });
});
