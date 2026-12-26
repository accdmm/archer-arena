import type Phaser from 'phaser';
import type { AccessoryId, ArcherLook, HatId, Species } from '../../sim/types';
import { COLORS } from '../palette';

export interface ArcherSpriteOptions {
  /** Extra scale multiplier (1 = default size). */
  scale?: number;
  /** Draw the body in flat white (hit flash). */
  flash?: boolean;
  /** Bow pulled back by this many units (shoot recoil). */
  recoil?: number;
  /** Vertical bob offset in units (walk bob). */
  bob?: number;
  /** Bright white rim so the player's own archer pops out from bots and blocks. */
  outline?: boolean;
  /** 一二 / 布布 species, hat and accessory. */
  look?: ArcherLook;
}

/** Visual radius multiplier over the 20-unit collision radius (close to the 弓箭手大作战 hero size). */
const VISUAL_SCALE = 1.3;
/** Thick dark-brown sticker outline shared by every 一二布布-style character. */
const OUTLINE = 0x4a2c20;
const EYE = 0x33221a;
const BLUSH = 0xffa9b8;

const DEFAULT_LOOK: ArcherLook = { species: 'yier', hat: 'none', accessory: 'none' };

interface SpeciesStyle {
  /** Head fill. */
  fur: number;
  /** Ear fill (一二 has dark brown ears, 布布 orange ones). */
  ear: number;
  /** Body fill peeking out behind the head. */
  body: number;
}

const SPECIES_STYLE: Record<Species, SpeciesStyle> = {
  // 一二: round white panda with dark brown ears.
  yier: { fur: 0xfffaf2, ear: 0x4b3226, body: 0xf1e8db },
  // 布布: round orange-brown bear.
  bubu: { fur: 0xf7a55c, ear: 0xf7a55c, body: 0xed9148 },
};

/** Maps head-local coordinates (forward f, right-of-facing r, in sprite units) to world coordinates. */
type Pt = (f: number, r: number) => [number, number];

function fillLocal(g: Phaser.GameObjects.Graphics, pt: Pt, s: number, f: number, r: number, radius: number): void {
  const [cx, cy] = pt(f, r);
  g.fillCircle(cx, cy, radius * s);
}

function strokeLocal(
  g: Phaser.GameObjects.Graphics,
  pt: Pt,
  s: number,
  f: number,
  r: number,
  radius: number,
): void {
  const [cx, cy] = pt(f, r);
  g.strokeCircle(cx, cy, radius * s);
}

function lineLocal(g: Phaser.GameObjects.Graphics, pt: Pt, f1: number, r1: number, f2: number, r2: number): void {
  const [x1, y1] = pt(f1, r1);
  const [x2, y2] = pt(f2, r2);
  g.lineBetween(x1, y1, x2, y2);
}

function fillPoly(g: Phaser.GameObjects.Graphics, pts: [number, number][]): void {
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.closePath();
  g.fillPath();
}

function strokePoly(g: Phaser.GameObjects.Graphics, pts: [number, number][]): void {
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.closePath();
  g.strokePath();
}

function starPoints(
  pt: Pt,
  f0: number,
  r0: number,
  outer: number,
  inner: number,
  points = 5,
): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < points * 2; i++) {
    const rad = i % 2 === 0 ? outer : inner;
    const a = -Math.PI / 2 + (i * Math.PI) / points;
    out.push(pt(f0 + Math.cos(a) * rad, r0 + Math.sin(a) * rad));
  }
  return out;
}

