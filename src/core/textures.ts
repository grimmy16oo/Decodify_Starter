import Phaser from 'phaser';
import { seededRandom } from '@/utils/math';

/**
 * All art in the starter is **generated at runtime** with the canvas API.
 *
 * That is a deliberate choice:
 *  - no external asset downloads, no licensing questions
 *  - every pixel is replaceable — see docs/ASSETS.md
 *  - participants can read exactly how a sprite is made
 *
 * To use your own art, drop a PNG in `public/assets/` and either load it in
 * PreloadScene or replace a generator here.
 */

export const TEX = {
  hero: 'hero',
  walker: 'walker',
  npc: 'npc',
  coin: 'coin',
  goal: 'goal',
  spring: 'spring',
  spike: 'spike',
  platform: 'platform',
  particle: 'particle',
  tileGrass: 'tile-grass',
  tileDirt: 'tile-dirt',
  tileOneway: 'tile-oneway',
  corruptedBlock: 'corrupted-block',
  decorSign: 'decor-sign',
  decorBush: 'decor-bush',
  decorFlower: 'decor-flower',
  bgGalleryHall: 'bg-gallery-hall',
  bgStarryNight: 'bg-starry-night',
  bgGoldenAutumn: 'bg-golden-autumn',
  galleryPropsSheet: 'gallery-props-sheet',
  galleryPortalStarry: 'gallery-portal-starry',
  galleryPortalAutumn: 'gallery-portal-autumn',
  galleryPortalReturn: 'gallery-portal-return',
  galleryMarbleTile: 'gallery-marble-tile',
  galleryBrushPlatform: 'gallery-brush-platform',
  galleryLeafPlatform: 'gallery-leaf-platform',
  galleryCanvasPiece: 'gallery-canvas-piece',
  galleryEaselUnfinished: 'gallery-easel-unfinished',
  galleryEaselComplete: 'gallery-easel-complete',
  galleryInkPuddle: 'gallery-ink-puddle',
  galleryPaletteKnife: 'gallery-palette-knife',
  galleryGhostCurator: 'gallery-ghost-curator',
  tvaBgReception: 'tva-bg-reception',
  tvaBgSecurity: 'tva-bg-security',
  tvaBgControl: 'tva-bg-control',
  tvaPropsRaw: 'tva-props-raw',
  tvaEnemiesRaw: 'tva-enemies-raw',
  tvaTileSolid: 'tva-tile-solid',
  tvaTileInterior: 'tva-tile-interior',
  tvaTileOneway: 'tva-tile-oneway',
  tvaSpikes: 'tva-spikes',
  tvaGears: 'tva-gears',
  tvaPlatform: 'tva-platform',
  tvaCrystal: 'tva-crystal',
  tvaCrystalSheet: 'tva-crystal-sheet',
  tvaLaserHOff: 'tva-laser-h-off',
  tvaLaserHWarn: 'tva-laser-h-warn',
  tvaLaserHOn: 'tva-laser-h-on',
  tvaLaserVOff: 'tva-laser-v-off',
  tvaLaserVWarn: 'tva-laser-v-warn',
  tvaLaserVOn: 'tva-laser-v-on',
  tvaLaserBeam: 'tva-laser-beam',
  tvaSwitchOff: 'tva-switch-off',
  tvaSwitchOn: 'tva-switch-on',
  tvaDrone: 'tva-drone',
  tvaPortalLocked: 'tva-portal-locked',
  tvaPortalActive: 'tva-portal-active',
  tvaClock: 'tva-clock',
  tvaMonitor: 'tva-monitor',
  tvaDesk: 'tva-desk',
  tvaBanner: 'tva-banner',
  tvaLightPillar: 'tva-light-pillar',
} as const;

/** The hero sheet is 8 frames of 32×32, laid out left to right. */
export const HERO_FRAME_SIZE = 32;
export const HERO_FRAME_COUNT = 8;

