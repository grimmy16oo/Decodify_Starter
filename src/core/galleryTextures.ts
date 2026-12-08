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

const PROPS_CROPS: Record<string, CropRect> = {
  portal: { x: 146, y: 69, w: 259, h: 324 },
  marble: { x: 559, y: 179, w: 369, h: 206 },
  brushstroke: { x: 96, y: 456, w: 357, h: 189 },
  canvasPiece: { x: 645, y: 443, w: 193, h: 187 },
  easel: { x: 413, y: 654, w: 198, h: 326 },
};

function makeCanvas(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: (ctx: Ctx) => void,
): void {
  if (scene.textures.exists(key) && key !== '__MISSING') return;
  const texture = scene.textures.createCanvas(key, width, height);
  if (!texture) return;
  const ctx = texture.getContext();
  ctx.imageSmoothingEnabled = true;
  draw(ctx);
  texture.refresh();
}

function validLoadedImage(scene: Phaser.Scene, key: string, minW = 64, minH = 64): HTMLImageElement | null {
  if (!scene.textures.exists(key)) return null;
  const tex = scene.textures.get(key);
  if (!tex || tex.key === '__MISSING') return null;
  const source = tex.getSourceImage() as HTMLImageElement | undefined;
  if (!source || typeof source.width !== 'number' || source.width < minW || source.height < minH) {
    return null;
  }
  return source;
}

function drawPortalFrameFallback(ctx: Ctx, innerA: string, innerB: string): void {
  ctx.fillStyle = '#9c6e24';
  ctx.fillRect(4, 4, 56, 72);
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.strokeRect(5.5, 5.5, 53, 69);

  const grad = ctx.createRadialGradient(32, 40, 4, 32, 40, 26);
  grad.addColorStop(0, innerA);
  grad.addColorStop(1, innerB);
  ctx.fillStyle = grad;
  ctx.fillRect(12, 12, 40, 56);
}

function drawSwirlOverlay(ctx: Ctx, x: number, y: number, w: number, h: number, inner: string, outer: string): void {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, Math.max(w, h) * 0.65);
  grad.addColorStop(0, inner);
  grad.addColorStop(1, outer);
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 2;
  for (let r = 5; r <= 15; r += 5) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, r * 0.3, r * 0.3 + Math.PI * 1.35);
    ctx.stroke();
  }
}

/**
 * Slices loaded gallery assets (bg_gallery_hall_two_portals.jpg, bg_painting_world.jpg,
 * bg_autumn_painting.jpg, gallery_props.png) into crisp game textures and always provides
 * procedural Canvas fallbacks if any file is missing or fails to decode.
 */
