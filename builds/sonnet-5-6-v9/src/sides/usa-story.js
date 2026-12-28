// America's words: nights, bosses, phone calls, decisions, endings, chatter and
// the slogans. Data only, plus tiny helpers. No DOM. Every character is invented.

// The title carries one of these, with the small print under it.
export const SLOGANS = [
  ['KEEP WATCHING THE SKIES!', 'A REMINDER FROM CIVIL DEFENSE'],
  ['DUCK AND COVER!', 'IT COULD NOT HURT'],
  ['LOOSE LIPS SINK SHIPS!', 'AND VACUUM TUBES'],
  ['BUY BONDS!', 'WHILE THERE IS STILL A BANK'],
  ['REMAIN CALM!', 'THIS IS PROBABLY NOT A DRILL'],
];

export const NIGHTS = [
  {
    day: 'MONDAY', slogan: ['KEEP WATCHING THE SKIES!', 'A REMINDER FROM CIVIL DEFENSE'], title: 'BUSINESS AS USUAL', who: 'general',
    body: 'CLICK A BLIP. NO REPLY? SHOOT IT. GARBLED? SEND A JET. THE F-102 STAYS INSIDE THE RING. THE F-106 GOES ANYWHERE. COFFEE AND PING ARE ON YOUR CONSOLE.',
  },
  {
    day: 'TUESDAY', slogan: ['LOOSE LIPS SINK SHIPS!', 'ALSO SWITCHBOARDS'], title: 'THE CROSSED LINE', who: 'operator',
    body: 'FORMATIONS TONIGHT, HONEY. HIT THE MIDDLE ONE EARLY AND THEY ALL GO UP. ALSO THE PHONE LINES ARE CROSSED, SO DO NOT BE ALARMED.',
  },
  {
    day: 'WEDNESDAY', slogan: ['LOOK UP!', 'THEN CHECK THE TAG'], title: 'HIGH AND FAST', who: 'general',
    body: 'HIGH FLYERS! AN F-102 CANNOT CLIMB TO THEM. ALSO CARRIERS: THEY PARK OUTSIDE THE RING AND COUNT DOWN. SEND THE F-106 OR A MISSILE.',
  },
  {
    day: 'THURSDAY', slogan: ['REMAIN CALM!', 'THIS IS PROBABLY NOT A DRILL'], title: 'DOUBLE SHIFT', who: 'general',
    body: 'MORE OF EVERYTHING, SON. SOMEBODY IN MOSCOW HAS NOT SLEPT. AND IF ANYTHING GOES BY TOO FAST TO BE ANYBODY\'S, THINK BEFORE YOU SHOOT IT.',
  },
  {
    day: 'FRIDAY', slogan: ['BUY BONDS!', 'WHILE THERE IS STILL A BANK'], title: 'EVERYBODY, ALL AT ONCE', who: 'general',
    body: 'EVERY BOMBER HE HAS, AND SOMETHING THE SIZE OF A NEIGHBORHOOD. FOR AMERICA! FOR DETROIT! FOR MY PENSION!',
  },
];

