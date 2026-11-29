# Spec: families (V2-2)

Opus, 2026-11-28, for a Sonnet builder. Source: `V2_V3_DESIGN.md` (V2 section 4, and "More decisions": adults age slowly, first death from old age about two hours in), `V2_V3_BUILD_PLAN.md` V2-2. Not yet reviewed by the creator or a second designer. **Needs V2-1 built first** (`specs/V2_1_CHARACTERS.md`: every person a record in `w.people`, with `pid`, `kind`, `sex`, `side`, and the empty family fields this spec fills).

## Why

- The creator: character "adds depth … especially later in the game as you manage vassals. It also adds a good role playing element … like in Bannerlord / Warband". Relationships and succession come first; families are what both stand on.
- Today a house is one string (`H.lord`). When its lord falls, `lordFell` (`world/captains.js`) invents "Young Edwin Varn" from a list of six names. Nobody is his mother or his brother; nobody was ever his heir until that moment.
- Today a marriage is a flag on a house (`w.dip[h].married`, `diplomacy.js` `act 'marry'`) worth +40 opinion for ever, and a vassal's marriage is `v.wed = { house }`. Nobody is married to anybody.
- The design: each great house is a family of about six, partly rolled so every campaign differs; yours starts as your lord and one close relative as heir; you gain family by marriage, kin who join and children; children are grown in 20 to 30 minutes; adults age slowly, the first dying of age about two hours in; marriages are matches between named people; kin are "who you'd most trust with a town, a second army or a council seat: loyal, but few. That is a choice at every conquest: the loyal brother or the able captain who may one day turn."

**The goal: every great house, yours included, is a family of named people who are born, marry, grow up and die, and a house's heir and its marriages are people you can point at.**

## The rules

All numbers are in `PEOPLE_T` (below). All new code lives in `src/world/people.js` unless a rule names another file.

### 1. Rolls that do not disturb the world

Every family roll uses `roll(w, pid, k)`: a small hash (for example mulberry32 of `w.seed ^ Math.imul(pid, 2654435761) ^ Math.imul(k, 40503)`) giving a number in [0, 1). A person's rolls come from their own `pid` and a counter `k`; a couple's birth rolls come from the mother's `pid` and her child count. **Never `w.rand()` or `Math.random()`** for anything in this spec: the world a seed makes must stay the same world. No new state is needed: `pid`s are saved.

### 2. Age

- A person's `born` is the game time (seconds; negative for anyone older than the campaign) they were born. `age(w, p)` in years: `ADULT * (t − born) / CHILDHOOD` while `t − born < CHILDHOOD`; after that `ADULT + (t − born − CHILDHOOD) / ADULT_YEAR`. Write the inverse, `bornAt(w, years)`, for rolling.
- So childhood (birth to `ADULT`, 16 years) takes `CHILDHOOD` (25 minutes), and an adult ages one year every `ADULT_YEAR` (10 minutes).
- **Bands,** used for portraits and words: infant (under 4), child (4 to 15), young (16 to 29), grown (30 to 54), old (55 and over).
- Only family members age: those with a `family` (rule 3). Captains, vassals not of a family, sellswords, the outlaw king, jarls and the pretender keep `born: null` and do not age in V2-2 (V2-6 decides their succession).

### 3. The family record

The V2-1 fields this spec fills, on each family member:

| Field | Meaning |
|---|---|
| `family` | The house index whose family they belong to now (0 for yours). `null` for anyone not of a great family. |
| `bornOf` | The house they were born to, or `'lesser'` for a spouse from a lesser family. Never changes. |
| `parents` | `[pid, pid]` or `null`. |
| `spouse` | The `pid` of their living husband or wife, or `null`. Both sides always point at each other. |
| `born`, `span` | Birth time (rule 2) and the age in years at which they die of age (rule 7). |
| `wedAt` | When the present marriage was made. |

