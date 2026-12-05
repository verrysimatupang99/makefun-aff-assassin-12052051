import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { hex } from './src/color.ts';
import { Painter } from './src/painter.ts';
import { encodePng } from './src/png.ts';
import { drawBlanketBack, drawBlanketFront, drawSceneBase } from './src/scene.ts';
import { drawPuppyBodyAndHead, drawPuppyPaws } from './src/puppy.ts';
import { cropResizeRgb, gradePortrait } from './src/postprocess.ts';

const WIDTH = 1024;
const HEIGHT = 1024;

function renderPuppy(): Buffer {
  const painter = new Painter(WIDTH, HEIGHT, 2, hex('#fff9ee'));
  drawSceneBase(painter);
  drawBlanketBack(painter);
  drawPuppyBodyAndHead(painter);
  drawBlanketFront(painter);
  drawPuppyPaws(painter);
  const rgb = painter.toRgb();
  const portrait = cropResizeRgb(rgb, WIDTH, HEIGHT, { x: 102, y: 120, width: 820, height: 820 }, WIDTH, HEIGHT);
  return encodePng(WIDTH, HEIGHT, gradePortrait(portrait, WIDTH, HEIGHT));
}

const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
mkdirSync(outputDir, { recursive: true });
writeFileSync(join(outputDir, 'entry.png'), renderPuppy());
