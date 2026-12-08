import { GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import { Enemy } from '@/entities/Enemy';
import type { GameScene } from '@/scenes/GameScene';

export interface SecurityDroneOptions {
  patrolTiles?: number;
  speed?: number;
}

/**
 * Hovering TVA Security Drone: patrols fixed horizontal bounds cleanly,
 * reverses direction at walls or patrol edges, animates, and can be stomped
 * from above or deals contact damage with invulnerability frames.
 */
export class SecurityDrone extends Enemy {
  private dir = -1;
  private readonly minX: number;
  private readonly maxX: number;
  private readonly baseY: number;
  private phase = 0;

  constructor(
    scene: GameScene,
    x: number,
    y: number,
    options: SecurityDroneOptions = {},
  ) {
    super(scene, x, y, TEX.tvaDrone, 0);
    const patrolPx = Math.max(2, options.patrolTiles ?? 6) * GAME.TILE_SIZE;
    this.minX = x - patrolPx / 2;
    this.maxX = x + patrolPx / 2;
    this.baseY = y;

    this.points = 150;
    this.speed = Math.max(40, options.speed ?? 88);

    scene.groups.enemies.add(this);
    this.body.setAllowGravity(false);
    this.body.setSize(30, 24);
    this.body.setOffset(9, 12);
    this.play('tva-drone-hover');
  }

  protected tick(_time: number, delta: number): void {
    const dtSec = Math.min(delta, 40) / 1000;
    this.phase += dtSec * 3.8;

    if (this.body.blocked.left || this.x <= this.minX) {
      this.dir = 1;
    } else if (this.body.blocked.right || this.x >= this.maxX) {
      this.dir = -1;
    }

    this.setVelocityX(this.dir * this.speed * this.timeScale);
    this.setVelocityY(Math.cos(this.phase) * 26);
    this.setFlipX(this.dir < 0);
    // Keep vertical hover centered on patrol altitude
    if (Math.abs(this.y - this.baseY) > 14) {
      this.setVelocityY((this.baseY - this.y) * 3);
    }
  }
}
