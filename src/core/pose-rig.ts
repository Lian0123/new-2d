import { clamp, type Parameters, type Point, type PoseRig, type Project, type Rect } from './model';

const point = (x: number, y: number): Point => ({ x: x / 1254, y: y / 1254 });
const rect = (x: number, y: number, width: number, height: number): Rect => ({ ...point(x, y), width: width / 1254, height: height / 1254 });

// Landmarks are registered to each original 1254px painting, not Hana's anatomy.
export const poseProfiles: Record<string, { rig: Project['rig']; motion: PoseRig }> = {
  sakura: {
    rig: { eyeLeft: rect(582, 196, 34, 28), eyeRight: rect(633, 214, 36, 29), mouth: rect(597, 240, 33, 30), headCenter: point(627, 237), shoulder: point(678, 337) },
    motion: { head: rect(508, 111, 254, 220), chest: rect(516, 312, 211, 200), hair: rect(508, 143, 280, 218), cloth: rect(430, 486, 493, 287), anchor: point(650, 655), armLeft: { shoulder: point(546, 332), wrist: point(544, 278), radius: .047, lift: -1.4 }, armRight: { shoulder: point(693, 362), wrist: point(812, 522), radius: .047, lift: -.65 }, limits: { upperBodySway: 2.4, headTilt: 1.8, headTurn: .0026, headNod: .002, breath: .42, hair: .42, cloth: .4, handTravel: 0 }, fixedRegions: [rect(505, 780, 280, 340)], contactHand: 'left' },
  },
  aoi: {
    rig: { eyeLeft: rect(614, 198, 34, 27), eyeRight: rect(651, 214, 31, 26), mouth: rect(628, 237, 28, 21), headCenter: point(648, 235), shoulder: point(727, 371) },
    motion: { head: rect(549, 116, 165, 187), chest: rect(581, 287, 159, 170), hair: rect(397, 242, 208, 293), cloth: rect(467, 491, 363, 255), anchor: point(660, 650), armLeft: { shoulder: point(566, 354), wrist: point(592, 461), radius: .045, lift: .65 }, armRight: { shoulder: point(729, 380), wrist: point(776, 572), radius: .041, lift: -.5 }, limits: { upperBodySway: 2.6, headTilt: 1.4, headTurn: .0022, headNod: .0019, breath: .35, hair: .4, cloth: .32, handTravel: 0 }, fixedRegions: [rect(567, 780, 282, 350)] },
  },
  yuzuki: {
    rig: { eyeLeft: rect(562, 232, 35, 28), eyeRight: rect(614, 208, 35, 28), mouth: rect(604, 258, 37, 28), headCenter: point(612, 241), shoulder: point(745, 372) },
    motion: { head: rect(507, 119, 202, 203), chest: rect(511, 329, 254, 173), hair: rect(411, 272, 404, 275), cloth: rect(620, 620, 265, 285), anchor: point(650, 639), armLeft: { shoulder: point(514, 372), wrist: point(587, 550), radius: .052, lift: 0 }, armRight: { shoulder: point(756, 377), wrist: point(759, 551), radius: .044, lift: 0 }, coupledHands: rect(550, 489, 248, 105), swayPivot: point(650, 541), limits: { upperBodySway: 1.05, headTilt: 1.3, headTurn: .0019, headNod: .0016, breath: .3, hair: .3, cloth: .19, handTravel: .001 }, fixedRegions: [rect(450, 700, 125, 405), rect(705, 930, 240, 210)] },
  },
  rin: {
    rig: { eyeLeft: rect(584, 211, 34, 28), eyeRight: rect(628, 189, 35, 27), mouth: rect(619, 232, 36, 30), headCenter: point(625, 230), shoulder: point(755, 367) },
    motion: { head: rect(530, 112, 205, 181), chest: rect(559, 309, 193, 161), hair: rect(535, 146, 203, 136), cloth: rect(533, 482, 240, 311), anchor: point(664, 802), armLeft: { shoulder: point(565, 299), wrist: point(479, 214), radius: .05, lift: -.6 }, armRight: { shoulder: point(762, 382), wrist: point(907, 540), radius: .05, lift: -.5 }, limits: { upperBodySway: 1.4, upperBodyFadeEnd: 625 / 1254, headTilt: .45, headTurn: .0012, headNod: .0009, breath: .32, hair: .25, cloth: .28, handTravel: 0 }, fixedRegions: [rect(400, 625, 190, 150), rect(600, 810, 120, 330)], contactHand: 'left', swayPivot: point(664, 600) },
  },
};

