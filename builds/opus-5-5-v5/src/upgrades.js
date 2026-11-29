// The upgrade pool and its rules. No DOM: the pick screen and card art live in pick.js.
// At each level break the player gets 3 random cards and keeps 1. Each can be taken once.

export const UPGRADES = [
  {
    id: 'hercules', name: 'NIKE HERCULES', big: true, minBreak: 3, weight: 2.2, cost: 28000000,
    effect: 'REPLACES BOMARC. NEVER MISSES: THE BLAST TAKES EVERYTHING IN ITS CIRCLE.',
    memo: 'EVERYTHING IN THE CIRCLE, SON. EVERYTHING. ISN\'T IT BEAUTIFUL?', from: 'GEN. HARDWICK',
  },
  {
    id: 'f106', name: 'F-106 DELTA DART', big: true, minBreak: 3, weight: 2.2, cost: 21000000,
    effect: 'REPLACES F-102. FASTER, CATCHES FAST BOMBERS, HITS MORE OFTEN.',
    memo: 'IT GOES VERY FAST AND IT IS ASSEMBLED IN MY DISTRICT.', from: 'REP. PORKWELL',
  },
  {
    id: 'dew', name: 'DEW LINE', cost: 9000000,
    effect: 'BOMBERS ARE DETECTED FARTHER OUT. MORE TIME TO REACT.',
    memo: 'MEN IN PARKAS WILL TELL YOU EARLIER THAT WE ARE DOOMED.', from: 'ARCTIC COMMAND',
  },
  {
    id: 'markx', name: 'IFF MARK X', cost: 4000000,
    effect: 'IFF STAYS CORRECT DURING A CORE FAULT. THE GHOSTS STILL COME.',
    memo: 'MARKS I THROUGH IX ARE NOT DISCUSSED.', from: 'THE CONTRACTOR',
  },
  {
    id: 'crew2', name: 'SECOND REPAIR CREW', cost: 640000,
    effect: 'TWO REPAIRS CAN RUN AT ONCE.',
    memo: 'H-HIS NAME IS DALE. HE ALSO DOES NOT KNOW WHAT IT DOES.', from: 'SGT. PEMBERTON',
  },
  {
    id: 'pamphlets', name: 'DUCK AND COVER', cost: 12000,
    effect: 'EACH CITY SURVIVES ONE EXTRA HIT.',
    memo: 'TESTED AGAINST A SMALL FIRECRACKER. RESULTS INCONCLUSIVE.', from: 'CIVIL DEFENSE',
  },
  {
    id: 'relay', name: 'MICROWAVE RELAYS', cost: 7500000,
    effect: 'MODEM FAULTS COME LESS OFTEN. REDIALING ALWAYS WORKS.',
    memo: 'NO MORE BUSY SIGNALS. THE BIRDS WILL JUST HAVE TO MOVE.', from: 'DELORES',
  },
  {
    id: 'coffee', name: 'INDUSTRIAL PERCOLATOR', cost: 380000,
    effect: 'CREWS WORK 40% FASTER ON EVERY JOB. SHORTER OFFLINE TIME.',
    memo: 'F-FORTY CUPS, SIR. I CAN SEE THE ELECTRONS NOW.', from: 'SGT. PEMBERTON',
  },
  {
    id: 'contract', name: 'MISSILE APPROPRIATION', cost: 33000000,
    effect: 'HOLD 2 MORE MISSILES AND RESTOCK 30% FASTER.',
    memo: 'I OPPOSED THIS UNTIL THEY MENTIONED THE SECOND FACTORY.', from: 'REP. PORKWELL',
  },
  {
    id: 'hangars', name: 'ALERT HANGARS', cost: 2200000,
    effect: 'FIGHTERS REARM TWICE AS FAST.',
    memo: 'PILOTS NOW SLEEP IN THE COCKPIT. MORALE IS A RUMOR.', from: 'GEN. HARDWICK',
  },
  {
    id: 'phosphor', name: 'LONG PHOSPHOR', cost: 90000,
    effect: 'LONGER TRAILS, A HEADING LINE ON EVERY TRACK, IFF MARKS LAST TWICE AS LONG.',
    memo: 'DO NOT LICK THE SCOPE. THIS IS A DIFFERENT PHOSPHOR.', from: 'THE LAB',
  },
  {
    id: 'observers', name: 'GROUND OBSERVER CORPS', cost: 4500,
    effect: 'TRACKS NEAR A CITY ARE VISUALLY IDENTIFIED FOR FREE.',
    memo: 'VOLUNTEERS WITH BINOCULARS. MOSTLY THEY WERE UP ANYWAY.', from: 'MRS. ABERNATHY',
  },
  {
    id: 'spares', name: 'CRATE OF SPARE TUBES', cost: 150000,
    effect: 'TUBE REPAIRS TAKE HALF AS LONG. TUBE FAULTS NEVER JITTER.',
    memo: 'SOME OF THESE ARE EVEN THE CORRECT TUBE, SIR.', from: 'SGT. PEMBERTON',
  },
  {
    id: 'marginal', name: 'MARGINAL CHECKING', cost: 2700000,
    effect: 'FAULT WARNINGS COME 3 S EARLIER. THE PANEL NAMES THE FAULT 5 S IN.',
    memo: 'WE TURN THE VOLTAGE DOWN UNTIL SOMETHING CRIES. THEN WE KNOW.', from: 'SGT. PEMBERTON',
  },
  {
    id: 'sorter', name: 'STATIC SORTER', minBreak: 4, cost: 5200000,
    effect: 'S TRACKS APPEAR TWICE AS FAST. A LOST STATIC LINE NO LONGER SETS THEM BACK.',
    memo: 'IT DRAWS LINES. THE LINES CROSS. WE CHARGE BY THE CROSSING.', from: 'THE CONTRACTOR',
  },
  {
    id: 'sniffers', name: 'STATIC SNIFFERS', minBreak: 4, cost: 3900000,
    effect: 'NO HIT PENALTY AGAINST S TRACKS. THE MISSILE FOLLOWS THE NOISE.',
    memo: 'IT LOVES STATIC. WE KEEP IT AWAY FROM THE TELEVISION LOUNGE.', from: 'THE LAB',
  },
  {
    id: 'hardened', name: 'HARDENED SITES', minBreak: 5, cost: 41000000,
    effect: 'EVERY MISSILE SITE, BASE AND RADAR SITE SURVIVES ONE HIT.',
    memo: 'SIX FEET OF CONCRETE AND A STRONGLY WORDED SIGN.', from: 'CORPS OF ENGINEERS',
  },
  {
    id: 'genie', name: 'MB-1 GENIE', needs: 'f106', cost: 11000000,
    effect: 'F-106 ROCKET WITH A SMALL AREA BURST. NEVER MISSES. HITS ANYTHING NEARBY, FRIEND OR FOE.',
    memo: 'POINT IT AT THE ENEMY AND STOP POINTING IT AT EVERYTHING ELSE.', from: 'GEN. HARDWICK',
  },
];

