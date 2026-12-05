import { hex, linearGradient, radialGradient, solid, type Paint } from './color.ts';
import { Painter, ellipsePoints, quadraticPoints, type Point } from './painter.ts';

function translucent(color: string, alpha: number) {
  return hex(color, alpha);
}

function pawPrint(cx: number, cy: number, scale: number, rotation: number): Point[][] {
  const parts: Point[][] = [];
  const rot = (rotation * Math.PI) / 180;
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const place = (x: number, y: number) => ({ x: cx + x * scale * c - y * scale * s, y: cy + x * scale * s + y * scale * c });
  parts.push(ellipsePoints(0, 0, 15, 12, 0, 28).map((p) => place(p.x, p.y + 7)));
  for (const [x, y, r] of [[-17, -8, 7], [-6, -17, 7], [7, -17, 7], [18, -8, 7]] as const) {
    parts.push(ellipsePoints(0, 0, r, r * 1.15, 0, 20).map((p) => place(p.x + x, p.y + y)));
  }
  return parts;
}

/** The quiet nursery-like stage: warm ivory light, a mint halo, and a soft crocheted foreground. */
export function drawSceneBase(painter: Painter): void {
  painter.fillRect(
    0,
    0,
    1024,
    1024,
    linearGradient(0, 0, 0, 1024, [
      [0, hex('#fff9ee')],
      [0.45, hex('#f8ead8')],
      [1, hex('#dfc4ae')],
    ]),
  );

  const halo = radialGradient(512, 445, 20, 520, [
    [0, hex('#d8f4ec', 0.98)],
    [0.52, hex('#e9f7ef', 0.62)],
    [1, hex('#fff3e6', 0)],
  ]);
  painter.fillEllipse(512, 445, 500, 430, 0, halo);

  const windowGlow = radialGradient(180, 105, 0, 460, [
    [0, hex('#fff8c9', 0.55)],
    [0.55, hex('#ffecc4', 0.18)],
    [1, hex('#ffecc4', 0)],
  ]);
  painter.fillEllipse(180, 105, 430, 360, -18, windowGlow);

  const bokehPaint = solid(hex('#ffffff', 0.18));
  for (const [x, y, r] of [[132, 320, 18], [858, 244, 22], [895, 500, 13], [187, 630, 12], [782, 130, 10]] as const) {
    painter.fillCircle(x, y, r, bokehPaint);
  }

  const pawPaint = solid(hex('#caa98d', 0.12));
  for (const [x, y, sc, rot] of [[132, 505, 1.25, -18], [874, 378, 1.05, 16], [760, 682, 0.82, -8], [260, 198, 0.78, 12]] as const) {
    for (const part of pawPrint(x, y, sc, rot)) painter.fillPolygon(part, pawPaint);
  }
}

/** The blanket back panel sits behind the paws; its scalloped upper edge frames the lower body. */
export function drawBlanketBack(painter: Painter): void {
  painter.fillEllipse(512, 902, 430, 72, 0, radialGradient(512, 886, 20, 400, [
    [0, hex('#8b6148', 0.22)],
    [1, hex('#8b6148', 0)],
  ]));

  painter.fillRoundedRect(
    512,
    958,
    1110,
    250,
    72,
    linearGradient(0, 800, 0, 1060, [
      [0, hex('#bde5dc')],
      [0.58, hex('#94c9c0')],
      [1, hex('#79aaa4')],
    ]),
  );

  const scallopPaint = linearGradient(0, 785, 0, 890, [
    [0, hex('#c9eee6')],
    [1, hex('#9ed0c8')],
  ]);
  for (let x = -18; x < 1060; x += 92) {
    painter.fillCircle(x + 46, 823, 49, scallopPaint);
  }

  const stitch = solid(hex('#e7fff8', 0.2));
  for (let row = 0; row < 4; row++) {
    const y = 880 + row * 38;
    for (let x = 25 + (row % 2) * 24; x < 1030; x += 48) {
      painter.strokePolyline([
        { x, y },
        { x: x + 12, y: y + 9 },
        { x: x + 24, y },
      ], 4, stitch);
    }
  }
}

/** The opaque foreground panel hides the lower body, so the pup reads as tucked inside the blanket. */
export function drawBlanketFront(painter: Painter): void {
  const lipPaint: Paint = linearGradient(0, 818, 0, 1024, [
    [0, hex('#d2f2ea')],
    [0.24, hex('#a9d9d0')],
    [0.72, hex('#87bab2')],
    [1, hex('#6da19a')],
  ]);
  painter.fillRoundedRect(512, 933, 1088, 190, 46, lipPaint);

  const rim = solid(hex('#effffa', 0.42));
  painter.strokeTaperedPolyline([
    { x: 12, y: 842 },
    { x: 180, y: 835 },
    { x: 385, y: 841 },
    { x: 617, y: 836 },
    { x: 825, y: 841 },
    { x: 1012, y: 836 },
  ], 5, rim, 'none');

  const thread = solid(translucent('#4f9189', 0.2));
  for (let row = 0; row < 4; row++) {
    const y = 878 + row * 34;
    for (let x = 26 + (row % 2) * 22; x < 1010; x += 44) {
      painter.strokeTaperedPolyline([
        { x, y: y - 5 },
        { x: x + 10, y: y + 8 },
        { x: x + 21, y: y - 5 },
      ], 2.7, thread, 'both');
    }
  }

  const yarnHighlight = solid(hex('#e9fffa', 0.13));
  for (let x = 48; x < 1000; x += 88) {
    painter.strokeTaperedPolyline([
      { x, y: 858 },
      { x: x + 20, y: 902 },
      { x: x + 5, y: 962 },
    ], 2.4, yarnHighlight, 'both');
  }

  const braidLight = solid(hex('#dff8f1', 0.24));
  const braidDark = solid(hex('#4d918a', 0.16));
  for (const y of [861, 927] as const) {
    for (let xi = 0, x = 8; x < 1030; xi++, x += 36) {
      painter.strokeTaperedPolyline(quadraticPoints(
        { x, y: y + 4 },
        { x: x + 12, y: y - 9 },
        { x: x + 24, y: y + 4 },
        8,
      ), 2.5, xi % 2 === 0 ? braidLight : braidDark, 'both');
    }
  }

  const patchX = 812;
  const patchY = 897;
  const patch = solid(hex('#d9f4ed', 0.92));
  const patchShade = solid(hex('#4f9189', 0.14));
  painter.fillEllipse(patchX + 2, patchY + 5, 27, 19, -8, patchShade);
  painter.fillEllipse(patchX, patchY, 24, 17, -8, patch);
  for (const [dx, dy, r] of [[-19, -16, 8], [-6, -23, 8], [8, -22, 8], [20, -14, 8]] as const) {
    painter.fillCircle(patchX + dx, patchY + dy, r, patch);
  }
  const stitchPaint = solid(hex('#5b9a92', 0.26));
  for (const [x0, y0, x1, y1] of [[-18, 9, -8, 12], [-2, 12, 8, 11], [13, 7, 20, 2]] as const) {
    painter.strokeTaperedPolyline([{ x: patchX + x0, y: patchY + y0 }, { x: patchX + x1, y: patchY + y1 }], 1.8, stitchPaint, 'both');
  }
}
