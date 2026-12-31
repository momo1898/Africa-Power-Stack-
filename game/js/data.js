// Power Stack City: all words, numbers and city layouts. No code here, so it can be edited or translated on its own.
'use strict';

const LEVELS = {
  1: { name: 'Foreign powers', short: 'Foreign', col: '#6E9EEA' },
  2: { name: 'Money, lenders and big companies', short: 'Money', col: '#E3B341' },
  3: { name: 'International and regional bodies', short: 'Regional', col: '#B78BE3' },
  4: { name: 'Inner circle of power', short: 'Inner circle', col: '#F0675E' },
  5: { name: 'Challengers', short: 'Challengers', col: '#F08C4A' },
  6: { name: 'The people', short: 'The people', col: '#5DC283' }
};
const FLOWS = {
  money: { name: 'Money', col: '#E3B341' }, force: { name: 'Force', col: '#F0675E' },
  approval: { name: 'Approval', col: '#6E9EEA' }, information: { name: 'Information', col: '#B78BE3' },
  votes: { name: 'Votes and people', col: '#5DC283' }, orders: { name: 'Orders', col: '#C9D2CB' }
};
const NEEDS = {
  light: { name: 'Light', poi: 'E' }, water: { name: 'Water', poi: 'W' }, health: { name: 'Health', poi: 'C' },
  school: { name: 'School', poi: 'S' }, work: { name: 'Work', poi: 'K' }, safe: { name: 'Safety', poi: 'G' }, voice: { name: 'Voice', poi: 'R' }
};
// How much each level (1 to 6) shapes each part of daily life. Every row adds up to 1. These weights are a game design choice, not a measurement.
const WEIGHTS = {
  light:  [.10, .30, .05, .35, 0, .20],
  water:  [.05, .25, .15, .30, 0, .25],
  health: [.10, .10, .25, .30, 0, .25],
  school: [.05, .10, .15, .35, .05, .30],
  work:   [.10, .30, .05, .25, .05, .25],
  safe:   [.10, .05, .15, .35, .15, .20],
  voice:  [.05, .10, .10, .25, .20, .30]
};
const LINKS = {
  light: { 1: 'Foreign partners finance and build the big plants.', 2: 'Lenders and power companies set the tariff and pay for repairs.', 3: 'Regional power pools trade electricity across borders.', 4: 'The utility answers to people appointed from the top.', 6: 'Residents pay the bills, log the cuts and report the faults.' },
  water: { 1: 'Foreign contractors build the treatment works.', 2: 'Banks lend for pipes and expect to be repaid.', 3: 'Development agencies fund the taps that budgets miss.', 4: 'Officials decide which district gets the next pipe.', 6: 'Neighbours guard the taps and find the leaks.' },
  health: { 1: 'Donor countries pay for some medicines, and can stop.', 2: 'Suppliers want to be paid before they deliver.', 3: 'Global health programmes supply vaccines and rules.', 4: 'The treasury decides when clinics are paid.', 6: 'Nurses, mothers and health workers keep the clinic open.' },
  school: { 1: 'Scholarships pull some students abroad.', 2: 'Debt payments compete with teacher pay.', 3: 'Agencies fund meals and books for a few years.', 4: 'The education budget is written at the top.', 5: 'Challengers can make schools an election question.', 6: 'Teachers and parents keep lessons going.' },
  work: { 1: 'Trade deals decide what crosses the port.', 2: 'Credit and licences decide who can trade.', 3: 'Regional rules open or close the border.', 4: 'Levies and permits come from officials.', 5: 'Street networks also collect fees.', 6: 'Traders and drivers make most of the jobs.' },
  safe: { 1: 'Partners train and equip security units.', 2: 'Companies pay for guards of their own.', 3: 'Neighbours and regional bodies mediate.', 4: 'The top decides who the police protect, and if they are paid.', 5: 'Rivals can calm a street or inflame it.', 6: 'Trust between neighbours stops trouble early.' },
  voice: { 1: 'Platforms abroad set the rules of debate.', 2: 'Advertisers and telecom firms can squeeze a newsroom.', 3: 'Regional courts can rule against a shutdown.', 4: 'Licences and signals can be cut by order.', 5: 'Challengers ask questions in public.', 6: 'Citizens film, call in, vote and check facts.' }
};

// What the people who give the missions wear. All of them are invented.
const WEAR = {
  k1: { model: 'f_dress', top: '#e9f1f0', legs: '#e9f1f0', hair: 'bun', wrapCol: '#2C7F86', shoe: '#f1efe9' }, k2: { model: 'f_wrap', top: '#1d4f91', pat: 1, c2: '#f0b429', c3: '#f4efe2', hair: 'wrap', wrapCol: '#1d4f91', wrapPat: 1, heavy: .9, old: .5 },
  k3: { model: 'm_shirt', top: '#e6dfd0', legs: '#2d2a28', hair: 'short', beard: .4, old: .5, heavy: .2 }, k4: { model: 'm_tee', top: '#c23b2e', legs: '#2e4a74', jeans: true, hair: 'fade' }, k5: { model: 'm_suit', top: '#7c1f2c', legs: '#7c1f2c', c3h: '#b98a1d', hair: 'none', beard: .8, old: .6 }, k6: { model: 'f_dress', top: '#0f6b54', pat: 3, c2: '#f3d34a', c3: '#f7f2e6', hair: 'braids', wrapCol: '#0f6b54' },
  l1: { model: 'f_trouser', top: '#e8ab2a', legs: '#2e4a74', jeans: true, hair: 'puff' }, l2: { model: 'm_print', top: '#e07b1a', pat: 2, c2: '#27306b', c3: '#f7f0df', legs: '#2d2a28', hair: 'cap', hatCol: '#15171a', beard: .6, heavy: .6 }, l3: { model: 'f_office', top: '#f1efe9', legs: '#1d2226', hair: 'braids' }, l4: { model: 'f_dress', top: '#e6eef2', legs: '#e6eef2', hair: 'short', wrapCol: '#e6eef2', old: .7, heavy: .7, shoe: '#f1efe9' },
  l5: { model: 'm_robe', top: '#e8e4d8', legs: '#e8e4d8', hair: 'kufi', hatCol: '#7a1f2d', beard: 1, hairCol: '#5d5852', old: 1 }, l6: { model: 'f_wrap', top: '#7a1f4d', pat: 4, c2: '#f08a24', c3: '#f6e9d2', hair: 'wrap', wrapCol: '#f08a24', old: .3 }, n1: { model: 'f_office', top: '#eef2f3', legs: '#33485e', hair: 'bun' }, n2: { model: 'm_shirt', top: '#8a2f3c', legs: '#2d2a28', hair: 'cap', hatCol: '#8a2f3c', beard: .3 },
  n3: { model: 'f_tee', top: '#2f9a62', legs: '#2e4a74', jeans: true, hair: 'afro' }, n4: { model: 'f_wrap', top: '#8c1d2f', pat: 5, c2: '#5fb0c9', c3: '#f5e6c8', hair: 'wrap', wrapCol: '#5fb0c9', heavy: .8, old: .6 }, n5: { model: 'm_suit', top: '#23304a', legs: '#23304a', c3h: '#7a4a8c', hair: 'short', hairCol: '#3f3b37', old: .7 }, n6: { model: 'm_shirt', top: '#9db7d1', pat: 7, c2: '#30486e', c3: '#eeeae0', legs: '#5a5146', hair: 'fade', beard: .5 },
  y1: { model: 'm_shirt', top: '#d9dde2', legs: '#6b5a48', hair: 'helmet', hatCol: '#f1efe9', beard: .3 }, y2: { model: 'm_work', top: '#e9e4d8', legs: '#2f6ea5', hair: 'helmet', hatCol: '#2f6ea5', beard: .5 }, y3: { model: 'm_robe', top: '#16325c', legs: '#16325c', pat: 6, c2: '#d9412b', c3: '#f3e9d6', hair: 'kufi', hatCol: '#d9412b', beard: 1, hairCol: '#5d5852', old: 1 }, y4: { model: 'f_office', top: '#b34a5a', legs: '#1f242e', hair: 'short', old: .5 },
  y5: { model: 'f_trouser', top: '#8fb3a9', legs: '#22314a', jeans: true, hair: 'braids' }, y6: { model: 'm_tee', top: '#e0672c', legs: '#2d2a28', hair: 'helmet', hatCol: '#e0672c', beard: .4 }
};
const ROLES = [
  { id: 'elec', name: 'Electrician', perk: 'Light', need: 'light', line: 'You know every feeder in the district. Your light and repair gains are stronger.', look: { model: 'm_work', skin: '#5b3a28', top: '#F3EDE0', legs: '#E8701A', hair: 'helmet', hatCol: '#F5C518', beard: .5, shoe: '#4a3020' } },
  { id: 'nurse', name: 'Nurse', perk: 'Health', need: 'health', line: 'Families trust you. Your health gains are stronger.', look: { model: 'f_dress', skin: '#6b4430', top: '#E9F1F0', legs: '#E9F1F0', hair: 'bun', shoe: '#f1efe9', wrapCol: '#2C7F86' } },
  { id: 'press', name: 'Reporter', perk: 'Voice', need: 'voice', line: 'You ask, you check, you publish. Your voice gains are stronger.', look: { model: 'm_print', skin: '#4e3022', top: '#8A2F3C', pat: 3, c2: '#F0B429', c3: '#F4EFE2', legs: '#33312f', hair: 'short', beard: .7, load: 'bag', loadCol: '#3a3128' } },
  { id: 'trader', name: 'Market trader', perk: 'Work', need: 'work', line: 'You know what everything costs. Your work gains are stronger.', look: { model: 'f_wrap', skin: '#543322', top: '#C2286A', pat: 2, c2: '#F5A21B', c3: '#FBF1DC', legs: '#C2286A', hair: 'wrap', wrapCol: '#C2286A', wrapPat: 2 } }
];

