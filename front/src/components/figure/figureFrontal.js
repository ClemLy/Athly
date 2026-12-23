// ─── Mannequin vu de face (ou d'en haut) ──────────────────────────────────────
// Squelette symétrique : les épaules et le bassin ont une largeur. Sert aux
// mouvements qui se lisent mal de profil (cercles de bras, glissés au mur,
// Y-T-W…).

import {
  G, L, ARM, LEG, P, add, polar, lerp, lerpP, smooth, bend, flat,
} from './figureKit';

// Squelette symétrique : épaules et hanches ont une largeur.
const W = 11; // demi-largeur des épaules

const HW = 7; // demi-largeur du bassin

export function frontal(t, p = {}) {
  const pose = p.pose;
  const s = smooth(t);
  const props = [];
  const lim = (root, a, l1, b, l2) => { const m = polar(root, a, l1); return [m, polar(m, b, l2)]; };
  const standY = G - 4 - LEG + 0.6;
  const feetDown = (pelvis, spread = 1) => {
    const hpL = add(pelvis, P(-HW, 0)); const hpR = add(pelvis, P(HW, 0));
    const fL = P(100 - HW - spread, G - 3); const fR = P(100 + HW + spread, G - 3);
    return { hpL, hpR, legL: [bend(hpL, fL, L.thigh, L.shin, P(-1, 0)), fL], legR: [bend(hpR, fR, L.thigh, L.shin, P(1, 0)), fR] };
  };

  if (pose === 'proneYTW') {
    // Vu d'en haut, allongé sur le ventre, tête à droite : bras en Y, puis T, puis W
    const pelvis = P(72, 70);
    const sh = P(pelvis.x + L.torso, 70);
    const shL = add(sh, P(0, -W)); const shR = add(sh, P(0, W));
    const arm = (side) => {
      const root = side < 0 ? shL : shR;
      if (t <= 0.5) {
        const a = lerp(38, 90, smooth(t * 2));
        return lim(root, -side * a, L.upperArm, -side * a, L.forearm);
      }
      const k = smooth((t - 0.5) * 2);
      const up = lerp(90, 128, k); const fore = lerp(90, 52, k);
      return lim(root, -side * up, L.upperArm, -side * fore, L.forearm);
    };
    const hpL = add(pelvis, P(0, -HW)); const hpR = add(pelvis, P(0, HW));
    const legL = lim(hpL, 176, L.thigh, 176, L.shin);
    const legR = lim(hpR, 184, L.thigh, 184, L.shin);
    return finishFrontal({
      sh, shL, shR, hpL, hpR, armL: arm(-1), armR: arm(1), legL, legR,
      props: [{ k: 'rect', x: 12, y: 24, w: 176, h: 92, r: 8, c: 'mat' }], focus: ['back'], axis: 0, topView: true,
    });
  }

  // Debout de face : élastique, glissements au mur, cercles de bras, épaules, bassin
  const ang = 2 * Math.PI * t;
  let pelvis = P(100, standY);
  if (pose === 'hipCircles') pelvis = add(pelvis, P(4 * Math.cos(ang), 1.2 * Math.sin(ang) + 1.2));
  const lift = pose === 'shrug' ? Math.max(0, 3 * Math.sin(ang)) : 0;
  const sh = P(100, standY - L.torso - lift);
  const shL = add(sh, P(-W, 0)); const shR = add(sh, P(W, 0));
  let armL; let armR;
  if (pose === 'wallYW') {
    // Dos au mur : bras en W puis glissés en Y
    props.push({ k: 'rect', x: 34, y: 8, w: 132, h: G - 8, r: 4, c: 'mat' });
    const up = lerp(160, 118, s); const fore = lerp(95, 112, s);
    armL = lim(shL, up, L.upperArm, fore, L.forearm);
    armR = lim(shR, 180 - up, L.upperArm, 180 - fore, L.forearm);
  } else if (pose === 'armCircles') {
    const o = P(4 * Math.cos(ang), 4 * Math.sin(ang));
    armL = [polar(shL, 180, L.upperArm), add(polar(shL, 180, ARM * 0.98), o)];
    armR = [polar(shR, 0, L.upperArm), add(polar(shR, 0, ARM * 0.98), P(-o.x, o.y))];
  } else if (pose === 'hipCircles') {
    armL = [bend(shL, add(pelvis, P(-HW - 4, -4)), L.upperArm, L.forearm, P(-1, 0)), add(pelvis, P(-HW - 4, -4))];
    armR = [bend(shR, add(pelvis, P(HW + 4, -4)), L.upperArm, L.forearm, P(1, 0)), add(pelvis, P(HW + 4, -4))];
  } else {
    armL = lim(shL, 264, L.upperArm, 266, L.forearm);
    armR = lim(shR, 276, L.upperArm, 274, L.forearm);
  }
  const { hpL, hpR, legL, legR } = feetDown(pelvis);
  return finishFrontal({
    sh, shL, shR, hpL, hpR, armL, armR, legL, legR, props, focus: pose === 'wallYW' ? ['back'] : ['torso'],
    loose: pose === 'armCircles' ? ['avant-bras', 'avant-bras loin'] : undefined,
  });
}

