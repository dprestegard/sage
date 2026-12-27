// The Soviet words: nights, bosses, phone calls, decisions, endings, chatter
// and the slogans. Data only, plus tiny helpers. No DOM. Every character is invented.

// Posters carry one of these, with its translation.
export const SLOGANS = [
  ['СЛАВА ПАРТИИ!', 'GLORY TO THE PARTY!'],
  ['МИРУ МИР!', 'PEACE TO THE WORLD!'],
  ['СЛАВА ТРУДУ!', 'GLORY TO LABOUR!'],
  ['НЕ БОЛТАЙ!', 'DO NOT CHATTER!'],
  ['ПЯТИЛЕТКУ ЗА ПЯТЬ ДНЕЙ!', 'THE FIVE-YEAR PLAN IN FIVE DAYS!'],
  ['МЫ ПОБЕДИМ!', 'WE WILL WIN!'],
];

export const NIGHTS = [
  {
    day: 'MONDAY', ru: 'ПОНЕДЕЛЬНИК', title: 'THE GLORIOUS BEGINNING', who: 'marshal',
    body: 'CLICK A BLIP. NO REPLY? SHOOT IT. DOUBTFUL? SEND A MIG. MIG-21 JETS STAY INSIDE THE RING. THE MIG-25 GOES ANYWHERE. TEA AND PAPERS ARE ON YOUR CONSOLE.',
    slogan: ['РОДИНА-МАТЬ ЗОВЕТ!', 'THE MOTHERLAND CALLS!'],
  },
  {
    day: 'TUESDAY', ru: 'ВТОРНИК', title: 'THE CROSSED LINE', who: 'operator',
    body: 'FORMATIONS TONIGHT, COMRADE. HIT THE MIDDLE ONE EARLY AND THEY ALL GO UP. ALSO THE PHONE LINES ARE CROSSED WITH SOMEWHERE CALLED OMAHA.',
    slogan: ['НЕ БОЛТАЙ!', 'DO NOT CHATTER!'],
  },
  {
    day: 'WEDNESDAY', ru: 'СРЕДА', title: 'HIGH, FAST AND RUDE', who: 'marshal',
    body: 'HIGH FLYERS! A MIG-21 CANNOT CLIMB TO THEM. ALSO CARRIERS: THEY PARK OUTSIDE THE RING AND COUNT DOWN. SEND THE MIG-25 OR A ROCKET.',
    slogan: ['СЛАВА ТРУДУ!', 'GLORY TO LABOUR!'],
  },
  {
    day: 'THURSDAY', ru: 'ЧЕТВЕРГ', title: 'THE DOUBLE QUOTA', who: 'commissar',
    body: 'MORE CAPITALISTS THAN PLANNED, WHICH IS FORBIDDEN. AND IF SOMETHING PASSES TOO FAST TO BE ANYBODY\'S, THINK BEFORE YOU SHOOT IT.',
    slogan: ['БУДЬ БДИТЕЛЕН!', 'STAY VIGILANT!'],
  },
  {
    day: 'FRIDAY', ru: 'ПЯТНИЦА', title: 'THE FINAL QUOTA', who: 'marshal',
    body: 'EVERY BOMBER THEY HAVE, AND SOMETHING THE SIZE OF A NEIGHBOURHOOD. FOR THE MOTHERLAND! FOR MOSCOW! FOR MY NINTH MEDAL!',
    slogan: ['МЫ ПОБЕДИМ!', 'WE WILL WIN!'],
  },
];

