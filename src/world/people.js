// One kind of person (specs/V2_1_CHARACTERS.md). Every person in the world is one record in one list, w.people, in the order
// they were made; w.personId is the next pid. A captain's or vassal's record IS the person: it keeps its own `id` (the
// captain or vassal number that armies, places and feuds point at) and every field it had. `pid` is the person, `kind` what
// they are now; w.captains and w.vassals are views of the one list (world.js). A person enters the world by addPerson only.
//
// Still kept elsewhere, so build no second copy meanwhile: a house lord's captivity (H.captive, H.askedAt), H.lordAlive,
// H.mourning, your lord's w.lordHurt, w.lordCaptive and w.lordAskedAt, and a.lord on armies. V2-5 (capture for anyone) and
// V2-6 (death and succession) move them onto the person. Nothing here draws a random number: a seed makes the world it did.
//
// No imports: world/saveslots.js uses this to bring old saves up, on the front page too.

export const PERSON_KINDS = ['lord', 'captain', 'vassal', 'sellsword'];
export const FAMILY_FIELDS = ['born', 'span', 'family', 'spouse', 'parents', 'bornOf'];   // (null until V2-2)

// Women's first names, from every list the game names people by (captains.js, vassals.js, companies.js, the heirs of a
// fallen lord, the outlaw kings and the northern jarls).
const WOMEN = new Set(['Ada', 'Bryony', 'Elswyth', 'Gunnora', 'Hawise', 'Joan', 'Mabel',
  'Alys', 'Beatrix', 'Cecily', 'Edith', 'Isolde', 'Matilda', 'Petronel', 'Ysolt', 'Wenna', 'Maud',
  'Aelis', 'Isabel', 'Eleanor', 'Madge', 'Moll', 'Skuld', 'Ragna', 'Asa', 'Sigrun', 'Halla', 'Yrsa']);
const LADY_TITLES = new Set(['Lady', 'Dame', 'Baroness', 'Countess', 'Duchess']);
const TITLE_WORDS = new Set([...LADY_TITLES, 'Sir', 'Baron', 'Count', 'Duke', 'Lord', 'King', 'Captain', 'Jarl', 'Young', 'Old', 'Grey']);

export function sexOf(name) {
  const words = String(name || '').split(' ');
  if (LADY_TITLES.has(words[0])) return 'f';
  return WOMEN.has(words.find(w => !TITLE_WORDS.has(w))) ? 'f' : 'm';
}

// The fields every person has, keeping any the record already holds. (`captive` is not among them: a captain not held has
// no such field, and the game reads it that way.)
export function personFields(rec, kind) {
  return {
    kind,
    sex: rec.sex ?? sexOf(rec.name),
    side: rec.side !== undefined ? rec.side : kind === 'vassal' ? 0 : null,
    alive: rec.alive ?? true,
    traits: rec.traits ?? [],
    memory: rec.memory ?? [],
    portrait: rec.portrait ?? null,
    ...Object.fromEntries(FAMILY_FIELDS.map(k => [k, rec[k] ?? null])),
  };
}

// The only way a person enters the world. `rec` itself is the person.
export function addPerson(w, rec, kind) {
  Object.assign(rec, personFields(rec, kind), { pid: w.personId });
  w.personId += 1;
  w.people.push(rec);
  return rec;
}

export const personOf = (w, pid) => (pid === undefined || pid === null ? null : w.people.find(p => p.pid === pid) || null);
export function nameOf(w, pid) {
  const p = personOf(w, pid);
  if (!p) console.warn(`[people] nobody has the pid ${pid}`);
  return p?.name ?? '';
}

// A house's lord (h: its number in w.houses). H.lord, the name every view reads, is a copy of the person's, written here
// and nowhere else.
export const lordOf = (w, h) => personOf(w, w.houses[h]?.lordPid);
export function setHouseLord(w, h, person) {
  const H = w.houses[h];
  H.lordPid = person.pid;
  H.lord = person.name;
}

// A person given another name (a jarl, an outlaw king: a captain's record made, then named).
export function rename(person, name) {
  person.name = name;
  person.sex = sexOf(name);
  return person;
}