// Formes d'un squelette de face. Gauche = arrière-plan, droite = premier plan.
function finishFrontal(o) {
  const { sh, shL, shR, hpL, hpR, armL, armR, legL, legR, props, focus = [], axis = 90, topView = false, headAt, legsBehind } = o;
  const line = (a, b, w, c) => ({ k: 'line', x1: a.x, y1: a.y, x2: b.x, y2: b.y, w, c });
  const hotArms = focus.includes('arms'); const hotLegs = focus.includes('legs');
  const shapes = [...flat(props)];
  shapes.push(line(hpL, legL[0], 11, hotLegs ? 'accentFar' : 'far'), line(legL[0], legL[1], 9.5, hotLegs ? 'accentFar' : 'far'));
  if (legsBehind) shapes.push(line(hpR, legR[0], 11, 'far'), line(legR[0], legR[1], 9.5, 'far'));
  shapes.push(line(shL, armL[0], 8, hotArms ? 'accentFar' : 'far'), line(armL[0], armL[1], 7, hotArms ? 'accentFar' : 'far'));
  const torsoC = focus.includes('torso') || focus.includes('back') ? 'torsoAccent' : 'torso';
  shapes.push({ k: 'poly', pts: [hpL, hpR, shR, shL], w: 0, c: torsoC, fill: true });
  shapes.push(line(lerpP(hpL, hpR, 0.5), lerpP(shL, shR, 0.5), 15, torsoC));
  if (!legsBehind) shapes.push(line(hpR, legR[0], 11, hotLegs ? 'accent' : 'near'), line(legR[0], legR[1], 9.5, hotLegs ? 'accent' : 'near'));
  shapes.push(line(shR, armR[0], 8.5, hotArms ? 'accent' : 'near'), line(armR[0], armR[1], 7.5, hotArms ? 'accent' : 'near'));
  const head = headAt || polar(sh, axis, L.neck + L.head);
  if (!headAt) shapes.push(line(sh, polar(sh, axis, L.neck), 6, 'torso'));
  shapes.push({ k: 'circle', cx: head.x, cy: head.y, r: L.head, c: 'head' });
  const limbs = [
    [shL, armL[0], L.upperArm, 'bras loin'], [armL[0], armL[1], L.forearm, 'avant-bras loin'],
    [shR, armR[0], L.upperArm, 'bras'], [armR[0], armR[1], L.forearm, 'avant-bras'],
    [hpL, legL[0], L.thigh, 'cuisse loin'], [legL[0], legL[1], L.shin, 'tibia loin'],
    [hpR, legR[0], L.thigh, 'cuisse'], [legR[0], legR[1], L.shin, 'tibia'],
  ];
  return {
    shapes, focus, frontal: true, topView, limbs, loose: o.loose,
    bodyPts: [hpL, hpR, shL, shR, ...armL, ...armR, ...legL, ...legR, P(head.x, head.y + L.head)],
  };
}
