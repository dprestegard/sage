// The AN/FSQ-7: twelve representative tubes, magnetic core memory, and modem links to 24 sites.
//
// Tubes:  burn out at random. Each dead tube adds scope snow and spawns ghost tracks;
//         6+ dead slows the sweep; all 12 dead blinds the scope entirely.
// Core:   occasional parity error. While it lasts, IFF replies are 50% wrong and track labels show '?'.
//         Reloading from drum blanks the scope and wipes all IFF results.
// Sites:  24 direction-center links, 3 per 45-degree sector. Each link down adds position jitter in
//         that sector; all 3 down blinds the sector. Redialing works 80% of the time.
// Every repair takes the operator away from the scope for a moment: the light gun and weapons are locked.
import { sfx } from './audio.js';
import { LINES, pick } from './text.js';

export const SITE_NAMES = Array.from({ length: 24 }, (_, i) => 'DC-' + String(i + 1).padStart(2, '0'));
export const SECTOR_NAMES = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];
const FIX_TIME = { tube: 1.6, site: 1.2, core: 2.4 };
const rexp = mean => -Math.log(1 - Math.random()) * mean;

export class Machine {
  constructor() {
    this.tubes = new Array(12).fill(true);
    this.core = true;
    this.sites = new Array(24).fill(true);
    this.busy = null;
    this.tubeT = 25 + rexp(12);
    this.coreT = 50 + Math.random() * 30;
    this.siteT = 15 + rexp(10);
  }

  deadTubes() { return this.tubes.reduce((n, ok) => n + (ok ? 0 : 1), 0); }
  sitesUp() { return this.sites.reduce((n, ok) => n + (ok ? 1 : 0), 0); }
  sectorDown(k) {
    let n = 0;
    for (let j = 0; j < 3; j++) if (!this.sites[k * 3 + j]) n++;
    return n;
  }

  fixing(kind, i) { return this.busy && this.busy.kind === kind && this.busy.index === i; }

  update(game, dt) {
    const L = game.level;

    this.tubeT -= dt;
    if (this.tubeT <= 0) {
      this.tubeT = rexp(Math.max(12, 40 - L * 3));
      const live = this.tubes.map((ok, i) => (ok && !this.fixing('tube', i) ? i : -1)).filter(i => i >= 0);
      if (live.length) {
        const i = pick(live);
        this.tubes[i] = false;
        game.msg(LINES.tubeOut(i + 1));
        sfx.tubePop();
      }
    }

    this.coreT -= dt;
    if (this.coreT <= 0) {
      this.coreT = rexp(Math.max(35, 80 - L * 5));
      if (this.core && !(this.busy && this.busy.kind === 'core')) {
        this.core = false;
        game.msg(pick(LINES.coreFault));
        sfx.fault();
      }
    }

    this.siteT -= dt;
    if (this.siteT <= 0) {
      this.siteT = rexp(Math.max(10, 35 - L * 2.5));
      const up = this.sites.map((ok, i) => (ok && !this.fixing('site', i) ? i : -1)).filter(i => i >= 0);
      if (up.length) {
        const i = pick(up);
        this.sites[i] = false;
        game.msg(LINES.siteDown(SITE_NAMES[i]));
        sfx.linkDrop();
      }
    }

    if (this.busy) {
      this.busy.t += dt;
      if (this.busy.t >= this.busy.dur) this.finish(game);
    }
  }

  start(kind, index, game) {
    if (this.busy) return;
    if (kind === 'tube' && this.tubes[index]) return;
    if (kind === 'site' && this.sites[index]) return;
    const dur = FIX_TIME[kind];
    const label =
      kind === 'tube' ? `REPLACING TUBE V${index + 1}` :
      kind === 'site' ? `REDIALING ${SITE_NAMES[index]}` :
      'RELOADING CORE FROM DRUM';
    this.busy = { kind, index, t: 0, dur, label };
    if (kind === 'site') sfx.modem(dur);
    else if (kind === 'core') sfx.coreReload(dur);
    else sfx.click();
  }

  finish(game) {
    const b = this.busy;
    this.busy = null;
    if (b.kind === 'tube') {
      this.tubes[b.index] = true;
      game.msg(pick(LINES.tubeFix));
      sfx.fixed();
    } else if (b.kind === 'site') {
      if (Math.random() < 0.8) {
        this.sites[b.index] = true;
        game.msg(LINES.siteUp(SITE_NAMES[b.index]));
        sfx.fixed();
      } else {
        game.msg(LINES.siteBusy(SITE_NAMES[b.index]));
        sfx.busySignal();
      }
    } else {
      this.core = true;
      for (const t of game.tracks) { t.iff = null; t.iffTimer = 0; }
      game.msg(pick(LINES.coreFix));
      sfx.fixed();
    }
  }
}