Family members who hold no post have `kind: 'kin'` (V2-1's list gains it). `side` equals `family` for every family member.

**The line.** `heirOf(w, h)` names the heir of family `h`'s lord, in this order: the lord's living children, eldest first, son or daughter alike; the lord's living brothers and sisters (those who share a parent), eldest first; their children, eldest first; any living member with `bornOf === h`, eldest first. If there is nobody, a cousin is rolled (rule 4's names and a grown age, `bornOf: h`, `family: h`), said in the chronicle ("A cousin of House Varn comes from the cadet line"). A house therefore always has an heir while it stands. The heir may be a child. Captives count. Married-in spouses never inherit in V2-2.

### 4. Rolling the families

At the start of a campaign (after V2-1 makes each lord's person) and when Norrhold arrives (its king gets no family in V2-2), `rollFamilies(w)` makes each great house's family. A house's lord's age is fixed from the portrait briefs (`assets/art/BRIEFS.md` section 1): Varn 40, Carrow 55, Stonemere 70, Wyndham 35, Penhallow 50, Dunmore 22. Then, by `roll`:

1. **Parents.** The lord's father and mother are always made, as records who died before the campaign (`alive: false`), so brothers and sisters share a parent. One of them is alive instead with `PEOPLE_T.elderChance`, if the lord is young enough for a living parent (lord's age + `elderGap` low end ≤ 75): age = lord's + a roll in `elderGap`.
2. **Spouse.** If the lord is at least `wedFrom` years old, with `spouseChance`: age = lord's + a roll in `spouseGap` (at least 18), opposite sex. Born of another great house in this campaign with `spouseFromHouse` (picked by roll), else of a lesser family.
3. **Children,** only with a spouse: how many from `children` (weights). The eldest is `firstChildAge` younger than the younger parent, rolled; each next one a roll in `childGap` younger. Any that would be unborn are dropped.
4. **Brothers and sisters** of the lord: how many from `siblings`; ages = lord's + a roll in `siblingGap`, at least 16; unwed.
5. **Size.** At most `familyMax` living; drop the youngest siblings first. At least `familyMin` living; add a sibling if short.

**Your family:** your lord (30, from the `player` portrait brief) and one brother or sister, unwed, aged a roll in `playerHeirAge`, who is your heir. Your lord's parents are made dead. Your lord starts unwed.

**Names.** One table of first names in `people.js`, men's and women's (start from the lists in `world/captains.js`, `vassals.js` and `companies.js`, and add more so a family rarely repeats). No two living members of one family share a first name. A great house's kin: first name and the house's short name ("Robert Varn"); a lord who comes to the house: "Lord" or "Lady" before it ("Lord Robert Varn"), or "Young" for a child lord, as `lordFell` names them today. Your kin: first name and "of" your home village at the time of the roll ("Aelis of Ashford"). A lesser spouse: first name and a surname from `world/captains.js` `LAST`. A spouse keeps the name they were born with.

### 5. What kin do