/** Hats sit on the back half of the round head so the face stays readable. */
function drawHat(
  g: Phaser.GameObjects.Graphics,
  hat: HatId,
  pt: Pt,
  s: number,
  style: SpeciesStyle,
): void {
  switch (hat) {
    case 'none':
      return;
    case 'topHat': {
      g.fillStyle(OUTLINE, 1);
      fillLocal(g, pt, s, -7, 0, 12.6);
      g.fillStyle(0x2f2b36, 1);
      fillLocal(g, pt, s, -7, 0, 10.3);
      g.fillStyle(0x413b4c, 1);
      fillLocal(g, pt, s, -7, 0, 7);
      g.lineStyle(2.2 * s, 0xe0a83c, 1);
      strokeLocal(g, pt, s, -7, 0, 5.1);
      break;
    }
    case 'partyHat': {
      g.fillStyle(OUTLINE, 1);
      fillLocal(g, pt, s, -7, 0, 13);
      g.fillStyle(0xff5fa2, 1);
      fillLocal(g, pt, s, -7, 0, 10.9);
      g.lineStyle(2 * s, 0xffe066, 1);
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3;
        lineLocal(g, pt, -7 + Math.cos(a) * 2, Math.sin(a) * 2, -7 + Math.cos(a) * 10, Math.sin(a) * 10);
      }
      g.fillStyle(0xffffff, 1);
      fillLocal(g, pt, s, -7, 0, 3.1);
      break;
    }
    case 'strawHat': {
      g.fillStyle(OUTLINE, 1);
      fillLocal(g, pt, s, -8.5, 0, 16.6);
      g.fillStyle(0xf2d27a, 1);
      fillLocal(g, pt, s, -8.5, 0, 14.2);
      g.lineStyle(2 * s, 0xb98a3c, 0.9);
      strokeLocal(g, pt, s, -8.5, 0, 11.8);
      g.fillStyle(0xe6bd5a, 1);
      fillLocal(g, pt, s, -8.5, 0, 8.2);
      g.lineStyle(2.8 * s, 0xd94b4b, 1);
      strokeLocal(g, pt, s, -8.5, 0, 9);
      break;
    }
    case 'mushroomCap': {
      g.fillStyle(OUTLINE, 1);
      fillLocal(g, pt, s, -7, 0, 15.4);
      g.fillStyle(0xe8453c, 1);
      fillLocal(g, pt, s, -7, 0, 13.2);
      g.fillStyle(0xfff6ea, 1);
      fillLocal(g, pt, s, -13, -6.5, 2.5);
      fillLocal(g, pt, s, -6, 6.5, 2.1);
      fillLocal(g, pt, s, -2, -5.5, 1.9);
      fillLocal(g, pt, s, -14, 4.5, 1.9);
      fillLocal(g, pt, s, -7, -0.5, 1.7);
      break;
    }
    case 'bow': {
      g.fillStyle(0xff6f9c, 1);
      g.fillTriangle(...pt(-13, 0), ...pt(-21, -14), ...pt(-4, -13));
      g.fillTriangle(...pt(-13, 0), ...pt(-21, 14), ...pt(-4, 13));
      g.lineStyle(2 * s, OUTLINE, 1);
      g.strokeTriangle(...pt(-13, 0), ...pt(-21, -14), ...pt(-4, -13));
      g.strokeTriangle(...pt(-13, 0), ...pt(-21, 14), ...pt(-4, 13));
      g.fillStyle(0xe84a7d, 1);
      fillLocal(g, pt, s, -13, 0, 3.6);
      break;
    }
    case 'bunnyEars': {
      for (const side of [-1, 1]) {
        g.lineStyle(11.5 * s, OUTLINE, 1);
        lineLocal(g, pt, -7, side * 9.5, -27, side * 13);
        g.fillStyle(OUTLINE, 1);
        fillLocal(g, pt, s, -27, side * 13, 5.75);
        g.lineStyle(7.5 * s, style.fur, 1);
        lineLocal(g, pt, -7, side * 9.5, -27, side * 13);
        g.fillStyle(style.fur, 1);
        fillLocal(g, pt, s, -27, side * 13, 3.75);
        g.lineStyle(2.4 * s, 0xffb3c1, 1);
        lineLocal(g, pt, -9.5, side * 9.9, -23, side * 12.3);
      }
      break;
    }
    case 'catEars': {
      for (const side of [-1, 1]) {
        g.fillStyle(style.ear, 1);
        g.fillTriangle(...pt(5, side * 19.5), ...pt(-7, side * 18), ...pt(1, side * 7.5));
        g.lineStyle(2.2 * s, OUTLINE, 1);
        g.strokeTriangle(...pt(5, side * 19.5), ...pt(-7, side * 18), ...pt(1, side * 7.5));
        g.fillStyle(0xffb3c1, 1);
        g.fillTriangle(...pt(3, side * 17.2), ...pt(-3.5, side * 16.3), ...pt(1.2, side * 11));
      }
      break;
    }
    case 'beanie': {
      g.fillStyle(OUTLINE, 1);
      fillLocal(g, pt, s, -7, 0, 15.4);
      g.fillStyle(0x3b9c96, 1);
      fillLocal(g, pt, s, -7, 0, 13.2);
      g.lineStyle(2.8 * s, 0x63c2bb, 1);
      strokeLocal(g, pt, s, -7, 0, 10.6);
      g.lineStyle(2 * s, 0x2f7f7a, 0.9);
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3;
        lineLocal(g, pt, -7 + Math.cos(a) * 3.6, Math.sin(a) * 3.6, -7 + Math.cos(a) * 9.6, Math.sin(a) * 9.6);
      }
      g.fillStyle(OUTLINE, 1);
      fillLocal(g, pt, s, -7, 0, 4.8);
      g.fillStyle(0xffffff, 1);
      fillLocal(g, pt, s, -7, 0, 3.5);
      break;
    }
    case 'gradCap': {
      const quad: [number, number][] = [pt(4.5, 11.5), pt(4.5, -11.5), pt(-18.5, -11.5), pt(-18.5, 11.5)];
      g.fillStyle(0x24252e, 1);
      fillPoly(g, quad);
      g.lineStyle(2.2 * s, OUTLINE, 1);
      strokePoly(g, quad);
      g.fillStyle(0xf0b429, 1);
      fillLocal(g, pt, s, -7, 0, 2.5);
      g.lineStyle(2.2 * s, 0xf0b429, 1);
      lineLocal(g, pt, -7, 0, 3.5, 10);
      g.fillStyle(0xf0b429, 1);
      fillLocal(g, pt, s, 4, 10.8, 2.3);
      break;
    }
    case 'cowboyHat': {
      g.fillStyle(OUTLINE, 1);
      fillLocal(g, pt, s, -8, 0, 17.2);
      g.fillStyle(0xa5713f, 1);
      fillLocal(g, pt, s, -8, 0, 14.8);
      g.fillStyle(0x845631, 1);
      fillLocal(g, pt, s, -8, 0, 8.6);
      g.lineStyle(2.6 * s, 0xf0c04a, 1);
      strokeLocal(g, pt, s, -8, 0, 9.2);
      break;
    }
    case 'flowerCrown': {
      const colors = [0xff8fb1, 0xffd23f, 0xffffff, 0xa78bfa];
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + 0.3;
        const cf = -5 + Math.cos(a) * 14.5;
        const cr = Math.sin(a) * 14.5;
        g.fillStyle(colors[k % colors.length], 1);
        for (let p = 0; p < 5; p++) {
          const pa = (p / 5) * Math.PI * 2;
          fillLocal(g, pt, s, cf + Math.cos(pa) * 3.2, cr + Math.sin(pa) * 3.2, 2.4);
        }
        g.fillStyle(0xffd23f, 1);
        fillLocal(g, pt, s, cf, cr, 2.0);
      }
      break;
    }
  }
}