export const BOSSES = {
  command: {
    name: 'THE FLYING KREMLIN', who: 'general', banner: 'NOW HE HAS GONE TOO FAR',
    body: 'THEY HAVE BOLTED ENGINES TO THE ENTIRE KREMLIN. FOUR ESCORTS SHIELD IT. THE ESCORTS GO FIRST, THEN THE BUILDING.',
  },
  crawler: {
    name: "THE WORKERS' PARADISE", who: 'general', banner: 'OH NO. OH MY. OH BOY.',
    body: 'A FLYING APARTMENT BLOCK, NINE FLOORS, NO ELEVATOR. SIX TRACTORS GUARD IT. CLEAR THEM, THEN EVICT IT BEFORE IT PARKS ON DETROIT!',
  },
  big: {
    name: 'BIG BORIS', who: 'general', banner: 'FLASH TRAFFIC',
    body: 'ONE BOMBER THE SIZE OF A BARN. HE TAKES SEVERAL HITS. HALFWAY THROUGH HE DROPS CHAFF AND CALLS HIS FRIENDS.',
  },
  geese: {
    name: 'THE MIGRATION', who: 'operator', banner: 'A FLOCK ON LINE ONE',
    body: 'A BIG V. SOME ARE BOMBERS AND SOME ARE GEESE. THE GEESE WOBBLE. PING WILL SHOW YOU. SHOOT A GOOSE AND THE AUDUBON SOCIETY CALLS.',
  },
  bird: {
    name: 'MOTHER HEN', who: 'tech', banner: 'S-SIR, LOOK',
    body: 'SHE IS CIRCLING AND LAYING FAST ONES. ONLY MISSILES STOP THE EGGS. HIT THE HEN AND SHE STOPS LAYING. PERMANENTLY.',
  },
  spinner: {
    name: 'THE SPINNER', who: 'alien', banner: 'A VERY POLITE BROADCAST',
    body: 'YOU BROKE OUR SCOUT. SO WE BROUGHT OUR FAVOURITE TOY. IT HAS FOUR LITTLE FRIENDS. THE FRIENDS GO FIRST. THAT IS THE RULE.',
  },
  mother: {
    name: 'THE MOTHERSHIP', who: 'general', banner: 'OH NO. OH MY. OH BOY.',
    body: 'IT IS COMING FOR OUR RADAR STATION IN THE MIDDLE. FIRST ITS GUARDS, THEN ITS BELLY. DO NOT LET IT SIT ON DETROIT!',
  },
};

// ---------------------------------------------------------------- phone calls
// fx strings are applied by phone.js.

