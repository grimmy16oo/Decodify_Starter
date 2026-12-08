import Phaser from 'phaser';
import { GAME } from '@/config/game';
import { TEX } from '@/core/textures';

type Ctx = CanvasRenderingContext2D;

interface CropRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const PROPS = {
  crystalStatic: { x: 289, y: 39, w: 37, h: 73 } as CropRect,
  crystalFrames: [
    { x: 371, y: 37, w: 77, h: 77 },
    { x: 479, y: 36, w: 66, h: 79 },
    { x: 583, y: 37, w: 63, h: 78 },
    { x: 682, y: 40, w: 68, h: 72 },
  ] as CropRect[],
  switchOff: { x: 307, y: 141, w: 79, h: 78 } as CropRect,
  switchOn: { x: 420, y: 138, w: 84, h: 81 } as CropRect,
  tileSolid: { x: 64, y: 246, w: 82, h: 85 } as CropRect,
  tileInterior: { x: 64, y: 274, w: 82, h: 57 } as CropRect,
  tileOneway: { x: 817, y: 245, w: 80, h: 36 } as CropRect,
  movingPlatform: { x: 421, y: 253, w: 191, h: 73 } as CropRect,
  gears: { x: 637, y: 246, w: 157, h: 85 } as CropRect,
  portalLocked: { x: 229, y: 360, w: 257, h: 194 } as CropRect,
  portalActive: { x: 538, y: 354, w: 257, h: 205 } as CropRect,
};

const ENEMIES = {
  droneFrames: [
    { x: 22, y: 25, w: 61, h: 65 },
    { x: 122, y: 25, w: 60, h: 65 },
    { x: 224, y: 25, w: 60, h: 65 },
  ] as CropRect[],
  laserHOff: { x: 14, y: 368, w: 49, h: 75 } as CropRect,
  laserHWarn: { x: 116, y: 368, w: 65, h: 75 } as CropRect,
  laserHOn: { x: 219, y: 368, w: 84, h: 75 } as CropRect,
  laserBeam: { x: 421, y: 371, w: 45, h: 18 } as CropRect,
  laserVOff: { x: 526, y: 361, w: 75, h: 50 } as CropRect,
  laserVWarn: { x: 628, y: 361, w: 75, h: 63 } as CropRect,
  laserVOn: { x: 731, y: 361, w: 74, h: 89 } as CropRect,
  spikes: { x: 421, y: 488, w: 80, h: 73 } as CropRect,
};

function makeCanvas(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: (ctx: Ctx) => void,
  smoothing = false,
): void {
  if (scene.textures.exists(key) && key !== '__MISSING') return;
  const texture = scene.textures.createCanvas(key, width, height);
  if (!texture) return;
  const ctx = texture.getContext();
  ctx.imageSmoothingEnabled = smoothing;
  draw(ctx);
  texture.refresh();
}

function validLoadedImage(
  scene: Phaser.Scene,
  key: string,
  minW = 128,
  minH = 128,
): HTMLImageElement | null {
  if (!scene.textures.exists(key)) return null;
  const tex = scene.textures.get(key);
  if (!tex || tex.key === '__MISSING') return null;
  const source = tex.getSourceImage() as HTMLImageElement | undefined;
  if (!source || typeof source.width !== 'number' || source.width < minW || source.height < minH) {
    return null;
  }
  return source;
}

function drawCroppedContain(
  ctx: Ctx,
  img: HTMLImageElement,
  src: CropRect,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
): void {
  const scale = Math.min(dw / src.w, dh / src.h);
  const w = Math.round(src.w * scale);
  const h = Math.round(src.h * scale);
  const x = Math.round(dx + (dw - w) / 2);
  const y = Math.round(dy + (dh - h) / 2);
  ctx.drawImage(img, src.x, src.y, src.w, src.h, x, y, w, h);
}

function drawIndustrialFallbackTile(ctx: Ctx, orangeTop: boolean): void {
  ctx.fillStyle = '#171719';
  ctx.fillRect(0, 0, 32, 32);
  ctx.fillStyle = '#252329';
  ctx.fillRect(2, 2, 28, 28);
  ctx.fillStyle = '#39241f';
  ctx.fillRect(4, 13, 24, 6);
  if (orangeTop) {
    ctx.fillStyle = '#f28c28';
    ctx.fillRect(0, 0, 32, 6);
    ctx.fillStyle = '#ffb347';
    ctx.fillRect(0, 0, 32, 2);
  }
  ctx.strokeStyle = '#101012';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, 31, 31);
}