// Block codes. d towers, m mid-rise, r houses, t tin roofs, p park, L landmark (full block).
// C clinic, S school, K market, E substation, W water works, G city hall, J court, R radio, B bank, O company, P foreign partner, F faith house, U union hall.
const CITIES = {
  kin: {
    name: 'Kinshasa', country: 'DR Congo', area: 'Gombe', type: 'Fragmented or conflict-affected', side: 1, tempo: 126,
    tag: 'River city. The dams are huge and the streets are dark.',
    soil: '#a88a63', grass: '#6f8a45', dirty: .72, wear: 1, walls: ['#e4dac2', '#d3b588', '#c3cdca', '#dcc09a', '#b4c09f', '#ebe5d4', '#cfa684'], tin: ['#8e9599', '#8a5e43', '#77848c'], roofs: ['#8a4a33', '#6f7a80', '#7c5540', '#8d9396'],
    glass: .4, modern: .3, pitch: .45, tanks: .7, signage: .42, poles: .6, stalls: 90, avenue: .34, leaf: '#5e7f3a', waterCol: '#4a4a36', flag: ['#2f7fd0', '#e0c22a', '#c4322b'],
    trees: { palm: .35, round: .65, flat: 0 }, cars: { taxi: 6, bus: 4, car: 6, pickup: 2, suv: 2, moto: 5 }, taxi: '#E3B312', bus: ['#E3B312', '#3566b8', '#e2ddd2'],
    lv: [30, 28, 40, 26, 34, 42], base: { light: -12, water: -4 },
    greet: ['Mbote!', 'Mbote na yo!', 'Bonjour!'], zones: ['the western blocks', 'the centre of Gombe', 'the station side'],
    screens: [['Votre rue,|votre budget', 'Demandez les comptes de la commune'], ['Qui décide quand|ça coupe ?', 'Suivez la ligne, du fil au contrat'], ['Vérifiez avant|de partager', 'Une rumeur court plus vite que la pluie'], ['La réunion|est ouverte', 'Jeudi, 17 h, à la mairie']],
    signs: ['Pharmacie Lisungi', 'Salon Elikya', 'Alimentation', 'Mobile Money', 'Chez Maman Nzambe', 'Cyber Café', 'Quincaillerie', 'Boulangerie', 'Couture Pagne', 'Malewa du Coin', 'Dépôt Boissons', 'Photo Studio', 'Bureau de Change', 'Pièces Auto', 'Librairie', 'Coiffure Mode'],
    poi: { C: 'Gombe health centre', S: 'École Lumière', K: 'Marché Central', E: 'Gombe substation', W: 'Tap station', G: 'Hôtel de ville', J: 'Tribunal', R: 'Radio Mboka', B: 'Bank tower', O: 'Mining company office', P: 'Partner mission', F: 'Sainte-Anne church', U: 'Community hall', L: 'Place de la Gare' }
  },
  lag: {
    name: 'Lagos', country: 'Nigeria', area: 'Lagos Island', type: 'Competitive democracy', side: 1, tempo: 112,
    tag: 'Lagoon city. Everyone pays, and not everyone gets a receipt.',
    soil: '#9a907c', grass: '#5f8a4c', dirty: .5, wear: .9, walls: ['#e6dcc6', '#d6b06a', '#c6cfcf', '#cc8a62', '#ddd0b4', '#a2b6bc', '#d8c7a2', '#b9a98c'], tin: ['#7f523a', '#7c8a90', '#92674b'], roofs: ['#7a4a35', '#8a5b42', '#6f7a80', '#94694e', '#5f6d74'],
    glass: .35, modern: .4, pitch: .7, tanks: .75, signage: .6, poles: .75, stalls: 170, avenue: .1, leaf: '#4f7a34', waterCol: '#2f4a46', flag: ['#1f8a4c', '#f1ece0', '#1f8a4c'],
    trees: { palm: .6, round: .4, flat: 0 }, cars: { taxi: 1, bus: 9, car: 7, pickup: 2, suv: 2, moto: 2 }, taxi: '#E5AE0C', bus: ['#EDAE05'],
    lv: [36, 34, 42, 30, 38, 44], base: { light: -10, work: -3 },
    greet: ['How far!', 'Well done o!', 'Good day!'], zones: ['the Idumota side', 'Broad Street and Tinubu', 'the Onikan side'],
    screens: [['Your street,|your budget', 'Ask to see the ward accounts'], ['Who decides when|the light goes?', 'Follow the line, from wire to contract'], ['Check it before|you share it', 'Rumour travels faster than rain'], ['The meeting|is open', 'Thursday, 5 pm, City Hall']],
    signs: ['Mama Put Kitchen', 'POS / Mobile Money', 'Divine Barbing Salon', 'Alhaji Provisions', 'Phone Repairs', 'Aso Ebi Fashion', 'Pharmacy', 'Suya Spot', 'Vulcanizer', 'Cold Room', 'Business Centre', 'Generator Parts', 'Lace & Ankara', 'Electronics Plaza', 'Bookshop', 'Tailoring Institute'],
    poi: { C: 'Island health centre', S: 'Community school', K: 'Oluwole market', E: 'Feeder substation', W: 'Water station', G: 'Lagos City Hall', J: 'High court', R: 'Eko People Radio', B: 'Bank tower', O: 'Power company office', P: 'Partner consulate', F: 'Lagos Central Mosque', U: 'Drivers’ union hall', L: 'Tinubu Square' }
  },
  nai: {
    name: 'Nairobi', country: 'Kenya', area: 'City centre', type: 'Competitive democracy', side: -1, tempo: 118,
    tag: 'Highland city. The courts can say no, and the taps still run dry.',
    soil: '#a07a5a', grass: '#7a9150', dirty: .2, wear: .45, walls: ['#ddd6c8', '#bfb39c', '#aebbc0', '#c79f84', '#d2c8b0', '#97a9a6', '#cbbfae', '#e2dccd'], tin: ['#7f4b33', '#7b868c', '#8f5a3b'], roofs: ['#8a4a33', '#6f7a80', '#7c5540', '#93573d'],
    glass: .5, modern: .62, pitch: .3, tanks: .5, signage: .5, poles: 0, stalls: 60, avenue: .5, leaf: '#5f8038', waterCol: '#4a5a3e', flag: ['#17181a', '#b5302a', '#1f7a48'],
    trees: { palm: .14, round: .56, flat: .3 }, cars: { taxi: 2, bus: 8, car: 8, pickup: 2, suv: 3, moto: 4 }, taxi: '#dedbd0', bus: ['#6b2aa8', '#c22635', '#198474', '#d85f33', '#2b539a'],
    lv: [38, 34, 44, 36, 42, 46], base: { water: -14, safe: -2 },
    greet: ['Sasa!', 'Habari!', 'Niaje!'], zones: ['the Uhuru Highway side', 'the centre', 'the River Road side'],
    screens: [['Your ward,|your budget', 'Ask to see the county accounts'], ['Who decides when|the light goes?', 'Follow the line, from wire to contract'], ['Check it before|you share it', 'Rumour travels faster than rain'], ['The meeting|is open', 'Thursday, 5 pm, City Hall']],
    signs: ['Mama Mboga Fresh', 'Mobile Money Agent', 'Kinyozi Executive', 'Duka la Jirani', 'Chapo Ndengu Hotel', 'Cyber & Printing', 'Chemist', 'Nyama Choma', 'Boda Spares', 'Mitumba Corner', 'Salon Neema', 'Hardware', 'Electronics Arcade', 'Bookshop', 'Coffee House', 'Tailoring'],
    poi: { C: 'City health centre', S: 'City primary school', K: 'City Market', E: 'Substation', W: 'Water kiosk', G: 'City Hall', J: 'Supreme Court', R: 'Mtaa FM', B: 'Bank tower', O: 'Infrastructure company', P: 'Partner embassy', F: 'Holy Family Basilica', U: 'Social hall', L: 'KICC tower' }
  },
  yao: {
    name: 'Yaoundé', country: 'Cameroon', area: 'Centre ville', type: 'Long-ruling personal regime', side: 1, tempo: 138,
    tag: 'Hill city. The water is made, and then the pipes lose it.',
    soil: '#a4643c', grass: '#4f7f3c', dirty: .62, wear: .8, walls: ['#e6dac3', '#d2b684', '#d8c4b4', '#bcc6b3', '#ca9a70', '#ebe5d6', '#d9d0bd'], tin: ['#85492f', '#87939a', '#955a37'], roofs: ['#8a4a33', '#7c8a90', '#93573d', '#a0a5a4', '#6f4a3a'],
    glass: .35, modern: .4, pitch: .55, tanks: .45, signage: .45, poles: .5, stalls: 80, avenue: .2, leaf: '#4a7a30', waterCol: '#4a4a30', flag: ['#1f7a48', '#c4322b', '#e0c22a'],
    trees: { palm: .3, round: .7, flat: 0 }, cars: { taxi: 11, bus: 2, car: 5, pickup: 2, suv: 2, moto: 5 }, taxi: '#E3B312', bus: ['#e2ddd2', '#3b7d4f'],
    lv: [30, 32, 38, 26, 30, 42], base: { water: -14, light: -4, voice: -3 },
    greet: ['Mbolo!', 'Bonjour!', 'On est ensemble!'], zones: ['the lake side', 'the ministries', 'the Mfoundi side'],
    screens: [['Votre quartier,|votre budget', 'Demandez les comptes de la mairie'], ['Qui décide quand|ça coupe ?', 'Suivez la ligne, du fil au contrat'], ['Vérifiez avant|de partager', 'Une rumeur court plus vite que la pluie'], ['La réunion|est ouverte', 'Jeudi, 17 h, à la mairie']],
    signs: ['Pharmacie du Lac', 'Call Box', 'Tourne-dos Chez Tantine', 'Mobile Money', 'Coiffure Moderne', 'Quincaillerie', 'Boulangerie', 'Poisson Braisé', 'Pressing', 'Librairie', 'Cave du Quartier', 'Atelier Couture', 'Photocopie', 'Pièces Détachées', 'Prêt-à-porter', 'Snack Bar'],
    poi: { C: 'District health centre', S: 'Lycée du quartier', K: 'Marché Central', E: 'Transformer station', W: 'Water point', G: 'Town hall', J: 'Palais de justice', R: 'Radio Sept Collines', B: 'Bank tower', O: 'Timber company office', P: 'Partner mission', F: 'Cathédrale Notre-Dame', U: 'Maison du quartier', L: 'Poste Centrale' }
  }
};