export const CALLS = [
  // Rings the first time the visitor shows up, not on a schedule.
  { id: 'yours', on: 'ufo', night: 0, who: 'yelena', line: 'THAT VERY FAST ONE. IS THAT YOURS?',
    a: { label: 'NOT OURS', reply: 'NOT OURS EITHER. THEN WE BOTH SIT VERY STILL.', fx: ['trust:1'] },
    b: { label: 'MAYBE', reply: 'YOU ARE A TERRIBLE LIAR. IT IS SWEET.', fx: ['meter:3'] } },
  { id: 'coffeepot', night: 1, who: 'operator', line: 'HONEY, I PATCHED YOU THROUGH TO THE COFFEE MACHINE. WANT A FRESH POT?',
    a: { label: 'YES PLEASE', reply: 'COMING RIGHT UP, SUGAR.', fx: ['coffee'] },
    b: { label: 'I AM FINE', reply: 'SUIT YOURSELF. IT IS GOOD COFFEE.', fx: ['score:100'] } },
  { id: 'mom1', night: 1, who: 'mom', line: 'SWEETIE, IT IS MOM. ARE YOU EATING? YOU SOUND THIN.',
    a: { label: 'YES, MOM', reply: 'GOOD. WEAR A SWEATER IN THAT BUNKER.', fx: ['score:300'] },
    b: { label: 'NOT NOW, MOM', reply: 'NOT NOW? I CARRIED YOU NINE MONTHS.', fx: ['meter:3'] } },
  { id: 'gazette', night: 1, who: 'press', line: 'SCOOP MALLORY, GAZETTE. ANY COMMENT ON THE RUSSIANS?',
    a: { label: 'NO COMMENT', reply: '"NO COMMENT!" THAT IS A FRONT PAGE, PAL.', fx: ['score:200'] },
    b: { label: 'WE ARE WINNING', reply: 'SWELL. PRINTING IT BEFORE YOU LOSE.', fx: ['meter:3'] } },

  { id: 'laundry', night: 2, who: 'yelena', story: true, line: 'HELLO? IS THIS THE LAUNDRY? I HAVE BEEN HOLDING SINCE KIEV.',
    a: { label: 'WHO IS THIS?', reply: 'YELENA. I ALSO STARE AT A ROUND SCREEN.', fx: ['trust:1'] },
    b: { label: 'WRONG NUMBER', reply: 'IT IS THE ONLY NUMBER THAT PICKS UP.', fx: [] } },
  { id: 'donor', night: 2, who: 'congress', line: 'MAY WE NAME A MISSILE AFTER MY DONOR? HE PAYS IN CASH.',
    a: { label: 'SURE', reply: 'WONDERFUL. THE "DWAYNE" IS IN THE HANGAR.', fx: ['missile:2', 'pork:1'] },
    b: { label: 'ABSOLUTELY NOT', reply: 'IDEALS. HOW VERY EXPENSIVE.', fx: ['score:300'] } },
  { id: 'degauss', night: 2, who: 'tech', line: 'S-SIR, MAY I DEGAUSS YOUR SCOPE? IT WILL CLEAR UP NICELY.',
    a: { label: 'GO AHEAD', reply: 'THERE. YOU CAN SEE CLEAR THROUGH THE SKY.', fx: ['freeping'] },
    b: { label: 'DO NOT TOUCH IT', reply: 'O-OKAY. I WILL TOUCH SOMETHING ELSE.', fx: ['meter:2'] } },
  { id: 'double', night: 2, who: 'general', line: 'SON! DOUBLE OR NOTHING: YOUR NEXT FIVE KILLS SCORE TRIPLE.',
    a: { label: 'DEAL', reply: 'THAT IS THE SPIRIT OF A GAMBLING MAN.', fx: ['triple:5'] },
    b: { label: 'I DO NOT GAMBLE', reply: 'THIS WHOLE COUNTRY IS A GAMBLE.', fx: ['coffee'] } },

  { id: 'intel', night: 3, who: 'yelena', story: true, minTrust: 1, line: 'COMRADE, I SEE THEM COMING. YOU WANT I TELL YOU WHERE?',
    a: { label: 'PLEASE', reply: 'THERE. I MARKED THEM. DO NOT TELL MY BOSS.', fx: ['freeping', 'trust:1'] },
    b: { label: 'CANNOT TRUST YOU', reply: 'VERY HEALTHY. STILL, IT HURTS.', fx: ['trust:-1'] } },
  { id: 'song', night: 3, who: 'yelena', story: true, maxTrust: 0, line: 'IT IS ME AGAIN. THE LAUNDRY. DO YOU HAVE A FAVOURITE SONG?',
    a: { label: 'SURE I DO', reply: 'ME ALSO. IT IS AGAINST REGULATIONS.', fx: ['trust:1'] },
    b: { label: 'HANG UP', reply: '...', fx: [] } },
  { id: 'pizza', night: 3, who: 'operator', line: 'I AM ORDERING A PIZZA FOR THE BUNKER. PEPPERONI?',
    a: { label: 'PEPPERONI', reply: 'IT WILL BE HERE BY SHIFT CHANGE. OR THE END.', fx: ['coffee', 'ping'] },
    b: { label: 'NO TIME', reply: 'THERE IS ALWAYS TIME FOR PIZZA.', fx: ['score:100'] } },
  { id: 'tons', night: 3, who: 'press', line: 'IS IT TRUE YOUR COMPUTER WEIGHS A HUNDRED TONS?',
    a: { label: 'TWO HUNDRED', reply: 'I WILL PRINT FIVE HUNDRED. SOUNDS BETTER.', fx: ['meter:3'] },
    b: { label: 'CLASSIFIED', reply: '"CLASSIFIED!" I LOVE THAT WORD.', fx: ['score:300'] } },
  { id: 'mom2', night: 3, who: 'mom', line: 'IT IS MOM. YOUR COUSIN GOT A NICE JOB AT A BANK.',
    a: { label: 'GOOD FOR HIM', reply: 'YOU COULD TRY BANKING.', fx: ['score:200'] },
    b: { label: 'I DEFEND AMERICA', reply: 'FROM WHAT? YOU NEVER CALL.', fx: ['meter:3'] } },

  { id: 'planet', night: 4, who: 'alien', line: 'GREETINGS. IS THIS THE PLANET? ONE OF OUR SCOUTS IS OUT YOUR WAY.',
    a: { label: 'YES, THIS IS IT', reply: 'EXCELLENT. PLEASE DO NOT THROW THINGS AT IT.', fx: ['meter:5'] },
    b: { label: 'WRONG NUMBER', reply: 'OH. WE ARE SO EMBARRASSED. *CALLS IT BACK*', fx: ['turnback'] } },
  { id: 'listen', night: 4, who: 'tech', line: 'S-SIR, SOMETHING IS TALKING THROUGH THE TUBES. MAY I LISTEN?',
    a: { label: 'LISTEN', reply: 'IT ASKED ABOUT OUR ASHTRAYS. THEN BEEPS.', fx: ['freeping'] },
    b: { label: 'PLUG YOUR EARS', reply: 'DONE. WHAT? SIR? WHAT?', fx: ['coffee'] } },
  { id: 'commie', night: 4, who: 'general', line: 'THAT FAST THING IS CLEARLY COMMUNIST. CONFIRM IT.',
    a: { label: 'CONFIRMED, SIR', reply: 'I KNEW IT. SHIFTY. VERY QUICK.', fx: ['meter:3'] },
    b: { label: 'NO IDEA, SIR', reply: 'THEN IT IS PROBABLY COMMUNIST.', fx: ['score:400'] } },

  { id: 'hubcap', night: 5, who: 'mom', provoked: true, line: 'IT IS MOM. THERE IS A BIG HUBCAP OVER THE LAUNDROMAT.',
    a: { label: 'STAY INSIDE', reply: 'I AM BAKING. BAKING IS INSIDE.', fx: ['score:500'] },
    b: { label: 'NOT A HUBCAP', reply: 'THEN IT SHOULD STOP HUBCAPPING.', fx: ['meter:4'] } },
  { id: 'tenants', night: 5, who: 'mom', provoked: false, line: 'IT IS MOM. THERE IS AN APARTMENT BLOCK OVER THE LAUNDROMAT.',
    a: { label: 'STAY INSIDE', reply: 'THEY HAVE THEIR WASHING OUT. ON A SUNDAY!', fx: ['score:500'] },
    b: { label: 'DO NOT MOVE IN', reply: 'THE RENT IS VERY REASONABLE, IS THE THING.', fx: ['meter:4'] } },
  { id: 'friday', night: 5, who: 'yelena', story: true, minTrust: 2, line: 'WE ARE WATCHING THE BIG ONE TOO. DO YOU WANT HELP?',
    a: { label: 'YES. HELP.', reply: 'MY GENERAL IS ASLEEP. THIS IS PERFECT.', fx: ['trust:1'] },
    b: { label: 'WE HAVE THIS', reply: 'AMERICANS. SO CONFIDENT. SO CUTE.', fx: [] } },
  { id: 'parade', night: 5, who: 'congress', line: 'IF WE LIVE, I WANT A PARADE. WILL YOU RIDE IN IT?',
    a: { label: 'ON WHAT FLOAT?', reply: 'THE MISSILE FLOAT, NATURALLY.', fx: ['pork:1', 'meter:3'] },
    b: { label: 'LET ME WORK', reply: 'FINE. YOU MARCH BEHIND THE HORSES.', fx: ['score:300'] } },
];