const smooth = (a: number, b: number, value: number) => { const t = clamp((value - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const region = (p: Point, box: Rect) => {
  const distance = Math.hypot((p.x - box.x - box.width / 2) / (box.width / 2), (p.y - box.y - box.height / 2) / (box.height / 2));
  return 1 - smooth(.65, 1.3, distance);
};

// A plateau is essential: feathering through the face or a held object changes
// its proportions. Only the surrounding transition bends; the interior is rigid.
const rigidRegion = (p: Point, box: Rect, feather = 1.9) => 1 - smooth(1, feather, Math.max(
  Math.abs(p.x - box.x - box.width / 2) / (box.width / 2),
  Math.abs(p.y - box.y - box.height / 2) / (box.height / 2),
));
const heldRegion = (p: Point, box: Rect) => 1 - smooth(0, .15, Math.hypot(
  Math.max(box.x - p.x, 0, p.x - box.x - box.width),
  Math.max(box.y - p.y, 0, p.y - box.y - box.height),
));
// Old portable rigs predate calibrated motion limits. Preserve their artwork
// with a conservative response instead of reusing their historical large lifts.
const safeMotionLimits = { headTilt: .7, headTurn: .001, headNod: .0008, breath: .18, hair: .12, cloth: .12, handTravel: .00025 };

/** Continuous, small pose-specific motion; feet and seated furniture stay anchored. */
export function deformPosePoint(p: Point, project: Project, pose: Parameters, time: number): Point {
  const rig = project.poseRig!;
  const limits = rig.limits ?? safeMotionLimits;
  const pivot = project.rig.headCenter;
  const headRadius = Math.hypot(
    Math.max(Math.abs(rig.head.x - pivot.x), Math.abs(rig.head.x + rig.head.width - pivot.x)),
    Math.max(Math.abs(rig.head.y - pivot.y), Math.abs(rig.head.y + rig.head.height - pivot.y)),
  );
  // Fade through the shoulder/upper torso over 351 px, rather than pinching a
  // 30 px strip at the jaw. A radial angle field also avoids rectangular seams.
  const head = 1 - smooth(headRadius, headRadius + .28, Math.hypot(p.x - pivot.x, p.y - pivot.y));
  const chest = region(p, rig.chest);
  let x = p.x, y = p.y;
  // Rotate by the blended angle instead of blending two rotated positions.
  // The latter compresses even a perfectly rigid head between its endpoints.
  // Cheek V-signs and forehead salutes move with the head. Their manual left
  // hand controls produce a coupled nod inside the same calibrated head budget.
  const contactRaise = rig.contactHand === 'left' ? clamp(pose.armRaiseLeft, 0, 1) : 0;
  const contactWave = rig.contactHand === 'left' ? clamp(pose.wristWaveLeft, -1, 1) : 0;
  const tiltInput = Math.sin(clamp(pose.angleZ / 20, -1, 1) * Math.PI / 2) + contactRaise * .6 + contactWave * .25;
  const tilt = clamp(tiltInput, -1, 1) * limits.headTilt * Math.PI / 180 * head;
  const dx = p.x - project.rig.headCenter.x, dy = p.y - project.rig.headCenter.y;
  x += dx * (Math.cos(tilt) - 1) - dy * Math.sin(tilt) + head * clamp(pose.angleX / 30, -1, 1) * limits.headTurn;
  y += dx * Math.sin(tilt) + dy * (Math.cos(tilt) - 1) + head * clamp(pose.angleY / 30 + contactRaise * .3, -1, 1) * limits.headNod;
  const free = 1 - head;
  const breath = clamp(pose.breath, 0, 1) * limits.breath * (project.settings.idleMotion ? Math.sin(time * 1.75) : 1);
  let bodyX = chest * (p.x - rig.anchor.x) * breath * .008, bodyY = -chest * breath * .002;
  const wind = clamp(pose.windStrength, 0, 1) * clamp(pose.windDirection, -1, 1);
  const hair = region(p, rig.hair) * (1 - head);
  const cloth = region(p, rig.cloth);
  bodyX += hair * .0038 * limits.hair * (clamp(pose.hairSway, -1, 1) + wind * (.7 + .2 * Math.sin(time * 2 - p.y * 5)));
  bodyX += cloth * .0032 * limits.cloth * (clamp(pose.clothSway, -1, 1) + wind * (.7 + .2 * Math.sin(time * 2.6 - p.x * 6)));
  bodyY += cloth * .0013 * limits.cloth * (p.x - rig.anchor.x) * (clamp(pose.clothSway, -1, 1) + wind);
  if (!rig.coupledHands) {
    for (const [arm, raise, wave] of [[rig.armLeft, pose.armRaiseLeft, pose.wristWaveLeft], [rig.armRight, pose.armRaise, pose.wristWave]] as const) {
      const vx = arm.wrist.x - arm.shoulder.x, vy = arm.wrist.y - arm.shoulder.y;
      const projection = ((p.x - arm.shoulder.x) * vx + (p.y - arm.shoulder.y) * vy) / Math.max(1e-8, vx * vx + vy * vy);
      const along = clamp(projection, 0, 1);
      const distance = Math.hypot(p.x - arm.shoulder.x - vx * along, p.y - arm.shoulder.y - vy * along);
      const amount = (1 - smooth(arm.radius * .65, arm.radius * 2.1, distance)) * smooth(-.2, .05, projection);
      // A hand already at the hip, cheek, or forehead cannot safely become a
      // generic full wave. Its registered shoulder arc limits both controls.
      const lift = rig.limits ? arm.lift : clamp(arm.lift, -.35, .35);
      const rotation = clamp(lift * clamp(raise, 0, 1) + clamp(wave, -1, 1) * Math.min(.8, Math.abs(lift) * .25), -3.5, 3.5) * Math.PI / 180 * amount;
      const ax = p.x - arm.shoulder.x, ay = p.y - arm.shoulder.y;
      bodyX += ax * (Math.cos(rotation) - 1) - ay * Math.sin(rotation);
      bodyY += ax * Math.sin(rotation) + ay * (Math.cos(rotation) - 1);
      bodyX += amount * clamp(pose.sleeveSwing, -1, 1) * .0005;
    }
  }
  x += free * bodyX; y += free * bodyY;
  // A gesture in an already painted pose is a coordinated upper-body sway,
  // rather than an isolated rubber limb. Its core is a single rigid transform.
  const swayInput = clamp(Math.sin(clamp(pose.angleZ / 20, -1, 1) * Math.PI / 2)
    + (clamp(pose.armRaise, 0, 1) - clamp(pose.armRaiseLeft, 0, 1)) * .65
    + (clamp(pose.wristWave, -1, 1) - clamp(pose.wristWaveLeft, -1, 1)) * .12, -1, 1);
  const swayWeight = 1 - smooth(rig.head.y + rig.head.height, rig.limits?.upperBodyFadeEnd ?? rig.anchor.y + .23, p.y);
  const sway = swayInput * (rig.limits?.upperBodySway ?? 0) * Math.PI / 180 * swayWeight;
  const swayPivot = rig.swayPivot ?? rig.anchor;
  const swayX = x - swayPivot.x, swayY = y - swayPivot.y;
  x += swayX * (Math.cos(sway) - 1) - swayY * Math.sin(sway);
  y += swayX * Math.sin(sway) + swayY * (Math.cos(sway) - 1);
  if (rig.coupledHands) {
    // The whole book and both gripping hands share one translation. Breathing,
    // cloth and hair may not alter their contact points or bend the book cover.
    const held = heldRegion(p, rig.coupledHands);
    const travelX = (clamp(pose.wristWave, -1, 1) + clamp(pose.wristWaveLeft, -1, 1)) / 2 * limits.handTravel;
    const travelY = -(clamp(pose.armRaise, 0, 1) + clamp(pose.armRaiseLeft, 0, 1)) / 2 * limits.handTravel;
    x = p.x + (x - p.x) * (1 - held) + held * travelX;
    y = p.y + (y - p.y) * (1 - held) + held * travelY;
  }
  for (const box of rig.fixedRegions ?? []) {
    const anchored = rigidRegion(p, box, 1.3);
    x = p.x + (x - p.x) * (1 - anchored);
    y = p.y + (y - p.y) * (1 - anchored);
  }
  return { x, y };
}

export { drawCalibratedPoseFace as drawPoseFace } from './pose-face';
