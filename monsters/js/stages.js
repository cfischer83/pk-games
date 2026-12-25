/* stages.js - six places on Planet Kodiak, who lives there, and what they have to say.
   land:  "level*columns" runs, one column is 16 pixels, "-" is a pit.
   put:   [column, what, options]. */
(function () {
  'use strict';
  const PK = window.PK;
  PK.STAGES = [
    {
      name: 'SALTWATER PIER', theme: 'harbor', song: 'harbor', boss: 'ink', title: 'THE BLOWHARD',
      card: 'THE BUREAU COLLARED A KRAKEN. HE WILL NOT STOP TALKING ABOUT IT.',
      land: '0*34 -*3 0*15 1*9 2*7 1*5 0*12 -*3 0*8 -*3 0*28 1*8 0*13 -*4 0*46',
      put: [
        [15, 'crate'], [22, 'gnats', { h: 74, n: 3 }], [28, 'crate', { item: 'ember' }],
        [35, 'boat'], [42, 'tank'], [46, 'containerA'], [56, 'tank', { item: 'heart' }], [62, 'chopper'], [65, 'crate'],
        [76, 'sentry'], [80, 'containerB'], [86, 'boat'], [92, 'gnats', { h: 84 }], [95, 'ledge', { h: 48, w: 5 }], [97, 'boat'],
        [104, 'cage'], [109, 'totem'], [116, 'dozer'], [122, 'stack', { item: 'heart' }], [130, 'tank'], [133, 'chopper'], [138, 'crate'], [142, 'sentry'],
        [145, 'containerA'], [147, 'gnats', { h: 70 }], [149, 'boat'], [158, 'cage'], [164, 'tank'], [168, 'sentry', { item: 'ember' }], [173, 'crate', { item: 'heart' }],
      ],
      hello: ['AHOY! BEHOLD ADMIRAL INK, THE GREATEST THING EVER TO COME OUT OF THE SEA!', 'THIS SHIP? I SANK IT MYSELF. NOW IT IS A HAT.', 'STAND STILL WHILE I DEFEAT YOU. IT PHOTOGRAPHS BETTER.'],
      bye: ['MY COLLAR! IT IS... GONE?', 'I LET YOU WIN, OBVIOUSLY. BUT I OWE YOU ONE. TELL NOBODY.'],
    },
    {
      name: 'GRUMBLE MIRE', theme: 'swamp', song: 'swamp', boss: 'mudge', title: 'THE GROUCH',
      card: 'SOMETHING VERY OLD IS TRYING TO NAP IN HERE. TRY NOT TO WAKE IT.',
      land: '0*22 1*8 0*10 -*3 0*12 -*4 1*10 2*6 -*3 2*6 1*8 0*18 -*3 0*9 -*4 0*26 1*8 0*10 -*3 0*48',
      put: [
        [13, 'log'], [18, 'mole'], [26, 'mossrock'], [33, 'geyser'], [36, 'tank'], [47, 'mole'], [50, 'hut', { item: 'heart' }],
        [55, 'ledge', { h: 48, w: 4 }], [62, 'lasso'], [65, 'mossrock'], [71, 'gnats', { h: 104 }], [81, 'tank'], [82, 'fixit'], [87, 'log', { item: 'ember' }],
        [95, 'totem'], [100, 'geyser', { phase: 70 }], [103, 'mole'], [106, 'cage'], [109, 'ledge', { h: 48, w: 5 }], [112, 'lasso'], [117, 'geyser'], [121, 'ledge', { h: 52, w: 6 }],
        [130, 'sentry'], [132, 'fixit'], [135, 'hut'], [140, 'mole'], [143, 'geyser', { phase: 40 }], [147, 'mossrock', { item: 'heart' }], [153, 'gnats', { h: 88 }],
        [156, 'tank'], [158, 'pillbox'], [164, 'cage'], [168, 'lasso'], [178, 'log', { item: 'ember' }], [183, 'mole'], [188, 'mossrock', { item: 'heart' }],
      ],
      hello: ['ZZZ... SNRK... WHO IS STOMPING?', 'FOUR HUNDRED YEARS I HAVE BEEN TRYING TO GET TO SLEEP.', 'FIRST A COLLAR. NOW YOU. GET OFF MY LAWN.'],
      bye: ['HM. THE BUZZING STOPPED. THAT HORRIBLE COLLAR.', 'YOU ARE STILL STANDING ON MY LAWN. ...THANK YOU. GOOD NIGHT.'],
    },
    {
      name: 'CLACKJAW CANYON', theme: 'canyon', song: 'canyon', boss: 'clack', title: 'THE DUELLIST',
      card: 'A KNIGHT OF THE OLD HIVE GUARDS THE PASS. MIND YOUR MANNERS.',
      land: '0*18 1*6 2*8 0*10 -*4 0*9 1*6 -*3 1*7 2*5 3*7 2*4 -*4 1*10 0*22 -*3 0*6 -*3 0*6 -*3 0*14 1*8 0*12 -*4 0*46',
      put: [
        [12, 'boulder'], [15, 'gnats', { h: 80 }], [21, 'pillar'], [28, 'dozer'], [35, 'hive'], [39, 'boulder', { item: 'heart' }], [48, 'mole'], [51, 'pillbox'], [57, 'jet'],
        [66, 'hive', { item: 'ember' }], [73, 'pillar'], [79, 'tank'], [87, 'ledge', { h: 64, w: 4 }], [93, 'cage'], [98, 'dozer'], [103, 'totem'], [109, 'dozer'], [110, 'fixit'], [115, 'hive'],
        [118, 'jet'], [122, 'ledge', { h: 48, w: 5 }], [127, 'gnats', { h: 96 }], [129, 'pillbox'], [138, 'boulder', { item: 'heart' }], [146, 'mole'], [150, 'pillar'], [154, 'dozer'], [156, 'chopper'],
        [161, 'hive'], [167, 'ledge', { h: 48, w: 5 }], [169, 'ember', { up: 48 }], [173, 'cage'], [176, 'jet'], [185, 'sentry'], [188, 'sentry'], [192, 'boulder', { item: 'ember' }], [198, 'pillar', { item: 'heart' }],
      ],
      hello: ['HALT, TRAVELLER. I AM SIR CLACK OF THE LAST HIVE.', 'THIS COLLAR COMPELS ME TO FIGHT. IT DOES NOT COMPEL ME TO BE RUDE.', 'FIRST, WE SALUTE. THEN, WE BEGIN.'],
      bye: ['A FAIR FIGHT, FAIRLY LOST. THE COLLAR IS BROKEN AND MY WORD IS MY OWN.', 'WHEN YOU MARCH ON THE BUREAU, I MARCH TOO.'],
      rude: ['YOU STRUCK A KNIGHT MID-SALUTE. I SHALL REMEMBER THAT.', 'STILL... A BROKEN COLLAR IS A BROKEN COLLAR. YOU HAVE MY MANDIBLES.'],
    },
    {
      name: 'HOWLING ACRE', theme: 'snow', song: 'snow', boss: 'brambull', title: 'THE BULLY', ice: true, snowfall: true, mid: [92, 'niptuck'],
      card: 'THIN ICE, SQUABBLING SISTERS, AND A MOOSE WHO OWNS THE ROAD.',
      land: '0*24 1*8 0*12 -*3 0*10 1*6 2*6 -*3 1*8 0*40 -*3 0*9 1*8 2*8 -*4 2*5 1*8 0*16 -*3 0*44',
      put: [
        [12, 'snowman'], [16, 'sentry'], [20, 'icicle'], [27, 'iceblock'], [31, 'chopper'], [34, 'icicle'], [37, 'icicle'], [40, 'snowman', { item: 'heart' }], [52, 'waldrok'],
        [61, 'icicle'], [65, 'pillbox'], [73, 'icicle'], [77, 'iceblock', { item: 'ember' }], [82, 'sentry'], [85, 'icicle'], [88, 'totem'],
        [115, 'snowman', { item: 'heart' }], [126, 'dozer'], [130, 'gnats', { h: 92 }], [137, 'iceblock'], [143, 'cage'], [146, 'icicle'], [147, 'ledge', { h: 76, w: 6 }], [154, 'pillbox'],
        [159, 'chopper'], [162, 'totem'], [167, 'icicle'], [170, 'icicle'], [172, 'dozer'], [174, 'fixit'], [177, 'cage'], [186, 'icicle'], [191, 'snowman', { item: 'heart' }], [215, 'ledge', { h: 48, w: 6 }],
      ],
      greet: { niptuck: ['NIP: MINE! I SAW IT FIRST!', 'TUCK: YOU DID NOT! YOU ALWAYS SAY THAT!', 'NIP: FINE! WE BITE IT TOGETHER! AND THEN I WIN!'] },
      hello: ['HEY. HEY! THIS IS MY ROAD.', 'I MOVED A TRAIN OFF THIS ROAD ONCE. WITH MY FACE.', 'YOU ARE SMALLER THAN A TRAIN.'],
      bye: ['OW. EVERYTHING HURTS EXCEPT MY NECK. ...MY NECK! THE COLLAR IS OFF!', 'OKAY. YOU CAN USE THE ROAD. AND I AM COMING WITH YOU.'],
    },
    {
      name: 'CURFEW CITY', theme: 'city', song: 'city', boss: 'strixa', title: 'THE SNEAK',
      card: 'STAY OUT OF THE LIGHTS. AND DO NOT TURN YOUR BACK ON THE OWL.',
      land: '0*42 -*4 0*16 1*8 0*14 -*3 0*8 -*3 0*30 1*10 0*8 -*4 0*30 -*3 0*50',
      put: [
        [11, 'house'], [16, 'sentry'], [22, 'beam', { sweep: 60 }], [26, 'billboard', { item: 'heart' }], [30, 'lasso'], [34, 'tank'], [38, 'house'], [42, 'ledge', { h: 48, w: 4 }], [50, 'tower'],
        [55, 'beam', { sweep: 74 }], [58, 'jet'], [66, 'pillbox'], [73, 'house', { item: 'ember' }], [77, 'sentry'], [78, 'fixit'], [81, 'cage'], [84, 'ledge', { h: 48, w: 3 }], [89, 'gnats', { h: 80 }], [100, 'totem'],
        [104, 'beam', { sweep: 66 }], [107, 'tower'], [111, 'lasso'], [114, 'dozer'], [119, 'billboard'], [123, 'beam', { sweep: 70, phase: 90 }], [130, 'tank'], [134, 'house', { item: 'heart' }], [137, 'chopper'], [146, 'ledge', { h: 48, w: 4 }],
        [152, 'sentry'], [154, 'sentry'], [157, 'beam', { sweep: 80 }], [161, 'cage'], [166, 'tower', { item: 'ember' }], [170, 'jet'], [173, 'lasso'], [186, 'house', { item: 'heart' }], [190, 'totem'], [195, 'mole'], [200, 'billboard'],
      ],
      hello: ['HOO... DO NOT LOOK AT ME. I SAID DO NOT LOOK.', 'I WAS NOT SNEAKING UP ON YOU. I WAS STANDING BEHIND YOU. QUIETLY.', 'LET US TURN THESE LIGHTS OFF, SHALL WE?'],
      bye: ['OH. OH, I CAN TURN MY HEAD ALL THE WAY AROUND AGAIN!', 'I KNOW THE WAY IN TO THE BUREAU. I HAVE BEEN WATCHING THEM. FROM BEHIND.'],
    },
    {
      name: 'THE HARVEST BUREAU', theme: 'factory', song: 'factory', boss: 'warden', title: 'THE DOG-CATCHER',
      card: 'EVERY COLLAR ON THIS PLANET CAME OFF ONE BELT. GO AND BREAK IT.',
      land: '0*30 -*4 0*18 1*8 2*8 0*12 -*3 0*8 -*3 0*8 -*3 0*30 1*10 0*10 -*5 0*28 -*4 0*46',
      put: [
        [11, 'barrel'], [14, 'sentry'], [18, 'belt', { w: 11, v: -0.55 }], [23, 'crusher'], [30, 'ledge', { h: 48, w: 4 }], [36, 'pillbox'], [40, 'pipes', { item: 'heart' }], [44, 'tank'], [45, 'fixit'], [49, 'crusher', { phase: 60 }],
        [55, 'barrel'], [57, 'dozer'], [64, 'lasso'], [70, 'belt', { w: 9, v: 0.6 }], [72, 'crusher'], [76, 'crusher', { phase: 85 }], [80, 'ledge', { h: 48, w: 3 }], [85, 'gnats', { h: 82 }], [87, 'cage'], [98, 'barrel', { item: 'ember' }], [107, 'totem'],
        [111, 'belt', { w: 14, v: -0.6 }], [114, 'crusher'], [118, 'sentry'], [120, 'crusher', { phase: 50 }], [128, 'pipes', { item: 'heart' }], [130, 'jet'], [132, 'pillbox'], [138, 'mole'], [142, 'chopper'], [151, 'barrel'], [156, 'ledge', { h: 40, w: 3 }],
        [164, 'dozer'], [166, 'fixit'], [170, 'cage'], [174, 'belt', { w: 9, v: -0.7 }], [178, 'crusher', { phase: 30 }], [180, 'lasso'], [184, 'totem'], [188, 'ledge', { h: 48, w: 4 }], [195, 'heart'], [198, 'ember'],
      ],
      hello: ['UNREGISTERED ANIMAL DETECTED. PLEASE HOLD STILL.', 'THIS UNIT HAS COLLARED 4,112 MONSTERS. THIS UNIT HAS STUDIED YOU.', 'YOU ARE PREDICTABLE. YOU ALL ARE.'],
      bye: ['PREDICTION ERROR. PREDICTION ERR...', 'THE CAGES ARE OPEN. ALL OF THEM.'],
    },
  ];
  PK.ENDING = [
    'THE BUREAU LEFT IN A HURRY. MOST OF THEM IN PARACHUTES.',
    'EVERY COLLAR ON THE PLANET WENT QUIET AT ONCE.',
    'ADMIRAL INK SAYS HE DID IT ALONE. OLD MUDGE IS ASLEEP.',
    'AND PLANET KODIAK IS WILD AGAIN.',
  ];
})();