export const MISSED = {
  general: 'HARDWICK HANGS UP BY THROWING THE PHONE.',
  tech: 'PEMBERTON WAITS. PEMBERTON GIVES UP.',
  congress: 'PORKWELL LEAVES A VERY LONG MESSAGE.',
  operator: 'DELORES SIGHS AND PULLS THE PLUG.',
  yelena: 'THE LINE CRACKLES IN RUSSIAN, THEN CLICKS.',
  mom: 'MOTHER WILL REMEMBER THIS.',
  press: 'MALLORY WRITES: "OPERATOR UNAVAILABLE. WHY?"',
  alien: 'THE LINE MAKES A SAD LITTLE BEEP.',
};

// ---------------------------------------------------------------- decisions

export const DECISIONS = [
  {
    who: 'congress', banner: 'A LITTLE ARRANGEMENT', title: 'THE ENVELOPE',
    body: 'REP. PORKWELL SLIDES A FAT ENVELOPE ACROSS YOUR CONSOLE. "FOR YOUR TROUBLE. AND FOR MY FACTORY."',
    options: [
      { label: 'TAKE THE ENVELOPE', note: '+2 MISSILES HELD. PORKWELL REMEMBERS.', fx: ['pork:1', 'missile:2'] },
      { label: 'HAND IT BACK', note: '+1 COFFEE AND PING EVERY NIGHT.', fx: ['charges'] },
    ],
  },
  {
    who: 'yelena', banner: 'CARBON PAPER, NO RETURN ADDRESS', title: 'A REQUEST',
    body: '"COMRADE SCOPE. IF EVER SOMETHING TERRIBLE FLIES, WILL YOU CALL ME FIRST, BEFORE ANYONE PRESSES ANYTHING?"',
    options: [
      { label: 'I PROMISE', note: 'A FRIEND ON THE OTHER SIDE.', fx: ['trust:2'] },
      { label: 'TELL THE GENERAL', note: 'THE BIG RED BUTTON LOADS AT ONCE.', fx: ['report', 'loadbig'] },
      { label: 'BURN THE NOTE', note: 'NOTHING HAPPENED. +1000 SCORE.', fx: ['score:1000'] },
    ],
  },
  {
    who: 'general', banner: 'EYES ONLY', title: 'ONE SIGNATURE',
    body: '"SON, I WANT THE DOOMSDAY CHARGE WARM BY FRIDAY. IT NEEDS A SIGNATURE. YOURS, SO IT IS NOT MINE."',
    options: [
      { label: 'SIGN IT', note: 'FRIDAY: A BUTTON THAT ENDS EVERYTHING.', fx: ['doomsday'] },
      { label: 'LOSE THE FORM', note: '+2 PINGS. HARDWICK SULKS.', fx: ['nextping:2'] },
    ],
  },
  {
    who: 'alien', banner: 'A TELEGRAM, SLIGHTLY GLOWING', title: 'TAKE US TO YOUR LEADER',
    body: 'WHATEVER IS NOBODY\'S HAS SENT A TELEGRAM. IT WOULD LIKE A WORD WITH SOMEONE IN CHARGE. WHO GETS THE CALL?',
    options: [
      { label: 'GENERAL HARDWICK', note: 'MORE VISITORS. THE METER FILLS FASTER.', fx: ['plan:war'] },
      { label: 'REP. PORKWELL', note: 'HE LOBBIES EVERYONE. THE BIG ONE IS SLOW.', fx: ['plan:slow', 'pork:1'] },
      { label: 'KEEP IT YOURSELF', note: 'YOU ARE NOW EARTH. FEWER VISITORS.', fx: ['plan:self'] },
    ],
  },
];

