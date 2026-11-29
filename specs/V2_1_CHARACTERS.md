# Spec: one kind of person (V2-1)

Opus, 2026-11-28, for a Sonnet builder. Source: `V2_V3_DESIGN.md` (V2 section 1: "Today a lord, a captain, a vassal and a house's lord are four different shapes in the code"), `V2_V3_BUILD_PLAN.md` V2-1. Not yet reviewed by the creator or a second designer. **Build only after V1's last fix round has landed** (the build plan); write nothing here before then.

## Why

Everything in V2 (families, ties, people riding with hosts, succession, your lord's sheet) needs one thing to hang on: a person. Today the code has five shapes for one idea, found by reading every place a person is stored or shown on `main` (2026-11-28):

| Who | Where it lives now | Its shape |
|---|---|---|
| Captains (yours and every house's) | `w.captains`, made by `makeCaptain` in `src/world/captains.js` | `{ id, side, name, level, xp, alive, battles, traits, memory, army, captive?, askedAt? }` |
| The outlaw king | a captain with `king: true` (`src/world/outlaws.js`, `newKing`), named in `state(w).king.captain` | as a captain |
| Northern jarls | a captain with `jarl: true` (`src/world/north.js`, `spawnHost`), named in the host's `a.captain` | as a captain |
| The pretender | a captain of the outlaws' side (`src/world/crown.js`), named in `w.crownBid.stand.captain` | as a captain |
| Your vassals | `w.vassals`, made by `makeVassal` in `src/world/vassals.js`; a place points at one by `p.vassal` | `{ id, name, color, temper, want, title, knack, seat, favours, dues, levy, council, gold, … , marks, memory, wed?, feud?, prison?, gone? }` |
| A knighted captain | `World.knight` (`world.js`): the captain is set `alive = false, knighted = true` and a **new** vassal is made with his name and his last ten memories | two records for one man |
| A house's lord | a string, `H.lord` ("Lord Edric Varn"), on each `FACTIONS` entry (`realm.js` `HOUSES`), with `H.captive`, `H.lordAlive`, `H.mourning` beside it. When he falls, `lordFell` (`captains.js`) overwrites the string with "Young Edwin Varn" | not a record at all |
| Your lord | `FACTIONS[0].lord = 'You'`; shown as "The Lord of <seat>" by `lordName`; his state is `w.lordHurt`, `w.lordCaptive`, `w.lordAskedAt`, and `a.lord === 0` on the army he rides with | not a record at all |
| Norrhold's king | the string `INVADER.lord`, 'King Askar of Norrhold' | not a record |
| A company's captain | a string, `company.captain` ("Bors Hale"), from `CAPTAINS` in `companies.js` | not a record |
| In battle | `battle.setCaptain` and `battle.setLord` take plain objects `{ name, level, alive }`; `captainDied` sets `alive = false` on the object it was given (which is the world's captain record: keep that) | borrowed |

Not people, and not touched by this spec: the battle sandbox's captains (`src/captains.js`, used by `main.js` for `battle.html` only), a duel's stand-in champion (`battle.champion`), villagers and veterans (V2-8), named regiments (`names.js`), the bandits' "Bandit chiefs".

**The goal: every person in the world is one record in one list, found by one id, and the player sees exactly what they saw before.**

## The record

One list, `w.people`, holds every person, in the order they were made. A person is a plain object (it is saved as JSON). The common fields:

| Field | Meaning | Set in V2-1 from |
|---|---|---|
| `pid` | The person's id: a whole number from `w.personId`, counted up, never reused, never changed. Saved, so it survives saves. | new |
| `kind` | What they are now: `'lord'`, `'captain'`, `'vassal'`, `'sellsword'`. (V2-2 adds `'kin'`.) | see below |
| `name` | The name exactly as shown today, title included ("Sir Aldous Wren", "Lord Edric Varn", "Aldric Hale"). | the old record |
| `sex` | `'m'` or `'f'`. | `sexOf(name)` (rule 4) |
| `side` | The `FACTIONS` index they serve: a captain's existing `side`; 0 for your vassals and your lord; the house index for a house's lord; `null` for a sellsword. One field for everyone, using the name captains already use. | the old record |
| `alive` | `false` once dead. Captains already have it; everyone else is `true`. | the old record or `true` |
| `traits` | Captains' traits as today; `[]` for others. | the old record |
| `memory` | `[{ at, text }]` as captains and vassals keep it today; `[]` for others. | the old record |
| `captive` | The side holding a captain, as today (`c.captive`). Not used for lords in V2-1 (rule 9). | the old record |
| `portrait` | The portrait key `faceOf` loads (`assets/art/portraits/<key>.png`), or `null` for initials. A house's lord: the house `id` when it is in `PORTRAITS`; your lord: `'player'`; everyone else `null`. | new |
| `born`, `span`, `family`, `spouse`, `parents`, `bornOf` | Families. **Present and `null` on every record in V2-1**; V2-2 fills them. | `null` |

Everything a captain or a vassal has today **stays on the same object under the same field name** (`id`, `level`, `xp`, `army`, `king`, `jarl`, `temper`, `want`, `title`, `marks`, `wed`, `feud`, `gone` …). Their own `id` stays their own number (`a.captain`, `p.vassal`, `v.feud`, `w.faction.members` keep pointing at it). `pid` is the person; `id` is still "captain number" or "vassal number".

## The rules

1. **One list.** Add `src/world/people.js`. It owns `w.people` and `w.personId`, and exports:
   - `addPerson(w, rec, kind)`: gives `rec` a `pid`, the common fields above (keeping any it already has), pushes it to `w.people`, returns it. **The only way a person enters the world.**
   - `personOf(w, pid)`, `nameOf(w, pid)`.
   - `sexOf(name)` (rule 4), `lordOf(w, h)` (the person `FACTIONS[h].lordPid` names).
   - `setHouseLord(w, h, person)` (rule 6).
2. **Captains and vassals are views of that list.** In `World` (`world.js`, the constructor sets `this.captains = []` and `this.vassals = []` today), replace both with getters:
   `get captains() { return this.people.filter(p => p.kind === 'captain'); }` and the same for `'vassal'`. Every reader keeps working. The three writers change:
   - `makeCaptain` (`world/captains.js`) calls `addPerson(w, c, 'captain')` instead of `w.captains.push`; its `(w.captains ||= [])` becomes plain `w.captains`.
   - `makeVassal` (`vassals.js` line ~171) calls `addPerson(w, v, 'vassal')` instead of `w.vassals.push`.
   - The constructor no longer assigns either.
   Check `src/checks.js` for anything that pushes a made-up captain or vassal into those arrays (11 lines mention them): a push into a getter's copy is silently lost, so change any such test to `addPerson`.
3. **Knighting keeps the man.** `World.knight(p, c)` turns the captain's own record into the vassal: `makeVassal(w, p, c)` (a new optional third argument) gives the existing person the vassal fields and a new vassal `id`, sets `kind = 'vassal'`, and does **not** call `addPerson`. Keep `c.knighted = true`; do **not** set `alive = false` (he is alive; he is simply no longer a captain, and the getter drops him from `w.captains`). Trim his memory to the last ten entries before the vassal's first memory, as today, so his story reads the same. Name, temper `'loyal'`, the mark and the log lines stay exactly as now.
4. **Sex from the name, once.** `sexOf(name)` reads the first word that is not a title. A name is a woman's if it starts with Lady, Dame, Baroness, Countess or Duchess, or its first name is in one set made from today's lists: the women's names in `world/captains.js` `FIRST` (Ada … Mabel, which `world.js` `LADIES` repeats), in `vassals.js` `FIRST` (index 19 on: Alys … Petronel), and in `companies.js` `CAPTAINS` (Ysolt, Wenna, Maud). Everyone else is `'m'`. Replace `world.js` `LADIES` and the `FIRST.indexOf(first) >= 19` test in `makeVassal` with the person's `sex` (a new person's `sex` is set before the name is built). `battle.setLord`'s `/^Lady\b/` stays (it is given `{ name, lady }`: pass `lady: person.sex === 'f'` from `campaign.js` line ~551; the result is the same model).
5. **Every house's lord is a person.** When the World is made (after `FACTIONS` is filled, constructor line ~204) and when Norrhold arrives (`beginPart2`, line ~2215), every house that has a lord gets one: `addPerson(w, { name: H.lord, side: H.index, portrait: … }, 'lord')`, and `H.lordPid` is set. The bandits ("Bandit chiefs") get none. Your house gets one too: name `'You'` (what `FACTIONS[0].lord` holds), portrait `'player'`, sex `'m'` (V2-7's lord creator decides this; until then the game says "he").
6. **`H.lord` stays, written in one place.** Seventy-seven lines in seventeen files read `H.lord` as a name to show. Leave every reader alone. `H.lord` becomes a copy of `lordOf(w, h).name`, written **only** by `setHouseLord(w, h, person)`, which also sets `H.lordPid`. A check (below) says the two always agree. Search for any other write before you finish (on 2026-11-28 the only one was `lordFell`).
7. **A lord who falls is a death and a new person.** `lordFell` (`captains.js`) marks the old lord's person `alive = false`, then makes the heir with `addPerson` and `setHouseLord`. Keep its `w.rand()` draw for the heir's name exactly where it is, so the world's random stream is unchanged; the heir's name, the heralds, the grudge and the mourning stay as they are. (V2-2 replaces this heir with the family's own.)
8. **A company's captain is a person.** When companies are made (`companies.js`, the function that returns `{ id, name, captain: CAPTAINS[i], … }`), each captain becomes `addPerson(w, { name: CAPTAINS[i], side: null }, 'sellsword')`, and the company keeps `captainPid` **instead of** `captain`. Every place that showed `c.captain` (`companies.js` lines ~161, 205, 211, 267 on 2026-11-28; grep for `.captain}` and `.captain ` in any file that touches companies, including `realmscreen.js` and `campaign.js`) reads `nameOf(w, c.captainPid)`. A company's `id` stays.
9. **What stays where it is, for now.** A house lord's captivity (`H.captive`, `H.askedAt`), `H.lordAlive`, `H.mourning`, your lord's `w.lordHurt`, `w.lordCaptive`, `w.lordAskedAt`, and `a.lord` on armies are **not moved** in V2-1. V2-5 (capture for anyone) and V2-6 (death and succession) move them onto the person. Say so in a comment at the top of `people.js`, so nobody builds a second copy meanwhile.
10. **No new random draws.** V2-1 makes no roll at all. Nothing in it may call `w.rand()` or `Math.random()`: an extra draw shifts every later roll and changes the world the player gets from a seed.
11. **Saves.** `save.js` `WORLD_KEYS`: remove `'captains'` and `'vassals'`, add `'people'` and `'personId'` (`captainId` and `vassalId` stay). Houses are saved whole already, so `H.lordPid` rides along. Companies are saved under `'companies'` as now.
12. **The migration.** `saveslots.js`: `VERSION` goes up by one for **each build step that changes the save** (steps 1, 2 and 3 below), each with its own entry in `MIGRATIONS`, written on the raw save before any World exists:
    - **Step 1's** (captains and vassals): `people = []`, `personId = 0`. Every captain in `world.captains` in order, then every vassal in `world.vassals` in order, gets `pid`, `kind`, `sex = sexOf(name)`, the `null` family fields and `portrait: null`, and is pushed. A captain with `knighted: true` is **not** carried over when a vassal named `Sir|Dame <his name>` exists (that vassal is him; give the vassal `knightedFrom: <the captain's id>` so nothing is lost); otherwise he is carried over as he is. Then `delete world.captains, world.vassals`.
    - **Step 2's** (lords): every house in `houses` except the bandits gets a lord person from its `lord` string (`side` = its index, portrait from `PORTRAITS`), and `lordPid`. A house whose saved `alive` is false still gets one (its lord "fled the realm"; he lives).
    - **Step 3's** (companies): each company's `captain` string becomes a sellsword person; `captainPid` replaces it.
    Each step keeps `personId` above every `pid` it gave.

## What the player sees

Nothing new. Every panel, line, card, herald, log line and chronicle entry reads exactly as it did. The one allowed difference: a knighted captain's record is now the vassal's, so a check or a list of fallen captains no longer shows him as fallen (he never was). If any screen showed knighted captains as dead, say so in the report.

## Rules that stay

- Captain and vassal ids, every field name they have, `captainId`, `vassalId`, and every function's signature (except `makeVassal`'s new optional argument).
- `H.lord` as the string every view reads.
- Vassal names are unique among the living (`makeVassal`'s loop).
- The order of `w.captains` and `w.vassals` is the order they were made (the getters keep `w.people`'s order).
- Captivity, wounds and ransom (`tickRansoms`) behave exactly as now.
- The world a seed makes is the same world (rule 10).

## Numbers

None. V2-1 adds no number a player feels. (`PEOPLE_T`, the one table for people, is created by V2-2.)

## Checks (a new "People" group in `src/checks.js`)

1. Every person has a whole-number `pid` below `w.personId`; no two share one; every person has every common field (the family fields may be `null`).
2. `w.captains` is exactly the people of kind `'captain'` and `w.vassals` of kind `'vassal'`, in `pid` order; no captain or vassal object exists outside `w.people` (walk the armies' captain ids, `p.vassal`, `state(w).king.captain`, `w.north.hosts`' captains, `w.crownBid?.stand?.captain`, `w.faction?.members`, every `v.feud`: each names a person in the list).
3. Every house except the bandits has `lordPid` naming a person of kind `'lord'` and that `side`, and `H.lord === lordOf(w, h).name`. Your house's lord is named `'You'` until V2-7.
4. Every company has `captainPid` naming a person of kind `'sellsword'`, and no company has a `captain` field.
5. Every person's `sex` is `'m'` or `'f'`, and equals `sexOf(name)` for everyone made before V2-7.
6. **The reading.** `peopleReading(w)` (in `checks.js`) returns one sorted list of every person-facing string the old views build, each prefixed with what it is:
   - each army: `captainLine(w, a)` and `captainMemory(w, a)`;
   - each house: `H.lord`, `lordName(w, h)`, `grudgeLines(w, H)`, its captive state;
   - your lord: `lordName(w, 0)`, `w.lordAt()?.name`, hurt and captive state;
   - each vassal: `name`, `titleName(v)`, every reason in `opinion(w, v).why`, its memory, `kinWar(w, v)?.name`, its wife's or husband's house;
   - each captain, living or not, except a knighted one (he is a vassal now, and read as one): name, level, traits by `traitName`, alive, captive, memory;
   - each company: the line the Realm screen and the hire card show;
   - the outlaw king's name and line (`kingLine` or what the panel shows), each northern host's jarl, the pretender's name;
   - and, if the Realm screen can be built on a detached element from a loaded world, the text of its Realm, Vassals, Council and Houses tabs. If it cannot, say so in the report and compare those four tabs by screenshot by hand instead.
   The check loads the fixture `tools/fixtures/save-v1-people.json` (step 0) in a hidden frame, as the existing "a save from an earlier build still loads" check does, migrates it, loads it, and compares `peopleReading` with `tools/fixtures/people-reading-v1.json`. Every line that differs is a fail, printed old against new.
7. **An old save loads.** The existing check on `tools/fixtures/save-v1.json` still passes, and the new fixture loads with: as many people as its lords (one per house but the bandits), captains (less the knighted ones a vassal stands for), vassals and companies; every person's name, and every captain's level, traits and memory, equal to the file's.
8. **A save and reload gives back the same people**, field by field, `pid` for `pid`, on the live world.
9. A captain knighted on the live world (by `World.knight` from the check, on a throwaway copy, or on the test world) is the same `pid` before and after, is in `w.vassals`, is not in `w.captains`, and is alive.
10. A new campaign on a fixed seed makes the same places, houses' gold and first armies as the same seed did before V2-1 (compare a few numbers recorded in step 0: rule 10).

## Done means

- `checks()` shows 0 fails on a fresh campaign and on the Lord, Count, Duke and King test worlds, and the People group passes in each.
- The reading check passes: every old view reads the same.
- **Played by hand,** in the browser, in your own clone on your own port: a fresh campaign to the first battle with a captain (his line on the army panel, his report after the fight); the Count test world (the Vassals and Council tabs, a vassal's opinion hover, knighting a level-3 captain if one can be had, else say so); the Duke test world (the Houses tab, a house's card on the map, a ransom offer if one comes; else say so); hiring a company and reading its line. Before-and-after screenshots of the Vassals tab, the Houses tab and a house card.
- A save from before (the fixture) loads in the browser through the menu's "load from a file", and plays on for five minutes with no console error.
- `DESIGN_NOTES.md`: a short "People" section saying where a person lives, what `pid` and `kind` are, that `H.lord` is a copy written only by `setHouseLord`, and what V2-5 and V2-6 will move onto the person.
- The report says plainly what was played by hand, what was set up by script, and what was not seen.

## Build order (commit and push after each; `git pull --rebase origin main` first)

0. **Fixtures, before any game code changes.** On today's code, open the Duke test world and, by console, add: a marriage for a vassal into a house, a captain of yours held prisoner by a house, a captain of theirs held by you, a fallen house lord with his heir (call `lordFell` through a battle or by hand), a hired company, a level-3 captain knighted into a vassal. Save it, export it to `tools/fixtures/save-v1-people.json`. Write `peopleReading` into `checks.js` and save its output for that fixture to `tools/fixtures/people-reading-v1.json`. Load the fixture twice and drop any line that differs between the two loads (note each dropped line in the reading file under `unstable`). Record a fresh campaign's numbers for check 10. Commit.
1. **People, captains and vassals.** `people.js` with `addPerson`, `personOf`, `nameOf`, `sexOf`; `w.people`, `w.personId`; the getters (rule 2); knighting keeps the man (rule 3); `sex` replaces `LADIES` and the index test (rule 4); save keys (rule 11); migration step 1. Checks 1, 2, 5, 7, 8, 9 and the reading. Commit.
2. **Lords.** A person for every house's lord and yours (rule 5), `H.lordPid`, `setHouseLord` (rule 6), `lordFell` (rule 7), Norrhold's king at Part 2, migration step 2. Check 3. Commit.
3. **Sellswords.** Companies' captains (rule 8), migration step 3. Check 4. Commit.
4. **Seed and play.** Check 10; the play by hand above; `DESIGN_NOTES.md`; the report. Commit.

Commit after each step so nothing is lost, but do not stop to load the game and run `checks()` between steps: build all the steps, then make one pass (the pages, `checks()` on every test world, the play by hand), then revise what it finds (`HOW_WE_BUILD.md` section 9). Check mid-way only if a step the rest stands on looks wrong.

## For the creator

Nothing. This spec changes nothing they can see. The one decision it borrows (your lord is a man until the lord creator) is V2-7's to make, and is listed there.

## Where the spec is silent

Choose the simplest thing that keeps the goal (one record, nothing visible changes), and list every such choice in the report. Choices already made here, for the reviewer:

- Role ids (`id`) are kept beside `pid` instead of replacing them, so no reference anywhere has to change.
- `H.lord` is kept as a written copy rather than a getter, because houses are saved and loaded with `Object.assign` and a getter would not survive that.
- Dead captains stay in `w.people`, as they stay in `w.captains` today.
- Lords' and your lord's captivity and wounds stay where they are until V2-5 and V2-6.