export const BOSSES = {
  command: {
    name: 'THE FLYING PENTAGON', who: 'marshal', banner: 'NOW THEY GO TOO FAR',
    body: 'THE ENTIRE PENTAGON, WITH ENGINES. FOUR ESCORTS SHIELD IT. FIRST THE ESCORTS, THEN ALL FIVE SIDES.',
  },
  crawler: {
    name: 'THE AMERICAN DREAM', who: 'commissar', banner: 'IDEOLOGICAL EMERGENCY!',
    body: 'A FLYING SUBURBAN HOUSE WITH A TWO-CAR GARAGE! IF MOSCOW SEES IT, THE REVOLUTION IS OVER. SHOOT THE STATION WAGONS, THEN THE HOUSE!',
  },
  big: {
    name: 'FAT SAM', who: 'marshal', banner: 'VIGILANCE, COMRADE!',
    body: 'AN IMPERIALIST BOMBER THE SIZE OF A GRAIN SILO, WITH A POOL. IT TAKES MANY HITS, SO SEND SEVERAL MIGS. HALFWAY IT DROPS CHAFF AND FRIENDS.',
  },
  geese: {
    name: "THE PEOPLE'S GEESE", who: 'operator', banner: 'A FLOCK ON LINE ONE',
    body: 'A BIG V. SOME ARE BOMBERS, SOME ARE GEESE. THE GEESE WOBBLE AND ARE STATE PROPERTY. PAPERS! WILL SHOW YOU WHICH IS WHICH.',
  },
  bird: {
    name: 'THE BALD EAGLE', who: 'tech', banner: 'COMRADE, LOOK UP',
    body: 'IT IS CIRCLING AND LAYING FREEDOM EGGS. ONLY ROCKETS STOP THE EGGS. SEND EVERYTHING AT THE BIRD. NO BIRD, NO EGGS.',
  },
  spinner: {
    name: 'THE SPINNER', who: 'alien', banner: 'A VERY POLITE BROADCAST',
    body: 'YOU BROKE OUR SCOUT. SO WE BROUGHT OUR FAVOURITE TOY. ITS FOUR FRIENDS GO FIRST. THAT IS THE RULE. WE HAVE NOT READ MARX.',
  },
  mother: {
    name: 'THE MEGAMART', who: 'commissar', banner: 'IDEOLOGICAL EMERGENCY!',
    body: 'AN ALIEN SUPERMARKET WITH FORTY KINDS OF TOOTHPASTE! IF MOSCOW SEES IT, THE REVOLUTION IS OVER. SHOOT THE CARTS, THEN THE STORE!',
  },
};

// ---------------------------------------------------------------- phone calls
// fx strings are applied by phone.js.