/** Accessories worn around the head rim (scarf, bow tie, headphones, flower). */
function drawHeadAccessory(
  g: Phaser.GameObjects.Graphics,
  accessory: AccessoryId,
  pt: Pt,
  s: number,
): void {
  switch (accessory) {
    case 'scarf': {
      g.lineStyle(10.5 * s, OUTLINE, 1);
      lineLocal(g, pt, -15, -11.5, -15, 11.5);
      g.lineStyle(7 * s, 0xd94b4b, 1);
      lineLocal(g, pt, -15, -11.5, -15, 11.5);
      g.lineStyle(9 * s, OUTLINE, 1);
      lineLocal(g, pt, -16, 7, -25, 13);
      g.lineStyle(5.6 * s, 0xd94b4b, 1);
      lineLocal(g, pt, -16, 7, -25, 13);
      g.lineStyle(2 * s, 0xd94b4b, 1);
      lineLocal(g, pt, -25, 13, -28, 10);
      lineLocal(g, pt, -25, 13, -27, 16);
      break;
    }
    case 'bowTie': {
      g.fillStyle(0x3d7bd9, 1);
      g.fillTriangle(...pt(-17, 0), ...pt(-25, -10), ...pt(-12, -9));
      g.fillTriangle(...pt(-17, 0), ...pt(-25, 10), ...pt(-12, 9));
      g.lineStyle(1.8 * s, OUTLINE, 1);
      g.strokeTriangle(...pt(-17, 0), ...pt(-25, -10), ...pt(-12, -9));
      g.strokeTriangle(...pt(-17, 0), ...pt(-25, 10), ...pt(-12, 9));
      g.fillStyle(0x2f62b5, 1);
      fillLocal(g, pt, s, -17, 0, 3.2);
      break;
    }
    case 'headphones': {
      g.lineStyle(4.5 * s, 0x2f3542, 1);
      const steps = 8;
      for (let i = 0; i < steps; i++) {
        const a0 = Math.PI * (0.62 + (0.76 * i) / steps);
        const a1 = Math.PI * (0.62 + (0.76 * (i + 1)) / steps);
        lineLocal(
          g,
          pt,
          Math.cos(a0) * 21.5,
          Math.sin(a0) * 21.5,
          Math.cos(a1) * 21.5,
          Math.sin(a1) * 21.5,
        );
      }
      for (const side of [-1, 1]) {
        g.fillStyle(OUTLINE, 1);
        fillLocal(g, pt, s, -1, side * 20.5, 7);
        g.fillStyle(0x3c4354, 1);
        fillLocal(g, pt, s, -1, side * 20.5, 5.4);
        g.fillStyle(0xff5a5a, 1);
        fillLocal(g, pt, s, -1, side * 20.5, 2.7);
      }
      break;
    }
    case 'flower': {
      const cf = 0.5;
      const cr = 16;
      g.fillStyle(0xffffff, 1);
      for (let p = 0; p < 5; p++) {
        const pa = (p / 5) * Math.PI * 2 + 0.4;
        fillLocal(g, pt, s, cf + Math.cos(pa) * 3.6, cr + Math.sin(pa) * 3.6, 2.9);
      }
      g.fillStyle(0xffd23f, 1);
      fillLocal(g, pt, s, cf, cr, 2.3);
      break;
    }
    default:
      break;
  }
}

