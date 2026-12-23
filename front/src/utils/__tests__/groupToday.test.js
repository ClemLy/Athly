import { groupToday } from '../groupToday';

const m = (id, weatherStatus) => ({ _id: id, pseudo: id, weatherStatus });

describe('groupToday', () => {
  test('compte les séances faites et nomme les membres attendus', () => {
    expect(groupToday([m('A', 'done'), m('B', 'ready'), m('C', 'sleeping')], 'B'))
      .toMatchObject({ doneCount: 1, allDone: false, missing: ['toi', 'C'], hasHidden: false });
  });

  test("un membre sans activité visible n'est ni compté ni nommé, et ne bloque pas la validation", () => {
    const today = groupToday([m('A', 'done'), m('Bloqué', null)], 'A');
    expect(today).toMatchObject({ doneCount: 1, allDone: true, missing: [], hasHidden: true });
    expect(today.visible).toHaveLength(1);
  });

  test('un groupe vide ne se valide pas', () => {
    expect(groupToday([], 'A').allDone).toBe(false);
    expect(groupToday(undefined, 'A').allDone).toBe(false);
  });
});