export const CALLS = [
  // Rings the first time the visitor shows up, not on a schedule.
  { id: 'yours', on: 'ufo', night: 0, who: 'peggy', line: 'HON, THAT REAL FAST ONE. IS THAT YOURS?',
    a: { label: 'NOT OURS', reply: 'NOT OURS EITHER. SO LET US BOTH SIT REAL STILL.', fx: ['trust:1'] },
    b: { label: 'MAYBE', reply: 'YOU ARE A TERRIBLE LIAR. IT IS CUTE.', fx: ['meter:3'] } },
  { id: 'samovar', night: 1, who: 'operator', line: 'COMRADE, I PATCHED YOU THROUGH TO THE SAMOVAR. SHALL IT BREW?',
    a: { label: 'BREW, PLEASE', reply: 'BREWING AT MAXIMUM SOCIALIST TEMPERATURE.', fx: ['coffee'] },
    b: { label: 'LATER', reply: 'THE SAMOVAR IS HURT. BUT PATIENT.', fx: ['score:100'] } },
  { id: 'baba1', night: 1, who: 'babushka', line: 'IT IS BABUSHKA. ARE YOU EATING? YOU SOUND THIN. EAT A CUCUMBER.',
    a: { label: 'DA, BABUSHKA', reply: 'GOOD. WEAR A HAT IN THAT BUNKER.', fx: ['score:300'] },
    b: { label: 'NOT NOW', reply: 'NOT NOW? I STOOD IN THREE QUEUES FOR YOU.', fx: ['meter:3'] } },
  { id: 'scoop1', night: 1, who: 'pravda', line: 'SCOOPOV, PRAVDA. WE HAVE PRINTED YOUR VICTORY. PLEASE NOW WIN IT.',
    a: { label: 'I WILL TRY', reply: '"OPERATOR PLEDGES TOTAL VICTORY!" AT PRESS.', fx: ['score:200'] },
    b: { label: 'PRINTED WHAT?', reply: 'THAT YOU SHOT DOWN FORTY. BEFORE LUNCH.', fx: ['meter:3'] } },

  { id: 'laundry', night: 2, who: 'peggy', story: true, line: 'HI THERE. IS THIS THE LAUNDROMAT? I HAVE BEEN HOLDING SINCE OMAHA.',
    a: { label: 'WHO IS THIS?', reply: 'PEGGY. I ALSO STARE AT A ROUND SCREEN.', fx: ['trust:1'] },
    b: { label: 'WRONG NUMBER', reply: 'HONEY, IT IS THE ONLY ONE THAT PICKS UP.', fx: [] } },
  { id: 'nephew', night: 2, who: 'commissar', line: "WE WILL NAME A ROCKET FOR A COMMITTEE MEMBER'S NEPHEW. YOU APPROVE, OF COURSE?",
    a: { label: 'OF COURSE', reply: 'WONDERFUL. "LITTLE BORYA" IS IN THE HANGAR.', fx: ['missile:2', 'pork:1'] },
    b: { label: 'ON MERIT ONLY', reply: 'MERIT. HOW VERY BOURGEOIS.', fx: ['score:300'] } },
  { id: 'degauss', night: 2, who: 'tech', line: 'COMRADE, MAY I DEGAUSS YOUR SCOPE? THE MANUAL SAYS IT BUILDS CHARACTER.',
    a: { label: 'PROCEED', reply: 'THERE. YOU CAN SEE CLEAR THROUGH THE SKY.', fx: ['freeping'] },
    b: { label: 'DO NOT TOUCH', reply: 'O-OKAY. I WILL TOUCH SOMETHING ELSE.', fx: ['meter:2'] } },
  { id: 'compete', night: 2, who: 'marshal', line: 'SOLDIER! SOCIALIST COMPETITION: YOUR NEXT FIVE KILLS SCORE TRIPLE. YES?',
    a: { label: 'I ACCEPT', reply: 'THAT IS THE SPIRIT OF A SHOCK WORKER.', fx: ['triple:5'] },
    b: { label: 'I DO NOT BET', reply: 'IT IS NOT BETTING. THE PARTY ALWAYS WINS.', fx: ['coffee'] } },

  { id: 'intel', night: 3, who: 'peggy', story: true, minTrust: 1, line: 'PSST. I CAN SEE THEM ALL COMING FROM MY END. WANT ME TO TELL YOU WHERE?',
    a: { label: 'PLEASE', reply: 'THERE. MARKED. DO NOT TELL MY SERGEANT.', fx: ['freeping', 'trust:1'] },
    b: { label: 'CAPITALIST TRAP', reply: 'VERY HEALTHY. STILL, IT STINGS.', fx: ['trust:-1'] } },
  { id: 'song', night: 3, who: 'peggy', story: true, maxTrust: 0, line: 'IT IS ME AGAIN. THE LAUNDROMAT. DO YOU HAVE A FAVOURITE SONG?',
    a: { label: 'I DO', reply: 'ME TOO. IT IS PROBABLY ILLEGAL OVER THERE.', fx: ['trust:1'] },
    b: { label: 'HANG UP', reply: '...', fx: [] } },
  { id: 'blini', night: 3, who: 'operator', line: 'I AM ORDERING BLINI FOR THE BUNKER. WITH SOUR CREAM?',
    a: { label: 'WITH CREAM', reply: 'THEY ARRIVE BY SHIFT CHANGE. OR THE END.', fx: ['coffee', 'ping'] },
    b: { label: 'NO TIME', reply: 'THERE IS ALWAYS TIME FOR BLINI.', fx: ['score:100'] } },
  { id: 'heavy', night: 3, who: 'pravda', line: 'IS IT TRUE THE SOVIET COMPUTER WEIGHS MORE THAN THE AMERICAN ONE?',
    a: { label: 'MUCH MORE', reply: '"WORLD\'S HEAVIEST!" PEOPLE WILL WEEP.', fx: ['meter:3'] },
    b: { label: 'STATE SECRET', reply: '"STATE SECRET!" I LOVE THAT PHRASE.', fx: ['score:300'] } },
  { id: 'baba2', night: 3, who: 'babushka', line: 'IT IS BABUSHKA. YOUR COUSIN HAS A NICE JOB AT THE SHOE FACTORY.',
    a: { label: 'GOOD FOR HIM', reply: 'HE GETS BOTH SHOES. YOU COULD TRY THIS.', fx: ['score:200'] },
    b: { label: 'I GUARD MOSCOW', reply: 'FROM WHAT? YOU NEVER CALL.', fx: ['meter:3'] } },

  { id: 'planet', night: 4, who: 'alien', line: 'GREETINGS. IS THIS THE PLANET? ONE OF OUR SCOUTS IS OUT YOUR WAY.',
    a: { label: 'YES IT IS', reply: 'EXCELLENT. PLEASE DO NOT THROW THINGS AT IT.', fx: ['meter:5'] },
    b: { label: 'WRONG NUMBER', reply: 'OH. WE ARE SO EMBARRASSED. *CALLS IT BACK*', fx: ['turnback'] } },
  { id: 'listen', night: 4, who: 'tech', line: 'SOMETHING IS TALKING THROUGH THE TUBES, COMRADE. MAY I LISTEN?',
    a: { label: 'LISTEN', reply: 'IT ASKED THE PRICE OF POTATOES. THEN BEEPS.', fx: ['freeping'] },
    b: { label: 'NEVER', reply: 'DONE. WHAT? COMRADE? WHAT?', fx: ['coffee'] } },
  { id: 'shoe', night: 4, who: 'chairman', line: 'THIS IS THE CHAIRMAN. I AM BANGING MY SHOE ON THE TABLE. CAN YOU HEAR IT?',
    a: { label: 'VERY CLEARLY', reply: 'GOOD. IT IS A NEW SHOE. SOVIET MADE.', fx: ['score:500'] },
    b: { label: 'WHICH SHOE?', reply: 'THE LEFT! ALWAYS THE LEFT!', fx: ['meter:4'] } },
  { id: 'burger', night: 4, who: 'marshal', line: 'THAT FAST THING IS AMERICAN. ONLY THEY HURRY LIKE THAT. CONFIRM IT.',
    a: { label: 'CONFIRMED', reply: 'I KNEW IT. NO PATIENCE WHATEVER.', fx: ['meter:3'] },
    b: { label: 'I DOUBT IT', reply: 'THEN IT IS AMERICAN AND SNEAKY.', fx: ['score:400'] } },

  { id: 'noqueue', night: 5, who: 'babushka', provoked: true, line: 'IT IS BABUSHKA. THERE IS A BIG SHOP OVER THE BUS STOP. THERE IS NO QUEUE!',
    a: { label: 'STAY AWAY', reply: 'NO QUEUE? IT IS OBVIOUSLY A TRAP.', fx: ['score:500'] },
    b: { label: 'IT IS A TRAP', reply: 'I WILL QUEUE ANYWAY. FROM HABIT.', fx: ['meter:4'] } },
  { id: 'lawn', night: 5, who: 'babushka', provoked: false, line: 'IT IS BABUSHKA. THERE IS A HOUSE IN THE SKY. ONE FAMILY ONLY!',
    a: { label: 'STAY AWAY', reply: 'ONE FAMILY. TWO TOILETS. IT IS OBSCENE.', fx: ['score:500'] },
    b: { label: 'DO NOT LOOK', reply: 'IT HAS A LAWN. I COULD PUT POTATOES.', fx: ['meter:4'] } },
  { id: 'friday', night: 5, who: 'peggy', story: true, minTrust: 2, line: 'WE ARE WATCHING THE BIG ONE TOO. DO YOU WANT SOME HELP?',
    a: { label: 'YES. HELP.', reply: 'MY GENERAL IS ASLEEP. THIS IS PERFECT.', fx: ['trust:1'] },
    b: { label: 'WE HAVE THIS', reply: 'SO CONFIDENT. SO CUTE. OKAY, COMRADE.', fx: [] } },
  { id: 'parade', night: 5, who: 'commissar', line: 'AFTER VICTORY THERE WILL BE A PARADE. WILL YOU RIDE IN IT?',
    a: { label: 'ON WHAT FLOAT?', reply: 'THE ROCKET FLOAT, NATURALLY.', fx: ['pork:1', 'meter:3'] },
    b: { label: 'LET ME WORK', reply: 'FINE. YOU MARCH BEHIND THE TRACTORS.', fx: ['score:300'] } },
];