type Ctx = CanvasRenderingContext2D;

function makeCanvas(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: (ctx: Ctx) => void,
): void {
  if (scene.textures.exists(key)) return;
  const texture = scene.textures.createCanvas(key, width, height);
  if (!texture) return;
  const ctx = texture.getContext();
  ctx.imageSmoothingEnabled = false;
  draw(ctx);
  texture.refresh();
}

function rounded(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function circle(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.closePath();
}

/* ------------------------------------------------------------------ tiles */

function drawDirt(ctx: Ctx): void {
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(0, 0, 32, 32);

  // subtle banding so large ground masses do not look flat
  ctx.fillStyle = 'rgba(0, 0, 0, 0.10)';
  ctx.fillRect(0, 22, 32, 10);

  const rand = seededRandom(7);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
  for (let i = 0; i < 9; i++) {
    ctx.fillRect(Math.floor(rand() * 28), 10 + Math.floor(rand() * 20), 3, 2);
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  for (let i = 0; i < 5; i++) {
    ctx.fillRect(Math.floor(rand() * 28), 4 + Math.floor(rand() * 16), 2, 2);
  }

  ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, 31, 31);
}

function drawGrassTop(ctx: Ctx): void {
  drawDirt(ctx);

  ctx.fillStyle = '#4fae56';
  ctx.fillRect(0, 0, 32, 9);
  ctx.fillStyle = '#6fd272';
  ctx.fillRect(0, 0, 32, 4);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
  ctx.fillRect(0, 9, 32, 2);

  // little blades poking down into the dirt
  ctx.fillStyle = '#4fae56';
  for (let i = 0; i < 4; i++) {
    const x = 3 + i * 8;
    ctx.fillRect(x, 9, 3, 3);
    ctx.fillRect(x + 1, 12, 1, 2);
  }
}

function drawCorruptedBlock(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);

  // Dark corrupted core
  ctx.fillStyle = '#180e24';
  ctx.fillRect(0, 0, 32, 32);

  // Inner fractured pixel blocks
  ctx.fillStyle = '#2d1846';
  ctx.fillRect(3, 3, 12, 10);
  ctx.fillRect(17, 6, 12, 11);
  ctx.fillRect(4, 18, 14, 11);
  ctx.fillRect(20, 20, 9, 8);

  // Cyan & magenta glitch scanlines
  ctx.fillStyle = '#00f5d4';
  ctx.fillRect(2, 7, 14, 2);
  ctx.fillRect(14, 22, 16, 2);

  ctx.fillStyle = '#ff2a85';
  ctx.fillRect(16, 12, 13, 2);
  ctx.fillRect(3, 26, 11, 2);

  // Glowing digital border
  ctx.strokeStyle = '#00f5d4';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, 30, 30);

  // Corner magenta accents
  ctx.fillStyle = '#ff2a85';
  ctx.fillRect(0, 0, 5, 2);
  ctx.fillRect(0, 0, 2, 5);
  ctx.fillRect(27, 30, 5, 2);
  ctx.fillRect(30, 27, 2, 5);
}