export function createGalleryTextures(scene: Phaser.Scene): void {
  // 1. Background fallbacks (if any .jpg was missing or failed to load)
  if (!validLoadedImage(scene, TEX.bgGalleryHall, 256, 144)) {
    scene.textures.remove(TEX.bgGalleryHall);
    makeCanvas(scene, TEX.bgGalleryHall, GAME.WIDTH, GAME.HEIGHT, (ctx) => {
      const grad = ctx.createLinearGradient(0, 0, 0, GAME.HEIGHT);
      grad.addColorStop(0, '#4f1826');
      grad.addColorStop(0.75, '#34101a');
      grad.addColorStop(1, '#241816');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, GAME.WIDTH, GAME.HEIGHT);
      ctx.fillStyle = '#d4af37';
      ctx.fillRect(0, 390, GAME.WIDTH, 4);
    });
  }

  if (!validLoadedImage(scene, TEX.bgStarryNight, 256, 144)) {
    scene.textures.remove(TEX.bgStarryNight);
    makeCanvas(scene, TEX.bgStarryNight, GAME.WIDTH, GAME.HEIGHT, (ctx) => {
      const grad = ctx.createLinearGradient(0, 0, 0, GAME.HEIGHT);
      grad.addColorStop(0, '#0f1f4b');
      grad.addColorStop(1, '#1d4c8c');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, GAME.WIDTH, GAME.HEIGHT);
      ctx.fillStyle = '#ffe57f';
      for (let i = 0; i < 14; i++) {
        ctx.beginPath();
        ctx.arc(60 + i * 65, 65 + ((i * 47) % 180), 8 + (i % 3) * 4, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }

  if (!validLoadedImage(scene, TEX.bgGoldenAutumn, 256, 144)) {
    scene.textures.remove(TEX.bgGoldenAutumn);
    makeCanvas(scene, TEX.bgGoldenAutumn, GAME.WIDTH, GAME.HEIGHT, (ctx) => {
      const grad = ctx.createLinearGradient(0, 0, 0, GAME.HEIGHT);
      grad.addColorStop(0, '#f4a261');
      grad.addColorStop(0.6, '#d96b27');
      grad.addColorStop(1, '#6f2f17');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, GAME.WIDTH, GAME.HEIGHT);
    });
  }

  // 2. Props sliced from gallery_props.png (with procedural fallbacks)
  const propsImg = validLoadedImage(scene, TEX.galleryPropsSheet, 900, 900);

  if (propsImg) {
    const p = PROPS_CROPS.portal;
    makeCanvas(scene, TEX.galleryPortalStarry, 64, 80, (ctx) => {
      ctx.drawImage(propsImg, p.x, p.y, p.w, p.h, 0, 0, 64, 80);
    });

    makeCanvas(scene, TEX.galleryPortalAutumn, 64, 80, (ctx) => {
      ctx.drawImage(propsImg, p.x, p.y, p.w, p.h, 0, 0, 64, 80);
      drawSwirlOverlay(ctx, 13, 14, 38, 52, '#ffe082', '#c85a17');
    });

    makeCanvas(scene, TEX.galleryPortalReturn, 64, 80, (ctx) => {
      ctx.drawImage(propsImg, p.x, p.y, p.w, p.h, 0, 0, 64, 80);
      drawSwirlOverlay(ctx, 13, 14, 38, 52, '#e0fbfc', '#3d5a80');
    });

    const m = PROPS_CROPS.marble;
    makeCanvas(scene, TEX.galleryMarbleTile, 32, 32, (ctx) => {
      ctx.drawImage(propsImg, m.x, m.y, m.w, m.h, 0, 0, 32, 32);
      ctx.strokeStyle = 'rgba(40, 28, 16, 0.35)';
      ctx.lineWidth = 1;
      ctx.strokeRect(0.5, 0.5, 31, 31);
    });

    const b = PROPS_CROPS.brushstroke;
    makeCanvas(scene, TEX.galleryBrushPlatform, 96, 36, (ctx) => {
      ctx.drawImage(propsImg, b.x, b.y, b.w, b.h, 0, 0, 96, 36);
      // Remap blue-cyan brushstroke to warm luminous gold-ochre / amber-ivory so it pops off blue Starry Night
      const imgData = ctx.getImageData(0, 0, 96, 36);
      const d = imgData.data;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] === 0) continue;
        const lum = (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
        // Shadow: deep warm amethyst-violet -> Mid: vibrant magenta-gold -> Highlight: warm cream-gold
        if (lum < 0.5) {
          const t = lum / 0.5;
          d[i] = Math.round(120 + t * 115);     // 120 -> 235
          d[i + 1] = Math.round(45 + t * 100);  // 45  -> 145
          d[i + 2] = Math.round(90 - t * 30);   // 90  -> 60
        } else {
          const t = (lum - 0.5) / 0.5;
          d[i] = Math.round(235 + t * 20);      // 235 -> 255
          d[i + 1] = Math.round(145 + t * 95);  // 145 -> 240
          d[i + 2] = Math.round(60 + t * 120);  // 60  -> 180
        }
      }
      ctx.putImageData(imgData, 0, 0);
    });

    const c = PROPS_CROPS.canvasPiece;
    makeCanvas(scene, TEX.galleryCanvasPiece, 30, 30, (ctx) => {
      ctx.drawImage(propsImg, c.x, c.y, c.w, c.h, 0, 0, 30, 30);
    });

    const e = PROPS_CROPS.easel;
    makeCanvas(scene, TEX.galleryEaselUnfinished, 64, 96, (ctx) => {
      ctx.drawImage(propsImg, e.x, e.y, e.w, e.h, 0, 0, 64, 96);
    });

    makeCanvas(scene, TEX.galleryEaselComplete, 64, 96, (ctx) => {
      ctx.drawImage(propsImg, e.x, e.y, e.w, e.h, 0, 0, 64, 96);
      // Paint glowing restored Starry-Autumn artwork over the unfinished right half
      const artGrad = ctx.createLinearGradient(5, 22, 58, 52);
      artGrad.addColorStop(0, '#1d4ed8');
      artGrad.addColorStop(0.5, '#00f5d4');
      artGrad.addColorStop(1, '#f59e0b');
      ctx.fillStyle = artGrad;
      ctx.fillRect(6, 22, 52, 30);
      ctx.fillStyle = '#ffe57f';
      ctx.beginPath();
      ctx.arc(46, 31, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2e7d32';
      ctx.fillRect(6, 43, 52, 9);
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 2;
      ctx.strokeRect(6, 22, 52, 30);
    });
  } else {
    makeCanvas(scene, TEX.galleryPortalStarry, 64, 80, (ctx) =>
      drawPortalFrameFallback(ctx, '#64dfdf', '#1b2654'),
    );
    makeCanvas(scene, TEX.galleryPortalAutumn, 64, 80, (ctx) =>
      drawPortalFrameFallback(ctx, '#ffd166', '#9a3412'),
    );
    makeCanvas(scene, TEX.galleryPortalReturn, 64, 80, (ctx) =>
      drawPortalFrameFallback(ctx, '#e0fbfc', '#3d5a80'),
    );
    makeCanvas(scene, TEX.galleryMarbleTile, 32, 32, (ctx) => {
      ctx.fillStyle = '#e7dcc8';
      ctx.fillRect(0, 0, 32, 32);
      ctx.fillStyle = '#cbb894';
      ctx.fillRect(0, 0, 32, 5);
      ctx.strokeStyle = 'rgba(70, 50, 30, 0.35)';
      ctx.strokeRect(0.5, 0.5, 31, 31);
    });
    makeCanvas(scene, TEX.galleryBrushPlatform, 96, 36, (ctx) => {
      ctx.fillStyle = '#e07a24';
      ctx.fillRect(2, 8, 92, 18);
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(6, 10, 84, 6);
    });
    makeCanvas(scene, TEX.galleryCanvasPiece, 30, 30, (ctx) => {
      ctx.fillStyle = '#f8edeb';
      ctx.fillRect(4, 4, 22, 22);
      ctx.fillStyle = '#3a86ff';
      ctx.fillRect(7, 7, 16, 8);
      ctx.fillStyle = '#ffbe0b';
      ctx.fillRect(7, 15, 16, 8);
    });
    makeCanvas(scene, TEX.galleryEaselUnfinished, 64, 96, (ctx) => {
      ctx.fillStyle = '#8b5a2b';
      ctx.fillRect(29, 8, 6, 84);
      ctx.fillRect(8, 20, 48, 36);
      ctx.fillStyle = '#f5f0e6';
      ctx.fillRect(12, 24, 40, 28);
      ctx.fillStyle = '#3a86ff';
      ctx.fillRect(12, 24, 20, 28);
    });
    makeCanvas(scene, TEX.galleryEaselComplete, 64, 96, (ctx) => {
      ctx.fillStyle = '#8b5a2b';
      ctx.fillRect(29, 8, 6, 84);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(8, 20, 48, 36);
      ctx.fillStyle = '#2563eb';
      ctx.fillRect(11, 23, 42, 30);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(11, 38, 42, 15);
    });
  }

  // 3. Dedicated textures for Autumn platform, hazards, and Ghost Curator
  makeCanvas(scene, TEX.galleryLeafPlatform, 96, 28, (ctx) => {
    ctx.fillStyle = '#7c3f16';
    ctx.fillRect(6, 14, 84, 8);
    ctx.fillStyle = '#d97706';
    for (let x = 6; x < 86; x += 14) {
      ctx.beginPath();
      ctx.ellipse(x + 6, 12, 10, 7, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#fbbf24';
    for (let x = 10; x < 84; x += 16) {
      ctx.beginPath();
      ctx.ellipse(x + 5, 9, 7, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  makeCanvas(scene, TEX.galleryInkPuddle, 32, 16, (ctx) => {
    // High-contrast crimson-magenta paint spill (distinct from blue Starry Night bg)
    ctx.fillStyle = '#2a0614';
    ctx.beginPath();
    ctx.ellipse(16, 12.5, 15, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e11d48';
    ctx.beginPath();
    ctx.ellipse(16, 11.5, 12, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff6b8b';
    ctx.fillRect(8, 8.5, 5, 2);
    ctx.fillRect(19, 7.5, 5, 2);
    ctx.fillStyle = '#ffe4ec';
    ctx.fillRect(10, 8, 2, 1);
    ctx.fillRect(21, 7, 2, 1);
  });

  makeCanvas(scene, TEX.galleryPaletteKnife, 32, 28, (ctx) => {
    // wooden handle at bottom
    ctx.fillStyle = '#6b3e26';
    ctx.fillRect(13, 19, 6, 9);
    ctx.fillStyle = '#d4a373';
    ctx.fillRect(12, 17, 8, 3);
    // steel pointed blade
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.moveTo(16, 2);
    ctx.lineTo(22, 17);
    ctx.lineTo(10, 17);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(15, 5, 2, 11);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;
    ctx.stroke();
  });

  makeCanvas(scene, TEX.galleryGhostCurator, 32, 32, (ctx) => {
    // spectral floating robe
    ctx.fillStyle = 'rgba(180, 235, 255, 0.85)';
    ctx.beginPath();
    ctx.arc(16, 12, 9, Math.PI, 0);
    ctx.lineTo(25, 27);
    ctx.lineTo(20, 24);
    ctx.lineTo(16, 28);
    ctx.lineTo(12, 24);
    ctx.lineTo(7, 27);
    ctx.closePath();
    ctx.fill();
    // beret
    ctx.fillStyle = '#7c2d12';
    ctx.beginPath();
    ctx.ellipse(16, 6, 9, 3.5, -0.1, 0, Math.PI * 2);
    ctx.fill();
    // eyes & golden monocle
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(12, 11, 2, 3);
    ctx.fillRect(18, 11, 2, 3);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(19, 12.5, 3, 0, Math.PI * 2);
    ctx.stroke();
  });
}