export const MISSED = {
  marshal: 'THE MARSHAL HANGS UP WITH HIS BOOT.',
  tech: 'PYOTR WAITS. PYOTR GIVES UP.',
  commissar: 'PRAVDIN WRITES SOMETHING IN A FILE.',
  operator: 'GALINA SIGHS AND PULLS THE PLUG.',
  peggy: 'THE LINE CRACKLES IN ENGLISH, THEN CLICKS.',
  babushka: 'BABUSHKA WILL REMEMBER THIS.',
  pravda: 'SCOOPOV PRINTS YOUR ANSWER ANYWAY.',
  alien: 'THE LINE MAKES A SAD LITTLE BEEP.',
  chairman: 'THE CHAIRMAN BANGS THE OTHER SHOE.',
};

// ---------------------------------------------------------------- decisions

export const DECISIONS = [
  {
    who: 'commissar', banner: 'A LITTLE ARRANGEMENT', title: 'THE DACHA',
    body: 'PRAVDIN SLIDES A KEY ACROSS YOUR CONSOLE. "A SMALL DACHA. FOR A LOYAL OPERATOR. WHO WILL REMEMBER THE COMMISSAR."',
    options: [
      { label: 'TAKE THE KEY', note: '+2 ROCKETS HELD. PRAVDIN REMEMBERS.', fx: ['pork:1', 'missile:2'] },
      { label: 'DECLINE, FOR THE PEOPLE', note: '+1 TEA AND PAPERS EVERY NIGHT.', fx: ['charges'] },
    ],
  },
  {
    who: 'peggy', banner: 'A POSTCARD FROM OMAHA', title: 'A REQUEST',
    body: '"HI, MOSCOW. IF ANYTHING TERRIBLE EVER FLIES, WILL YOU CALL ME FIRST, BEFORE ANYBODY PRESSES ANYTHING?"',
    options: [
      { label: 'I PROMISE', note: 'A FRIEND ON THE OTHER SIDE.', fx: ['trust:2'] },
      { label: 'TELL THE COMMISSAR', note: 'THE BIG RED BUTTON LOADS AT ONCE.', fx: ['report', 'loadbig'] },
      { label: 'EAT THE POSTCARD', note: 'NOTHING HAPPENED. +1000 SCORE.', fx: ['score:1000'] },
    ],
  },
  {
    who: 'marshal', banner: 'FOR YOUR EYES ONLY', title: 'ONE SIGNATURE',
    body: '"SOLDIER, I WANT THE TSAR BOMBA WARM BY FRIDAY. IT NEEDS A SIGNATURE. YOURS, SO IT IS NOT MINE."',
    options: [
      { label: 'SIGN IT', note: 'FRIDAY: A BUTTON THAT ENDS EVERYTHING.', fx: ['doomsday'] },
      { label: 'LOSE THE FORM', note: '+2 PAPERS TOMORROW. THE MARSHAL SULKS.', fx: ['nextping:2'] },
    ],
  },
  {
    who: 'alien', banner: 'A TELEGRAM, SLIGHTLY GLOWING', title: 'TAKE US TO YOUR CHAIRMAN',
    body: 'WHATEVER IS NOBODY\'S HAS SENT A TELEGRAM. IT WANTS SOMEONE IN CHARGE. THE CHAIRMAN IS BUSY WITH HIS SHOE. WHO GETS THE CALL?',
    options: [
      { label: 'MARSHAL ZHELEZOV', note: 'MORE VISITORS. THE METER FILLS FASTER.', fx: ['plan:war'] },
      { label: 'COMMISSAR PRAVDIN', note: 'FORMS IN TRIPLICATE. THE BIG ONE IS SLOW.', fx: ['plan:slow', 'pork:1'] },
      { label: 'KEEP IT YOURSELF', note: 'YOU NOW SPEAK FOR EARTH. FEWER VISITORS.', fx: ['plan:self'] },
    ],
  },
];