- **Idle kin are at court,** at their house's seat (`FACTIONS[h].seat`; your home for you). They do nothing on their own: every use of a kin is a choice.
- **A place to a kin of yours.** Where the game offers a place to a vassal (the place card's "Give it to …" buttons in `campaign.js` around line 1244, and the offer of a new place), each grown kin of yours at court gets a button, "Give it to your sister Aelis". `World.grant` makes them a vassal **on their own record**, as knighting does in V2-1 (`makeVassal(w, p, person)`): `kind` becomes `'vassal'`, `family` stays 0. A kin vassal: temper `loyal`, a lasting mark `+kinMark` "Of your blood", and **never joins a faction, rises, or takes their spouse's house's side** (`tickFaction`, `defectToKin` and `claimant` in `vassals.js` skip them). That is the trade: the loyal kin, of whom you have few, or the able captain who may one day turn.
- A captain of a house's army is never kin in V2-2, and nor is yours. Kin riding with hosts is V2-5 (the Muster row); kin on the council is V2-3. Both sides wait for those, so neither side has a rule the other lacks.

### 6. Marriage between people

A **match** is two living, unwed, free (not captive) people aged at least `ADULT`, a man and a woman (see "For the creator").

**Who moves.** If exactly one of the two is a house's lord or its heir, the other moves to that house. If neither is, the person of the house that was asked moves to the house that asked. If both are, there is no match. The one who moves takes the new house's `family` and `side`; their `bornOf` stays.

**A tie between houses** is `married(w, h)`: some living couple of whom one is of family 0 and the other `bornOf === h`, or one of family `h` and the other `bornOf === 0`, and `!w.dip[h].betrayed`. It replaces `w.dip[h].married` everywhere: 21 reads on 2026-11-28 in `diplomacy.js`, `crown.js`, `realmscreen.js` and `campaign.js`; grep `\.married` and change each to `married(w, h)`. Remove the field (`startDiplomacy`, `beginPart2`). What a tie does is unchanged (+40 in `target`, war on them is a betrayal, no tribute demands, out of leagues, Carrow's deed).

- **You propose** (`diplomacy.js` `actions` and `act 'marry'`): the line names the match: "Propose a marriage: your sister Aelis to Odo Varn (300 gold)". The default match: yours is your lord if unwed, else your heir if unwed, else your eldest unwed grown kin; theirs is the eldest unwed grown member of their family of the other sex for whom the match works (rule above). When more than one match is possible, a "Choose who" button under the line lists each possible pair as a button; one click proposes it. Dowry and the opinion it needs are as today. No possible match: the line shows, greyed, with why ("You have nobody unwed of age" or "They have nobody unwed of age to match").
- **They propose** (`offerFrom`, at opinion 45 as today): the card names the match they want, chosen by the same default from their side; no dowry, as today. With no possible match they do not ask.
- **War betrays a tie** (`crown.js` `warOn`, which today sets `married = false`): set `w.dip[h].betrayed = true` instead. The people stay married. A new marriage with that house clears it. Carrow's `c.barred` stays as it is.
- **A spouse dies** (rule 7, or in battle): the other is widowed (`spouse = null`) and may marry again. If that ends your last tie with a house, a herald says so: "With Aelis gone, nothing binds you to House Varn".
- **Your vassals' matches** (`vassals.js`, the `marriage` want and `interact 'marry'`): a house is a suitor only if it has an unwed grown member of the other sex who is neither its lord nor its heir; that person marries the vassal and moves to the vassal's court (`side: 0`, `family: null`, `kind: 'kin'`). `v.wed` keeps `{ house, at }` and gains `spouse: pid`; `isWed(v)` also needs that spouse alive. `KIN_WARMTH`, `WAR_ON_KIN` and `defectToKin` keep reading `v.wed.house`.

### 7. Lesser matches, births and death from age

- **A lesser match.** Any unwed grown member of a great family may be matched into a lesser family for `lesserMatch` gold: a rolled spouse (lesser names, an age within `spouseGap`, `bornOf: 'lesser'`) joins their family. No tie, no opinion. For you: a "Find a match (150 gold)" button on each unwed grown kin's line in Your family (and your lord's). For a house: its steward does it by the same price, from its own purse, when its lord (aged `wedFrom` to 50) or its heir (grown) is unwed and it holds `lesserMatch` gold beyond what `holdings.js` keeps back for arming (use the same reserve its other spending respects; name it in the report).
- **Births.** A living couple at one court, the wife aged `ADULT` to `fertileTo`, has a child when due: the first no sooner than `firstBirth` after `wedAt`, each next due a roll in `birthGap` after the last, each due birth happening with `birthChance`, at most `childrenMax` children to a couple and none while the family has `familyCap` living. The child: `family` and `side` of the couple's house, `bornOf` the same, `parents` both, sex by roll, `born` now, `kind: 'kin'`.
- **Growing up.** A child is grown at `ADULT`. Nothing else changes; a grown heir is simply grown.
- **Death from age.** Each family member's `span` is a roll in `span` years when they are made. They die when `age ≥ span`. **No one dies of age before `firstAgeDeath` minutes of the campaign:** when rolling at the start, any span that would end sooner is raised so the death falls at `firstAgeDeath` plus a roll in `ageDeathSpread`. Children and the young never die of age. **Your lord does not die of age** until V2-6 (his span is kept but not acted on); say so in a comment where it is skipped.
- **What a death from age leaves.** The person stays in `w.people` with `alive: false` and `died: { at, how: 'age' }`. A spouse is widowed (rule 6). Children stay with their family.
  - **A house's lord:** `heirOf` (taken before he is marked dead) becomes lord through `setHouseLord` (V2-1), named as rule 4 says. No grudge. `H.mourning = now + mournAge` (a battle death keeps today's 900). Herald: "Lord Osric Stonemere has died, full of years. Lord Aldred Stonemere is lord of House Stonemere now." The chronicle writes it.
  - **A kin vassal of yours:** their places become yours, undecided, through the same path a newly taken place uses (`World.offerRule`), with the card's line "Aelis has died. Ashford is yours to give again."
  - **Anyone else of your family:** a herald (one card). Of a house's family: a log line if you know the house.