// Steps: go (reach a place), talk (hear someone out), get (collect things nearby), run (deliver against the clock), bus (pick up groups by vehicle), fix (repair by timing).
// Effects: l = change to a level, n = change to a part of daily life, fade = daily-life gain wears off, need = trust required, push = pushback added.
const MISSIONS = {
  kin: [
    { id: 'k1', lv: 2, need: 'light', at: 'C', who: 'Mireille', job: 'head nurse', title: 'Nine days dark',
      say: ['The power is out again and the vaccine fridge is getting warm.', 'The parish has solar panels. Take the cold boxes there first. Then find out why we are always the first to go dark.'],
      trace: [[6, 'Children miss their vaccines'], [4, 'The utility cuts this feeder first'], [2, 'Repairs at the dam wait for money'], [1, 'The big turbines were built with foreign loans']],
      steps: [{ run: 'F', t: 'Drive the cold boxes to the parish church', cargo: 'Vaccines' }, { go: 'E', t: 'Go to the substation' }, { fix: 'E', t: 'Rebalance the feeder with the crew' }, { get: 3, near: 'E', what: 'cut logs', t: 'Collect the cut logs from the crew' }],
      q: 'You have the logs. The clinic is always cut first. What do you push for?',
      opts: [
        { t: 'A public schedule of cuts, checked by residents', d: 'The utility publishes who is cut and when. Residents and the clinic check it each week.', need: 26, l: { 4: 9, 6: 9, 2: 5 }, n: { light: 14, health: 8 }, push: 1, f: ['6>4 information', '4>6 orders'], out: 'The first schedule is posted at city hall. The clinic is off the first-cut list, and the utility now has to explain every change.' },
        { t: 'A private line for the clinic only', d: 'Fast. The clinic gets light and the street stays dark.', l: { 2: 2 }, n: { health: 12 }, fade: 1, f: ['2>6 money'], out: 'The fridge hums. Across the road, a mother asks why the light stops at the wall.' },
        { t: 'A quick emergency power contract', d: 'More megawatts soon. The price and the terms stay private.', l: { 2: -4, 4: -3 }, n: { light: 16 }, fade: 1, f: ['2>4 money'], out: 'The lights return for now. Nobody outside the ministry has seen the bill.' }],
      real: 'In late November 2026 the utility SNEL announced nine days of deeper cuts in Kinshasa while damaged intake grilles at the Inga II dam were repaired. Phone charging in one commune tripled from 500 to 1,500 francs.', src: [['Rio Times, 27 Nov 2026', 'https://www.riotimesonline.com/kinshasa-power-cuts-nine-days-inga-ii-2026/'], ['Radio Okapi via AllAfrica, 30 Nov 2026', 'https://fr.allafrica.com/stories/202611300389.html']] },
    { id: 'k2', lv: 6, need: 'safe', at: 'K', who: 'Maman Béa', job: 'market association', title: 'The women’s memorandum',
      say: ['When the lamps die, the walk home from the market is not safe.', 'One complaint is noise. Three hundred names is a file. Help me collect them and we will hand it in properly, with a stamp.'],
      trace: [[6, 'Women close their stalls at sunset'], [4, 'The commune says it has no complaint on file'], [2, 'The utility counts the street as low priority']],
      steps: [{ get: 5, near: 'K', what: 'pages of names', t: 'Collect signatures around the market' }, { go: 'G', t: 'Take the memorandum to the Hôtel de ville' }, { talk: 'G', who: 'The city hall secretary', say: ['A stamped memorandum? Then I must pass it on, and I must answer it.', 'Who should follow up with you?'], t: 'Hand in the memorandum' }],
      q: 'Who should follow up?',
      opts: [
        { t: 'A standing committee chosen by the traders', d: 'Slow to set up. It will still exist next year.', need: 24, l: { 6: 14, 4: 4 }, n: { safe: 14, voice: 6 }, f: ['6>4 votes', '4>6 information'], out: 'The committee meets every first Monday. The secretary now knows their names, and they know the secretary’s.' },
        { t: 'One well-connected trader', d: 'Someone who can phone the right office.', l: { 6: 2, 4: 1 }, n: { safe: 10 }, fade: 1, f: ['6>4 votes'], out: 'Three lamps are fixed near one trader’s stall. The rest of the row waits.' },
        { t: 'Nobody. The stamp is enough', d: 'You have a receipt. Go home.', l: { 6: 1 }, n: { voice: 3 }, f: ['6>4 information'], out: 'The file goes on a shelf. It is a real file, and it is still on a shelf.' }],
      real: 'On 22 January 2026 a women’s group filed a memorandum at the Kintambo commune hall asking officials to press SNEL for stable power, because the cuts made the area less safe. The article reports no reply from SNEL yet.', src: [['AllAfrica, 23 Jan 2026', 'https://fr.allafrica.com/stories/202601230434.html']] },
    { id: 'k3', lv: 1, need: 'school', at: 'S', who: 'Teacher Kabasele', job: 'school teacher', title: 'Where the royalty goes',
      say: ['Our roof was promised from the mining money. The contract is public, they say. I have never met anyone who read it.', 'The pages are scattered around town. Bring them to the radio. Expect to be followed.'],
      trace: [[6, 'Rain falls on forty desks'], [4, 'The royalty is booked outside the budget'], [2, 'The company pays, but to one office'], [1, 'Its home government calls the deal a success']],
      steps: [{ go: 'O', t: 'Go to the mining company office' }, { get: 4, near: 'O', what: 'contract pages', t: 'Find the published contract pages' }, { run: 'R', t: 'Get the contract to Radio Mboka', cargo: 'Contract', tail: 1 }],
      q: 'The contract is on the table at the radio. What do you ask for on air?',
      opts: [
        { t: 'Publish every payment, by school and by date', d: 'The company, its home country and the treasury must all show the same number.', need: 32, l: { 1: 12, 2: 9, 4: 7, 6: 3 }, n: { school: 13 }, push: 2, f: ['1>2 orders', '2>4 money', '4>6 information'], out: 'Two of the three numbers match. The third office promises to correct its books. The roof goes on before the rains.' },
        { t: 'A new roof, paid by the company', d: 'A photo, a ribbon, a dry classroom.', l: { 2: 3 }, n: { school: 14 }, fade: 1, f: ['2>6 money'], out: 'The roof is good. The next school over writes to the company too, because now that is who you ask.' },
        { t: 'Switch to a different foreign partner', d: 'New flag, new promise.', l: { 1: -3, 4: -2 }, n: { school: 5 }, fade: 1, f: ['1>4 approval'], out: 'The new partner’s contract is shorter. It also has no page about schools.' }],
      real: 'By 1989 one state mining company, Gécamines, supplied about 85% of Zaire’s export earnings and 42% of public revenue. A state funded by one company needs little from its citizens, which leaves them little leverage.', src: [['Wikipedia: Gécamines', 'https://en.wikipedia.org/wiki/G%C3%A9camines']] },
    { id: 'k4', lv: 5, need: 'voice', at: 'U', who: 'Junior', job: 'student organiser', title: 'Two rallies, one street',
      say: ['Two youth leagues booked the same street on the same day. Everyone is waiting for a fight.', 'Bring both sides here, by the same bus. It is hard to shout at someone you just shared a seat with.'],
      trace: [[6, 'Shops shut before every rally'], [5, 'Leaders gain when their youth clash'], [4, 'A divided street is easy to govern']],
      steps: [{ bus: 4, to: 'U', what: 'youth groups', t: 'Pick up the four youth groups by vehicle' }, { talk: 'U', who: 'Both leagues', say: ['We do not agree on who should lead.', 'We do agree that the clinic is dark and the school leaks.'], t: 'Hear both leagues out' }],
      q: 'They agree on two problems. What do they do on the day?',
      opts: [
        { t: 'One public hall, one list of demands, both flags', d: 'They keep their parties. They share the list.', need: 28, l: { 5: 15, 6: 5 }, n: { voice: 12, safe: 6 }, f: ['5>4 votes', '6>5 votes'], out: 'The hall is full and calm. Both leaders read the same page aloud. That has not happened here before.' },
        { t: 'Separate days, separate streets', d: 'No fight, no shared list.', l: { 5: 3 }, n: { safe: 9 }, fade: 1, f: ['5>6 information'], out: 'Two quiet days. Two half-empty streets.' },
        { t: 'One league stands down for a post', d: 'An adviser’s job for their leader, and the problem disappears.', l: { 5: -6, 4: -2 }, n: { safe: 7 }, fade: 1, f: ['4>5 money'], out: 'The leader has an office now. Their members have questions.' }],
      real: 'Zaire’s National Sovereign Conference of 1991 and 1992 brought churches, civil society and parties into one hall. In August 1992 it chose a prime minister, the first in 27 years not picked by the president. The gain was later reversed.', src: [['Human Rights Watch, World Report 1993', 'https://www.hrw.org/reports/1993/WR93/Afw-11.htm']] },
    { id: 'k5', lv: 4, need: 'work', at: 'J', who: 'Clerk Ilunga', job: 'court clerk', title: 'Three months unpaid',
      say: ['The officers at the roundabout have not been paid for three months. So they collect it from taxi drivers.', 'Get the pay slips. Everyone is angry at the officer. Nobody is asking where the salary stopped.'],
      trace: [[6, 'A taxi driver pays at every roundabout'], [4, 'The officer’s salary stops on the way down'], [2, 'The pay is counted in cash, by hand']],
      steps: [{ get: 4, near: 'G', what: 'pay slips', t: 'Collect pay slips from officers near city hall' }, { go: 'B', t: 'Compare them at the bank tower' }, { run: 'J', t: 'Take the pay file back to the tribunal', cargo: 'Pay file', tail: 1 }],
      q: 'The money leaves the treasury and does not arrive. What do you put to the tribunal?',
      opts: [
        { t: 'Pay every officer directly, by phone, on a public date', d: 'No envelopes. Some commanders will object.', need: 34, l: { 4: 15, 2: 4 }, n: { work: 10, safe: 9 }, push: 2, f: ['4>6 money', '6>4 money'], out: 'The first direct pay arrives on a Friday. On Saturday two roadblocks are simply gone.' },
        { t: 'Arrest the officers at the roundabout', d: 'Visible, popular, quick.', l: { 4: 1 }, n: { work: 8 }, fade: 1, f: ['4>6 force'], out: 'New officers take the post. They have not been paid either.' },
        { t: 'A fixed roadside fee, so at least it is predictable', d: 'Drivers can plan for it.', l: { 4: -4, 6: -2 }, n: { work: 6 }, fade: 1, f: ['6>4 money'], out: 'The bribe has a price list now.' }],
      real: 'Under Mobutu, soldiers and officials on tiny salaries collected their pay from the population through roadblocks and bribes, while the presidential guard was one of the few units paid regularly.', src: [['Library of Congress via GlobalSecurity', 'https://www.globalsecurity.org/military/world/congo/history-6-4.htm']] },
    { id: 'k6', lv: 3, need: 'water', at: 'W', who: 'Solange', job: 'water committee', title: 'Seats at the table',
      say: ['A regional water conference starts tomorrow. Forty delegates from this city, and none of them carries water.', 'Drive our people there. If the seats are taken, we will stand by the door.'],
      trace: [[6, 'Girls queue for water before school'], [4, 'The delegate list is written at the top'], [3, 'The regional body asks for delegates, not for who they are']],
      steps: [{ bus: 3, to: 'P', what: 'water committees', t: 'Pick up three water committees by vehicle' }, { talk: 'P', who: 'The conference organiser', say: ['There is no rule against adding seats.', 'There was just nobody asking.'], t: 'Speak to the organiser' }],
      q: 'The organiser can change one thing before the doors open. What is it?',
      opts: [
        { t: 'A rule: a third of all seats for water users', d: 'It applies to this meeting and every one after.', need: 28, l: { 3: 15, 6: 5, 4: 3 }, n: { water: 14 }, push: 1, f: ['6>3 votes', '3>4 orders'], out: 'The rule is one line long. The next conference copies it without being asked.' },
        { t: 'One speech at the opening', d: 'Five minutes, a big room, good cameras.', l: { 3: 3 }, n: { voice: 6, water: 3 }, fade: 1, f: ['6>3 information'], out: 'People stand to applaud. The working groups begin without her.' },
        { t: 'Ask for a borehole instead', d: 'Water this year for one street.', l: { 3: 2 }, n: { water: 12 }, fade: 1, f: ['3>6 money'], out: 'The pump works well until the first spare part is needed.' }],
      real: 'At the Sun City peace talks in 2002, about 40 Congolese women formed a human chain at the exits until delegates agreed. A gender quota they pressed for was later written into the constitution.', src: [['Council on Foreign Relations', 'https://www.cfr.org/womens-participation-in-peace-processes/democratic-republic-congo']] }
  ],
  lag: [
    { id: 'l1', lv: 2, need: 'light', at: 'R', who: 'Bukky', job: 'radio producer', title: 'Top-band bill, bottom-band light',
      say: ['The bill says twenty hours a day. My callers say six.', 'Collect their supply diaries, then help the crew at the feeder. If we complain without hours and dates, the company will say we imagined it.'],
      trace: [[6, 'A tailor buys fuel to finish an order'], [2, 'The company bills for hours it did not supply'], [4, 'The regulator has no record of the gap']],
      steps: [{ get: 5, near: 'K', what: 'supply diaries', t: 'Collect supply diaries around the market' }, { fix: 'E', t: 'Help the crew steady the feeder' }, { run: 'O', t: 'Take the diaries to the power company', cargo: 'Diaries' }],
      q: 'The company cannot dispute the diaries. What do you ask for?',
      opts: [
        { t: 'Meters for all, and hours published by feeder', d: 'If the hours fall short, the price falls with them.', need: 28, l: { 2: 13, 4: 4, 6: 4 }, n: { light: 15, work: 4 }, push: 1, f: ['2>6 information', '6>2 money'], out: 'The hours go up on a public page. The next bill has a refund on it, and a phone number that answers.' },
        { t: 'Refund the people who complained', d: 'Good news for five callers.', l: { 2: 2 }, n: { light: 5, work: 5 }, fade: 1, f: ['2>6 money'], out: 'Five refunds. The sixth caller is told the matter is closed.' },
        { t: 'Everyone stops paying', d: 'Anger, felt at head office.', l: { 2: -6 }, n: { voice: 5, light: -4 }, fade: 1, f: ['6>2 votes'], out: 'The company cuts the feeder for debt. The shops with big generators stay open.' }],
      real: 'In February 2026 the residents’ association of Jalupon Close in Surulere asked the regulator to check its Band A billing and publish supply data by feeder. A May 2026 report put Lagos demand near 12,000 MW and grid supply below 1,000 MW.', src: [['Vanguard, 24 Feb 2026', 'https://www.vanguardngr.com/2026/02/pay-band-a-tariff-get-band-d-darkness-how-jalupon-is-case-study-of-nigerias-electricity-tariff-injustice/'], ['ThisDay, 9 May 2026', 'https://www.thisdaylive.com/2026/05/09/lagos-moves-to-criminalise-estimated-billing-amid-11000mw-power-supply-deficit/']] },
    { id: 'l2', lv: 6, need: 'work', at: 'U', who: 'Driver Sunday', job: 'bus driver', title: 'A ticket at every junction',
      say: ['I pay at the park, at the bridge, at the bus stop. By noon I am working for the tickets.', 'Drive one shift with me. Pick up my regulars and keep every ticket they give us.'],
      trace: [[6, 'The fare goes up again'], [5, 'Street collectors take a cut at each stop'], [4, 'Officials look away, and some share'], [2, 'No bank ever sees the money']],
      steps: [{ bus: 5, to: 'K', what: 'passengers', t: 'Drive the route and pick up five groups' }, { get: 4, near: 'K', what: 'levy tickets', t: 'Collect the levy tickets from other drivers' }, { go: 'U', t: 'Bring the tickets back to the union hall' }],
      q: 'The table is covered in tickets. What does the union vote on?',
      opts: [
        { t: 'One published daily levy, with accounts read aloud', d: 'Members see what comes in and what it pays for.', need: 30, l: { 6: 13, 5: 6, 4: 3 }, n: { work: 15 }, push: 2, f: ['6>4 money', '4>6 information'], out: 'The first reading takes two hours. A driver asks what "logistics" means. The answer takes another hour.' },
        { t: 'A strike until all levies stop', d: 'The city will feel it by nine in the morning.', l: { 6: 5 }, n: { work: 6, voice: 5 }, fade: 1, push: 1, f: ['6>4 votes'], out: 'The city stops for a day. The levies stop for a week.' },
        { t: 'A protected route for this branch only', d: 'Your friends pay less.', l: { 6: -4, 5: -3 }, n: { work: 9 }, fade: 1, f: ['5>6 force'], out: 'Your branch is happy. The branch next door starts printing its own tickets.' }],
      real: 'In 2021 investigative reporters at ICIR estimated that street and park levies on Lagos transport add up to about 123 billion naira a year. It is an estimate built from vehicle counts, not an audited figure.', src: [['Nairametrics, 22 Jul 2021', 'https://nairametrics.com/2021/07/22/lagos-agberos-generate-more-annual-revenue-than-35-nigerian-states']] },
    { id: 'l3', lv: 3, need: 'voice', at: 'J', who: 'Barrister Ada', job: 'lawyer', title: 'The court across the border',
      say: ['They blocked the app my clients sell on. The order names no law.', 'If a court at home is slow, a regional court can hear us. I need proof from people who lost work, and it must arrive today.'],
      trace: [[6, 'A baker loses her orders overnight'], [4, 'One order switches a platform off'], [1, 'The platform itself is run from abroad'], [3, 'A regional court can rule on it']],
      steps: [{ get: 5, near: 'R', what: 'witness statements', t: 'Collect statements around the radio station' }, { run: 'J', t: 'File the statements before the court closes', cargo: 'Statements', tail: 1 }],
      q: 'The file is in. What does the case ask for?',
      opts: [
        { t: 'A ruling that binds the next government too', d: 'It takes longer and helps people who have not been blocked yet.', need: 30, l: { 3: 14, 4: 5, 1: 4 }, n: { voice: 15 }, push: 1, f: ['6>3 information', '3>4 orders'], out: 'The judges call the block unlawful. The ruling is short, and it will be quoted for years.' },
        { t: 'Compensation for your clients', d: 'They can pay rent this month.', l: { 3: 2 }, n: { work: 7, voice: 3 }, fade: 1, f: ['4>6 money'], out: 'Twelve people are paid. The order itself stays on the books.' },
        { t: 'Withdraw if the app comes back', d: 'A quiet phone call, a quick return.', l: { 3: -3, 4: -2 }, n: { voice: 8 }, fade: 1, f: ['4>6 approval'], out: 'The app is back by evening. So is the switch that turned it off.' }],
      real: 'In July 2022 the ECOWAS Court ruled that Nigeria’s seven-month suspension of Twitter was unlawful and told the government not to repeat it. The case was brought by Nigerian groups and journalists.', src: [['Media Defence', 'https://www.mediadefence.org/news/ecowas-nigeria-twitter-blocking/'], ['Guardian Nigeria', 'https://guardian.ng/news/ecowas-court-declares-nigeria-twitter-ban-unlawful-warns-against-repeat/']] },
    { id: 'l4', lv: 4, need: 'health', at: 'C', who: 'Matron Yetunde', job: 'midwife', title: 'The clinic on the list',
      say: ['On paper this clinic was upgraded last year. Look at the ceiling. Look at the bulb.', 'The solar kit was signed for. Find it, and find the signature.'],
      trace: [[6, 'A baby is delivered by torchlight'], [4, 'An office signs for work that was not done'], [2, 'The lender’s report shows a green tick']],
      steps: [{ go: 'G', t: 'Ask at City Hall for the delivery list' }, { get: 3, near: 'P', what: 'delivery notes', t: 'Trace the delivery notes near the consulate' }, { run: 'C', t: 'Drive the solar kit to the clinic', cargo: 'Solar kit' }, { fix: 'C', t: 'Wire the panels with the technician' }],
      q: 'The clinic has light. One hundred other clinics are on the same list. What now?',
      opts: [
        { t: 'Put the list on every clinic’s wall', d: 'Patients can tick what arrived. So can the auditor.', need: 28, l: { 4: 14, 6: 5, 2: 4 }, n: { health: 15 }, push: 1, f: ['4>6 information', '6>4 information'], out: 'Within a month, eleven clinics report a missing kit. Nine kits turn up.' },
        { t: 'Thank the official and say nothing', d: 'Keep the relationship warm.', l: { 4: -2 }, n: { health: 10 }, fade: 1, f: ['6>4 approval'], out: 'Your clinic is bright. The list still says one hundred.' },
        { t: 'Hand the clinic to a private operator', d: 'New paint, new prices.', l: { 2: 3, 6: -4 }, n: { health: 8 }, fade: 1, f: ['2>6 money'], out: 'The waiting room is quiet now. Some people stopped coming.' }],
      real: 'In November 2026 Nigeria’s primary health care agency said a 650 million dollar World Bank-backed project had upgraded more than 2,500 health centres in 30 states and the capital territory. That is the government’s own count.', src: [['AllAfrica, 17 Nov 2026', 'https://allafrica.com/stories/202611170157.html']] },
    { id: 'l5', lv: 1, need: 'water', at: 'W', who: 'Elder Hunsu', job: 'waterfront community', title: 'The view from the lagoon',
      say: ['A foreign investor wants our shoreline for a private port. The drawing has yachts on it. It does not have us.', 'Get the drawings before the signing. We only want to be asked.'],
      trace: [[6, 'Fishing families may lose the shore'], [4, 'The land office can sign alone'], [2, 'The loan is ready'], [1, 'A partner government backs the deal']],
      steps: [{ go: 'P', t: 'Go to the partner consulate' }, { get: 4, near: 'P', what: 'site drawings', t: 'Find the public site drawings' }, { run: 'W', t: 'Bring the drawings to the water station', cargo: 'Drawings', tail: 1 }],
      q: 'The investor agrees to one condition. Which one?',
      opts: [
        { t: 'No signature without a community vote and a water plan', d: 'Written into the financing, so the next partner inherits it.', need: 32, l: { 1: 14, 2: 5, 6: 4 }, n: { water: 14 }, push: 1, f: ['6>4 votes', '1>2 orders'], out: 'The vote is close. The port gets smaller, and a treatment plant appears on the drawing.' },
        { t: 'Cash for every household that leaves', d: 'Money now. The shore is gone.', l: { 1: -2, 6: -4 }, n: { work: 8 }, fade: 1, f: ['2>6 money'], out: 'Rents rise the same month. The cash lasts until the rains.' },
        { t: 'Stop the port completely', d: 'The shore stays as it is, pipes included.', l: { 1: 3, 6: 4 }, n: { voice: 5, water: 2 }, f: ['6>1 votes'], out: 'The shore is quiet and still theirs. The water is still brown.' }],
      real: null, src: [] },
    { id: 'l6', lv: 5, need: 'school', at: 'S', who: 'Teacher Ngozi', job: 'head teacher', title: 'Ask the candidates',
      say: ['Three candidates want this ward. All three have shaken my hand. None has said how many teachers we will get.', 'Bring them to one stage. I have a very good microphone.'],
      trace: [[6, 'Ninety pupils share one teacher'], [5, 'Candidates campaign on songs and rice'], [4, 'The school budget is never debated']],
      steps: [{ bus: 3, to: 'F', what: 'candidates', t: 'Pick up the three candidates by vehicle' }, { talk: 'F', who: 'The candidates', say: ['We will answer three questions each.', 'Please, no singing.'], t: 'Open the ward debate' }],
      q: 'The debate has one rule you can set. What is it?',
      opts: [
        { t: 'Every promise gets a number and a date, posted at the school', d: 'Whoever wins, the list stays on the wall.', need: 28, l: { 5: 14, 4: 4, 6: 4 }, n: { school: 14, voice: 5 }, f: ['5>6 information', '6>5 votes'], out: 'The winner’s list has six lines. A pupil checks them every Friday, in red ink.' },
        { t: 'The best speech wins a school visit', d: 'Fun, loud and well attended.', l: { 5: 2 }, n: { voice: 6 }, fade: 1, f: ['5>6 information'], out: 'A wonderful evening. The register still says ninety.' },
        { t: 'Endorse the one who pays for desks today', d: 'Forty desks by Monday.', l: { 5: -5 }, n: { school: 10 }, fade: 1, f: ['5>6 money'], out: 'The desks have a face printed on them.' }],
      real: null, src: [] }
  ],
  nai: [
    { id: 'n1', lv: 4, need: 'health', at: 'C', who: 'Clinician Achieng', job: 'county health centre', title: 'The budget that lapsed',
      say: ['The assembly and the governor could not agree, so the county budget lapsed. We can pay salaries. We cannot order medicine.', 'Read what was actually blocked. Then bring me something I can put on a shelf.'],
      trace: [[6, 'The pharmacy window is shut'], [4, 'Two offices will not sign the same page'], [2, 'Suppliers wait for payment before delivering']],
      steps: [{ go: 'G', t: 'Go to City Hall' }, { get: 4, near: 'G', what: 'budget pages', t: 'Collect the budget pages from the public gallery' }, { run: 'C', t: 'Drive the emergency medicine to the clinic', cargo: 'Medicine' }],
      q: 'Both offices agree to sit down if you set the agenda. What is first?',
      opts: [
        { t: 'A rule that clinics are paid even when politics stalls', d: 'Health money moves on a fixed date, budget or no budget.', need: 30, l: { 4: 14, 6: 4, 2: 4 }, n: { health: 15 }, push: 1, f: ['4>6 money', '6>4 information'], out: 'It is one clause. The next stand-off comes, and the pharmacy window stays open.' },
        { t: 'An emergency grant for this clinic', d: 'Shelves full by Friday.', l: { 4: 1 }, n: { health: 13 }, fade: 1, f: ['4>6 money'], out: 'Full shelves until the grant ends.' },
        { t: 'A deal: each side gets one project', d: 'Peace at City Hall. A road and a statue.', l: { 4: -4 }, n: { work: 5 }, fade: 1, f: ['4>4 money'], out: 'The budget passes. The clinic is on page ninety.' }],
      real: 'Nairobi County missed the deadline for its 2026/27 budget. Spending was capped at half of the previous year’s allocation, new projects stopped and payments risked delay, while salaries and essential services continued.', src: [['Eastleigh Voice, 2026', 'https://eastleighvoice.co.ke/headlines/374541/nairobi-budget-lapse-leaves-county-on-restricted-spending-as-governor-sakaja-mcas-clash']] },
    { id: 'n2', lv: 1, need: 'work', at: 'K', who: 'Njoroge', job: 'matatu conductor', title: 'The road above',
      say: ['The new road goes over our heads. If you pay the toll you fly. We sit underneath and burn fuel.', 'Drive my crew’s route, then let us ask who signed for twenty-seven years.'],
      trace: [[6, 'Commuters lose two hours a day'], [2, 'Tolls pay the road company first'], [4, 'The contract was signed at the top'], [1, 'A foreign state firm built it and runs it']],
      steps: [{ bus: 4, to: 'O', what: 'commuters', t: 'Drive the lower road and pick up commuters' }, { get: 3, near: 'O', what: 'toll records', t: 'Collect the toll records' }, { go: 'G', t: 'Take the records to City Hall' }],
      q: 'The company wants a second road. What should the city ask for this time?',
      opts: [
        { t: 'A bus lane, open terms, and a vote in the assembly', d: 'The partner can still build. The public can read the deal.', need: 30, l: { 1: 14, 4: 5, 2: 4 }, n: { work: 14 }, push: 1, f: ['1>4 money', '4>6 information', '6>4 votes'], out: 'The buses move first. The contract is dull, long, and on the assembly website.' },
        { t: 'A lower toll for one year', d: 'Cheap for now.', l: { 1: 1 }, n: { work: 8 }, fade: 1, f: ['2>6 money'], out: 'Traffic moves well until the year ends.' },
        { t: 'Find a different foreign builder', d: 'Compete on speed.', l: { 1: -3 }, n: { work: 5 }, fade: 1, f: ['1>4 approval'], out: 'The new builder is fast. The contract is just as private.' }],
      real: 'A subsidiary of the China Road and Bridge Corporation holds the right to collect tolls on the Nairobi Expressway for 27 years. The road opened to traffic in 2022.', src: [['Business Daily', 'https://www.businessdailyafrica.com/bd/economy/private-firm-to-pick-toll-fees-on-nairobi-expressway-for-27-years-6383768'], ['South China Morning Post', 'https://scmp.com/news/china/diplomacy/article/3187354/china-backed-nairobi-expressway-opens-kenya-paving-way-more']] },
    { id: 'n3', lv: 6, need: 'voice', at: 'U', who: 'Wanjiru', job: 'student', title: 'Read the bill',
      say: ['A new tax bill comes to the assembly this week. It is 120 pages. My friends are sharing one screenshot of page 4.', 'Let us explain the whole thing, in three languages, and send in comments with names on them.'],
      trace: [[6, 'Bread and data may cost more'], [4, 'The bill is written in a closed room'], [2, 'Debt payments are due'], [1, 'Lenders abroad want a smaller deficit']],
      steps: [{ get: 5, near: 'U', what: 'marked-up pages', t: 'Collect the marked-up pages from volunteers' }, { go: 'R', t: 'Explain the bill live on Mtaa FM' }, { run: 'G', t: 'Deliver the public comments before the deadline', cargo: 'Comments' }],
      q: 'Thousands of comments arrive. The assembly offers you one thing.',
      opts: [
        { t: 'Every bill gets a plain-language page and a hearing', d: 'Boring, permanent, powerful.', need: 28, l: { 6: 14, 4: 5 }, n: { voice: 14, school: 4 }, push: 1, f: ['6>4 votes', '4>6 information'], out: 'The next bill arrives with a two-page summary. Someone finds a mistake on page one, in time.' },
        { t: 'Drop this one tax', d: 'A win you can celebrate tonight.', l: { 6: 4 }, n: { work: 8, voice: 3 }, fade: 1, f: ['6>4 votes'], out: 'The tax is gone. A cousin of it appears in the next bill.' },
        { t: 'A youth adviser post for you', d: 'A desk near the people who decide.', l: { 6: -4 }, n: { voice: 4 }, fade: 1, f: ['4>6 approval'], out: 'The chair is comfortable. The meetings happen in another room.' }],
      real: 'On 26 June 2024 Kenya’s president said the Finance Bill would be withdrawn after youth-led protests. People were killed in those protests. In this game you use hearings, radio and written comments.', src: [['NPR, 26 Jun 2024', 'https://www.npr.org/2024/06/26/nx-s1-5020297/kenya-president-withdraws-tax-bill-deadly-protests'], ['Al Jazeera, 26 Jun 2024', 'https://www.aljazeera.com/amp/news/2024/6/26/activists-call-for-new-protests-in-kenya-following-deadly-police-crackdown']] },
    { id: 'n4', lv: 2, need: 'water', at: 'W', who: 'Mama Atieno', job: 'water kiosk owner', title: 'Half-full dam',
      say: ['The dam is under half. We get water two days a week. But the tankers never seem to run dry.', 'Count the tankers. Then help me fix this valve before Thursday.'],
      trace: [[6, 'A bucket costs more than a piped week'], [2, 'Private tankers profit from every dry day'], [4, 'Rationing follows influence, not the map']],
      steps: [{ get: 5, near: 'W', what: 'tanker plates', t: 'Note the tanker plates around the kiosk' }, { fix: 'W', t: 'Repair the kiosk valve' }, { run: 'R', t: 'Bring the tanker count to Mtaa FM', cargo: 'Tanker count', tail: 1 }],
      q: 'The count is on air. What should the water company do first?',
      opts: [
        { t: 'Publish the ration map and license every tanker', d: 'Same days for rich and poor streets, fixed tanker prices.', need: 32, l: { 2: 14, 4: 5, 6: 3 }, n: { water: 16 }, push: 2, f: ['2>6 information', '4>2 orders'], out: 'The map has some surprises on it. The surprises are corrected within the week.' },
        { t: 'Send free tankers to one estate', d: 'Water today.', l: { 2: 1 }, n: { water: 13 }, fade: 1, f: ['2>6 money'], out: 'Everyone fills up. The tanker owners send the county the bill.' },
        { t: 'Drill a borehole for the social hall', d: 'One good source, one lucky street.', l: { 6: 3 }, n: { water: 7 }, f: ['6>6 money'], out: 'The hall has water. The queue comes from four streets away.' }],
      real: 'Ndakaini Dam supplies about 84% of Nairobi’s water. In December 2026 it was reported to be 47% full, with residents getting rationed water at least twice a week.', src: [['Daily Nation, Dec 2026', 'https://nation.africa/kenya/counties/nairobi/nairobi-stares-at-water-crisis-as-ndakaini-dam-levels-fall-11250566']] },
    { id: 'n5', lv: 5, need: 'safe', at: 'F', who: 'Pastor Mumo', job: 'election observer', title: 'Count every form',
      say: ['The ward vote was yesterday. People are nervous, and rumours are faster than results.', 'Every station pins its result form to the door. Photograph them all. A calm number can stop a fight.'],
      trace: [[6, 'Shopkeepers board up their windows'], [5, 'Both sides claim to have won'], [4, 'The official total is late'], [3, 'Observers ask to see the forms']],
      steps: [{ get: 6, near: 'S', what: 'result forms', t: 'Photograph the result forms around the school' }, { run: 'J', t: 'Bring the count to the court', cargo: 'Forms', tail: 1 }],
      q: 'Your count and the official count differ in one station. What do you do?',
      opts: [
        { t: 'File the forms and ask for a recount there', d: 'Let the court decide with everyone watching.', need: 30, l: { 5: 14, 4: 4, 3: 4 }, n: { safe: 14, voice: 4 }, push: 1, f: ['5>4 information', '4>6 orders'], out: 'The recount moves forty votes and changes nothing, except that both sides accept it.' },
        { t: 'Announce your own winner', d: 'You have the photos, after all.', l: { 5: -4 }, n: { voice: 5, safe: -5 }, fade: 1, f: ['5>6 information'], out: 'Half the ward celebrates. The other half does not go home.' },
        { t: 'Stay quiet to keep the peace', d: 'It is only one station.', l: { 5: -3 }, n: { safe: 9 }, fade: 1, f: ['6>4 approval'], out: 'The night is calm. The question comes back at the next election, larger.' }],
      real: 'On 1 September 2017 Kenya’s Supreme Court annulled a presidential election result because of irregularities and ordered a new vote within 60 days.', src: [['The EastAfrican', 'https://www.theeastafrican.co.ke/tea/news/east-africa/kenya-s-supreme-court-annuls-presidential-poll-results-1372658'], ['Amnesty International', 'https://www.amnestyusa.org/press-releases/kenyan-supreme-court-annuls-presidential-election-in-historic-ruling/']] },
    { id: 'n6', lv: 3, need: 'school', at: 'S', who: 'Teacher Omondi', job: 'deputy head', title: 'When the meals stop',
      say: ['The agency that pays for school lunch leaves at the end of term. When lunch stops, a third of my class stops.', 'There are farmers an hour away with maize and no buyer. Help me introduce them.'],
      trace: [[6, 'Hungry pupils stay home'], [3, 'The programme ends on a date set elsewhere'], [1, 'Donor budgets changed'], [4, 'No county line was ever written for food']],
      steps: [{ go: 'P', t: 'Get the handover plan from the partner embassy' }, { bus: 3, to: 'S', what: 'farmers', t: 'Pick up three farmer groups by vehicle' }, { talk: 'S', who: 'The farmers', say: ['We can grow it. We cannot wait ninety days to be paid.'], t: 'Sit down with the farmers' }],
      q: 'The agency has one term left. How should it use it?',
      opts: [
        { t: 'Train a county team and buy from local farmers', d: 'The programme changes hands instead of ending.', need: 28, l: { 3: 14, 4: 4, 6: 4 }, n: { school: 14, work: 4 }, f: ['3>4 money', '4>6 money'], out: 'Lunch is late on the first day and early on the second. The logo on the plates is the school’s own.' },
        { t: 'Ask for one more year', d: 'Everyone eats. The date moves.', l: { 3: 1 }, n: { school: 11 }, fade: 1, f: ['3>6 money'], out: 'A good year. The same meeting is already in next year’s diary.' },
        { t: 'Parents pay for lunch', d: 'Those who can.', l: { 6: -3 }, n: { school: 4 }, fade: 1, f: ['6>6 money'], out: 'The kitchen stays open. The queue is shorter for the wrong reason.' }],
      real: null, src: [] }
  ],
  yao: [
    { id: 'y1', lv: 2, need: 'water', at: 'W', who: 'Engineer Atangana', job: 'water engineer', title: 'Water made, water lost',
      say: ['The river plant makes enough water for the whole city. Then half of it disappears in the pipes.', 'The banks lend for big stations. Nobody cuts a ribbon on a leak. Come and see one.'],
      trace: [[6, 'Taps run at three in the morning'], [4, 'New plants win headlines, repairs do not'], [2, 'Loans are written for large works']],
      steps: [{ get: 5, near: 'W', what: 'leak reports', t: 'Map the leaks around the water point' }, { fix: 'W', t: 'Close the broken main' }, { run: 'B', t: 'Take the leak map to the bank tower', cargo: 'Leak map' }],
      q: 'The lenders are listening. What should the next loan pay for?',
      opts: [
        { t: 'Pipes and leaks first, paid out by litres delivered', d: 'No litres at the tap, no next payment.', need: 28, l: { 2: 14, 4: 5 }, n: { water: 17 }, push: 1, f: ['2>4 money', '4>6 orders', '6>2 information'], out: 'It is the least photographed project in the city. The tap on the hill runs at noon.' },
        { t: 'Another treatment plant', d: 'Bigger, newer, with a visitors’ centre.', l: { 2: -3 }, n: { water: 7 }, fade: 1, f: ['2>4 money'], out: 'More water enters the same broken pipes.' },
        { t: 'Tanker trucks for the hill districts', d: 'Relief by the weekend.', l: { 2: 1 }, n: { water: 12 }, fade: 1, f: ['4>6 money'], out: 'The trucks climb the hill twice a week, then once.' }],
      real: 'Yaoundé’s Sanaga water system delivers about 300,000 cubic metres a day against demand near 315,000, but rationing goes on because the old network passes on only about 52%. Work funded at 87 billion CFA francs began in June 2026 to rebuild it.', src: [['EcoMatin, 26 Jun 2026', 'https://ecomatin.net/eau-potable-le-cameroun-lance-la-reconfiguration-du-reseau-de-yaounde-pour-87-milliards-fcfa']] },
    { id: 'y2', lv: 4, need: 'light', at: 'E', who: 'Technician Fouda', job: 'grid technician', title: 'One hour',
      say: ['When this feeder drops for one hour, the pumps stop, and tomorrow the hospital has no water.', 'Help me hold it. Then ask City Hall who decides the order of the cuts.'],
      trace: [[6, 'The hospital fills buckets'], [2, 'The power company is owed money by the state'], [4, 'Unpaid public bills start the cuts']],
      steps: [{ fix: 'E', t: 'Hold the feeder steady' }, { go: 'C', t: 'Check the hospital' }, { get: 4, near: 'G', what: 'unpaid public bills', t: 'Find the unpaid public bills at the Hôtel de ville' }],
      q: 'The largest unpaid bills belong to public offices. What do you propose?',
      opts: [
        { t: 'Offices pay on time, and the arrears list is public', d: 'Pumps and hospitals move to the protected list.', need: 32, l: { 4: 15, 2: 5 }, n: { light: 14, water: 5, health: 4 }, push: 2, f: ['4>2 money', '4>6 information'], out: 'Three ministries pay within a week of the list going up. Nobody wants to be first on it twice.' },
        { t: 'A generator for the pumping station', d: 'Loud, thirsty, immediate.', l: { 4: 1 }, n: { water: 9, light: 2 }, fade: 1, f: ['4>6 money'], out: 'The pumps run. The fuel budget lasts one quarter.' },
        { t: 'Raise household tariffs to cover the gap', d: 'The numbers balance on paper.', l: { 6: -4, 4: -2 }, n: { light: 7 }, fade: 1, f: ['6>2 money'], out: 'Households pay for the ministries’ lamps.' }],
      real: 'In June 2021 Cameroon’s water minister told parliament that a one-hour power cut at the Akomnyada plant cost Yaoundé about 9,000 cubic metres of water out of 140,000 expected that day.', src: [['EcoMatin, 4 Jul 2021', 'https://ecomatin.net/penurie-deau-potable-le-gouvernement-accuse-eneo-et-dedouane-la-camwater/']] },
    { id: 'y3', lv: 1, need: 'work', at: 'O', who: 'Chief Mbang', job: 'forest community', title: 'The log road',
      say: ['Trucks take our trees to the port. The villages were told after the paper was signed.', 'My people wrote down what the forest gives us each year. Bring it to the capital’s partners, in full.'],
      trace: [[6, 'Farm and forest incomes vanish'], [2, 'Raw logs leave, and the value leaves too'], [4, 'A concession is signed in one office'], [1, 'Buyers abroad ask few questions']],
      steps: [{ get: 4, near: 'O', what: 'village records', t: 'Collect the village records' }, { run: 'P', t: 'Take them to the partner mission', cargo: 'Records', tail: 1 }, { talk: 'P', who: 'The trade attaché', say: ['Our buyers must prove where the wood comes from.', 'Nobody had shown us who lives there.'], t: 'Speak to the trade attaché' }],
      q: 'The buyers’ side is ready to change its terms. To what?',
      opts: [
        { t: 'No purchase without village consent and local milling', d: 'Fewer logs leave. More planks, jobs and tax stay.', need: 32, l: { 1: 15, 2: 5, 6: 3 }, n: { work: 15 }, push: 1, f: ['1>2 orders', '2>6 money', '6>1 information'], out: 'A sawmill opens near the road. It is noisy, and it is hiring.' },
        { t: 'A community fund paid per truck', d: 'Every tree cut pays a little.', l: { 1: 2 }, n: { work: 9 }, fade: 1, f: ['2>6 money'], out: 'The fund grows as the forest shrinks.' },
        { t: 'Ban all exports today', d: 'A strong headline.', l: { 1: 1, 2: -4 }, n: { voice: 4, work: -5 }, fade: 1, f: ['4>2 orders'], out: 'The legal trucks stop. The night trucks do not.' }],
      real: 'In August 2020 Cameroon’s government suspended a plan to log Ebo Forest, about three weeks after approving it. Conservationists and residents of some of the 40 nearby communities had objected.', src: [['Mongabay, Aug 2020', 'https://news.mongabay.com/2020/08/cameroon-halts-logging-plans-in-ebo-forest-home-to-tool-using-chimps/']] },
    { id: 'y4', lv: 6, need: 'school', at: 'S', who: 'Proviseure Ngo', job: 'head of the lycée', title: 'Money from abroad',
      say: ['Half my pupils’ fees come from an aunt in Douala, Paris or Montréal. Each family fights alone.', 'If the families pooled a little, we could build one good laboratory. Someone has to keep honest books.'],
      trace: [[6, 'Families abroad pay fees one by one'], [2, 'Transfer fees take a slice'], [4, 'The state plans for the money but does not ask the senders']],
      steps: [{ get: 5, near: 'S', what: 'family pledges', t: 'Collect pledges from families' }, { go: 'B', t: 'Open the account at the bank tower' }, { run: 'S', t: 'Bring the account papers back before the meeting', cargo: 'Account papers' }],
      q: 'The fund has money. Who controls it?',
      opts: [
        { t: 'Parents, pupils and senders, with books open online', d: 'Anyone who sent five euros can read every receipt.', need: 26, l: { 6: 14, 2: 5 }, n: { school: 16 }, f: ['6>6 money', '6>4 information'], out: 'A cousin in Montréal spots a double invoice at midnight. The laboratory opens on budget.' },
        { t: 'The head of school', d: 'Simple. Everything rests on one person.', l: { 6: 2 }, n: { school: 12 }, fade: 1, f: ['6>6 money'], out: 'It goes well under this head.' },
        { t: 'A government diaspora bond', d: 'Large, official, far from the school.', l: { 4: 1, 6: -2 }, n: { school: 4 }, fade: 1, f: ['6>4 money'], out: 'The senders get a certificate. The pupils get a plan.' }],
      real: 'Cameroonians abroad sent home about 652 billion CFA francs in 2024, up 8% on 2023, according to an economy ministry report.', src: [['EcoMatin', 'https://ecomatin.net/cameroun-la-diaspora-a-transfere-652-milliards-fcfa-en-2024-dont-35-depuis-la-france']] },
    { id: 'y5', lv: 3, need: 'voice', at: 'R', who: 'Clarisse', job: 'software developer', title: 'When the signal dies',
      say: ['The network went off at noon. My team drives an hour to send one email.', 'Groups across the region are collecting proof of what this costs. Carry ours to the mission. Paper still works.'],
      trace: [[6, 'Start-ups work from a bus station'], [4, 'One order reaches every operator'], [2, 'Operators obey to keep their licence'], [3, 'Regional and rights bodies keep asking']],
      steps: [{ get: 5, near: 'R', what: 'cost reports', t: 'Collect cost reports from shops and start-ups' }, { run: 'P', t: 'Carry the reports to the partner mission', cargo: 'Reports', tail: 1 }],
      q: 'The regional body will put one question on its agenda. Which?',
      opts: [
        { t: 'A shared rule: no shutdown without a court order', d: 'Signed by several states, checked every year.', need: 32, l: { 3: 15, 4: 4, 2: 3 }, n: { voice: 15, work: 3 }, push: 2, f: ['6>3 information', '3>4 orders'], out: 'Five states sign. The sixth asks for more time, in writing, which is new.' },
        { t: 'A statement of concern', d: 'Published by evening.', l: { 3: 1 }, n: { voice: 6 }, fade: 1, f: ['3>4 approval'], out: 'The statement is well written. You read it when the signal returns.' },
        { t: 'Private satellite links for start-ups', d: 'Your team is online again.', l: { 2: 2 }, n: { work: 7 }, fade: 1, f: ['2>6 money'], out: 'The office glows. The school beside it is still offline.' }],
      real: 'In 2017 internet access was cut in Cameroon’s North-West and South-West regions for about three months. It came back on 20 April after pressure from local and international groups.', src: [['Access Now, 20 Apr 2017', 'https://www.accessnow.org/victory-cameroon-94-days-internet-back/'], ['Africanews, 20 Apr 2017', 'https://www.africanews.com/2017/04/20/cameroon-lifts-internet-blackout-in-2-anglophone-regions-after-93-days-offline']] },
    { id: 'y6', lv: 5, need: 'safe', at: 'U', who: 'Boris', job: 'motorbike taxi rider', title: 'The youngest name on the list',
      say: ['The street committee has not changed since before I was born. Then they wonder why we do not listen.', 'Bring the riders, the students and the traders. We will stand for the seats, properly, with papers.'],
      trace: [[6, 'Young riders are stopped every night'], [5, 'New faces are kept off every list'], [4, 'The same people appoint the same people']],
      steps: [{ bus: 4, to: 'U', what: 'young candidates', t: 'Pick up the young candidates by vehicle' }, { go: 'G', t: 'Register the list at the Hôtel de ville' }, { talk: 'G', who: 'The registrar', say: ['Your papers are complete.', 'I have not said that sentence in some time.'], t: 'Hand in the list' }],
      q: 'The elders offer to talk before the vote. What do you agree?',
      opts: [
        { t: 'Fixed terms, open seats, and an elders’ council', d: 'The old members keep respect and lose the monopoly.', need: 30, l: { 5: 15, 6: 4, 4: 3 }, n: { safe: 14, voice: 4 }, f: ['5>4 votes', '6>5 votes'], out: 'A twenty-three-year-old chairs the first meeting. An elder shows her where the keys are kept.' },
        { t: 'One youth seat, chosen by the elders', d: 'A start, on their terms.', l: { 5: 2 }, n: { safe: 7 }, fade: 1, f: ['4>5 orders'], out: 'The youth member is forty-one.' },
        { t: 'Boycott the committee', d: 'Refuse to take part at all.', l: { 5: -3 }, n: { voice: 4 }, fade: 1, f: ['5>6 information'], out: 'The committee meets without you, as before.' }],
      real: null, src: [] }
  ]
};