// ---------------------------------------------------------------- endings

export const ENDINGS = {
  doomsday: {
    n: 1, title: "THE MARSHAL'S SUNRISE", who: 'marshal',
    body: 'YOU PRESSED IT. THE SKY IS VERY CLEAN. THE MARSHAL GETS A MEDAL SO LARGE THAT IT HAS ITS OWN SMALLER MEDAL.',
  },
  ambassador: {
    n: 2, title: 'THE INTERPLANETARY INTERNATIONAL', who: 'alien',
    body: 'THE SAUCERS HAVE JOINED THE PARTY. THEY WERE ALREADY CLASSLESS AND OWNED NOTHING. YOU ARE THEIR FIRST SECRETARY.',
  },
  thaw: {
    n: 3, title: 'THE THAW', who: 'peggy',
    body: 'YOU AND PEGGY LEAVE THE LINE OPEN. FOR ONE WHOLE WEEKEND NOBODY ON EITHER SIDE BUILDS ANYTHING. PRAVDA DENIES IT.',
  },
  dacha: {
    n: 4, title: 'DEPUTY MINISTER OF ROCKETS', who: 'commissar',
    body: 'PRAVDIN NOMINATES YOU. YOUR DACHA HAS ITS OWN DACHA. ALL OF THEM BELONG TO THE PEOPLE, WHO MAY LOOK AT THEM.',
  },
  chair: {
    n: 5, title: 'HERO OF SOCIALIST SITTING', who: 'operator',
    body: 'YOU SAVED THE MOTHERLAND WITHOUT STANDING UP ONCE. YOU GET A MEDAL AND, AFTER ONLY SIX YEARS ON A LIST, A CHAIR.',
  },
  courtesy: {
    n: 7, title: 'PROFESSIONAL COURTESY', who: 'alien',
    body: 'IT PASSED, AGAIN AND AGAIN, AND YOU NEVER ONCE THREW ANYTHING. THEY LEAVE YOU A SAMOVAR THAT IS NEVER EMPTY. IT IS NATIONALISED BY LUNCH.',
  },
  relieved: {
    n: 6, title: 'A VOLUNTARY WINTER HOLIDAY', who: 'tech',
    body: 'COMRADE, THEY SAY SIBERIA IS LOVELY AT THIS TIME OF YEAR. ALL OF THE TIMES OF YEAR. THE COMPUTER IS FINE.',
  },
};