- **Lords who fall in battle** (`lordFell`, `world/captains.js`): the heir is `heirOf`, not a name from `HEIRS`. Delete `HEIRS`. The grudge stays `kind: 'father'` and its weight, but keeps the relation (`g.rel`: father, mother, brother, sister, husband, wife, kinsman) so its lines read true: "You killed my brother at Rookdale".

### 8. Faces

`faceOf` (`realm.js`) takes a person. A person with a `portrait` key (the six first lords, your lord) shows it. A family member without one shows their band's picture for their house's set: `assets/art/portraits/family/<house id>-<band>-<m|f>.png` (Art needed, below); old people share `old-<m|f>-<1|2>`; anyone `bornOf: 'lesser'` uses `lesser-<band>-<m|f>-<1|2>`. Two living members of one family with the same picture: the second (by `pid`) is shown mirrored (`transform: scaleX(-1)`); a third takes a lesser-family picture. An infant shows the house's heraldry (`assets/art/heraldry/<id>.png`, all seven exist). A missing file falls back to initials on the house colour, as today. The two callers in `campaign.js` (lines ~215 and ~1429) pass the person (`lordOf(world, h)` for a house).

### 9. Saves

One more save version (V2-1 used three). Its migration rolls families into the old save exactly as a new campaign would (rule 4, from the save's seed and the lords' `pid`s), aged to the save's `world.time`, then:
- each house with `dip[h].married` true: a match is made between your lord (or, if already wed, your heir, or else a cousin of yours rolled for it) and an unwed member of theirs who moves to you, rolled for it if they have none; `wedAt` = the save's time; then `married` is deleted;
- each vassal with a `wed` gets a spouse rolled of `wed.house`, at the vassal's court.

## What the player sees

- **Your family**, a new box on the Realm screen's Realm tab (`realmscreen.js` `tab_realm`, beside the council box), from the start. One line a person, living only: face (32×40), name, what they are to your lord, and one short state.
  - "Aelis of Ashford · your sister, your heir · at court · Find a match (150 gold)"
  - "Odo · your son · a child (grown in 9 min)"
  - "Maud Varn · your wife · born of House Varn"
  - "Aelis of Ashford · your sister · holds Ashford"
  - Hover a line: age in years, born when, and the reason they are heir if they are.
- **A house's family:** on the house's card on the world map (`campaign.js` near line 1429) and in the Houses tab's row for that house, one line under the lord: small faces and first names, the heir marked: "Wife Maud · heir Robert (young) · Edith · brother Odo". Hover a face for name, age and relation.
- **The marriage line** in a house's actions names the match, with "Choose who" when there is a choice.
- **The place card** gains "Give it to your sister Aelis" buttons beside today's vassal and knight buttons.
- **Heralds, each once:** a child born to your family; a kin of yours grown; a death in your family; a house's lord dead of age and his heir; your last tie with a house ended. Births and deaths in houses' families are log lines. The chronicle writes marriages, births and deaths of lords and heirs, and every one of your family.
- Lines that change wording: the 'father' grudge by relation (rule 7); "Young Edwin Varn" names come from the family.

## The bloat test