// ---------------------------------------------------------------- endings

export const ENDINGS = {
  doomsday: {
    n: 1, title: 'THE GENERAL\'S SUNRISE', who: 'general',
    body: 'YOU PRESSED IT. THE SKY IS VERY CLEAN. HARDWICK IS PROMOTED TO A RANK WITH MORE STARS THAN THE FLAG.',
  },
  ambassador: {
    n: 2, title: 'AMBASSADOR TO THE SAUCERS', who: 'alien',
    body: 'YOUR NEW OFFICE HAS NO CORNERS. THEY ADMIRE YOUR LIGHT GUN. YOU ARE EXPECTED AT 40,000 RECEPTIONS.',
  },
  thaw: {
    n: 3, title: 'THE THAW', who: 'yelena',
    body: 'YOU AND YELENA LEAVE THE LINE OPEN. FOR ONE WHOLE WEEKEND NOBODY ON EITHER SIDE BUILDS ANYTHING. HISTORIANS ARE BAFFLED.',
  },
  porkwell: {
    n: 4, title: 'SECRETARY OF MISSILES', who: 'congress',
    body: 'PORKWELL NOMINATES YOU. THE HEARING IS CATERED. THERE WILL BE A SECOND FACTORY. AND A THIRD.',
  },
  chair: {
    n: 5, title: 'THE SITTING CROSS', who: 'operator',
    body: 'YOU SAVED THE FREE WORLD WITHOUT STANDING UP ONCE. THEY GIVE YOU A MEDAL AND A SLIGHTLY BETTER CHAIR.',
  },
  courtesy: {
    n: 7, title: 'PROFESSIONAL COURTESY', who: 'alien',
    body: 'IT PASSED, AGAIN AND AGAIN, AND YOU NEVER ONCE THREW ANYTHING. NOBODY HERE HAD MANAGED THAT. THEY LEAVE YOU A VACUUM TUBE THAT NEVER BURNS OUT.',
  },
  relieved: {
    n: 6, title: 'RELIEVED OF DUTY', who: 'tech',
    body: 'S-SIR, FOR WHAT IT IS WORTH, THE COMPUTER IS COMPLETELY FINE.',
  },
};

