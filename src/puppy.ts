import { Rng, hex, linearGradient, radialGradient, solid, type Paint, type RGBA } from './color.ts';
import { Painter, PathBuilder, quadraticPoints, rotatePoint, rotatePoints, type Point } from './painter.ts';

const HEAD_CX = 512;
const HEAD_CY = 505;
const HEAD_TILT = -10;

function hp(x: number, y: number): Point {
  return rotatePoint(x, y, HEAD_CX, HEAD_CY, HEAD_TILT);
}

function hpath(points: readonly Point[]): Point[] {
  return rotatePoints(points, HEAD_CX, HEAD_CY, HEAD_TILT);
}

function scaledAbout(points: readonly Point[], cx: number, cy: number, sx: number, sy: number): Point[] {
  return points.map((p) => ({ x: cx + (p.x - cx) * sx, y: cy + (p.y - cy) * sy }));
}

function pointInPolygon(x: number, y: number, points: readonly Point[]): boolean {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[i]!;
    const b = points[j]!;
    if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

function headSilhouette(): Point[] {
  return new PathBuilder()
    .moveTo(512, 235)
    .cubicTo(430, 232, 340, 282, 312, 382, 34)
    .cubicTo(285, 477, 304, 605, 386, 688, 34)
    .cubicTo(430, 733, 476, 754, 512, 756, 24)
    .cubicTo(548, 754, 594, 733, 638, 688, 24)
    .cubicTo(720, 605, 739, 477, 712, 382, 34)
    .cubicTo(684, 282, 594, 232, 512, 235, 34)
    .close();
}

function earPath(side: 'left' | 'right'): Point[] {
  if (side === 'left') {
    return new PathBuilder()
      .moveTo(397, 292)
      .cubicTo(315, 250, 248, 304, 235, 397, 34)
      .cubicTo(218, 512, 250, 638, 315, 710, 34)
      .cubicTo(346, 746, 397, 718, 408, 653, 28)
      .cubicTo(421, 570, 416, 408, 397, 292, 32)
      .close();
  }
  return new PathBuilder()
    .moveTo(627, 292)
    .cubicTo(709, 252, 777, 308, 789, 401, 34)
    .cubicTo(804, 516, 770, 628, 706, 696, 34)
    .cubicTo(674, 730, 626, 704, 616, 642, 28)
    .cubicTo(604, 558, 608, 407, 627, 292, 32)
    .close();
}

function innerEarPath(side: 'left' | 'right'): Point[] {
  if (side === 'left') {
    return new PathBuilder()
      .moveTo(365, 342)
      .cubicTo(312, 335, 279, 388, 277, 470, 26)
      .cubicTo(275, 562, 303, 646, 340, 680, 24)
      .cubicTo(365, 694, 386, 658, 389, 595, 22)
      .cubicTo(393, 512, 388, 410, 365, 342, 26)
      .close();
  }
  return new PathBuilder()
    .moveTo(659, 342)
    .cubicTo(712, 337, 745, 391, 747, 472, 26)
    .cubicTo(749, 556, 722, 630, 686, 663, 24)
    .cubicTo(660, 678, 640, 644, 637, 586, 22)
    .cubicTo(632, 505, 636, 410, 659, 342, 26)
    .close();
}

function fillEllipseAt(painter: Painter, x: number, y: number, rx: number, ry: number, localRotation: number, paint: Paint): void {
  const p = hp(x, y);
  painter.fillEllipse(p.x, p.y, rx, ry, HEAD_TILT + localRotation, paint);
}

function strokeHeadCurve(painter: Painter, points: readonly Point[], width: number, paint: Paint): void {
  painter.strokeTaperedPolyline(hpath(points), width, paint, 'both');
}

function drawBody(painter: Painter): void {
  const chestPath = new PathBuilder()
    .moveTo(392, 700)
    .cubicTo(358, 760, 362, 856, 408, 940, 28)
    .cubicTo(440, 996, 584, 996, 616, 940, 28)
    .cubicTo(662, 856, 666, 760, 632, 700, 28)
    .cubicTo(596, 744, 428, 744, 392, 700, 24)
    .close();
  painter.fillPolygon(chestPath, linearGradient(0, 690, 0, 990, [
    [0, hex('#f7d69f')],
    [0.42, hex('#fff0cf')],
    [1, hex('#d8a66e')],
  ]));

  const fluff = solid(hex('#fff7dd', 0.55));
  for (const [x, y, rx, ry, rot] of [[470, 805, 54, 92, -16], [548, 810, 58, 96, 14], [512, 870, 72, 92, 0]] as const) {
    painter.fillEllipse(x, y, rx, ry, rot, fluff);
  }

  const chestLight = solid(hex('#fff9df', 0.28));
  const chestShade = solid(hex('#b97841', 0.14));
  for (const [x0, drift, len, paint] of [[466, -18, 104, chestLight], [503, -5, 124, chestLight], [544, 14, 108, chestLight], [486, 8, 95, chestShade], [530, -10, 92, chestShade]] as const) {
    painter.strokeTaperedPolyline(quadraticPoints(
      { x: x0, y: 744 },
      { x: x0 + drift, y: 744 + len * 0.52 },
      { x: x0 + drift * 0.35, y: 744 + len },
      16,
    ), 3.2, paint, 'both');
  }

  painter.fillEllipse(512, 720, 136, 34, 0, radialGradient(512, 704, 10, 130, [
    [0, hex('#7f4b2c', 0.16)],
    [1, hex('#7f4b2c', 0)],
  ]));
}

function drawEars(painter: Painter): void {
  for (const side of ['left', 'right'] as const) {
    const outer = hpath(earPath(side));
    painter.fillPolygon(scaledAbout(outer, HEAD_CX, HEAD_CY, 1.018, 1.018), solid(hex('#8f552e', 0.34)));
    painter.fillPolygon(outer, linearGradient(side === 'left' ? 280 : 745, 285, side === 'left' ? 385 : 640, 710, [
      [0, hex('#c77b42')],
      [0.45, hex('#a96235')],
      [1, hex('#774225')],
    ]));

    const inner = hpath(innerEarPath(side));
    painter.fillPolygon(inner, linearGradient(0, 340, 0, 685, [
      [0, hex('#e8a386', 0.8)],
      [0.55, hex('#c97860', 0.66)],
      [1, hex('#8f4c3e', 0.4)],
    ]));

    const clip = hpath(earPath(side));
    painter.withClip((x, y) => pointInPolygon(x, y, clip), () => {
      const dir = side === 'left' ? -1 : 1;
      const rootX = side === 'left' ? 376 : 648;
      const groovePaint = solid(hex('#6f3c22', 0.12));
      const shinePaint = solid(hex('#e9a96e', 0.13));
      for (const [offset, width, paint] of [[0, 3.4, groovePaint], [28 * dir, 2.6, shinePaint], [-23 * dir, 2.2, groovePaint]] as const) {
        const curve = quadraticPoints(
          { x: rootX + offset, y: 350 },
          { x: rootX + offset + dir * 24, y: 500 },
          { x: rootX + offset + dir * 2, y: 668 },
          24,
        );
        strokeHeadCurve(painter, curve, width, paint);
      }

      const velvet = solid(hex('#ffd0ba', 0.1));
      for (const [ox, oy, len] of [[-18, 400, 58], [-8, 492, 64], [-2, 585, 52]] as const) {
        const x = rootX + dir * ox;
        const curve = quadraticPoints(
          { x, y: oy },
          { x: x + dir * len * 0.28, y: oy + len * 0.45 },
          { x: x + dir * len * 0.1, y: oy + len },
          10,
        );
        strokeHeadCurve(painter, curve, 2, velvet);
      }
    });

    const rimPaint = solid(hex('#f0b477', 0.25));
    if (side === 'left') {
      strokeHeadCurve(painter, quadraticPoints({ x: 254, y: 390 }, { x: 235, y: 535 }, { x: 310, y: 702 }, 26), 3.8, rimPaint);
    } else {
      strokeHeadCurve(painter, quadraticPoints({ x: 771, y: 397 }, { x: 786, y: 530 }, { x: 708, y: 687 }, 26), 3.8, rimPaint);
    }
  }
}

function drawHead(painter: Painter): void {
  const base = headSilhouette();
  const outline = hpath(scaledAbout(base, HEAD_CX, HEAD_CY, 1.022, 1.018));
  painter.fillPolygon(outline, solid(hex('#8a5833', 0.32)));

  const furPaint = radialGradient(492, 430, 40, 370, [
    [0, hex('#fff0c6')],
    [0.38, hex('#f7c982')],
    [0.75, hex('#dd9a56')],
    [1, hex('#b9773e')],
  ]);
  painter.fillPolygon(hpath(base), furPaint);

  const foreheadLight = radialGradient(500, 355, 15, 205, [
    [0, hex('#fff8dd', 0.76)],
    [0.62, hex('#ffe3aa', 0.28)],
    [1, hex('#ffe3aa', 0)],
  ]);
  fillEllipseAt(painter, 503, 393, 142, 170, 0, foreheadLight);

  const leftCheekShade = radialGradient(318, 598, 10, 175, [
    [0, hex('#b66f3b', 0.26)],
    [1, hex('#b66f3b', 0)],
  ]);
  fillEllipseAt(painter, 340, 590, 92, 145, -12, leftCheekShade);
  const rightCheekShade = radialGradient(694, 592, 10, 175, [
    [0, hex('#a96538', 0.24)],
    [1, hex('#a96538', 0)],
  ]);
  fillEllipseAt(painter, 684, 590, 92, 145, 12, rightCheekShade);
}

function drawMuzzle(painter: Painter): void {
  fillEllipseAt(painter, 512, 604, 141, 102, 0, radialGradient(500, 565, 15, 150, [
    [0, hex('#fff9e8')],
    [0.64, hex('#ffe7ba')],
    [1, hex('#e7b77b')],
  ]));

  fillEllipseAt(painter, 512, 552, 46, 31, 0, solid(hex('#805037', 0.16)));

  const nosePath = hpath(new PathBuilder()
    .moveTo(471, 531)
    .cubicTo(477, 507, 548, 507, 554, 531, 20)
    .cubicTo(557, 552, 536, 576, 512, 579, 20)
    .cubicTo(488, 576, 468, 552, 471, 531, 20)
    .close());
  painter.fillPolygon(nosePath, radialGradient(497, 524, 4, 55, [
    [0, hex('#704733')],
    [0.48, hex('#3f251f')],
    [1, hex('#211313')],
  ]));

  fillEllipseAt(painter, 494, 525, 15, 8, -20, solid(hex('#fff5e8', 0.52)));
  fillEllipseAt(painter, 493, 550, 9, 5, -18, solid(hex('#120909', 0.34)));
  fillEllipseAt(painter, 531, 550, 9, 5, 18, solid(hex('#120909', 0.34)));

  const mouthPaint = solid(hex('#5a3328', 0.68));
  strokeHeadCurve(painter, quadraticPoints({ x: 512, y: 578 }, { x: 511, y: 598 }, { x: 512, y: 612 }, 12), 4.2, mouthPaint);
  strokeHeadCurve(painter, quadraticPoints({ x: 512, y: 610 }, { x: 478, y: 635 }, { x: 444, y: 620 }, 18), 4.2, mouthPaint);
  strokeHeadCurve(painter, quadraticPoints({ x: 512, y: 610 }, { x: 546, y: 635 }, { x: 580, y: 620 }, 18), 4.2, mouthPaint);

  const tongue = hpath(new PathBuilder()
    .moveTo(493, 627)
    .cubicTo(490, 650, 498, 674, 515, 681, 20)
    .cubicTo(535, 675, 542, 649, 533, 627, 20)
    .cubicTo(522, 637, 505, 637, 493, 627, 16)
    .close());
  painter.fillPolygon(tongue, linearGradient(0, 624, 0, 684, [
    [0, hex('#ffa4b2')],
    [0.7, hex('#ef718e')],
    [1, hex('#cf5575')],
  ]));
  strokeHeadCurve(painter, quadraticPoints({ x: 514, y: 640 }, { x: 514, y: 660 }, { x: 516, y: 674 }, 10), 2, solid(hex('#d85678', 0.5)));
  strokeHeadCurve(painter, quadraticPoints({ x: 505, y: 641 }, { x: 503, y: 657 }, { x: 507, y: 670 }, 9), 1.8, solid(hex('#ffc3ce', 0.5)));
}

function drawEyes(painter: Painter): void {
  for (const side of [-1, 1] as const) {
    const x = 512 + side * 105;
    const y = 454 + (side < 0 ? 2 : -2);

    fillEllipseAt(painter, x, y, 64, 72, side * 3, solid(hex('#5d341f', 0.5)));
    fillEllipseAt(painter, x, y, 60, 68, side * 3, radialGradient(x - 16, y - 20, 4, 76, [
      [0, hex('#9a5a31')],
      [0.28, hex('#67351f')],
      [0.67, hex('#281612')],
      [1, hex('#090606')],
    ]));
    fillEllipseAt(painter, x + 1, y + 5, 40, 48, side * 3, linearGradient(0, y - 42, 0, y + 53, [
      [0, hex('#120909')],
      [0.52, hex('#241210')],
      [0.82, hex('#4c2418')],
      [1, hex('#7a3e22')],
    ]));

    const irisGlow = solid(hex('#b96f38', 0.22));
    for (const [dx, dy, len, rise] of [[-25, 5, 26, -15], [-10, 22, 23, -9], [15, 20, 21, -12]] as const) {
      strokeHeadCurve(painter, quadraticPoints(
        { x: x + dx, y: y + dy },
        { x: x + dx + len * 0.45, y: y + dy + rise },
        { x: x + dx + len, y: y + dy + rise * 0.25 },
        8,
      ), 2.1, irisGlow);
    }

    fillEllipseAt(painter, x - 21, y - 27, 17, 20, -12, solid(hex('#ffffff', 0.96)));
    fillEllipseAt(painter, x - 11, y - 33, 6, 7, 0, solid(hex('#ffffff', 0.72)));
    fillEllipseAt(painter, x + 19, y + 20, 7, 8, 0, solid(hex('#ffe9c7', 0.5)));
    fillEllipseAt(painter, x + 25, y - 8, 4, 5, 0, solid(hex('#ffffff', 0.36)));

    const moistRim = solid(hex('#fff8ea', 0.16));
    const wetCurve = quadraticPoints({ x: x - 30, y: y + 35 }, { x, y: y + 48 }, { x: x + 30, y: y + 35 }, 18);
    painter.strokeTaperedPolyline(hpath(wetCurve), 2.2, moistRim, 'both');

    const lidPaint = solid(hex('#704226', 0.46));
    const lid = quadraticPoints({ x: x - 54, y: y - 39 }, { x, y: y - 70 }, { x: x + 54, y: y - 39 }, 30);
    painter.strokeTaperedPolyline(hpath(lid), 4.6, lidPaint, 'both');

    const lowerRim = solid(hex('#f7bd7c', 0.2));
    const rim = quadraticPoints({ x: x - 38, y: y + 47 }, { x, y: y + 60 }, { x: x + 38, y: y + 47 }, 22);
    painter.strokeTaperedPolyline(hpath(rim), 2.6, lowerRim, 'both');

    const lashPaint = solid(hex('#4b291e', 0.48));
    const lashX = x + side * 48;
    const lash1 = quadraticPoints({ x: lashX, y: y - 34 }, { x: lashX + side * 12, y: y - 44 }, { x: lashX + side * 22, y: y - 51 }, 8);
    const lash2 = quadraticPoints({ x: lashX - side * 2, y: y - 20 }, { x: lashX + side * 11, y: y - 25 }, { x: lashX + side * 20, y: y - 29 }, 8);
    painter.strokeTaperedPolyline(hpath(lash1), 2.6, lashPaint, 'tail');
    painter.strokeTaperedPolyline(hpath(lash2), 2.1, lashPaint, 'tail');
  }

  const browPaint = solid(hex('#fff1c9', 0.52));
  fillEllipseAt(painter, 405, 357, 27, 10, -13, browPaint);
  fillEllipseAt(painter, 619, 357, 27, 10, 13, browPaint);
}

function drawCheeksAndWhiskers(painter: Painter): void {
  for (const side of [-1, 1] as const) {
    fillEllipseAt(painter, 512 + side * 155, 572, 48, 28, side * 8, radialGradient(512 + side * 155, 572, 0, 55, [
      [0, hex('#ff9b8f', 0.22)],
      [1, hex('#ff9b8f', 0)],
    ]));
  }

  const dotPaint = solid(hex('#6f432c', 0.42));
  for (const side of [-1, 1] as const) {
    for (const [dx, dy, r] of [[36, 592, 2.4], [55, 604, 2.1], [39, 617, 1.9]] as const) {
      fillEllipseAt(painter, 512 + side * dx, dy, r, r, 0, dotPaint);
    }
    const whiskerPaint = solid(hex('#fff8e8', 0.24));
    for (const [oy, bend, len] of [[586, -14, 72], [604, 0, 82], [622, 13, 68]] as const) {
      const x0 = 512 + side * 44;
      const x1 = x0 + side * len;
      strokeHeadCurve(painter, quadraticPoints({ x: x0, y: oy }, { x: x0 + side * len * 0.52, y: oy + bend }, { x: x1, y: oy + bend * 0.35 }, 14), 1.25, whiskerPaint);
    }
  }
}

function drawFurTexture(painter: Painter): void {
  const rng = new Rng(12051);
  const cream = solid(hex('#fff2c8', 0.115));
  const honey = solid(hex('#b9713d', 0.07));
  const warmLine = solid(hex('#e4a965', 0.07));

  const strand = (x: number, y: number, angleDeg: number, len: number, width: number, paint: Paint, bend = 0) => {
    const rad = (angleDeg * Math.PI) / 180;
    const p0 = { x, y };
    const p1 = { x: x + Math.cos(rad) * len * 0.48 - bend * 0.22, y: y + Math.sin(rad) * len * 0.48 + bend * 0.12 };
    const p2 = { x: x + Math.cos(rad) * len, y: y + Math.sin(rad) * len + bend * 0.24 };
    strokeHeadCurve(painter, quadraticPoints(p0, p1, p2, 7), width, paint);
  };

  const headClip = hpath(headSilhouette());
  const leftEarClip = hpath(earPath('left'));
  const rightEarClip = hpath(earPath('right'));
  painter.withClip(
    (x, y) => pointInPolygon(x, y, headClip) || pointInPolygon(x, y, leftEarClip) || pointInPolygon(x, y, rightEarClip),
    () => {
      for (let i = 0; i < 118; i++) {
        const x = rng.range(397, 627);
        const y = rng.range(262, 410);
        const outward = (x - 512) / 115;
        const angle = 88 + outward * 28 + rng.range(-9, 9);
        strand(x, y, angle, rng.range(13, 29), rng.range(1.1, 2), rng.next() < 0.68 ? cream : warmLine, rng.range(-6, 6));
      }

      for (let i = 0; i < 128; i++) {
        const side = rng.next() < 0.5 ? -1 : 1;
        const x = 512 + side * rng.range(96, 202);
        const y = rng.range(455, 692);
        const angle = side < 0 ? rng.range(96, 136) : rng.range(44, 84);
        strand(x, y, angle, rng.range(14, 34), rng.range(1.05, 2.1), rng.next() < 0.58 ? cream : honey, rng.range(-7, 7));
      }

      for (let i = 0; i < 32; i++) {
        const side = rng.next() < 0.5 ? -1 : 1;
        const x = 512 + side * rng.range(205, 270);
        const y = rng.range(330, 675);
        const angle = side < 0 ? rng.range(82, 116) : rng.range(64, 98);
        strand(x, y, angle, rng.range(18, 38), rng.range(0.9, 1.8), rng.next() < 0.48 ? cream : honey, rng.range(-8, 8));
      }
    },
  );

  const edgeLight = solid(hex('#fff0bd', 0.32));
  const edgeDark = solid(hex('#8f552e', 0.2));
  for (const side of [-1, 1] as const) {
    for (const [baseX, baseY, reach, drop] of [[326, 515, 34, 36], [337, 604, 38, 42], [382, 681, 32, 34]] as const) {
      const x = side < 0 ? baseX : 1024 - baseX;
      const dir = side < 0 ? -1 : 1;
      const tuft = quadraticPoints(
        { x, y: baseY },
        { x: x + dir * reach * 0.45, y: baseY + drop * 0.15 },
        { x: x + dir * reach, y: baseY + drop },
        10,
      );
      strokeHeadCurve(painter, tuft, 4.2, edgeLight);
      const shadow = quadraticPoints(
        { x: x - dir * 3, y: baseY + 9 },
        { x: x + dir * reach * 0.34, y: baseY + drop * 0.3 },
        { x: x + dir * reach * 0.72, y: baseY + drop * 0.83 },
        8,
      );
      strokeHeadCurve(painter, shadow, 2.5, edgeDark);
    }
  }

  const tuftPaint = solid(hex('#ffe8ae', 0.6));
  const tuftShade = solid(hex('#c98345', 0.2));
  for (const [pts, width, paint] of [
    [quadraticPoints({ x: 492, y: 246 }, { x: 482, y: 215 }, { x: 470, y: 235 }, 12), 3.8, tuftPaint],
    [quadraticPoints({ x: 511, y: 241 }, { x: 512, y: 205 }, { x: 524, y: 236 }, 12), 4.1, tuftPaint],
    [quadraticPoints({ x: 535, y: 247 }, { x: 552, y: 218 }, { x: 554, y: 245 }, 12), 3.5, tuftPaint],
    [quadraticPoints({ x: 505, y: 246 }, { x: 497, y: 223 }, { x: 488, y: 240 }, 10), 2.3, tuftShade],
  ] as const) {
    strokeHeadCurve(painter, pts, width, paint);
  }
}

function drawLightingAccents(painter: Painter): void {
  const clip = hpath(headSilhouette());
  painter.withClip((x, y) => pointInPolygon(x, y, clip), () => {
    const rimLight = solid(hex('#fff6cf', 0.16));
    const cheekLight = quadraticPoints({ x: 337, y: 333 }, { x: 303, y: 474 }, { x: 335, y: 650 }, 30);
    strokeHeadCurve(painter, cheekLight, 7.5, rimLight);

    const eveningShade = solid(hex('#8c4f2b', 0.1));
    const shade = quadraticPoints({ x: 690, y: 350 }, { x: 724, y: 498 }, { x: 674, y: 680 }, 30);
    strokeHeadCurve(painter, shade, 9, eveningShade);

    fillEllipseAt(painter, 512, 728, 132, 32, 0, radialGradient(512, 716, 8, 135, [
      [0, hex('#7b4529', 0.18)],
      [1, hex('#7b4529', 0)],
    ]));
  });
}

function drawPlushFurClumps(painter: Painter): void {
  const light = solid(hex('#fff0bd', 0.13));
  const shadow = solid(hex('#9b5a2e', 0.09));
  const earLight = solid(hex('#e8a465', 0.1));

  const locks: Array<[Point, Point, Point, number, Paint]> = [
    [{ x: 493, y: 272 }, { x: 475, y: 330 }, { x: 456, y: 386 }, 4.6, light],
    [{ x: 522, y: 273 }, { x: 532, y: 333 }, { x: 556, y: 389 }, 4.4, light],
    [{ x: 374, y: 456 }, { x: 337, y: 518 }, { x: 330, y: 612 }, 5.6, light],
    [{ x: 650, y: 456 }, { x: 687, y: 518 }, { x: 694, y: 612 }, 5.6, light],
    [{ x: 391, y: 615 }, { x: 365, y: 664 }, { x: 392, y: 711 }, 4.8, shadow],
    [{ x: 633, y: 615 }, { x: 659, y: 664 }, { x: 632, y: 711 }, 4.8, shadow],
    [{ x: 329, y: 342 }, { x: 296, y: 493 }, { x: 330, y: 684 }, 5.2, earLight],
    [{ x: 695, y: 344 }, { x: 729, y: 493 }, { x: 693, y: 670 }, 5.2, earLight],
    [{ x: 369, y: 365 }, { x: 350, y: 510 }, { x: 374, y: 657 }, 3.8, light],
    [{ x: 655, y: 365 }, { x: 674, y: 510 }, { x: 650, y: 646 }, 3.8, light],
  ];
  for (const [p0, p1, p2, width, paint] of locks) {
    strokeHeadCurve(painter, quadraticPoints(p0, p1, p2, 20), width, paint);
  }
}

/** Everything behind the blanket's front lip. */
export function drawPuppyBodyAndHead(painter: Painter): void {
  drawBody(painter);
  drawEars(painter);
  drawHead(painter);
  drawLightingAccents(painter);
  drawFurTexture(painter);
  drawPlushFurClumps(painter);
  drawMuzzle(painter);
  drawCheeksAndWhiskers(painter);
  drawEyes(painter);
}

function pawSilhouette(cx: number, cy: number, tilt: number): Point[] {
  const points = new PathBuilder()
    .moveTo(cx - 34, cy - 72)
    .cubicTo(cx - 55, cy - 56, cx - 59, cy - 8, cx - 50, cy + 30, 22)
    .cubicTo(cx - 58, cy + 55, cx - 43, cy + 76, cx - 23, cy + 75, 18)
    .cubicTo(cx - 15, cy + 84, cx - 4, cy + 76, cx + 1, cy + 79, 14)
    .cubicTo(cx + 8, cy + 86, cx + 20, cy + 75, cx + 30, cy + 74, 14)
    .cubicTo(cx + 50, cy + 72, cx + 58, cy + 51, cx + 50, cy + 27, 18)
    .cubicTo(cx + 60, cy - 9, cx + 51, cy - 58, cx + 32, cy - 72, 22)
    .cubicTo(cx + 15, cy - 83, cx - 15, cy - 83, cx - 34, cy - 72, 18)
    .close();
  return rotatePoints(points, cx, cy, tilt);
}

/** Two small paws folded over the foreground edge, with rounded digits and tiny cream claws. */
export function drawPuppyPaws(painter: Painter): void {
  const lift = -22;
  const Y = (v: number) => v + lift;
  for (const side of [-1, 1] as const) {
    const cx = 512 + side * 112;
    const tilt = side * 6;
    painter.fillEllipse(cx + side * 4, Y(878), 72, 25, tilt, radialGradient(cx, Y(870), 4, 75, [
      [0, hex('#3e7771', 0.25)],
      [1, hex('#3e7771', 0)],
    ]));

    const pawPaint = radialGradient(cx - side * 18, Y(812), 8, 102, [
      [0, hex('#fff3cf')],
      [0.48, hex('#efbe78')],
      [1, hex('#aa6837')],
    ]);
    const silhouette = pawSilhouette(cx, Y(852), tilt);
    painter.fillPolygon(scaledAbout(silhouette, cx, Y(852), 1.035, 1.025), solid(hex('#8a542f', 0.2)));
    painter.fillPolygon(silhouette, pawPaint);

    painter.fillEllipse(cx - side * 15, Y(824), 28, 34, tilt, solid(hex('#fff4cf', 0.32)));

    const beanPaint = radialGradient(cx, Y(872), 4, 42, [
      [0, hex('#f4a6aa', 0.88)],
      [1, hex('#cf6f7d', 0.82)],
    ]);
    for (const [dx, dy, rx, ry] of [[-25, 848, 8, 11], [-8, 842, 8, 12], [9, 842, 8, 12], [26, 848, 8, 11]] as const) {
      painter.fillEllipse(cx + dx, Y(dy), rx, ry, tilt + dx * 0.08, beanPaint);
    }
    painter.fillEllipse(cx, Y(886), 21, 16, tilt, beanPaint);

    painter.fillEllipse(cx - 7, Y(881), 6, 5, tilt - 8, solid(hex('#ffd1d2', 0.42)));
  }
}
