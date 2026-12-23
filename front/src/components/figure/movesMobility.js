// ─── Debout et mobilité ───────────────────────────────────────────────────────
// Échauffements debout, élastiques, étirements au sol.

import {
  G, L, ARM, LEG, P, add, polar, angleOf, lerp, lerpP, smooth, lerpA, circles, reachAlong,
  topHip, flatFoot, body, prop,
} from './figureKit';
import { frontal } from './figureFrontal';

// Debout : marche sur place, menton, balancés, élastiques, étirements…
export function standing(t, p = {}) {
  const move = p.move || 'march';
  if (move === 'armcircles') return frontal(t, { pose: 'armCircles' });
  if (move === 'shouldercircles') return frontal(t, { pose: 'shrug' });
  if (move === 'wallslide') return frontal(t, { pose: 'wallYW' });
  if (move === 'hipcircles') return frontal(t, { pose: 'hipCircles' });
  const s = smooth(t);
  const foot = flatFoot(100);
  let hip = P(99, topHip(99, [foot.ankle]));
  let shoulder = polar(hip, 90, L.torso);
  let handN = polar(shoulder, 266, ARM * 0.97);
  let handF;
  let ankleN = foot.ankle; let ankleF = foot.ankle; let toeN = foot.toe; let toeF = foot.toe;
  let kneeNAt; let elbow = 'cw'; let elbowF; let kneeF;
  let neck = 90; let head;
  const props = [];
  if (move === 'march') {
    kneeNAt = polar(hip, lerpA(270, 342, s), L.thigh);
    ankleN = polar(kneeNAt, lerpA(270, 262, s), L.shin);
    toeN = lerp(0, -12, s);
    handN = polar(shoulder, lerp(266, 238, s), ARM * 0.92);
    handF = polar(shoulder, lerp(266, 300, s), ARM * 0.92);
  }
  if (move === 'chintuck') head = add(polar(shoulder, 90, L.neck + L.head), P(lerp(1.5, -3.5, s), lerp(0, 0.6, s)));
  if (move === 'legswing') {
    // Main éloignée posée sur un appui à côté de soi, jambe proche qui balance
    props.push(prop.pole(shoulder.x + 24));
    handF = P(shoulder.x + 22, shoulder.y + 10);
    ankleN = polar(hip, lerp(244, 314, s), LEG - 0.8);
    toeN = angleOf(hip, ankleN) + 90;
  }
  if (move === 'bandrow') {
    const anchor = P(178, G - 64);
    handN = polar(shoulder, lerp(338, 296, s), lerp(ARM * 0.97, 15, s));
    props.push(prop.anchor(anchor), prop.band(anchor, handN));
  }
  if (move === 'calfstretch') {
    props.push(prop.wall(150));
    const front = flatFoot(124); const back = flatFoot(76);
    ankleN = front.ankle; toeN = front.toe; ankleF = back.ankle; toeF = back.toe;
    hip = circles(back.ankle, LEG - 0.6, front.ankle, LEG - 7, 'up');
    shoulder = polar(hip, 64, L.torso);
    handN = P(149, shoulder.y + 4);
  }
  if (move === 'hamstring') {
    // Jambe avant tendue talon au sol, buste penché, mains qui glissent le long de la jambe
    const front = { ankle: P(128, G - 4) };
    const back = flatFoot(98);
    ankleN = front.ankle; toeN = 74; ankleF = back.ankle; toeF = back.toe;
    hip = circles(front.ankle, LEG - 0.6, back.ankle, LEG - 6, 'up');
    shoulder = polar(hip, lerp(84, 30, s), L.torso);
    handN = reachAlong(shoulder, hip, front.ankle, ARM * 0.96);
    handN = lerpP(add(hip, P(8, -4)), handN, s);
  }
  const j = body({
    hip, shoulder, handN, handF, ankleN, ankleF, toeN, toeF, kneeNAt, elbow, elbowF, kneeF, neck, head,
  });
    return { j, props, focus: p.focus || ['torso'] };
}

// Fente avec un genou au sol : fléchisseurs de hanche, « plus bel étirement »
export function lungeStretch(t, p = {}) {
  const s = smooth(t);
  const backKnee = P(70, G - 5);
  const backAnkle = P(backKnee.x - L.shin * 0.97, G - 6);
  const front = flatFoot(112);
  const hip = polar(backKnee, lerp(84, 64, s), L.thigh);
  const shoulder = polar(hip, p.rotate ? 80 : 88, L.torso);
  let handN = add(hip, P(9, -2));
  if (p.rotate) handN = polar(shoulder, lerpA(300, 94, s), ARM * 0.96);
  const j = body({
    hip, shoulder, handN, handF: add(hip, P(9, -2)), ankleN: front.ankle, toeN: front.toe, ankleF: backAnkle,
    toeF: P(backAnkle.x - 7.6, G - 2.5), kneeFAt: backKnee, neck: 88,
  });
  return { j, props: [prop.mat(30, 170)], focus: ['legs'] };
}