export function endingFor(g) {
  if (!g.won) return 'relieved';
  const f = g.flags;
  if (f.doomsdayUsed) return 'doomsday';
  if (f.plan === 'self') return 'ambassador';
  if (f.trust >= 3 && !f.reported) return 'thaw';
  if (f.pork >= 2) return 'dacha';
  if (!g.provoked && !g.stats.ufoFired && g.stats.ufoSpared >= 2) return 'courtesy';
  return 'chair';
}

// ---------------------------------------------------------------- the news
// A lost city is, of course, a triumph.

export const CITY_PUNCHLINES = {
  LENINGRAD: 'THE HERMITAGE IS NOW AN OPEN-AIR MUSEUM, YEARS AHEAD OF SCHEDULE.',
  MURMANSK: 'MURMANSK ENJOYS ITS FIRST WARM DAY IN HISTORY. CITIZENS GRATEFUL.',
  SVERDLOVSK: 'ALL HEAVY INDUSTRY NOW CONVENIENTLY GATHERED IN ONE LARGE PILE.',
  BAKU: 'OIL OUTPUT REACHES A RECORD TEMPERATURE.',
  KIEV: 'THE CHICKEN KIEV IS EXTREMELY WELL DONE.',
  MINSK: 'MINSK UNVEILS THE LARGEST PARKING LOT IN THE WORLD. CARS TO FOLLOW.',
};

export const PAMPHLET_LINES = [
  'CAPITALIST BOMB DEFEATED BY SUPERIOR SOCIALIST CEILING.',
  'CITIZENS HID UNDER PORTRAITS OF THE CHAIRMAN. SCIENCE CANNOT EXPLAIN IT.',
];

// ---------------------------------------------------------------- chatter