function createBgFallback(scene: Phaser.Scene, key: string, top: string, bot: string): void {
  if (validLoadedImage(scene, key, 256, 144)) return;
  scene.textures.remove(key);
  makeCanvas(
    scene,
    key,
    GAME.WIDTH,
    GAME.HEIGHT,
    (ctx) => {
      const grad = ctx.createLinearGradient(0, 0, 0, GAME.HEIGHT);
      grad.addColorStop(0, top);
      grad.addColorStop(1, bot);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, GAME.WIDTH, GAME.HEIGHT);
    },
    true,
  );
}

/**
 * Builds Level 4 ("TVA: The Temporal Facility") textures from the uploaded
 * background & sprite-sheet assets under `public/assets/`, with clean
 * procedural Canvas fallbacks for offline/minimal environments.
 */
export function createTvaTextures(scene: Phaser.Scene): void {
  // 1. Background zone backdrops (always ensure valid fallback if jpg omitted)
  createBgFallback(scene, TEX.tvaBgReception, '#241e1c', '#171719');
  createBgFallback(scene, TEX.tvaBgSecurity, '#1c181d', '#141216');
  createBgFallback(scene, TEX.tvaBgControl, '#2b2019', '#171719');

  const propsImg = validLoadedImage(scene, TEX.tvaPropsRaw, 900, 500);
  const enemiesImg = validLoadedImage(scene, TEX.tvaEnemiesRaw, 900, 500);

  // 2. Foreground Tiles & Platforms (from tva_props_sheet.png)
  if (propsImg) {
    makeCanvas(
      scene,
      TEX.tvaTileSolid,
      32,
      32,
      (ctx) => {
        const s = PROPS.tileSolid;
        ctx.drawImage(propsImg, s.x, s.y, s.w, s.h, 0, 0, 32, 32);
        // Crisp rim lighting so foreground tiles stand out vividly over facility rooms
        ctx.fillStyle = '#ffcf70';
        ctx.fillRect(0, 0, 32, 2);
        ctx.fillStyle = '#f28c28';
        ctx.fillRect(0, 2, 32, 2);
        ctx.strokeStyle = 'rgba(8, 7, 12, 0.85)';
        ctx.lineWidth = 1;
        ctx.strokeRect(0.5, 0.5, 31, 31);
      },
      true,
    );
    makeCanvas(
      scene,
      TEX.tvaTileInterior,
      32,
      32,
      (ctx) => {
        const s = PROPS.tileInterior;
        ctx.drawImage(propsImg, s.x, s.y, s.w, s.h, 0, 0, 32, 32);
        ctx.fillStyle = 'rgba(10, 9, 14, 0.25)';
        ctx.fillRect(0, 0, 32, 32);
      },
      true,
    );
    makeCanvas(
      scene,
      TEX.tvaTileOneway,
      32,
      32,
      (ctx) => {
        ctx.clearRect(0, 0, 32, 32);
        const s = PROPS.tileOneway;
        ctx.drawImage(propsImg, s.x, s.y, s.w, s.h, 0, 0, 32, 16);
        ctx.fillStyle = '#ffcf70';
        ctx.fillRect(0, 0, 32, 2);
        ctx.fillStyle = '#09080c';
        ctx.fillRect(0, 14, 32, 3);
      },
      true,
    );
    makeCanvas(
      scene,
      TEX.tvaPlatform,
      96,
      36,
      (ctx) => {
        ctx.clearRect(0, 0, 96, 36);
        ctx.fillStyle = 'rgba(8, 7, 12, 0.72)';
        ctx.fillRect(0, 1, 96, 20);
        const s = PROPS.movingPlatform;
        ctx.drawImage(propsImg, s.x, s.y, s.w, s.h, 0, 0, 96, 36);
        ctx.fillStyle = '#ffcf70';
        ctx.fillRect(3, 1, 90, 2);
      },
      true,
    );
    makeCanvas(
      scene,
      TEX.tvaGears,
      128,
      70,
      (ctx) => {
        ctx.clearRect(0, 0, 128, 70);
        drawCroppedContain(ctx, propsImg, PROPS.gears, 0, 0, 128, 70);
      },
      true,
    );
    makeCanvas(
      scene,
      TEX.tvaCrystal,
      26,
      40,
      (ctx) => {
        ctx.clearRect(0, 0, 26, 40);
        drawCroppedContain(ctx, propsImg, PROPS.crystalStatic, 0, 0, 26, 40);
      },
      true,
    );
    makeCanvas(
      scene,
      TEX.tvaCrystalSheet,
      144,
      40,
      (ctx) => {
        ctx.clearRect(0, 0, 144, 40);
        PROPS.crystalFrames.forEach((box, idx) => {
          drawCroppedContain(ctx, propsImg, box, idx * 36, 0, 36, 40);
        });
      },
      true,
    );
    makeCanvas(
      scene,
      TEX.tvaSwitchOff,
      40,
      40,
      (ctx) => {
        ctx.clearRect(0, 0, 40, 40);
        drawCroppedContain(ctx, propsImg, PROPS.switchOff, 0, 0, 40, 40);
      },
      true,
    );
    makeCanvas(
      scene,
      TEX.tvaSwitchOn,
      40,
      40,
      (ctx) => {
        ctx.clearRect(0, 0, 40, 40);
        drawCroppedContain(ctx, propsImg, PROPS.switchOn, 0, 0, 40, 40);
      },
      true,
    );
    makeCanvas(
      scene,
      TEX.tvaPortalLocked,
      132,
      100,
      (ctx) => {
        ctx.clearRect(0, 0, 132, 100);
        drawCroppedContain(ctx, propsImg, PROPS.portalLocked, 0, 0, 132, 100);
      },
      true,
    );
    makeCanvas(
      scene,
      TEX.tvaPortalActive,
      132,
      104,
      (ctx) => {
        ctx.clearRect(0, 0, 132, 104);
        drawCroppedContain(ctx, propsImg, PROPS.portalActive, 0, 0, 132, 104);
      },
      true,
    );
  } else {
    // Procedural fallbacks when tva_props_sheet.png is unavailable
    makeCanvas(scene, TEX.tvaTileSolid, 32, 32, (ctx) => drawIndustrialFallbackTile(ctx, true));
    makeCanvas(scene, TEX.tvaTileInterior, 32, 32, (ctx) => drawIndustrialFallbackTile(ctx, false));
    makeCanvas(scene, TEX.tvaTileOneway, 32, 32, (ctx) => {
      ctx.fillStyle = '#f28c28';
      ctx.fillRect(0, 0, 32, 6);
      ctx.fillStyle = '#55515a';
      ctx.fillRect(0, 6, 32, 6);
    });
    makeCanvas(scene, TEX.tvaPlatform, 96, 36, (ctx) => {
      ctx.fillStyle = '#f28c28';
      ctx.fillRect(2, 2, 92, 5);
      ctx.fillStyle = '#55515a';
      ctx.fillRect(4, 7, 88, 12);
    });
    makeCanvas(scene, TEX.tvaGears, 128, 70, (ctx) => {
      ctx.strokeStyle = '#d4a359';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(40, 35, 18, 0, Math.PI * 2);
      ctx.arc(84, 35, 24, 0, Math.PI * 2);
      ctx.stroke();
    });
    makeCanvas(scene, TEX.tvaCrystal, 26, 40, (ctx) => {
      ctx.fillStyle = '#a855f7';
      ctx.beginPath();
      ctx.moveTo(13, 2);
      ctx.lineTo(23, 12);
      ctx.lineTo(23, 28);
      ctx.lineTo(13, 38);
      ctx.lineTo(3, 28);
      ctx.lineTo(3, 12);
      ctx.closePath();
      ctx.fill();
    });
    makeCanvas(scene, TEX.tvaCrystalSheet, 144, 40, (ctx) => {
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#a855f7' : '#c084fc';
        ctx.beginPath();
        ctx.moveTo(i * 36 + 18, 2);
        ctx.lineTo(i * 36 + 29, 13);
        ctx.lineTo(i * 36 + 29, 27);
        ctx.lineTo(i * 36 + 18, 38);
        ctx.lineTo(i * 36 + 7, 27);
        ctx.lineTo(i * 36 + 7, 13);
        ctx.closePath();
        ctx.fill();
      }
    });
    makeCanvas(scene, TEX.tvaSwitchOff, 40, 40, (ctx) => {
      ctx.fillStyle = '#39241f';
      ctx.fillRect(6, 14, 28, 26);
      ctx.fillStyle = '#ff3434';
      ctx.fillRect(15, 22, 10, 6);
    });
    makeCanvas(scene, TEX.tvaSwitchOn, 40, 40, (ctx) => {
      ctx.fillStyle = '#39241f';
      ctx.fillRect(6, 14, 28, 26);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(15, 22, 10, 6);
    });
    makeCanvas(scene, TEX.tvaPortalLocked, 132, 100, (ctx) => {
      ctx.fillStyle = '#39241f';
      ctx.fillRect(26, 8, 80, 92);
      ctx.fillStyle = '#171719';
      ctx.fillRect(36, 18, 60, 82);
    });
    makeCanvas(scene, TEX.tvaPortalActive, 132, 104, (ctx) => {
      ctx.fillStyle = '#f28c28';
      ctx.fillRect(26, 8, 80, 96);
      ctx.fillStyle = '#ffb347';
      ctx.fillRect(36, 18, 60, 86);
    });
  }

  // Register animated 4-frame Time Crystal spritesheet
  const crystalTex = scene.textures.get(TEX.tvaCrystalSheet);
  if (crystalTex && crystalTex.frameTotal <= 1) {
    for (let i = 0; i < 4; i++) {
      crystalTex.add(i, 0, i * 36, 0, 36, 40);
    }
  }
  if (!scene.anims.exists('tva-crystal-spin')) {
    scene.anims.create({
      key: 'tva-crystal-spin',
      frames: scene.anims.generateFrameNumbers(TEX.tvaCrystalSheet, { start: 0, end: 3 }),
      frameRate: 6,
      repeat: -1,
    });
  }

  // 3. Enemies, Lasers & Spikes (from tva_enemies_sheet.png)
  if (enemiesImg) {
    makeCanvas(
      scene,
      TEX.tvaDrone,
      144,
      48,
      (ctx) => {
        ctx.clearRect(0, 0, 144, 48);
        ENEMIES.droneFrames.forEach((box, idx) => {
          drawCroppedContain(ctx, enemiesImg, box, idx * 48, 0, 48, 48);
        });
      },
      true,
    );
    makeCanvas(
      scene,
      TEX.tvaLaserBeam,
      32,
      14,
      (ctx) => {
        ctx.clearRect(0, 0, 32, 14);
        const s = ENEMIES.laserBeam;
        ctx.drawImage(enemiesImg, s.x, s.y, s.w, s.h, 0, 0, 32, 14);
      },
      true,
    );
    const makeEmitter = (key: string, box: CropRect, w: number, h: number) =>
      makeCanvas(
        scene,
        key,
        w,
        h,
        (ctx) => {
          ctx.clearRect(0, 0, w, h);
          drawCroppedContain(ctx, enemiesImg, box, 0, 0, w, h);
        },
        true,
      );

    makeEmitter(TEX.tvaLaserHOff, ENEMIES.laserHOff, 28, 34);
    makeEmitter(TEX.tvaLaserHWarn, ENEMIES.laserHWarn, 32, 34);
    makeEmitter(TEX.tvaLaserHOn, ENEMIES.laserHOn, 36, 34);
    makeEmitter(TEX.tvaLaserVOff, ENEMIES.laserVOff, 34, 24);
    makeEmitter(TEX.tvaLaserVWarn, ENEMIES.laserVWarn, 34, 28);
    makeEmitter(TEX.tvaLaserVOn, ENEMIES.laserVOn, 34, 34);

    makeCanvas(
      scene,
      TEX.tvaSpikes,
      32,
      32,
      (ctx) => {
        ctx.clearRect(0, 0, 32, 32);
        const s = ENEMIES.spikes;
        ctx.drawImage(enemiesImg, s.x, s.y, s.w, s.h, 0, 0, 32, 32);
        // Bright steel tip glints + red hazard base rim for instant silhouette clarity
        ctx.fillStyle = '#ff4d4d';
        ctx.fillRect(2, 23, 28, 2);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(6, 5, 2, 5);
        ctx.fillRect(15, 3, 2, 6);
        ctx.fillRect(24, 5, 2, 5);
      },
      true,
    );
  } else {
    makeCanvas(scene, TEX.tvaDrone, 144, 48, (ctx) => {
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = '#55515a';
        ctx.fillRect(i * 48 + 10, 10, 28, 24);
        ctx.fillStyle = '#ff3434';
        ctx.fillRect(i * 48 + 18, 18, 12, 8);
      }
    });
    makeCanvas(scene, TEX.tvaLaserBeam, 32, 14, (ctx) => {
      ctx.fillStyle = '#ff3434';
      ctx.fillRect(0, 2, 32, 10);
      ctx.fillStyle = '#fff5f5';
      ctx.fillRect(0, 5, 32, 4);
    });
    [TEX.tvaLaserHOff, TEX.tvaLaserHWarn, TEX.tvaLaserHOn, TEX.tvaLaserVOff, TEX.tvaLaserVWarn, TEX.tvaLaserVOn].forEach(
      (key) =>
        makeCanvas(scene, key, 28, 28, (ctx) => {
          ctx.fillStyle = '#55515a';
          ctx.fillRect(4, 4, 20, 20);
          ctx.fillStyle = key.includes('On') ? '#ff3434' : key.includes('Warn') ? '#ffb347' : '#7c6f78';
          ctx.fillRect(10, 10, 8, 8);
        }),
    );
    makeCanvas(scene, TEX.tvaSpikes, 32, 32, (ctx) => {
      ctx.fillStyle = '#55515a';
      ctx.fillRect(0, 20, 32, 12);
      ctx.fillStyle = '#cbd5e1';
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(4 + i * 10, 20);
        ctx.lineTo(8 + i * 10, 6);
        ctx.lineTo(12 + i * 10, 20);
        ctx.closePath();
        ctx.fill();
      }
    });
  }

  // Register animated 3-frame Security Drone spritesheet
  const droneTex = scene.textures.get(TEX.tvaDrone);
  if (droneTex && droneTex.frameTotal <= 1) {
    for (let i = 0; i < 3; i++) {
      droneTex.add(i, 0, i * 48, 0, 48, 48);
    }
  }
  if (!scene.anims.exists('tva-drone-hover')) {
    scene.anims.create({
      key: 'tva-drone-hover',
      frames: scene.anims.generateFrameNumbers(TEX.tvaDrone, { start: 0, end: 2 }),
      frameRate: 8,
      repeat: -1,
    });
  }

  // 4. Clean HUD/Decor textures (analog clock, monitor, desk, banner, pillar)
  makeCanvas(scene, TEX.tvaClock, 160, 160, (ctx) => {
    ctx.beginPath();
    ctx.arc(80, 80, 74, 0, Math.PI * 2);
    ctx.fillStyle = '#39241f';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#f28c28';
    ctx.stroke();
  });

  makeCanvas(scene, TEX.tvaMonitor, 48, 36, (ctx) => {
    ctx.fillStyle = '#171719';
    ctx.fillRect(2, 2, 44, 30);
    ctx.fillStyle = '#39241f';
    ctx.fillRect(4, 4, 40, 26);
    ctx.fillStyle = '#f28c28';
    ctx.fillRect(8, 12, 13, 2);
    ctx.fillRect(27, 14, 13, 2);
  });

  makeCanvas(scene, TEX.tvaDesk, 64, 28, (ctx) => {
    ctx.fillStyle = '#171719';
    ctx.fillRect(2, 6, 60, 22);
    ctx.fillStyle = '#55515a';
    ctx.fillRect(2, 4, 60, 4);
    ctx.fillStyle = '#f28c28';
    ctx.fillRect(4, 4, 56, 2);
  });

  makeCanvas(scene, TEX.tvaBanner, 36, 72, (ctx) => {
    ctx.fillStyle = '#8b2f1b';
    ctx.fillRect(4, 4, 28, 56);
    ctx.strokeStyle = '#ffb347';
    ctx.lineWidth = 2;
    ctx.strokeRect(5, 5, 26, 54);
    ctx.fillStyle = '#ffb347';
    ctx.fillRect(10, 22, 16, 4);
  });

  makeCanvas(scene, TEX.tvaLightPillar, 18, 220, (ctx) => {
    ctx.fillStyle = 'rgba(242, 140, 40, 0.22)';
    ctx.fillRect(0, 0, 18, 220);
    ctx.fillStyle = '#ffb347';
    ctx.fillRect(7, 0, 4, 220);
  });
}
