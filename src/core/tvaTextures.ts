import Phaser from 'phaser';
import { TEX } from '@/core/textures';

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

function drawIndustrialBase(ctx: Ctx): void {
  ctx.fillStyle = '#171719';
  ctx.fillRect(0, 0, 32, 32);

  // Dark metallic inset panel + brown-tinted steel cross-brace
  ctx.fillStyle = '#252329';
  ctx.fillRect(2, 2, 28, 28);
  ctx.fillStyle = '#39241f';
  ctx.fillRect(4, 13, 24, 6);
  ctx.fillStyle = '#55515a';
  ctx.fillRect(4, 4, 24, 3);
  ctx.fillRect(4, 25, 24, 3);

  // Corner bolts
  ctx.fillStyle = '#8b6248';
  ctx.fillRect(4, 5, 2, 2);
  ctx.fillRect(26, 5, 2, 2);
  ctx.fillRect(4, 25, 2, 2);
  ctx.fillRect(26, 25, 2, 2);

  ctx.strokeStyle = '#101012';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, 31, 31);
}

/**
 * Generates all crisp procedural pixel-art textures for Level 4 ("TVA: The Temporal Facility")
 * using zero external assets so offline/submission builds never fail to load.
 */
export function createTvaTextures(scene: Phaser.Scene): void {
  // 1. Foreground Solid Tiles (orange-trimmed hazard deck + interior plate)
  makeCanvas(scene, TEX.tvaTileSolid, 32, 32, (ctx) => {
    drawIndustrialBase(ctx);
    // Glowing orange & amber edge trim matching TVA decks
    ctx.fillStyle = '#f28c28';
    ctx.fillRect(0, 0, 32, 6);
    ctx.fillStyle = '#ffb347';
    ctx.fillRect(0, 0, 32, 2);
    // Diagonal dark industrial hazard notches
    ctx.fillStyle = '#39241f';
    for (let x = 2; x < 30; x += 8) {
      ctx.fillRect(x, 2, 3, 4);
    }
  });

  makeCanvas(scene, TEX.tvaTileInterior, 32, 32, (ctx) => {
    drawIndustrialBase(ctx);
  });

  // 2. One-way TVA catwalk (32x32 top lip)
  makeCanvas(scene, TEX.tvaTileOneway, 32, 32, (ctx) => {
    ctx.clearRect(0, 0, 32, 32);
    ctx.fillStyle = '#39241f';
    ctx.fillRect(0, 4, 32, 7);
    ctx.fillStyle = '#f28c28';
    ctx.fillRect(0, 0, 32, 5);
    ctx.fillStyle = '#ffb347';
    ctx.fillRect(2, 1, 28, 2);
    ctx.fillStyle = '#55515a';
    for (let x = 4; x < 28; x += 8) {
      ctx.fillRect(x, 6, 4, 4);
    }
  });

  // 3. Moving Platform (96x24 industrial TVA hover plate with orange thrusters)
  makeCanvas(scene, TEX.tvaPlatform, 96, 24, (ctx) => {
    ctx.clearRect(0, 0, 96, 24);
    ctx.fillStyle = '#171719';
    ctx.fillRect(2, 4, 92, 15);
    ctx.fillStyle = '#55515a';
    ctx.fillRect(4, 6, 88, 10);
    ctx.fillStyle = '#39241f';
    ctx.fillRect(8, 9, 80, 5);
    // Bright orange top rails + glowing thruster vents underneath
    ctx.fillStyle = '#f28c28';
    ctx.fillRect(2, 2, 92, 4);
    ctx.fillStyle = '#ffb347';
    ctx.fillRect(6, 2, 84, 2);
    ctx.fillStyle = '#ffb347';
    ctx.fillRect(14, 18, 14, 4);
    ctx.fillRect(41, 18, 14, 4);
    ctx.fillRect(68, 18, 14, 4);
    ctx.strokeStyle = '#101012';
    ctx.lineWidth = 1;
    ctx.strokeRect(2.5, 2.5, 91, 16);
  });

  // 4. Faceted Temporal Purple Time Crystal (28x32 pixel gem matching ref art)
  makeCanvas(scene, TEX.tvaCrystal, 28, 32, (ctx) => {
    ctx.clearRect(0, 0, 28, 32);

    // Subtle purple halo silhouette
    ctx.fillStyle = 'rgba(168, 85, 247, 0.25)';
    ctx.fillRect(5, 3, 18, 26);

    // Crisp dark indigo crystal outline
    ctx.fillStyle = '#1b0b38';
    ctx.beginPath();
    ctx.moveTo(14, 1);
    ctx.lineTo(23, 9);
    ctx.lineTo(23, 23);
    ctx.lineTo(14, 31);
    ctx.lineTo(5, 23);
    ctx.lineTo(5, 9);
    ctx.closePath();
    ctx.fill();

    // Light violet left facet
    ctx.fillStyle = '#c084fc';
    ctx.beginPath();
    ctx.moveTo(14, 3);
    ctx.lineTo(7, 10);
    ctx.lineTo(7, 22);
    ctx.lineTo(14, 29);
    ctx.closePath();
    ctx.fill();

    // Rich purple right facet
    ctx.fillStyle = '#7e22ce';
    ctx.beginPath();
    ctx.moveTo(14, 3);
    ctx.lineTo(21, 10);
    ctx.lineTo(21, 22);
    ctx.lineTo(14, 29);
    ctx.closePath();
    ctx.fill();

    // Center diamond prism
    ctx.fillStyle = '#a855f7';
    ctx.fillRect(10, 9, 8, 14);
    // Crisp specular white/lavender diagonal sparkle
    ctx.fillStyle = '#f3e8ff';
    ctx.fillRect(11, 11, 3, 2);
    ctx.fillRect(12, 13, 3, 2);
    ctx.fillRect(11, 16, 4, 2);
  });

  // 5. Laser Emitter Cap (24x24) & Beam Unit (32x16)
  makeCanvas(scene, TEX.tvaLaserEmitter, 24, 24, (ctx) => {
    ctx.clearRect(0, 0, 24, 24);
    ctx.fillStyle = '#171719';
    ctx.fillRect(2, 2, 20, 20);
    ctx.fillStyle = '#55515a';
    ctx.fillRect(4, 4, 16, 16);
    ctx.fillStyle = '#39241f';
    ctx.fillRect(6, 6, 12, 12);
    ctx.fillStyle = '#f28c28';
    ctx.fillRect(3, 3, 18, 3);
    ctx.fillRect(3, 18, 18, 3);
    ctx.fillStyle = '#ff3434';
    ctx.fillRect(9, 9, 6, 6);
    ctx.fillStyle = '#ffb347';
    ctx.fillRect(10, 10, 4, 4);
  });

  makeCanvas(scene, TEX.tvaLaserBeam, 32, 14, (ctx) => {
    ctx.clearRect(0, 0, 32, 14);
    ctx.fillStyle = 'rgba(255, 52, 52, 0.35)';
    ctx.fillRect(0, 0, 32, 14);
    ctx.fillStyle = '#ff3434';
    ctx.fillRect(0, 2, 32, 10);
    ctx.fillStyle = '#ff9a76';
    ctx.fillRect(0, 4, 32, 6);
    ctx.fillStyle = '#fff5f5';
    ctx.fillRect(0, 5, 32, 4);
  });

  // 6. TVA Control Switches (32x40 Off & On)
  const drawSwitchConsole = (ctx: Ctx, active: boolean) => {
    ctx.clearRect(0, 0, 32, 40);
    // Pedestal stand
    ctx.fillStyle = '#171719';
    ctx.fillRect(4, 14, 24, 26);
    ctx.fillStyle = '#39241f';
    ctx.fillRect(6, 16, 20, 22);
    ctx.fillStyle = '#55515a';
    ctx.fillRect(3, 12, 26, 5);

    // Glowing TVA orange accent trim
    ctx.fillStyle = active ? '#ffb347' : '#f28c28';
    ctx.fillRect(5, 13, 22, 2);

    // Status beacon
    ctx.fillStyle = '#171719';
    ctx.fillRect(9, 20, 14, 10);
    ctx.fillStyle = active ? '#22c55e' : '#ff3434';
    ctx.fillRect(11, 22, 10, 6);

    // Control lever handle
    ctx.fillStyle = '#8d8a96';
    if (active) {
      ctx.fillRect(15, 3, 3, 10);
      ctx.fillStyle = '#ffb347';
      ctx.fillRect(12, 1, 9, 5);
    } else {
      ctx.fillRect(8, 5, 3, 8);
      ctx.fillStyle = '#f28c28';
      ctx.fillRect(5, 3, 8, 5);
    }
  };

  makeCanvas(scene, TEX.tvaSwitchOff, 32, 40, (ctx) => drawSwitchConsole(ctx, false));
  makeCanvas(scene, TEX.tvaSwitchOn, 32, 40, (ctx) => drawSwitchConsole(ctx, true));

  // 7. Hovering Security Drone Spritesheet (64x32 = 2 frames of 32x32)
  makeCanvas(scene, TEX.tvaDrone, 64, 32, (ctx) => {
    ctx.clearRect(0, 0, 64, 32);
    for (let f = 0; f < 2; f++) {
      const ox = f * 32;
      const hoverY = f === 0 ? 0 : 1;

      // Thruster flame below
      ctx.fillStyle = '#f28c28';
      ctx.fillRect(ox + 13, 23 + hoverY, 6, f === 0 ? 5 : 4);
      ctx.fillStyle = '#ffb347';
      ctx.fillRect(ox + 14, 23 + hoverY, 4, 3);

      // Side stabilizer fins
      ctx.fillStyle = '#f28c28';
      ctx.fillRect(ox + 3, 11 + hoverY, 5, 7);
      ctx.fillRect(ox + 24, 11 + hoverY, 5, 7);
      ctx.fillStyle = '#39241f';
      ctx.fillRect(ox + 5, 13 + hoverY, 3, 5);
      ctx.fillRect(ox + 24, 13 + hoverY, 3, 5);

      // Armored spherical drone shell
      ctx.fillStyle = '#171719';
      ctx.fillRect(ox + 7, 5 + hoverY, 18, 18);
      ctx.fillStyle = '#55515a';
      ctx.fillRect(ox + 9, 7 + hoverY, 14, 14);
      ctx.fillStyle = '#ffb347';
      ctx.fillRect(ox + 11, 6 + hoverY, 10, 2);

      // Threatening glowing red visor sensor
      ctx.fillStyle = '#171719';
      ctx.fillRect(ox + 10, 11 + hoverY, 12, 7);
      ctx.fillStyle = '#ff3434';
      ctx.fillRect(ox + 12, 12 + hoverY, 8, 5);
      ctx.fillStyle = '#ffd1d1';
      ctx.fillRect(ox + 14, 13 + hoverY, 3, 2);
    }
  });

  const droneTex = scene.textures.get(TEX.tvaDrone);
  if (droneTex && droneTex.frameTotal <= 1) {
    droneTex.add(0, 0, 0, 0, 32, 32);
    droneTex.add(1, 0, 32, 0, 32, 32);
  }
  if (!scene.anims.exists('tva-drone-hover')) {
    scene.anims.create({
      key: 'tva-drone-hover',
      frames: scene.anims.generateFrameNumbers(TEX.tvaDrone, { start: 0, end: 1 }),
      frameRate: 8,
      repeat: -1,
    });
  }

  // 8. TVA Temporal Exit Timedoor Arch Frame (64x96)
  makeCanvas(scene, TEX.tvaPortal, 64, 96, (ctx) => {
    ctx.clearRect(0, 0, 64, 96);
    // Heavy industrial arch
    ctx.fillStyle = '#171719';
    ctx.fillRect(2, 10, 60, 86);
    ctx.fillRect(10, 2, 44, 12);

    ctx.fillStyle = '#39241f';
    ctx.fillRect(6, 14, 52, 82);
    ctx.fillStyle = '#55515a';
    ctx.fillRect(8, 16, 8, 78);
    ctx.fillRect(48, 16, 8, 78);
    ctx.fillRect(12, 6, 40, 10);

    // Glowing TVA orange doorframe trim & top indicator
    ctx.fillStyle = '#f28c28';
    ctx.fillRect(14, 18, 36, 78);
    ctx.fillStyle = '#171719';
    ctx.fillRect(18, 22, 28, 74);

    // Top "TVA" emblem bar
    ctx.fillStyle = '#ffb347';
    ctx.fillRect(20, 8, 24, 5);
  });

  // 9. Parallax Architectural Props: Giant Analog Clock (160x160 dial ring)
  makeCanvas(scene, TEX.tvaClock, 160, 160, (ctx) => {
    ctx.clearRect(0, 0, 160, 160);
    const cx = 80;
    const cy = 80;

    // Outer bronze/brown casing
    ctx.beginPath();
    ctx.arc(cx, cy, 76, 0, Math.PI * 2);
    ctx.fillStyle = '#39241f';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#f28c28';
    ctx.stroke();

    // Inner muted amber face
    ctx.beginPath();
    ctx.arc(cx, cy, 64, 0, Math.PI * 2);
    ctx.fillStyle = '#241b19';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ffb347';
    ctx.stroke();

    // Hour tick marks
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 52, cy + Math.sin(a) * 52);
      ctx.lineTo(cx + Math.cos(a) * 60, cy + Math.sin(a) * 60);
      ctx.strokeStyle = i % 3 === 0 ? '#ffb347' : '#a17449';
      ctx.lineWidth = i % 3 === 0 ? 3 : 1.5;
      ctx.stroke();
    }
  });

  // 10. Flickering CRT Monitor Console (48x36)
  makeCanvas(scene, TEX.tvaMonitor, 48, 36, (ctx) => {
    ctx.clearRect(0, 0, 48, 36);
    ctx.fillStyle = '#171719';
    ctx.fillRect(2, 2, 44, 30);
    ctx.fillStyle = '#39241f';
    ctx.fillRect(4, 4, 40, 26);
    // Two CRT timeline monitors
    ctx.fillStyle = '#1c120d';
    ctx.fillRect(6, 7, 17, 13);
    ctx.fillRect(25, 7, 17, 13);
    ctx.fillStyle = '#f28c28';
    ctx.fillRect(8, 12, 13, 2);
    ctx.fillRect(27, 14, 13, 2);
    ctx.fillStyle = '#ffb347';
    ctx.fillRect(10, 10, 4, 2);
    ctx.fillRect(15, 14, 5, 2);
    ctx.fillRect(29, 10, 6, 3);
  });

  // 11. Office Desk (64x28 foreground/midground decor)
  makeCanvas(scene, TEX.tvaDesk, 64, 28, (ctx) => {
    ctx.clearRect(0, 0, 64, 28);
    ctx.fillStyle = '#171719';
    ctx.fillRect(2, 6, 60, 22);
    ctx.fillStyle = '#55515a';
    ctx.fillRect(2, 4, 60, 4);
    ctx.fillStyle = '#f28c28';
    ctx.fillRect(4, 4, 56, 2);
    ctx.fillStyle = '#39241f';
    ctx.fillRect(6, 10, 52, 16);
    // Drawer handles + small desktop file box
    ctx.fillStyle = '#ffb347';
    ctx.fillRect(14, 15, 8, 2);
    ctx.fillRect(42, 15, 8, 2);
    ctx.fillRect(26, 0, 12, 4);
  });

  // 12. TVA Orange Hanging Banner (36x72)
  makeCanvas(scene, TEX.tvaBanner, 36, 72, (ctx) => {
    ctx.clearRect(0, 0, 36, 72);
    ctx.fillStyle = '#55515a';
    ctx.fillRect(2, 0, 32, 4);
    ctx.fillStyle = '#8b2f1b';
    ctx.fillRect(4, 4, 28, 56);
    ctx.beginPath();
    ctx.moveTo(4, 60);
    ctx.lineTo(18, 71);
    ctx.lineTo(32, 60);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#ffb347';
    ctx.lineWidth = 2;
    ctx.strokeRect(5, 5, 26, 54);

    // Blocky TVA letters
    ctx.fillStyle = '#ffb347';
    // T
    ctx.fillRect(8, 16, 6, 2);
    ctx.fillRect(10, 18, 2, 8);
    // V
    ctx.fillRect(15, 16, 2, 6);
    ctx.fillRect(19, 16, 2, 6);
    ctx.fillRect(17, 22, 2, 4);
    // A
    ctx.fillRect(23, 16, 4, 2);
    ctx.fillRect(22, 18, 2, 8);
    ctx.fillRect(26, 18, 2, 8);
    ctx.fillRect(24, 21, 2, 2);

    // Stylized emblem bar below letters
    ctx.fillStyle = '#f28c28';
    ctx.fillRect(10, 34, 16, 3);
    ctx.fillRect(14, 40, 8, 3);
  });

  // 13. Glowing Orange Fluorescent Light Pillar (18x220)
  makeCanvas(scene, TEX.tvaLightPillar, 18, 220, (ctx) => {
    ctx.clearRect(0, 0, 18, 220);
    ctx.fillStyle = 'rgba(242, 140, 40, 0.22)';
    ctx.fillRect(0, 0, 18, 220);
    ctx.fillStyle = '#f28c28';
    ctx.fillRect(4, 0, 10, 220);
    ctx.fillStyle = '#ffb347';
    ctx.fillRect(7, 0, 4, 220);
  });
}