/** Face: blush, dot eyes, tiny mouth, plus the face-worn accessories. */
function drawFace(
  g: Phaser.GameObjects.Graphics,
  accessory: AccessoryId,
  pt: Pt,
  s: number,
): void {
  g.fillStyle(BLUSH, 0.92);
  fillLocal(g, pt, s, 0.5, 12.6, 4.3);
  fillLocal(g, pt, s, 0.5, -12.6, 4.3);

  if (accessory === 'mask') {
    g.lineStyle(2.4 * s, 0x6ba9cc, 1);
    lineLocal(g, pt, 10.5, -7.5, 5, -16);
    lineLocal(g, pt, 10.5, 7.5, 5, 16);
    g.fillStyle(0x9fd4f0, 1);
    fillLocal(g, pt, s, 11.8, 0, 7.3);
    g.lineStyle(2.2 * s, 0x6ba9cc, 1);
    strokeLocal(g, pt, s, 11.8, 0, 7.3);
  }

  if (accessory === 'eyepatch') {
    g.lineStyle(2.4 * s, 0x2a2a2a, 1);
    lineLocal(g, pt, 7, -19, 7, 19.5);
  }

  const eye = (side: 1 | -1): void => {
    g.fillStyle(EYE, 1);
    fillLocal(g, pt, s, 7, side * 8.2, 3.2);
    g.fillStyle(0xffffff, 0.9);
    fillLocal(g, pt, s, 8.2, side * 7.3, 1.05);
  };
  eye(-1);
  if (accessory !== 'eyepatch') eye(1);
  if (accessory === 'eyepatch') {
    g.fillStyle(0x2a2a2a, 1);
    fillLocal(g, pt, s, 7, 8.2, 5.9);
    g.fillStyle(0xffffff, 0.22);
    fillLocal(g, pt, s, 8.6, 9.6, 1.6);
  }

  if (accessory !== 'mask') {
    g.fillStyle(EYE, 1);
    fillLocal(g, pt, s, 12.4, 0, 1.7);
  }

  switch (accessory) {
    case 'glasses': {
      g.fillStyle(0xffffff, 0.25);
      fillLocal(g, pt, s, 7, 8.2, 6.1);
      fillLocal(g, pt, s, 7, -8.2, 6.1);
      g.lineStyle(2.3 * s, 0x2a2a2a, 1);
      strokeLocal(g, pt, s, 7, 8.2, 6.2);
      strokeLocal(g, pt, s, 7, -8.2, 6.2);
      lineLocal(g, pt, 7, 2.2, 7, -2.2);
      lineLocal(g, pt, 7, 14.4, 1.5, 17.2);
      lineLocal(g, pt, 7, -14.4, 1.5, -17.2);
      break;
    }
    case 'sunglasses': {
      g.fillStyle(0x23262e, 1);
      fillLocal(g, pt, s, 7.2, 8.2, 5.8);
      fillLocal(g, pt, s, 7.2, -8.2, 5.8);
      g.lineStyle(2.6 * s, 0x23262e, 1);
      lineLocal(g, pt, 7.2, 2.6, 7.2, -2.6);
      lineLocal(g, pt, 7.2, 13.8, 1.5, 17);
      lineLocal(g, pt, 7.2, -13.8, 1.5, -17);
      g.fillStyle(0xffffff, 0.35);
      fillLocal(g, pt, s, 8.6, 9.8, 1.3);
      fillLocal(g, pt, s, 8.6, -6.6, 1.3);
      break;
    }
    case 'monocle': {
      g.lineStyle(2.6 * s, 0xe0a83c, 1);
      strokeLocal(g, pt, s, 7, 8.2, 6.7);
      lineLocal(g, pt, 7, 15, -2, 18.5);
      lineLocal(g, pt, -2, 18.5, -11, 14.5);
      break;
    }
    case 'bandaid': {
      g.lineStyle(7 * s, 0xc98e4b, 1);
      lineLocal(g, pt, 0.2, 11.2, 2.8, 15.2);
      g.lineStyle(4.2 * s, 0xf5cf9c, 1);
      lineLocal(g, pt, 0.2, 11.2, 2.8, 15.2);
      g.fillStyle(0xd9a86a, 1);
      fillLocal(g, pt, s, 1.5, 13.2, 1.5);
      break;
    }
    case 'starHairpin': {
      const pts = starPoints(pt, 3, 15.2, 6.2, 2.9);
      g.fillStyle(0xffd23f, 1);
      fillPoly(g, pts);
      g.lineStyle(1.6 * s, OUTLINE, 1);
      strokePoly(g, pts);
      break;
    }
    default:
      break;
  }
}