const FINALE = {
  title: 'The city assembly', job: 'the whole district',
  say: ['The market, the school, the clinic and the parish are ready to sit in one room.', 'Bring them to the landmark. Tonight the city writes down what it will not give back.'],
  trace: [[6, 'The people carry every level above them'], [5, 'Challengers bring the questions'], [4, 'The inner circle has to answer in public']],
  q: 'One line goes at the top of the city charter. Which?',
  opts: [
    { t: 'Every budget is published and every office can be questioned', l: { 4: 8, 2: 4 }, n: {}, f: ['4>6 information', '6>4 votes'] },
    { t: 'No decision about us without us', l: { 6: 8, 5: 4 }, n: {}, f: ['6>4 votes', '6>3 votes'] },
    { t: 'Leaders serve, leave and live safely afterwards', l: { 4: 6, 5: 6 }, n: {}, f: ['4>6 orders', '5>4 votes'] }]
};

// What people in the street say, by need and by how things are going: [bad, better, good]
const VOICES = {
  light: ['We had light for two hours last night. I charged my phone at a shop.', 'The light comes most evenings now, and we know the hours.', 'My daughter did her homework at the table last night, under a real lamp.'],
  water: ['I was in the water queue before sunrise.', 'The tap runs on Tuesdays and Fridays. It used to be nothing.', 'Water at noon. At noon! My mother phoned everyone.'],
  health: ['They wrote me a prescription and said to bring my own gloves.', 'The clinic had the medicine this time.', 'My sister gave birth at the clinic. Lights on, water running, both well.'],
  school: ['Ninety children, one teacher, half a roof.', 'There is a second teacher now. She is strict and I like her.', 'My son explained the budget to me. He is eleven.'],
  work: ['By noon I am still working to pay the fees.', 'I kept a little back this week.', 'I hired my cousin. The stall opens until nine.'],
  safe: ['I close early. The walk home is dark.', 'The roundabout is quieter these days.', 'I walked home from choir at ten and thought about nothing.'],
  voice: ['You can say it, but who writes it down?', 'They read our letter on the radio.', 'I asked a question at City Hall and somebody answered it.']
};
const WEATHERS = [['auto', 'Automatic'], ['clear', 'Clear'], ['cloudy', 'Cloudy'], ['mist', 'Mist'], ['rain', 'Rain'], ['storm', 'Storm'], ['dust', 'Dust']];
const HELP = [['W A S D or arrows', 'Walk or drive'], ['Shift', 'Run'], ['Mouse drag', 'Look around'], ['E', 'Talk, pick up, use'], ['F', 'Get in or out of a vehicle'], ['V', 'Bring your vehicle to you'], ['Space', 'Handbrake'], ['Tab', 'Open the stack'], ['M', 'City map'], ['H', 'Horn'], ['R', 'Change the weather'], ['N', 'Sound on or off'], ['Esc', 'Pause']];