function drawDecorSign(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  // wooden post
  ctx.fillStyle = '#5c3c22';
  ctx.fillRect(14, 15, 4, 17);
  ctx.fillStyle = '#7c5230';
  ctx.fillRect(14, 15, 2, 17);

  // arrow board pointing right
  ctx.fillStyle = '#9c6838';
  rounded(ctx, 4, 6, 20, 12, 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(22, 4);
  ctx.lineTo(30, 12);
  ctx.lineTo(22, 20);
  ctx.closePath();
  ctx.fill();

  // highlight + pixel arrow mark
  ctx.fillStyle = '#c98a4b';
  ctx.fillRect(6, 8, 15, 3);
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(9, 11, 10, 2);
  ctx.fillRect(17, 9, 2, 6);
  ctx.fillRect(19, 10, 2, 4);
}

function drawDecorBush(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#2d7a47';
  circle(ctx, 10, 24, 7);
  ctx.fill();
  circle(ctx, 22, 24, 7);
  ctx.fill();
  circle(ctx, 16, 19, 8);
  ctx.fill();

  ctx.fillStyle = '#48a860';
  circle(ctx, 10, 22, 5);
  ctx.fill();
  circle(ctx, 21, 22, 5);
  ctx.fill();
  circle(ctx, 16, 17, 6);
  ctx.fill();

  ctx.fillStyle = '#73d17f';
  circle(ctx, 15, 14, 3);
  ctx.fill();
  circle(ctx, 21, 19, 2.5);
  ctx.fill();
}

function drawDecorFlower(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  // grass blades
  ctx.fillStyle = '#4fae56';
  ctx.fillRect(8, 24, 2, 8);
  ctx.fillRect(14, 21, 2, 11);
  ctx.fillRect(22, 23, 2, 9);
  ctx.fillStyle = '#6fd272';
  ctx.fillRect(11, 25, 2, 7);
  ctx.fillRect(19, 25, 2, 7);

  // tiny blossoms
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(7, 21, 4, 3);
  ctx.fillStyle = '#ff8ba5';
  ctx.fillRect(13, 18, 4, 3);
  ctx.fillStyle = '#dbe7ff';
  ctx.fillRect(21, 20, 4, 3);
}

function drawOneway(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#c98a4b';
  ctx.fillRect(0, 6, 32, 8);
  ctx.fillStyle = '#e8ab63';
  ctx.fillRect(0, 6, 32, 3);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
  ctx.fillRect(0, 12, 32, 2);
  // a hint of support so the platform reads as solid
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.fillRect(6, 14, 3, 4);
  ctx.fillRect(23, 14, 3, 4);
}

function drawSpike(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#3d4450';
  ctx.fillRect(2, 26, 28, 5);
  ctx.fillStyle = '#c9d1d9';
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    const x = 2 + i * 7;
    ctx.beginPath();
    ctx.moveTo(x, 26);
    ctx.lineTo(x + 3.5, 12);
    ctx.lineTo(x + 7, 26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  for (let i = 0; i < 4; i++) {
    const x = 2 + i * 7;
    ctx.fillRect(x + 3, 16, 1, 8);
  }
}

function drawSpring(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  // base
  ctx.fillStyle = '#4b5563';
  ctx.fillRect(3, 27, 26, 5);
  // coil
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(9, 26);
  ctx.lineTo(23, 23);
  ctx.lineTo(9, 20);
  ctx.lineTo(23, 17);
  ctx.stroke();
  // top plate
  ctx.fillStyle = '#ef476f';
  rounded(ctx, 4, 11, 24, 7, 3);
  ctx.fill();
  ctx.fillStyle = '#ff7a99';
  ctx.fillRect(6, 11, 20, 3);
}

function drawPlatform(ctx: Ctx): void {
  ctx.clearRect(0, 0, 96, 24);
  ctx.fillStyle = '#b07a3c';
  rounded(ctx, 0, 2, 96, 18, 5);
  ctx.fill();
  ctx.fillStyle = '#d79a55';
  ctx.fillRect(2, 3, 92, 5);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.fillRect(2, 17, 92, 3);
  ctx.fillStyle = '#5d3d1c';
  [10, 48, 86].forEach((x) => {
    circle(ctx, x, 11, 2);
    ctx.fill();
  });
}

/* ------------------------------------------------------------------- items */

function drawCoin(ctx: Ctx): void {
  ctx.clearRect(0, 0, 24, 24);
  circle(ctx, 12, 12, 10);
  ctx.fillStyle = '#c98a12';
  ctx.fill();
  circle(ctx, 12, 12, 8);
  ctx.fillStyle = '#ffd166';
  ctx.fill();
  circle(ctx, 12, 12, 5);
  ctx.fillStyle = '#f2b632';
  ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(9, 8, 3, Math.PI * 0.9, Math.PI * 1.7);
  ctx.strokeStyle = '#fff3c4';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#b8790a';
  ctx.fillRect(11, 7, 2, 10);
}

function drawGoal(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 96);
  // pole
  ctx.fillStyle = '#b9c2cc';
  ctx.fillRect(13, 6, 6, 90);
  ctx.fillStyle = '#e8eef4';
  ctx.fillRect(13, 6, 2, 90);
  // ball on top
  circle(ctx, 16, 6, 4);
  ctx.fillStyle = '#ffd166';
  ctx.fill();
  // flag
  ctx.fillStyle = '#ef476f';
  ctx.beginPath();
  ctx.moveTo(19, 10);
  ctx.lineTo(31, 18);
  ctx.lineTo(19, 26);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ff8ba5';
  ctx.beginPath();
  ctx.moveTo(19, 10);
  ctx.lineTo(26, 14);
  ctx.lineTo(19, 18);
  ctx.closePath();
  ctx.fill();
}

function drawNpc(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  // Tiny pixel-art cookie mascot: a warm orange face, waving hand, and boots.
  ctx.fillStyle = '#4a2118';
  ctx.fillRect(8, 28, 5, 3);
  ctx.fillRect(19, 28, 5, 3);
  ctx.fillRect(4, 17, 4, 3);
  ctx.fillRect(24, 11, 4, 3);
  ctx.fillRect(26, 7, 3, 5);
  ctx.fillRect(28, 9, 3, 3);
  ctx.fillStyle = '#a94823';
  ctx.fillRect(3, 18, 3, 5);
  ctx.fillRect(24, 13, 3, 6);
  ctx.fillStyle = '#fff3dc';
  ctx.fillRect(27, 5, 3, 5);
  ctx.fillRect(29, 7, 3, 4);
  ctx.fillRect(2, 20, 4, 3);
  ctx.fillRect(3, 22, 3, 2);

  // Dark stepped rim gives the round cookie a crisp pixel outline.
  ctx.fillStyle = '#54251b';
  ctx.fillRect(11, 3, 10, 2);
  ctx.fillRect(8, 5, 16, 2);
  ctx.fillRect(6, 7, 20, 2);
  ctx.fillRect(5, 9, 22, 13);
  ctx.fillRect(6, 22, 20, 3);
  ctx.fillRect(8, 25, 16, 2);
  ctx.fillRect(11, 27, 10, 1);
  ctx.fillStyle = '#e96b25';
  ctx.fillRect(11, 4, 10, 1);
  ctx.fillRect(8, 6, 16, 1);
  ctx.fillRect(7, 8, 18, 2);
  ctx.fillRect(6, 10, 20, 12);
  ctx.fillRect(7, 22, 18, 2);
  ctx.fillRect(9, 24, 14, 2);
  ctx.fillStyle = '#ffad46';
  ctx.fillRect(11, 5, 10, 2);
  ctx.fillRect(8, 7, 16, 2);
  ctx.fillRect(7, 10, 18, 3);
  ctx.fillRect(9, 13, 14, 8);
  ctx.fillRect(8, 21, 16, 2);
  ctx.fillStyle = '#f28a2f';
  ctx.fillRect(8, 13, 16, 8);

  // Big bright eyes, tiny nose, blush, and a curved pixel smile.
  ctx.fillStyle = '#fff5df';
  ctx.fillRect(9, 13, 5, 7);
  ctx.fillRect(18, 14, 5, 6);
  ctx.fillStyle = '#4a2118';
  ctx.fillRect(11, 15, 3, 5);
  ctx.fillRect(19, 16, 3, 4);
  ctx.fillRect(15, 20, 2, 2);
  ctx.fillRect(12, 23, 2, 1);
  ctx.fillRect(14, 24, 6, 1);
  ctx.fillRect(20, 23, 2, 1);
  ctx.fillStyle = '#ffbe72';
  ctx.fillRect(8, 21, 3, 1);
  ctx.fillRect(21, 21, 3, 1);
  ctx.fillStyle = '#fff3dc';
  ctx.fillRect(10, 14, 2, 2);
  ctx.fillRect(19, 15, 2, 2);
}

function drawWalker(ctx: Ctx): void {
  // two 32×32 frames side by side
  ctx.clearRect(0, 0, 64, 32);
  const frame = (ox: number, squash: number, footShift: number) => {
    const h = 18 + squash;
    const top = 30 - h;
    ctx.fillStyle = '#8f5cf7';
    rounded(ctx, ox + 6, top, 20, h, 8);
    ctx.fill();
    ctx.fillStyle = '#b58bff';
    rounded(ctx, ox + 8, top + 2, 16, 7, 5);
    ctx.fill();
    ctx.strokeStyle = '#1b1030';
    ctx.lineWidth = 1;
    rounded(ctx, ox + 6.5, top + 0.5, 19, h - 1, 7.5);
    ctx.stroke();

    // eyes
    ctx.fillStyle = '#ffffff';
    circle(ctx, ox + 12, top + 8, 3);
    ctx.fill();
    circle(ctx, ox + 20, top + 8, 3);
    ctx.fill();
    ctx.fillStyle = '#241a12';
    circle(ctx, ox + 12.8, top + 8.4, 1.4);
    ctx.fill();
    circle(ctx, ox + 20.8, top + 8.4, 1.4);
    ctx.fill();

    // feet
    ctx.fillStyle = '#4a2f99';
    rounded(ctx, ox + 7 + footShift, 27, 7, 4, 2);
    ctx.fill();
    rounded(ctx, ox + 18 - footShift, 27, 7, 4, 2);
    ctx.fill();
  };
  frame(0, 0, 1);
  frame(32, 2, -1);
}

function drawHero(ctx: Ctx): void {
  const ink = '#241a12';
  const body = '#f7a83c';
  const bodyDark = '#d9842a';
  const scarf = '#ef476f';
  const shoe = '#2c2f3a';

  const drawFrame = (index: number) => {
    const ox = index * HERO_FRAME_SIZE;
    ctx.save();
    ctx.clearRect(ox, 0, 32, 32);

    const isRun = index >= 1 && index <= 4;
    const phase = isRun ? index - 1 : 0;
    const bob = isRun && phase % 2 === 1 ? 1 : 0;
    const hurt = index === 7;

    let footA = 26;
    let footB = 26;
    let offA = -6;
    let offB = 2;

    if (isRun) {
      const swing = [0, 2, 0, -2][phase] ?? 0;
      const lift = [0, 1, 0, 1][phase] ?? 0;
      offA = -6 + swing;
      offB = 2 - swing;
      footA = 26 - lift;
      footB = 26 - (1 - lift);
    } else if (index === 5) {
      // jump: feet tucked
      footA = 24;
      footB = 24;
      offA = -5;
      offB = 1;
    } else if (index === 6) {
      // fall: feet spread
      offA = -8;
      offB = 4;
    } else if (hurt) {
      footA = 25;
      footB = 25;
      offA = -8;
      offB = 4;
    }

    // shoes
    ctx.fillStyle = shoe;
    rounded(ctx, ox + 16 + offA, footA, 6, 4, 2);
    ctx.fill();
    rounded(ctx, ox + 16 + offB, footB, 6, 4, 2);
    ctx.fill();

    // body
    ctx.fillStyle = body;
    rounded(ctx, ox + 8, 7 + bob, 16, 20, 7);
    ctx.fill();
    ctx.fillStyle = bodyDark;
    rounded(ctx, ox + 8, 21 + bob, 16, 6, 5);
    ctx.fill();

    // scarf
    ctx.fillStyle = scarf;
    rounded(ctx, ox + 8, 16 + bob, 16, 4, 2);
    ctx.fill();
    ctx.fillRect(ox + 21, 18 + bob, 5, 3);

    // eyes
    ctx.fillStyle = '#ffffff';
    circle(ctx, ox + 13, 12.5 + bob, 2.9);
    ctx.fill();
    circle(ctx, ox + 20, 12.5 + bob, 2.9);
    ctx.fill();

    if (hurt) {
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.4;
      [13, 20].forEach((x) => {
        ctx.beginPath();
        ctx.moveTo(ox + x - 1.6, 11 + bob);
        ctx.lineTo(ox + x + 1.6, 14.2 + bob);
        ctx.moveTo(ox + x + 1.6, 11 + bob);
        ctx.lineTo(ox + x - 1.6, 14.2 + bob);
        ctx.stroke();
      });
    } else {
      ctx.fillStyle = ink;
      circle(ctx, ox + 14, 13.2 + bob, 1.3);
      ctx.fill();
      circle(ctx, ox + 21, 13.2 + bob, 1.3);
      ctx.fill();
    }

    // arms
    ctx.fillStyle = body;
    if (index === 5) {
      rounded(ctx, ox + 5, 10 + bob, 4, 8, 2);
      ctx.fill();
    } else {
      rounded(ctx, ox + 5, 15 + bob, 4, 7, 2);
      ctx.fill();
      rounded(ctx, ox + 23, 15 + bob, 4, 7, 2);
      ctx.fill();
    }

    // outline
    ctx.strokeStyle = 'rgba(36, 26, 18, 0.55)';
    ctx.lineWidth = 1;
    rounded(ctx, ox + 8, 7 + bob, 16, 20, 7);
    ctx.stroke();

    ctx.restore();
  };

  for (let i = 0; i < HERO_FRAME_COUNT; i++) drawFrame(i);
}

/* ------------------------------------------------------------------- entry */

export function createGameTextures(scene: Phaser.Scene): void {
  makeCanvas(scene, TEX.tileDirt, 32, 32, drawDirt);
  makeCanvas(scene, TEX.tileGrass, 32, 32, drawGrassTop);
  makeCanvas(scene, TEX.tileOneway, 32, 32, drawOneway);
  makeCanvas(scene, TEX.corruptedBlock, 32, 32, drawCorruptedBlock);
  makeCanvas(scene, TEX.decorSign, 32, 32, drawDecorSign);
  makeCanvas(scene, TEX.decorBush, 32, 32, drawDecorBush);
  makeCanvas(scene, TEX.decorFlower, 32, 32, drawDecorFlower);
  makeCanvas(scene, TEX.spike, 32, 32, drawSpike);
  makeCanvas(scene, TEX.spring, 32, 32, drawSpring);
  makeCanvas(scene, TEX.platform, 96, 24, drawPlatform);
  makeCanvas(scene, TEX.coin, 24, 24, drawCoin);
  makeCanvas(scene, TEX.goal, 32, 96, drawGoal);
  makeCanvas(scene, TEX.npc, 32, 32, drawNpc);
  makeCanvas(scene, TEX.walker, 64, 32, drawWalker);
  makeCanvas(scene, TEX.particle, 8, 8, (ctx) => {
    circle(ctx, 4, 4, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  });

  // Hero and walker are strips, so we slice them into frames manually.
  makeCanvas(scene, TEX.hero, HERO_FRAME_SIZE * HERO_FRAME_COUNT, HERO_FRAME_SIZE, (ctx) => {
    drawHero(ctx);
  });
  addStripFrames(scene, TEX.hero, HERO_FRAME_COUNT, HERO_FRAME_SIZE);

  addStripFrames(scene, TEX.walker, 2, 32);
}

function addStripFrames(scene: Phaser.Scene, key: string, count: number, size: number): void {
  const texture = scene.textures.get(key);
  if (texture.frameTotal > 1) return;
  for (let i = 0; i < count; i++) {
    texture.add(i, 0, i * size, 0, size, size);
  }
}
