import { GAME } from '@/config/game';
import { registerEntity } from '@/core/Registry';
import { TEX } from '@/core/textures';
import { CanvasPiece } from '@/entities/CanvasPiece';
import { Coin } from '@/entities/Coin';
import { CorruptedBlock } from '@/entities/CorruptedBlock';
import { Decoration } from '@/entities/Decoration';
import { DimensionHazard } from '@/entities/DimensionHazard';
import { DimensionPlatform } from '@/entities/DimensionPlatform';
import { GalleryPortal, GalleryPortalFrame } from '@/entities/GalleryPortal';
import { Goal } from '@/entities/Goal';
import { MasterpieceEasel } from '@/entities/MasterpieceEasel';
import { MovingPlatform } from '@/entities/MovingPlatform';
import { Npc } from '@/entities/Npc';
import { SecurityDrone } from '@/entities/enemies/SecurityDrone';
import { Walker } from '@/entities/enemies/Walker';
import { TemporalLaser } from '@/entities/tva/TemporalLaser';
import { TimeCrystal } from '@/entities/tva/TimeCrystal';
import { TvaSwitch } from '@/entities/tva/TvaSwitch';
import { tileCenter } from '@/utils/math';
import type { GalleryDimension } from '@/systems/DimensionState';

/**
 * ┌──────────────────────────────────────────────────────────────────┐
 * │  YOUR GAME LIVES HERE                                            │
 * └──────────────────────────────────────────────────────────────────┘
 *
 * Every object in a level JSON is created by a factory registered below.
 * `"type": "coin"` in JSON -> the coin factory -> `new Coin(...)`.
 *
 * The built-ins are registered first. Add your own in the PARTICIPANT ZONE.
 *
 * The factory receives pixel coordinates (the level loader has already
 * converted the tile position for you).
 */

/* ------------------------------------------------------------ built-ins */

registerEntity('coin', (scene, spec) => new Coin(scene, spec.x, spec.y));

registerEntity('corrupted.block', (scene, spec) => new CorruptedBlock(scene, spec.x, spec.y));

registerEntity(
  'decor.sign',
  (scene, spec) =>
    new Decoration(scene, spec.x, spec.y, {
      texture: TEX.decorSign,
      flipX: spec.direction === 'left',
      alpha: 0.9,
    }),
);

registerEntity(
  'decor.bush',
  (scene, spec) =>
    new Decoration(scene, spec.x, spec.y, {
      texture: TEX.decorBush,
      alpha: 0.85,
    }),
);

registerEntity(
  'decor.flower',
  (scene, spec) =>
    new Decoration(scene, spec.x, spec.y, {
      texture: TEX.decorFlower,
      alpha: 0.9,
    }),
);

registerEntity('enemy.walker', (scene, spec) => new Walker(scene, spec.x, spec.y));

registerEntity('goal', (scene, spec) => new Goal(scene, spec.x, spec.y));

registerEntity('platform.moving', (scene, spec) => {
  return new MovingPlatform(scene, spec.x, spec.y, {
    dx: Number(spec.dx ?? 0),
    dy: Number(spec.dy ?? 0),
    speed: Number(spec.speed ?? 80),
    requiresSwitch: typeof spec.requiresSwitch === 'string' ? spec.requiresSwitch : undefined,
  });
});

registerEntity('npc.keeper', (scene, spec) => {
  return new Npc(scene, spec.x, spec.y, {
    name: String(spec.name ?? 'Keeper'),
    lines: Array.isArray(spec.lines) ? spec.lines.map(String) : [],
    announceOnSpawn: spec.announceOnSpawn === true,
    // Optional: `"texture": "npc-smith"` in level JSON after preloading
    // `assets/npc-smith.png`. See docs/CHARACTERS.md.
    texture: typeof spec.texture === 'string' ? spec.texture : undefined,
  });
});

registerEntity('npc.curator', (scene, spec) => {
  return new Npc(scene, spec.x, spec.y, {
    name: String(spec.name ?? 'Orion'),
    role: 'gallery-curator',
    lines: Array.isArray(spec.lines)
      ? spec.lines.map(String)
      : [
          'Welcome to The Living Gallery.',
          'Recover 4 missing canvas pieces from Starry Night and Golden Autumn.',
        ],
    texture: typeof spec.texture === 'string' ? spec.texture : TEX.galleryGhostCurator,
  });
});

registerEntity('gallery.portal', (scene, spec) => {
  const tileSize = scene.level?.tileSize ?? GAME.TILE_SIZE;
  return new GalleryPortal(scene, spec.x, spec.y, {
    dimension: (spec.dimension as GalleryDimension) ?? 'MAIN_HALL',
    targetDimension: (spec.targetDimension as GalleryDimension) ?? 'STARRY_NIGHT',
    targetX: tileCenter(Number(spec.targetX ?? 0), tileSize),
    targetY: tileCenter(Number(spec.targetY ?? 0), tileSize),
    label: String(spec.label ?? 'Painting Portal'),
    texture: typeof spec.texture === 'string' ? spec.texture : undefined,
  });
});