| New thing the player must learn | Could it be a line on something that exists? |
|---|---|
| The Your family box | It is a box on an existing tab, not a screen. It could have been lines in the council box, but kin are not councillors and the council box is already full. Keep it a box. |
| A house's family line | Is a line, on the house card and the Houses row. |
| Who a marriage joins, "Choose who" | The marriage line exists; it gains names. "Choose who" shows only when there is a choice. |
| "Find a match" | A new button, only on unwed grown kin. It is the one way to an heir when no great house is warm to you. If the creator says no to lesser matches, it goes. |
| Giving a place to kin | Buttons on a card that already offers the place to vassals and captains. |
| Ages and bands | No number on the line: a word for children ("a child", "grown in 9 min") and "old"; years only on hover. |
| Heralds | Five kinds, each said once. |

No new screen, no new tab, no new number on a line.

## Rules that stay

- What a tie between houses does (+40, betrayal, tribute, leagues, Carrow's deed) and every opinion number; dowries; the opinion a match needs (25) and at which a house proposes (45).
- A house's temper (`H.trait`) is the house's, not its lord's, in V2-2: the AI does not change with a new lord yet (V2-6 does that).
- A lord falling in battle: the herald, the grudge's weight, 900 seconds of mourning.
- Vassal opinion, wants, marriage warmth and the rule that a wed vassal will not march on their spouse's house.
- Your lord's wounds, capture and ransom.
- The world a seed makes (rule 1).

## Numbers (`PEOPLE_T`, one exported table in `people.js`; every value a draft)

| Key | Draft | What it does |
|---|---|---|
| `ADULT` | 16 | Years at which a child is grown |
| `CHILDHOOD` | 1500 s (25 min) | Game time from birth to grown (the design: 20 to 30 min) |
| `ADULT_YEAR` | 600 s (10 min) | Game time an adult takes to age a year |
| `bands` | 4, 16, 30, 55 | Where infant, child, young, grown and old begin |
| `elderChance`, `elderGap` | 0.4, [22, 30] | A living parent of the lord, and how much older |
| `wedFrom` | 25 | A lord this old may start the campaign wed |
| `spouseChance`, `spouseGap` | 0.85, [-8, +3] | A starting spouse, and their age against the lord's |
| `spouseFromHouse` | 0.5 | A starting spouse born of another house in the campaign |
| `children` | 0: 0.15, 1: 0.35, 2: 0.3, 3: 0.2 | Starting children of a wed lord |
| `firstChildAge`, `childGap` | [20, 30], [2, 5] | The eldest's age below the younger parent; the gap between children |
| `siblings`, `siblingGap` | 0: 0.35, 1: 0.45, 2: 0.2; [-12, +8] | The lord's brothers and sisters, and their age against his |
| `familyMin`, `familyMax` | 4, 7 | Living members of a house's family at the start |
| `playerHeirAge` | [18, 26] | Your brother or sister at the start |
| `kinMark` | 15 | A kin vassal's lasting "Of your blood" |
| `lesserMatch` | 150 gold | A match into a lesser family, the same for everyone |
| `fertileTo` | 42 | The wife's age after which no more children |
| `firstBirth`, `birthGap`, `birthChance` | 480 s, [720, 1200] s, 0.7 | When children come |
| `childrenMax`, `familyCap` | 4, 12 | Children to a couple; births stop at this many living in a family |
| `span` | [64, 82] years | Age at which a family member dies of age |
| `firstAgeDeath`, `ageDeathSpread` | 100 min, [0, 40] min | Nobody dies of age before this; how a raised span is spread |
| `mournAge` | 600 s | A house's mourning after a death from age |

**The bar** (set before measuring): over 20 seeds run passive to 180 minutes, the first death from age falls between 100 and 150 minutes in at least 16 of them, and before 100 in none; each house's family is 4 to 7 at the start and 5 to 12 at 180 minutes; at least one child is grown by 180 minutes in most houses with a wed couple. Tune `span`, `elderChance` and the birth numbers to meet it; change nothing else for it.

## Checks (a new "Families" group in `src/checks.js`)

1. Every living great house has a family; exactly one member is its lord, `H.lordPid`; `heirOf` names a living member other than the lord, or a cousin is made.
2. At the start, each house's family is `familyMin` to `familyMax` living; yours is your lord and one heir.
3. Every `spouse` is mutual, both alive, a man and a woman, same `side`; `wedAt` is set.
4. `married(w, h)` is true exactly when a living couple joins family 0 and house `h` as rule 6 says and the tie is not betrayed; no `dip` entry has a `married` field.
5. Every child's parents exist; it was born after their `wedAt`, or before the campaign; it is at least 16 years younger than each parent.
6. `age` only rises; anyone whose `t − born ≥ CHILDHOOD` reads grown; nobody without a `family` has a `born`.
7. Nobody has died of age before `firstAgeDeath`; your lord has never died of age; everyone who died of age had `age ≥ span`.
8. When a house's lord died, the new lord was `heirOf` just before; `H.lord` matches the new lord (V2-1's check 3 still passes).
9. A kin vassal is never in a faction, a rising, or a defection.
10. No family code calls `w.rand()` (a fresh campaign on a fixed seed gives V2-1's check 10 numbers unchanged until the first lord falls in battle).
11. An old save loads: the V1 fixtures and the V2-1 reading fixture migrate, every house has a family, a house that was `married` is tied by a real couple, every wed vassal has a living spouse.
12. A save and reload gives back every family, field by field.

## Done means

- `checks()` 0 fails on a fresh campaign and the Lord, Count, Duke and King test worlds; the Families group passes; V2-1's People group still passes.
- **The measured run** (passive, 20 seeds, to 180 minutes; `tools/housesim/` or a passive campaign) meets the bar, with the table of first age deaths, family sizes and births in the report.
- **Played by hand,** your own clone and port: a fresh campaign: the Your family box with your lord and heir; a match proposed to a house (the named line, "Choose who" if offered), the spouse arriving in your box; "Find a match" for your sister; a child born and, by fast-forward (`w.time` moved on by script, said so), grown; a place given to a kin, and that kin vassal not joining a faction (by script, said so). On the Duke test world: a house card's family line; a house lord's death from age (aged by script, said so) and the heir's herald; war declared on a married house and the tie betrayed. Screenshots of each card and line.
- A V1 save (both fixtures) loads by the menu and plays five minutes with no console error.
- `DESIGN_NOTES.md`: "Families", with the table, the line of succession and the rule of who moves.
- The report lists what was played by hand, what was set up by script, and what was not seen.

## Build order (commit and push after each; `git pull --rebase origin main` first)

1. **The record and the roll.** `PEOPLE_T`; `roll`; `age`, `bornAt`, bands; `rollFamilies` for houses and you; names; `heirOf`; the save migration (rule 9) without the marriage parts. Nothing shown yet. Checks 1, 2, 5, 6, 10, 12, and 11 without its marriage parts.
2. **Ageing and death.** The tick (`tickPeople`, every 5 seconds from the World's tick, beside `tickVassals`); spans with the first-death floor; death from age and what it leaves; `lordFell` by `heirOf`, the grudge's relation, `HEIRS` gone. Checks 7, 8.
3. **Marriage between people.** `married` in place of the flag at every read; proposing and being proposed to with named matches and "Choose who"; betrayal; a spouse's death; vassals' matches; the migration's marriage parts. Checks 3, 4, 11.
4. **Lesser matches, births, growing up.** "Find a match"; the houses' steward rule; births; heralds. Check 9 with step 5's kin vassal if easier there.
5. **What the player sees.** Your family box; house family lines; faces by band with every fallback; the place card's kin buttons and kin vassals (rule 5). Check 9.
6. **Measure and play.** The seed run against the bar; the play by hand; `DESIGN_NOTES.md`; the report.

Commit after each step so nothing is lost, but do not stop to load the game and run `checks()` between steps: build all the steps, then make one pass (the pages, `checks()` on every test world, the play by hand), then revise what it finds (`HOW_WE_BUILD.md` section 9). Check mid-way only if a step the rest stands on looks wrong.

## Art needed

**54 portraits** (2D, Codex), plus nothing else: heraldry already covers infants.

| Set | Pictures | Count |
|---|---|---|
| Each of the six houses (Varn, Carrow, Stonemere, Wyndham, Penhallow, Dunmore) | child boy, child girl (about 10), young man, young woman (about 22), man, woman (about 40) | 6 × 6 = 36 |
| Your house | the same six | 6 |
| Old people, shared by every house | old man ×2, old woman ×2 (about 65) | 4 |
| Lesser families (married-in spouses, rolled cousins' spouses) | young man, young woman, man, woman, two of each | 8 |

By age: 14 children, 18 young adults, 18 grown adults, 4 old. By sex: 27 men and boys, 27 women and girls.

- **Kin must look related.** Each house's six share one family look, taken from its lord's portrait and brief (`assets/art/BRIEFS.md` 1.1 to 1.6) so they sit beside him: the same hair colour (going grey only in the old set), complexion, eye colour and one strong feature (Varn: dark hair, lean face, strong brow; Carrow: broad, practical, brown hair; Stonemere: heavy jaw and deep-set eyes; Wyndham: dark hair, fine features; Penhallow: heavy jaw, round face; Dunmore: fair tousled hair, open face). The children must read as the young of those adults. What varies within a house: age, sex, and dress by age (a child's tunic, a young knight's or lady's best, a grown lord's kit). Your house: kin of `player.png` and `player-f.png` (look at both; if they differ, match `player.png` until V2-7's lord creator decides).
- **House colour** shows in the clothing and the background, as section 1 does. The old set and the lesser families wear **no house colour**: browns, greys, undyed wool, so any house can use them (as BRIEFS 6.7's captains). Spouses born of a great house use that house's set, so a Stonemere wife at Varn's court looks like a Stonemere.
- **Size and framing.** Files 768×960 (4:5), opaque, framed exactly like section 1 (head and shoulders to mid-chest, three-quarter view, face in the upper middle). They are shown at **32×40** in Your family and on the house's family line, **56×70** on a house card when one of them is lord, and **64×80** on a herald card. The face must read at 32×40: plain backgrounds, strong light on the face, nothing busy at the edges. They are sometimes shown mirrored, so nothing that reads wrong flipped (no lettering, no sword in one particular hand that matters).
- **Where on screen:** the Realm screen's Realm tab (Your family), the world map's house card and the Houses tab (a house's family line), and the herald card (births, deaths, successions, ties ended).
- Files go to `assets/art/portraits/family/` with the names in rule 8. The game falls back to initials until each lands, so they can arrive in any order; do the six houses' grown and young sets first (heirs and new lords show most).

## For the creator

1. **Who inherits first?** **Decided by the creator, 2026-11-28: the eldest child, son or daughter alike.** Recommendation was: the eldest child, son or daughter alike. The game already has women lords (Carrow, Wyndham), and one rule is simpler to read. The other choice is sons before daughters. The spec is written on the recommendation.
2. **Lesser matches** (a match with a family of no house, for 150 gold, no tie): **decided by the creator, 2026-11-28: yes** ("i like lesser match"). Without them a player whom no house likes cannot get an heir, and houses would need the same way out; with them, marrying into a great house is the dearer, binding choice. The spec is written with them.
3. **Matches are between a man and a woman,** since children come only from marriages here. Recommendation: keep it so in V2. The spec is written so.
4. (For V2-7, not blocking.) Your lord is a man until the lord creator lets you choose; families roll the same either way.

## Where the spec is silent

Choose the simplest thing that keeps the goal, and list every such choice in the report. Choices already made here, for the reviewer:

- Captains, vassals not of a family and sellswords do not age in V2-2 (their succession is V2-6's).
- Houses do not marry each other in V2-2: a house's opinion of another house does not exist until V2-3. They marry you and lesser families.
- Kin do not captain armies or sit on the council until V2-5 and V2-3, for you and for houses alike.
- A married-in spouse never inherits; a child lord needs no regent.
- Norrhold's king and the jarls get no family until V3.
- An infant's face is the house's heraldry rather than a baby portrait.
- A broken house's family flees the realm with its lord (they stay records, `alive`, with `side: null`), except those married into another house, who stay where they are.