export const LINES = {
  ufo: [
    ['tech', 'THIS THING IS TOO FAST TO BE OURS OR THE AMERICANS!'],
  ],
  tubesGoing: [
    ['tech', 'THE TUBES ARE DYING, COMRADE. ONE BY ONE.'],
  ],
  blackout: [
    ['tech', 'EVERY TUBE IS OUT. ALL OF THEM. H-HOLD MY HAND.'],
  ],
  tubesBack: [
    ['tech', 'AND WE ARE BACK. ALL THE TUBES. I COUNTED.'],
  ],
  ufoGone: [
    ['commissar', 'THAT DID NOT HAPPEN. IT WILL NOT HAPPEN AGAIN.'],
    ['marshal', 'IT IS GONE. WAS IT SOMETHING I SAID?'],
  ],
  ufoJet: [
    ['operator', 'PILOT SAYS NO WINGS, NO WINDOWS AND NO PAPERS.'],
  ],
  ufoDown: [
    ['tech', 'YOU HIT IT. COMRADE, SOMEBODY IS ANSWERING.'],
  ],
  swat: [
    ['tech', 'ITS WAKE JUST SWATTED ONE OUT OF THE SKY.'],
  ],
  swatJet: [
    ['operator', 'ITS WAKE TOOK ONE OF OUR JETS. THE PILOT IS WALKING HOME.'],
  ],
  invasion: [
    ['marshal', 'COMRADE. WHAT HAVE YOU DONE. LOOK HOW MANY!'],
  ],
  kill: [
    ['marshal', 'MAGNIFICENT! I FELT THAT IN MY MEDALS.'],
    ['marshal', 'ONE LESS IMPERIALIST! PIN IT ON ME!'],
    ['commissar', 'RECORDED AS A TRIUMPH OF MARXIST SCIENCE.'],
    ['operator', 'HOLD PLEASE. THE ENEMY WOULD LIKE TO DEFECT.'],
    ['commissar', 'THAT ONE WAS FOR THE TRACTOR WORKERS!'],
  ],
  chain: [
    ['marshal', 'A CHAIN REACTION! TRUE SOLIDARITY!'],
    ['tech', 'COMRADE, THEY ARE SETTING EACH OTHER OFF.'],
    ['commissar', 'OVERFULFILMENT! 200 PERCENT OF THE KILL PLAN!'],
    ['marshal', 'BOMBERS OF THE WORLD, UNITE! IN ONE FIREBALL!'],
  ],
  fighterKill: [
    ['marshal', 'MY FALCON LOOKED HIM IN THE EYE FIRST. CULTURED.'],
    ['commissar', 'A PILOT KILL! THE JET RETURNS TO THE PEOPLE.'],
  ],
  rocket: [
    ['commissar', 'THERE GOES ONE WINTER COAT FOR EVERY CITIZEN.'],
    ['commissar', 'THAT ROCKET WAS BUILT AHEAD OF SCHEDULE.'],
    ['marshal', 'BIRD IS AWAY! NO RETURNS WITHOUT FORM SEVEN!'],
  ],
  fighter: [
    ['marshal', 'GO, FALCONS! FOR THE MOTHERLAND! BE BACK FOR SOUP.'],
    ['operator', 'THE PILOT IS ON THE LINE. HE IS SINGING.'],
  ],
  long: [
    ['marshal', 'THE MIG-25! THE FASTEST SAMOVAR IN THE AIR FORCE!'],
    ['operator', 'GROM IS AWAY. WINDOWS ARE BREAKING IN KALUGA.'],
  ],
  visualFriend: [
    ['operator', 'PILOT SAYS AEROFLOT. A STEWARDESS GLARED AT HIM.'],
    ['commissar', 'OUR OWN AEROFLOT! GOOD THAT YOU LOOKED FIRST.'],
  ],
  visualGhost: [
    ['tech', 'HE SAYS THERE IS NOTHING. IT IS CHAFF, COMRADE.'],
    ['marshal', 'NOTHING? THEY HAVE INVISIBLE CAPITALISTS!'],
  ],
  cantClimb: [
    ['marshal', 'HE IS AT 60,000 FEET! DID YOU SEND A TRACTOR?'],
    ['operator', 'PILOT SAYS HE CAN SEE IT. HE CANNOT REACH IT.'],
    ['commissar', 'THE MIG-21 IS PERFECT. THE SKY IS TOO HIGH.'],
  ],
  jumped: [
    ['operator', 'PILOT SAYS IT WAS THERE AND THEN IT WAS OVER THERE.'],
    ['tech', 'IT HOPPED. THE MANUAL FORBIDS HOPPING.'],
  ],
  scandal: [
    ['commissar', 'THAT WAS AEROFLOT TO SOCHI! FULL OF PARTY MEMBERS!'],
    ['marshal', 'OFFICIALLY IT WAS A BALLOON FULL OF TRAITORS.'],
  ],
  goose: [
    ['pravda', 'PRAVDA: GEESE EXPOSED AS AGENTS OF WALL STREET.'],
    ['tech', 'THAT WAS A GOOSE. A STATE GOOSE. OH DEAR.'],
  ],
  friendlyFire: [
    ['marshal', 'YOU VAPORIZED MY OWN PILOT! HE OWED ME TEN ROUBLES!'],
    ['commissar', 'THAT AIRCRAFT BELONGED TO EVERYONE. EVERYONE IS UPSET.'],
  ],
  attack: [
    ['marshal', 'THEY ARE ON TOP OF {CITY}! DO SOMETHING!'],
    ['operator', '{CITY} IS ON LINE ONE. THEY SOUND UNPATRIOTIC.'],
    ['tech', 'COMRADE, {CITY} IS ABOUT TO BE VERY WARM.'],
  ],
  noMissiles: [
    ['commissar', 'NO ROCKETS? WE WILL RATION THE ONES WE DO NOT HAVE.'],
  ],
  tube: [
    ['tech', 'TUBE {N} IS GLOWING AN UNAUTHORISED COLOUR. PULL IT!'],
  ],
  roll: [
    ['tech', 'THE PICTURE IS ROLLING. S-SMACK THE CABINET, COMRADE.'],
  ],
  moth: [
    ['tech', 'THERE IS A CAPITALIST COCKROACH IN THE RELAYS.'],
  ],
  abduct: [
    ['tech', 'A SMALL SAUCER HAS REQUISITIONED PART OF YOUR CONSOLE.'],
  ],
  sitter: [
    ['tech', 'THE MECHANIC IS DRINKING THE MIG-25 COOLANT AGAIN.'],
  ],
  sober: [
    ['tech', 'HE HAS GONE TO LIE DOWN. THE MIG-25S ARE SAFE.'],
  ],
  gagGone: [
    ['tech', 'IT FIXED ITSELF. I WOULD LIKE THE CREDIT ANYWAY.'],
  ],
  thwack: [
    ['marshal', 'THAT IS HOW YOU REPAIR A SOVIET COMPUTER!'],
    ['tech', 'PERCUSSIVE MAINTENANCE. THE COMMITTEE APPROVES IT.'],
  ],
  bugDown: [
    ['tech', 'THE COCKROACH HAS BEEN DENOUNCED AND REMOVED.'],
  ],
  bigReady: [
    ['marshal', 'THE PLAN IS OVERFULFILLED! LIFT THAT COVER!'],
    ['commissar', 'THE PEOPLE HAVE AWARDED YOU A BIGGER WEAPON.'],
  ],
  bossDown: [
    ['marshal', 'IT IS DOWN! SOMEBODY KISS ME ON BOTH CHEEKS!'],
    ['operator', 'EVERY LINE IS LIT. THEY ARE SINGING, COMRADE.'],
  ],
  rebuilt: [
    ['commissar', '{CITY} HAS BEEN REBUILT IN ONE NIGHT. DO NOT LEAN ON IT.'],
  ],
  landed: [
    ['operator', 'AEROFLOT HAS LANDED AT {CITY}. LUGGAGE WENT ELSEWHERE.'],
  ],
  mimic: [
    ['alien', 'HELLO COMRADE. WE ARE LEARNING YOUR LIGHT GUN.'],
    ['alien', 'YOU CLICK A GREAT DEAL. ARE YOU ALL RIGHT?'],
    ['alien', 'WE CAN SEE YOU READING THIS. HELLO.'],
  ],
  help: [
    ['peggy', 'FOR THE LAUNDROMAT! *WHOOSH*'],
    ['peggy', 'DO NOT ASK WHERE I GOT THESE.'],
  ],
  waveEnd: [
    ['operator', 'THAT IS THE LAST OF THE SMALL ONES. SOMETHING BIG IS RINGING.'],
  ],
  spy: [
    ['marshal', 'A SPY! SHOOT HIM BEFORE HE SEES OUR CABBAGES!'],
    ['commissar', 'HE IS PHOTOGRAPHING THE BREAD QUEUE. UNACCEPTABLE.'],
  ],
  spyDown: [
    ['commissar', 'THE SPY HAS BEEN INVITED TO A VERY LONG INTERVIEW.'],
  ],
  photographed: [
    ['commissar', 'THE WEST NOW HAS A PICTURE OF OUR TRACTOR. OUR ONLY ONE.'],
  ],
  carrier: [
    ['operator', 'A BOMBER IS PARKING OUTSIDE THE RING. VERY RUDE.'],
  ],
  abductor: [
    ['tech', 'ONE OF THE ROUND ONES IS STROLLING TOWARD A CITY.'],
  ],
  saved: [
    ['commissar', '{CITY} HAS BEEN RETURNED TO THE PEOPLE. MOSTLY.'],
  ],
  impostor: [
    ['tech', 'THAT AEROFLOT SAID "DA DA BEEP". IS THAT NORMAL?'],
  ],
  unmask: [
    ['marshal', 'IT WAS A SAUCER IN A HAT! TREACHERY!'],
    ['operator', 'PILOT SAYS THE HAT CAME RIGHT OFF.'],
  ],
  slogan: [
    ['pravda', 'SLOGAN OF THE HOUR: EVERY BOMBER DOWNED IS A POTATO SAVED!'],
    ['commissar', 'REMINDER: MORALE IS MANDATORY.'],
    ['commissar', 'THE PARTY THANKS YOU IN ADVANCE FOR YOUR ENTHUSIASM.'],
    ['pravda', 'STEEL OUTPUT UP 400 PERCENT. SOURCE: STEEL.'],
    ['commissar', 'REMEMBER: THE CAPITALIST SKY OFFERS NO SICK LEAVE.'],
    ['pravda', 'TRACTOR FACTORY NO. 7 PROUDLY REPORTS A TRACTOR.'],
    ['commissar', 'BLINK ON YOUR OWN TIME, COMRADE.'],
    ['pravda', 'WEATHER TOMORROW: GLORIOUS. THIS IS NOT A REQUEST.'],
    ['marshal', 'AT YOUR AGE I SHOT DOWN BOMBERS WITH MY BOOT!'],
    ['pravda', 'AMERICA OUT OF HAMBURGERS. MORALE THERE COLLAPSING.'],
  ],
};

export function pickLine(key, rng, vars = {}) {
  const list = LINES[key];
  if (!list) return null;
  const [who, raw] = list[Math.floor(rng() * list.length) % list.length];
  const text = raw.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? vars[k] : ''));
  return { who, text };
}