registerEntity('gallery.portalFrame', (scene, spec) => new GalleryPortalFrame(scene, spec.x, spec.y));

registerEntity(
  'gallery.brushPlatform',
  (scene, spec) => new DimensionPlatform(scene, spec.x, spec.y, { dimension: 'STARRY_NIGHT' }),
);

registerEntity(
  'gallery.leafPlatform',
  (scene, spec) => new DimensionPlatform(scene, spec.x, spec.y, { dimension: 'GOLDEN_AUTUMN' }),
);

registerEntity(
  'gallery.inkPuddle',
  (scene, spec) =>
    new DimensionHazard(scene, spec.x, spec.y, { dimension: 'STARRY_NIGHT', kind: 'ink_puddle' }),
);

registerEntity(
  'gallery.paletteKnife',
  (scene, spec) =>
    new DimensionHazard(scene, spec.x, spec.y, { dimension: 'GOLDEN_AUTUMN', kind: 'palette_knife' }),
);

registerEntity(
  'gallery.canvasPiece',
  (scene, spec) =>
    new CanvasPiece(scene, spec.x, spec.y, {
      pieceId: String(spec.pieceId ?? `${spec.x},${spec.y}`),
      dimension: (spec.dimension as GalleryDimension) ?? 'STARRY_NIGHT',
    }),
);

registerEntity('gallery.easel', (scene, spec) => new MasterpieceEasel(scene, spec.x, spec.y));

registerEntity(
  'tva.crystal',
  (scene, spec) =>
    new TimeCrystal(scene, spec.x, spec.y, {
      crystalId: typeof spec.crystalId === 'string' ? spec.crystalId : undefined,
    }),
);

registerEntity(
  'tva.laser',
  (scene, spec) =>
    new TemporalLaser(scene, spec.x, spec.y, {
      orientation: spec.orientation === 'V' ? 'V' : 'H',
      lengthTiles: typeof spec.lengthTiles === 'number' ? spec.lengthTiles : undefined,
      inactiveMs: typeof spec.inactiveMs === 'number' ? spec.inactiveMs : undefined,
      warningMs: typeof spec.warningMs === 'number' ? spec.warningMs : undefined,
      activeMs: typeof spec.activeMs === 'number' ? spec.activeMs : undefined,
      offsetMs: typeof spec.offsetMs === 'number' ? spec.offsetMs : undefined,
    }),
);

registerEntity(
  'tva.switch',
  (scene, spec) =>
    new TvaSwitch(scene, spec.x, spec.y, {
      switchId: String(spec.switchId ?? '1'),
      promptAction: typeof spec.promptAction === 'string' ? spec.promptAction : undefined,
    }),
);

registerEntity(
  'tva.drone',
  (scene, spec) =>
    new SecurityDrone(scene, spec.x, spec.y, {
      patrolTiles: typeof spec.patrolTiles === 'number' ? spec.patrolTiles : undefined,
      speed: typeof spec.speed === 'number' ? spec.speed : undefined,
    }),
);

registerEntity(
  'tva.desk',
  (scene, spec) =>
    new Decoration(scene, spec.x, spec.y + 2, {
      texture: TEX.tvaDesk,
      alpha: 0.95,
    }),
);

registerEntity(
  'tva.monitor',
  (scene, spec) =>
    new Decoration(scene, spec.x, spec.y - 2, {
      texture: TEX.tvaMonitor,
      alpha: 0.95,
    }),
);

registerEntity(
  'tva.banner',
  (scene, spec) =>
    new Decoration(scene, spec.x, spec.y, {
      texture: TEX.tvaBanner,
      alpha: 0.92,
    }),
);

/* ------------------------------------------------- PARTICIPANT ZONE ___ */

// TODO(workshop): register your NPC here (challenge 1).
// TODO(workshop): register your enemy here (challenge 2).
// TODO(workshop): register your collectible here (challenge 6).
//
// One line each. The walkthroughs are in docs/CHALLENGES.md.
//
// Pattern:
//   import { MyThing } from '@/entities/MyThing';
//   registerEntity('my.thing', (scene, spec) => new MyThing(scene, spec.x, spec.y));

/**
 * A second NPC type. Copy this pattern for your own characters.
 *
 *   import { Npc } from '@/entities/Npc';
 *
 *   registerEntity('npc.smith', (scene, spec) =>
 *     new Npc(scene, spec.x, spec.y, {
 *       name: 'Smith',
 *       lines: ['I fix things.', 'Mostly things I broke.'],
 *     }),
 *   );
 *
 * Then in any level JSON:
 *
 *   { "type": "npc.smith", "x": 12, "y": 13 }
 */

/**
 * Your first enemy. Copy `Walker` (src/entities/enemies/Walker.ts) to a new
 * file, change how it moves, then register it here.
 *
 *   import { MySlime } from '@/entities/enemies/MySlime';
 *   registerEntity('enemy.slime', (scene, spec) => new MySlime(scene, spec.x, spec.y));
 */

// Nothing else needed: importing this file runs the registrations.
