jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('../../api/api', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), put: jest.fn() } }));

import { RANKS, getRankInfo, getNextRankInfo } from '../../constants/ranks';
import { getRank } from '../../services/stats.service';
import { PROFILE_THEMES, getTheme, isThemeLocked } from '../profileThemes';
import { getFriendshipTitle } from '../friendshipTitles';
import { titleIcon } from '../titleIcons';
import { MAJOR_EXERCISES, findMajorExerciseByName, resolveExerciseMeta } from '../majorExercises';
import { BUILTIN_CATALOG } from '../exerciseCatalog';
import { CALI_FAMILIES } from '../calisthenics';
import { ladderOf, neighbourRung, progressionFor, familyStatus } from '../caliProgress';

describe('rangs', () => {
  it('se suivent sans trou et portent le même nom que dans les statistiques', () => {
    RANKS.forEach((r, i) => {
      if (i) expect(r.minLevel).toBe(RANKS[i - 1].maxLevel + 1);
      expect(getRankInfo(r.minLevel)).toBe(r);
      expect(getRankInfo(r.maxLevel)).toBe(r);
      expect(getRank(r.minLevel).name).toBe(r.name);
    });
  });

  it('donne le rang suivant, rien après le dernier', () => {
    expect(getNextRankInfo(5).name).toBe('Initié');
    expect(getNextRankInfo(200)).toBeNull();
  });
});

describe('thèmes de profil', () => {
  it('se débloquent au niveau, sauf le thème Unique', () => {
    expect(isThemeLocked(getTheme('legend'), 170)).toBe(true);
    expect(isThemeLocked(getTheme('legend'), 171)).toBe(false);
    expect(isThemeLocked(getTheme('blood_sang'), 200)).toBe(true);
    expect(isThemeLocked(getTheme('blood_sang'), 1, ['THEME_BLOODSANG'])).toBe(false);
  });

  it('un thème inconnu retombe sur le premier', () => {
    expect(getTheme('inconnu')).toBe(PROFILE_THEMES[0]);
  });
});

it('titres : niveau d\'amitié borné, icône par défaut', () => {
  expect(getFriendshipTitle(0).label).toBe('Nouveaux Partenaires');
  expect(getFriendshipTitle(9).label).toBe('Âmes Sœurs de Muscle');
  expect(titleIcon('PR_HEAVY_100')).toBe('barbell-outline');
  expect(titleIcon('INCONNU')).toBe('ribbon-outline');
});

describe('exercices phares', () => {
  it('se retrouvent sans accent ni majuscule', () => {
    expect(findMajorExerciseByName('developpe couche')).toBe(MAJOR_EXERCISES[0]);
    expect(findMajorExerciseByName('')).toBeNull();
  });

  it('un autre exercice prend le groupe du catalogue, un inconnu une icône neutre', () => {
    const other = BUILTIN_CATALOG.find((e) => !findMajorExerciseByName(e.name));
    expect(resolveExerciseMeta(other.name).group).toBe(other.targetMuscleGroup);
    expect(resolveExerciseMeta('Exercice inventé')).toMatchObject({ group: null, icon: expect.any(String) });
  });
});

describe('échelles de calisthénie', () => {
  const ladder = ladderOf(CALI_FAMILIES[0].id);
  const [first, second] = ladder;
  const top = first.target[1];
  const session = (day, value, n = 2) => ({
    id: `s${day}`,
    date: new Date(2026, 5, day).toISOString(),
    exercises: [{ name: first.name, sets: Array.from({ length: n }, () => ({ completed: true, [first.tracking === 'time' ? 'seconds' : 'reps']: value })) }],
  });

  it('vont du plus facile au plus dur', () => {
    CALI_FAMILIES.forEach((f) => {
      const rungs = ladderOf(f.id).map((e) => e.rung);
      expect(rungs.length).toBeGreaterThan(0);
      expect(rungs).toEqual([...rungs].sort((a, b) => a - b));
    });
    expect(ladderOf('inconnue')).toEqual([]);
    expect(neighbourRung(first)).toBe(second);
    expect(neighbourRung({ name: second.name }, -1)).toBe(first);
    expect(neighbourRung(ladder[ladder.length - 1])).toBeNull();
    expect(neighbourRung({ name: 'Squat' })).toBeNull();
  });

  it('proposent le niveau suivant après deux séances au plafond', () => {
    expect(progressionFor([session(1, top), session(3, top)], first)).toEqual({ next: second, streak: 2 });
    expect(progressionFor([session(1, top)], first)).toBeNull();
    expect(progressionFor([session(1, top), session(3, top - 1)], first)).toBeNull();
    expect(progressionFor([session(1, top), session(3, top, 1)], first)).toBeNull();
    expect(progressionFor([], { name: 'Squat' })).toBeNull();
  });

  it('résument où on en est dans chaque famille', () => {
    const [status, ...others] = familyStatus([session(1, top), session(3, top)]);
    expect(status).toMatchObject({ current: first, next: second, lastDate: session(3, top).date });
    others.filter((s) => !s.ladder.includes(first)).forEach((s) => expect(s.current).toBeNull());
  });
});
