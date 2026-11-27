// Spawns raids, airliners and tube ghosts; ramps difficulty every 60 seconds.
import { spawnBomber, spawnAirliner, spawnGhost, rand } from './units.js';
import { sfx } from './audio.js';
import { LINES } from './text.js';

const TAU = Math.PI * 2;
export const LEVEL_SECONDS = 60;

export class Director {
  constructor() {
    this.hostileT = 4;
    this.friendT = 1.5;
    this.ghostT = 12;
    this.lastLevel = 1;
  }

  update(game, dt) {
    const L = 1 + Math.floor(game.time / LEVEL_SECONDS);
    if (L !== this.lastLevel) {
      this.lastLevel = L;
      game.level = L;
      game.msg(`LEVEL ${L}. ` + LINES.level[(L - 2) % LINES.level.length]);
      sfx.alarm();
    }

    this.hostileT -= dt;
    if (this.hostileT <= 0) {
      const raid = L >= 4 && Math.random() < Math.min(0.5, 0.08 * L) ? (L >= 6 ? 3 : 2) : 1;
      const a = rand(TAU * 0.6, TAU * 0.9);
      for (let i = 0; i < raid; i++) spawnBomber(game, a + (i - (raid - 1) / 2) * 0.08);
      this.hostileT = Math.max(3, 12 - L * 0.9) * rand(0.75, 1.25);
    }

    this.friendT -= dt;
    if (this.friendT <= 0) {
      spawnAirliner(game);
      this.friendT = rand(5, 9);
    }

    // Each dead tube makes phantom tracks more likely.
    const dead = game.machine.deadTubes();
    if (dead > 0) {
      this.ghostT -= dt * dead;
      if (this.ghostT <= 0) {
        spawnGhost(game);
        this.ghostT = rand(14, 22);
      }
    }
  }
}