export function endingFor(g) {
  if (!g.won) return 'relieved';
  const f = g.flags;
  if (f.doomsdayUsed) return 'doomsday';
  if (f.plan === 'self') return 'ambassador';
  if (f.trust >= 3 && !f.reported) return 'thaw';
  if (f.pork >= 2) return 'porkwell';
  if (!g.provoked && !g.stats.ufoFired && g.stats.ufoSpared >= 2) return 'courtesy';
  return 'chair';
}

// ---------------------------------------------------------------- city news

export const CITY_PUNCHLINES = {
  DULUTH: 'RESIDENTS REPORT THE WEATHER HAS FINALLY WARMED UP.',
  BOSTON: 'THE HARBOR NOW CONTAINS TEA, AND ALSO BOSTON.',
  'NEW YORK': 'RENTS DOWN SHARPLY. BROKERS CALL IT A FIXER-UPPER.',
  WASHINGTON: 'NO SERVICES WILL BE INTERRUPTED, AS NONE WERE OCCURRING.',
  'ST. LOUIS': 'THE ARCH IS CANCELLED BEFORE ANYONE COULD EXPLAIN IT.',
  OMAHA: 'STRATEGIC AIR COMMAND ASKS WHO WAS WATCHING OMAHA.',
};

export const PAMPHLET_LINES = [
  'CITIZENS HID UNDER DESKS. INCREDIBLY, THIS TIME IT WORKED.',
  'THE PAMPHLET HELD. DO NOT COUNT ON IT TWICE.',
];

// ---------------------------------------------------------------- chatter