export const upgradeById = (id) => UPGRADES.find((u) => u.id === id);

export function offerable(g, breakLevel) {
  return UPGRADES.filter((u) => !g.ups.has(u.id) && breakLevel >= (u.minBreak || 1)
    && (!u.needs || g.ups.has(u.needs)));
}

// Three random cards from what is left. breakLevel is the level just completed.
export function offerUpgrades(g, breakLevel) {
  const pool = offerable(g, breakLevel);
  const picks = [];
  while (picks.length < 3 && pool.length) {
    const total = pool.reduce((s, u) => s + (u.weight || 1), 0);
    let r = g.rng() * total;
    let i = 0;
    while (i < pool.length - 1 && r > (pool[i].weight || 1)) {
      r -= pool[i].weight || 1;
      i++;
    }
    picks.push(pool.splice(i, 1)[0]);
  }
  return picks;
}

export function applyUpgrade(g, m, id) {
  if (g.ups.has(id)) return;
  g.ups.add(id);
  const u = upgradeById(id);
  g.money += u ? u.cost : 0;
  if (id === 'crew2') m.crews.push({ job: null, timer: 0, total: 1, rest: 0 });
  if (id === 'pamphlets') for (const c of g.cities) if (c.alive) c.hp++;
  if (id === 'contract') {
    g.missileMax += 2;
    g.missileStock += 2;
  }
  if (id === 'hardened') for (const o of [...g.sites, ...g.bases, ...g.radars]) o.armor = 1;
  g.log.push({ type: 'upgrade', id, t: g.time, level: g.level });
}