function drawWings(g: Phaser.GameObjects.Graphics, pt: Pt, s: number): void {
  for (const side of [-1, 1]) {
    g.fillStyle(OUTLINE, 1);
    fillLocal(g, pt, s, -14, side * 15, 7.5);
    fillLocal(g, pt, s, -22, side * 18, 6.2);
    fillLocal(g, pt, s, -27, side * 19, 4.6);
    g.fillStyle(0xffffff, 1);
    fillLocal(g, pt, s, -14, side * 15, 5.8);
    fillLocal(g, pt, s, -22, side * 18, 4.6);
    fillLocal(g, pt, s, -27, side * 19, 3.2);
  }
}

/**
 * Top-down 一二 / 布布 round bear: shadow, quiver, body, two round ears, big
 * round head with a thick sticker outline, a hat, an accessory, a face whose
 * dot eyes/blush/mouth follow the aim direction, and the bow in front.
 */
export function drawArcher(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  angle: number,
  isPlayer: boolean,
  opts: ArcherSpriteOptions = {},
): void {
  const s = (opts.scale ?? 1) * VISUAL_SCALE;
  const look = opts.look ?? DEFAULT_LOOK;
  const style = SPECIES_STYLE[look.species];
  const flash = opts.flash === true;
  const outline = opts.outline ?? isPlayer;
  const fx = Math.cos(angle);
  const fy = Math.sin(angle);
  const rx = -fy;
  const ry = fx;
  const by = y + (opts.bob ?? 0);
  const pt: Pt = (f, r) => [x + (fx * f + rx * r) * s, by + (fy * f + ry * r) * s];

  // Ground shadow (not bobbed).
  g.fillStyle(0x2a1c0c, 0.28);
  g.fillEllipse(x, y + 10 * s, 54 * s, 32 * s);

  const drawBow = (color: number, stringAlpha: number): void => {
    const pull = -(opts.recoil ?? 0);
    const bx = x + fx * (21 * s + pull);
    const bby = by + fy * (21 * s + pull);
    const bowR = 15 * s;
    const a0 = angle - 1.15;
    const a1 = angle + 1.15;
    g.lineStyle(4 * s, color, 1);
    g.beginPath();
    g.arc(bx, bby, bowR, a0, a1, false);
    g.strokePath();
    g.lineStyle(1.5 * s, COLORS.bowString, stringAlpha);
    g.lineBetween(
      bx + Math.cos(a0) * bowR,
      bby + Math.sin(a0) * bowR,
      bx + Math.cos(a1) * bowR,
      bby + Math.sin(a1) * bowR,
    );
  };

  if (flash) {
    g.fillStyle(0xffffff, 1);
    fillLocal(g, pt, s, -5, 0, 17.5);
    for (const side of [-1, 1]) fillLocal(g, pt, s, -3, side * 16.5, 9);
    fillLocal(g, pt, s, 0, 0, 21.5);
    drawBow(0xffffff, 0.9);
    return;
  }

  // Quiver slung on the back.
  g.lineStyle(8 * s, OUTLINE, 1);
  lineLocal(g, pt, -8, -12, -22, -18);
  g.lineStyle(5 * s, COLORS.quiver, 1);
  lineLocal(g, pt, -8, -12, -22, -18);

  if (look.accessory === 'wings') drawWings(g, pt, s);

  // Body peeking out behind the head.
  g.fillStyle(OUTLINE, 1);
  fillLocal(g, pt, s, -5, 0, 17.5);
  g.fillStyle(style.body, 1);
  fillLocal(g, pt, s, -5, 0, 14);

  // Two round ears on the sides, slightly back.
  for (const side of [-1, 1]) {
    g.fillStyle(OUTLINE, 1);
    fillLocal(g, pt, s, -3, side * 16.5, 9);
    g.fillStyle(style.ear, 1);
    fillLocal(g, pt, s, -3, side * 16.5, 6.3);
    if (look.species === 'bubu') {
      g.fillStyle(0xffc98f, 1);
      fillLocal(g, pt, s, -3, side * 16.5, 3);
    }
  }

  // White outline marks the player's own archer (under the head rim so it reads as a ring).
  if (outline) {
    g.lineStyle(3.5 * s, 0xffffff, 0.95);
    g.strokeCircle(x, by, 23.6 * s);
  }

  // Big round head with the thick dark-brown sticker outline.
  g.fillStyle(OUTLINE, 1);
  g.fillCircle(x, by, 21.5 * s);
  g.fillStyle(style.fur, 1);
  g.fillCircle(x, by, 18.2 * s);

  if (look.hat !== 'none') drawHat(g, look.hat, pt, s, style);
  drawHeadAccessory(g, look.accessory, pt, s);
  drawFace(g, look.accessory, pt, s);

  drawBow(COLORS.bow, 0.9);
}