export const LINES = {
  ufo: [
    ['tech', 'THIS THING IS TOO FAST TO BE OURS OR THE RUSSKIES!'],
  ],
  tubesGoing: [
    ['tech', 'S-SIR, THE TUBES ARE GOING OUT. ONE BY ONE.'],
  ],
  blackout: [
    ['tech', 'EVERY TUBE IS OUT, SIR. ALL OF THEM. H-HOLD MY HAND.'],
  ],
  tubesBack: [
    ['tech', 'AND WE ARE BACK. ALL THE TUBES. I COUNTED.'],
  ],
  ufoGone: [
    ['general', 'IT IS GONE. NOBODY WRITES THIS DOWN.'],
    ['operator', 'THE AIR FORCE IS ON LINE TWO. THEY SAY YOU SAW NOTHING.'],
  ],
  ufoJet: [
    ['operator', 'PILOT SAYS NO WINGS, NO WINDOWS AND NO MANNERS.'],
  ],
  ufoDown: [
    ['tech', 'S-SIR, YOU HIT IT. OH. SOMEBODY IS ANSWERING.'],
  ],
  swat: [
    ['tech', 'ITS WAKE JUST SWATTED ONE OUT OF THE SKY.'],
  ],
  swatJet: [
    ['operator', 'ITS WAKE TOOK ONE OF OUR JETS. THE PILOT IS SWIMMING HOME.'],
  ],
  invasion: [
    ['general', 'SON. WHAT DID YOU DO. LOOK AT ALL OF THEM.'],
  ],
  long: [
    ['general', 'THE F-106! THE EXPENSIVE ONE! GO, GO!'],
    ['operator', 'DART IS AWAY. HE SAYS THE SEAT PINCHES.'],
  ],
  sitter: [
    ['tech', 'SIR, THE CONGRESSMAN IS SITTING IN THE F-106 AGAIN.'],
  ],
  sober: [
    ['tech', 'HE HAS GONE TO A FUNDRAISER. THE F-106S ARE OURS.'],
  ],
  spy: [
    ['general', 'A SPY PLANE! HE WILL SEE MY LAWN!'],
    ['operator', 'SOMETHING VERY HIGH IS CIRCLING. IT KEEPS CLICKING.'],
  ],
  spyDown: [
    ['general', 'THAT CAMERA IS OURS NOW. SO IS THE SANDWICH.'],
  ],
  photographed: [
    ['congress', 'THE REDS NOW HAVE A PICTURE OF OUR PARKING LOT.'],
  ],
  carrier: [
    ['operator', 'A BOMBER IS PARKING OUTSIDE THE RING. SO RUDE.'],
  ],
  abductor: [
    ['tech', 'S-SIR, A ROUND ONE IS STROLLING TOWARD A CITY.'],
  ],
  saved: [
    ['congress', '{CITY} HAS BEEN RETURNED. I WILL CLAIM THE CREDIT.'],
  ],
  impostor: [
    ['tech', 'S-SIR, THAT AIRLINER SAID "BEEP. HOWDY." IS THAT NORMAL?'],
  ],
  unmask: [
    ['general', 'A SAUCER IN A HAT! THE COWARD!'],
    ['operator', 'PILOT SAYS THE HAT CAME RIGHT OFF.'],
  ],
  slogan: [
    ['press', 'GAZETTE: WE ARE WINNING. DETAILS TO FOLLOW.'],
    ['operator', 'THE COFFEE FUND IS SHORT ONE NICKEL, HONEY.'],
    ['congress', 'REMEMBER: EVERY MISSILE IS TWELVE JOBS.'],
    ['general', 'AT YOUR AGE I SHOT DOWN BOMBERS WITH A HOWITZER!'],
    ['press', 'POLL: NINE IN TEN PREFER NOT TO BE BOMBED.'],
    ['operator', 'CIVIL DEFENSE ASKS THAT YOU NOT LOOK AT IT.'],
    ['congress', 'THE CAFETERIA IS SERVING SALISBURY STEAK. AGAIN.'],
  ],
  kill: [
    ['general', 'BEAUTIFUL! I FELT THAT ONE IN MY MEDALS.'],
    ['general', 'ONE LESS! KEEP THAT TRIGGER FINGER MOIST.'],
    ['congress', 'FINE SHOOTING. WAS THAT THE EXPENSIVE ONE?'],
    ['general', 'SPLASH! SOMEBODY GET THIS OPERATOR A CIGAR.'],
    ['operator', 'HOLD PLEASE. THE ENEMY WOULD LIKE TO COMPLAIN.'],
  ],
  chain: [
    ['general', 'A CHAIN REACTION! I HAVE DREAMED OF THIS!'],
    ['tech', 'S-SIR, THEY ARE SETTING EACH OTHER OFF.'],
    ['congress', 'TWO FOR THE PRICE OF ONE. I CANNOT ALLOW IT TWICE.'],
    ['general', 'LIKE FIRECRACKERS AT MY THIRD WEDDING!'],
  ],
  fighterKill: [
    ['general', 'MY FLYBOY LOOKED HIM IN THE EYE FIRST. CLASSY.'],
    ['congress', 'A FIGHTER KILL! WE GET THE PLANE BACK! BLESS YOU.'],
  ],
  rocket: [
    ['congress', 'THERE GOES A SMALL HIGH SCHOOL.'],
    ['congress', 'THAT MISSILE WAS BUILT IN MY DISTRICT. FIRE MORE.'],
    ['general', 'BIRD IS AWAY! NO TAKE-BACKS!'],
  ],
  fighter: [
    ['general', 'GO TAKE A LOOK, BOYS. WAVE IF THEY ARE FRIENDLY.'],
    ['operator', 'INTERCEPTOR IS ON THE LINE. HE SOUNDS TIRED.'],
  ],
  visualFriend: [
    ['operator', 'PILOT SAYS IT IS AN AIRLINER. A STEWARDESS WAVED.'],
    ['congress', 'AN AIRLINER! THANK HEAVEN YOU LOOKED FIRST.'],
  ],
  visualGhost: [
    ['tech', 'S-SIR, HE SAYS THERE IS NOTHING THERE. IT IS CHAFF.'],
    ['general', 'NOTHING THERE? THEY HAVE INVISIBLE BOMBERS!'],
  ],
  cantClimb: [
    ['general', 'HE IS AT 60,000 FEET! DID YOU SEND A KITE?'],
    ['operator', 'PILOT SAYS HE CAN SEE IT. HE CANNOT REACH IT.'],
    ['congress', 'WE PAID FOR A SUPERSONIC JET. SUPER-ISH, I GUESS.'],
  ],
  jumped: [
    ['operator', 'PILOT SAYS IT WAS THERE AND THEN IT WAS OVER THERE.'],
    ['tech', 'S-SIR, IT HOPPED. THE MANUAL HAS NOTHING ON HOPPING.'],
  ],
  scandal: [
    ['congress', 'THAT WAS FLIGHT 12 TO CLEVELAND! I HAD A DONOR ON IT!'],
    ['general', 'OFFICIALLY THAT WAS A WEATHER BALLOON WITH LUGGAGE.'],
  ],
  goose: [
    ['press', 'GAZETTE EXCLUSIVE: PENTAGON DECLARES WAR ON GEESE.'],
    ['tech', 'S-SIR, THAT WAS A GOOSE. A CANADIAN ONE. OH DEAR.'],
  ],
  friendlyFire: [
    ['general', 'YOU VAPORIZED MY OWN PILOT! HE OWED ME TWELVE DOLLARS!'],
    ['congress', 'THAT AIRCRAFT WAS NOT PAID OFF.'],
  ],
  attack: [
    ['general', 'THEY ARE ON TOP OF {CITY}! DO SOMETHING!'],
    ['operator', '{CITY} IS ON LINE ONE. THEY SOUND CONCERNED.'],
    ['tech', 'S-SIR, {CITY} IS ABOUT TO BE VERY WARM.'],
  ],
  noMissiles: [
    ['congress', 'OUT OF MISSILES. SHALL I HOLD A BAKE SALE?'],
  ],
  tube: [
    ['tech', 'T-TUBE {N} IS GLOWING A COLOUR I DO NOT LIKE. PULL IT, SIR!'],
  ],
  roll: [
    ['tech', 'THE VERTICAL HOLD IS GOING. S-SMACK THE CABINET, SIR.'],
  ],
  moth: [
    ['tech', 'THERE IS A MOTH IN THE RELAYS. PLEASE SQUASH IT.'],
  ],
  abduct: [
    ['tech', 'SIR, A SMALL SAUCER JUST TOOK PART OF YOUR CONSOLE.'],
  ],
  gagGone: [
    ['tech', 'IT, UH, FIXED ITSELF. I WOULD LIKE CREDIT ANYWAY.'],
  ],
  thwack: [
    ['general', 'NOW THAT IS HOW YOU REPAIR AN AMERICAN COMPUTER.'],
    ['tech', 'PERCUSSIVE MAINTENANCE. I HAVE A CERTIFICATE.'],
  ],
  bugDown: [
    ['tech', 'I HAVE TAPED THE BUG INTO THE LOGBOOK, SIR.'],
  ],
  bigReady: [
    ['general', 'CONGRESS PAID UP! LIFT THAT COVER, SOLDIER!'],
    ['congress', 'AN EARMARK HAS ARRIVED. PLEASE SPEND IT LOUDLY.'],
  ],
  bossDown: [
    ['general', 'HE IS DOWN! SOMEBODY PINCH ME. NOT YOU, PEMBERTON.'],
    ['operator', 'EVERY LINE IS LIT UP. THEY ARE CHEERING, HONEY.'],
  ],
  rebuilt: [
    ['congress', '{CITY} HAS BEEN REBUILT, MOSTLY. MY BROTHER-IN-LAW GOT THE CONTRACT.'],
  ],
  landed: [
    ['operator', 'AN AIRLINER HAS LANDED AT {CITY}. PASSENGERS UNAWARE.'],
  ],
  mimic: [
    ['alien', 'HELLO OPERATOR. WE ARE LEARNING YOUR LIGHT GUN.'],
    ['alien', 'YOU CLICK A GREAT DEAL. ARE YOU ALL RIGHT?'],
    ['alien', 'WE CAN SEE YOU READING THIS. HELLO.'],
  ],
  help: [
    ['yelena', 'FOR THE LAUNDRY! *WHOOSH*'],
    ['yelena', 'DO NOT ASK WHERE I GOT THESE.'],
  ],
  waveEnd: [
    ['operator', 'THAT IS THE LAST OF THE SMALL ONES. SOMETHING BIG IS RINGING.'],
  ],
};

export function pickLine(key, rng, vars = {}) {
  const list = LINES[key];
  if (!list) return null;
  const [who, raw] = list[Math.floor(rng() * list.length) % list.length];
  const text = raw.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? vars[k] : ''));
  return { who, text };
}
