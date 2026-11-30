# Spec: relationships (V2-3)

Opus, 2026-11-28, for a Sonnet builder. Source: `V2_V3_DESIGN.md` (V2 section 5, section 4's last line "a house's kin can disagree with their lord", and "More decisions": succession, "a house changes when its lord does"), `V2_V3_BUILD_PLAN.md` V2-3. Its questions decided by the creator on 2026-11-28 (last section); not yet reviewed by a second designer. **Needs V2-1 and V2-2 built first** (`specs/V2_1_CHARACTERS.md`: every person a record in `w.people` with `pid`, `kind`, `side`, `marks`, `memory`; `specs/V2_2_FAMILIES.md`: families, `spouse`, `parents`, `family`, `bornOf`, `heirOf`, `married(w, h)`, `roll(w, pid, k)`). V2-4 (`specs/V2_4_ACTIONS.md`) builds on this one.

**Two batches, each one builder's** (section 12): **V2-3a**, the one opinion model at every read and write site, everyone's view and the People tab, checked by the day-one bar; then **V2-3b**, the ties, insults and heralds. Sections 1, 2 ("day one" column), 5 and 7.1 are 3a; sections 3, 4, 6, 7.3 and section 2's "with ties" column are 3b.

## Why

- The creator: character "adds depth … especially later in the game as you manage vassals … like in Bannerlord / Warband where that matters more." Relationships and succession are where V2 spends. The design: "Opinion between any two characters who have met, with every reason shown, reusing what the vassal screen does today. Three named ties: friend (from fighting side by side, or favours kept), rival (from slights, a lost duel, a town taken), and spouse or kin. No longer list." And: "A house's kin can disagree with their lord, which gives openings: a brother who would back you."
- The plan's test: "does a tie ever change what the player does? If not, it is a number." Section 6 below answers it with six cases; any tie rule that answers none of them is cut.
- **What the code does today (read on `main`, 2026-11-28).** There are two models of opinion and a third thing that is not opinion at all:

| Who thinks of whom | Where | How it works |
|---|---|---|
| A house of you | `w.dip[h].opinion`, `diplomacy.js` | One number. Every 10 s `thinkDiplomacy` moves it 12% of the way toward `target(w, h)`, a sum of standing facts (temper base, marriage +40, alliance +20, war −40, border −10, broken word ×15, grudges, gift, envoy, kin, strength, common enemy). Gifts, events and deeds **jump** it (`+12`, `−15`, `+10` …) and the pull toward `target` wears each jump away within about three minutes. No reasons are kept; the Houses tab shows "Friendly (34)". |
| Your vassal of you | `opinion(w, v)`, `vassals.js` | A list of reasons, shown on hover: temper, dues, levies, council, want, war on kin, feud, claim, envy, strength, and **marks** (`v.marks`: `{ n, text, at, fade }`) that fade evenly to nothing. The total is the sum. |
| A house of another house, or of you | `H.grudges`, `diplomacy.js` `grudge()` | Not opinion: a list of wrongs (`took`, `burned`, `beaten`, `captain`, `father`, `broke`), each fading, against a side (`g.by`, you when missing). Houses decide wars, leagues and the pounce on these and on nothing else about each other. |

Houses have no opinion of each other at all, nobody but your vassals has an opinion of anyone, and nothing is a tie between two people except a vassal's `feud` and V2-2's spouses.

**The goal: every person holds an opinion of every person they have met, as one list of reasons that adds up to the number, and three ties (friend, rival, spouse and kin) that each change what someone will do; the houses decide by that opinion and those ties, exactly as they decided before until a tie or a new reason says otherwise.**

## 1. The one model

All of this lives in a new file, `src/world/opinion.js`. Every number is in `OPINION_T` (section 10). `BASE` and `GRUDGES` move into it from `diplomacy.js` unchanged and are re-exported from `diplomacy.js` so nothing that imports them breaks.

### 1.1 `opinionOf(w, a, b, at = w.time)`

`a` and `b` are people (records from `w.people`, or `pid`s). Returns `{ total, why }`, where `why` is `[[n, text], …]` sorted by size, biggest first, and `total` is their sum clipped to −100 … 100: **the shape `opinion(w, v)` returns today**, so every view that draws a vassal's reasons draws anyone's. It adds up four kinds of reason, in this order:

1. **Nature:** how `a` meets the world.
   - A house's lord: `BASE[H.trait]` ("Raider by nature"). (V2-6 moves temper onto the lord; until then it is the house's.)
   - Your vassal: `TEMPERS[a.temper].base`, as today.
   - Anyone else: 0, no line.
2. **Standing:** facts between `a`'s side and `b`'s side, worked out each time and never stored. Section 1.2 lists every one.
3. **Marks:** what `a` remembers of `b` (section 1.3).
4. **Ties:** friend, rival, spouse or kin between `a` and `b` (section 3).

`opinionOf` is the only way any code reads an opinion. The old names stay as thin wrappers, so their callers do not change:
- `opinion(w, v, at)` in `vassals.js` becomes `opinionOf(w, v, lordOf(w, 0), at)`.
- `houseOpinion(w, h, of = 0)` (new, exported from `opinion.js`): `opinionOf(w, lordOf(w, h), lordOf(w, of)).total`. It replaces every read of `w.dip[h].opinion` (section 2).

**Cache.** A house reads its opinion of you many times a think. Keep a cache keyed by `a.pid + ':' + b.pid`, cleared whenever `w.time` has moved on by 1 second or more, and whenever a mark or tie is added or removed. `at` other than `w.time` (the vassals' five-minute outlook) is never cached.

### 1.2 Standing reasons

Each is one line of `why`. The words are what the hover shows.

**A house's lord about the lord of another side** (today's `target()`, line by line; `married` is V2-2's `married(w, h)`):

| Reason | n | Toward | Words |
|---|---|---|---|
| A marriage tie between the houses | +40 | you (V2-4 widens it to any two houses) | "Your houses are joined by marriage" |
| Allied | +20 | you | "Allied with you" |
| Their house is your vassal | +10 | you | "Sworn to you" |
| The kingmaker charter | `chartered(w, 0, 'kingmaker').opinion` | you | "The kingmaker's word" |
| A walled place handed back for the claim | `CROWN_T.warm` | you | "You handed back {place}" |
| At war | −40 | any side | "At war with you" / "At war with {house}" |
| In the league against you | −15 | you | "Leagued against you" |
| Bordering, not allied or married, not in the league | −10 | you | "Your lands press on theirs" |
| Broken word, per time | −15 × `d.broken` | you | "You broke your word ({n} times)" |
| Your vassals wed into the house | `kinWarmth(w, h)` | you | "Their kin are your vassals" |
| Your envoy | `seatPower(w, 'envoy')` | you | "Your envoy's smooth words" |
| You are more than twice as strong | +15 / −5 / +5 by temper, as `target()` | you | "Your strength" |
| At war with a house they are at war with | +10 each | any side | "You both fight {house}" |

"Toward you" means: only when `b` is your lord, because only you have alliances, vassal houses, a league, charters, an envoy and broken-word counts. "Any side" means for any two houses' lords as well. A house's lord therefore has an opinion of every other house's lord from day one: their wars and common enemies. Nothing reads it until section 4 and V2-4.

**Your vassal about your lord:** every line `opinion(w, v)` adds today (temper, dues, levies, council, want, war on kin, unjudged feud, claim, envy, strength, works, decrees) except marks, which are section 1.3. Moved, not changed.

**A member of a house's family who is not its lord** (kin, spouse, children aged 10 and over: "grown enough to have a view"), about the lord of another side:
- the house's standing lines above, in full ("At war with you": they are of that house);
- the **house's wrongs** (the marks the lord holds of kinds in `GRUDGES`, section 1.3) at `OPINION_T.kinShare` (one half), under "Their house: {words}" ("Their house: you took Wick");
- and none of the lord's nature. Their own marks and ties come on top.

So a brother shares his house's quarrels, by half, and differs from his lord by what he himself has seen and who his friends are. That is how kin disagree (section 5).

`kinAge` never applies to a lord. A child who is lord of a house holds his house's nature, standing and grievances as any lord does.

**Your own family, captains and sellswords** about anyone: no standing lines. Only their marks and ties. (Your captains and kin are yours: what they feel about you is what you have done to and with them.)

### 1.3 Marks: one list for every memory

A mark is `{ of, n, text, at, fade, kind?, place? }` on the person who holds it, in `p.marks` (V2-1 kept vassals' `marks` on the record; every person now has the field, `[]` when empty).
- `of` is the `pid` of the person it is about.
- It fades evenly from `n` to nothing over `fade` seconds (`Infinity`: never), and marks of the same `text` about the same person add up, **exactly as vassal marks do today** (`vassals.js` `opinion`, the `sum` map).
- `kind` is set on a **grievance** (below); `place` names a place where there is one.

Three functions write marks, and nothing else does:
- `markOn(w, holder, about, n, text, fade, extra = {})`: the general one.
- `mark(w, v, n, text, fade)` (`vassals.js`): unchanged signature; it becomes `markOn(w, v, lordOf(w, 0), …)`.
- `grudge(w, h, kind, place, by)` (`diplomacy.js`): unchanged signature. It writes a mark on `lordOf(w, h)` about `lordOf(w, by)` with `kind`, `place`, `n = GRUDGES[kind].n`, `fade = GRUDGES[kind].fade` and `text = GRUDGES[kind].why(place)`. The guards stay (no bandits, no invader, not against itself), and so does "ten at most against any one side, the oldest that is not a father's dropped first".

**Grievances.** A mark whose `kind` is a key of `GRUDGES` (`took`, `burned`, `beaten`, `captain`, `father`, `broke`) is a grievance. V2-4 adds `shamed` and `harm`; nothing else is one. Two readers work on grievances alone:
- `grudgeWeight(w, H, by)` keeps its name and its meaning: the live weight of grievances `H`'s lord holds about `by`'s lord. Same formula as `live()` today.
- `wantsBack`, `grudgeLines` and `tauntFor` read grievances as they read `H.grudges` today.

**When a lord changes, the marks go with the house** (until V2-6 writes the real rule of succession; say so in a comment):
- When `setHouseLord` (V2-1) makes a new lord of house `h`, every mark the old lord held about anyone outside his own family is copied to the new lord. V1 keeps a house's grudges when its lord falls, and this keeps that.
- Every mark held **about** the old lord by anyone outside his family is moved to be about the new lord. Other houses' wrongs against Varn stay wrongs against Varn.
- `lordFell`'s `father` grudge is written after the copy, as today; its "drop every older `father` grudge" line drops the copied `father` marks.

**Jumps become marks.** Every place that adds to or takes from `w.dip[h].opinion` today becomes a mark on `lordOf(w, h)` about your lord. Its `n` is the jump, and its `fade` is `OPINION_T.jumpFade` (150 s) unless the table in section 2 names another. 150 s is chosen so that a jump weighs, over its life, what it weighed under the old 12%-a-tick pull (`n / 0.0128` ≈ 78·n point-seconds against `n · 150 / 2`). Where a jump only hurried the number toward a standing reason that now applies at once, it is dropped (section 2 says which). Where the old code set a floor or a ceiling (`Math.max(d.opinion, 20)`), the mark's `n` is whatever lifts or lowers the total to that line at that moment, or none if it is already past it.

**`d.gift` and `d.envoy` become marks.**
- A gift to a house is one mark "Your gifts", `n = OPINION_T.giftHouse` (30: today's +12 jump and +18 to `d.gift`), fading over `jumpFade`. The marks of one text add up, and are capped at 45 in all (today's `d.gift` cap).
- The envoy's answer is a mark "Remembers your gift to their envoy" or "Remembers your cool answer to their envoy", `n = ±ENVOY.warmth`, fading over `ENVOY.fade`.
- `envoyLine` reads that mark.

**No more drift.** `thinkDiplomacy` no longer moves `d.opinion`, and no longer wears `d.gift` down. Standing reasons count in full at once. Marks fade by their own clocks. `d.opinion` and `d.gift` are removed from `startDiplomacy`, `beginPart2` (world.js line ~2254) and the save.

## 2. A rewrite of how houses decide: every place that reads opinion or grudges

Line numbers are `main` on 2026-11-28; find each by the code quoted. **"Day one"** is what each place reads after build step 1. That step changes only where opinion is kept, so the houses decide as V1 did (the day-one bar, section 10). **"With ties"** is what it reads after step 3, where ties start to change behaviour on purpose. A place with "same" in that column does not change again.

Two new readers, both in `opinion.js`:
- `houseOpinion(w, h, of = 0)`: section 1.1.
- `illWill(w, h, of)`: the grievance weight `h`'s lord holds about `of`'s lord (`grudgeWeight`), plus `OPINION_T.rivalIll` (20) if they are rivals. Rival marks are not grievances, and on day one there are no rivals, so on day one `illWill` equals `grudgeWeight`.

### Decisions (what a house or a vassal does)

| Where | Today it reads | Day one | With ties |
|---|---|---|---|
| `diplomacy.js` `friendlyToYou` (keeps a house out of a league against you, and out of answering a call to arms against you) | `d.opinion >= 25` among allied, married, vassal, backs, paid | `houseOpinion(w, h) >= 25` | also true if its lord is your **friend**; false if its lord is your **rival**, whatever else (section 4, R1) |
| `diplomacy.js` `leagueReason` | `grudgeWeight(w, H, side) > 0` → "you have wronged them" | same | `illWill(w, H.index, side) > 0`; and no reason at all against a side whose lord is the house lord's **friend** (F1) |
| `diplomacy.js` `formLeagues` | each free house picks its strongest reason | same | a house never joins a league that already holds its lord's **rival** (R1); `rivalLeague` and `leagueAgainstYou` drop the later of two rivals from `join` |
| `diplomacy.js` `offerFrom` (a house proposes) | marriage at `d.opinion >= 45`, alliance at `>= 40`, tribute demand by strength | `houseOpinion` at the same lines; the `w.rand()` draws stay where they are | same; and no proposal of any kind from a **rival** |
| `diplomacy.js` `actions` / `act` (what you may propose) | alliance `>= 35`, marriage `>= 25` | `houseOpinion` | same |
| `diplomacy.js` `canCall` (a sworn house answers your call) | `d.opinion < -10` refuses | `houseOpinion` | a **rival** never answers |
| `diplomacy.js` `protectedFrom` (a house will not war on you) | truce, allied, married, vassal, or `d.opinion > 30`, or `keepsPeace` | `houseOpinion > 30` | also while its lord is your **friend** (F1), and for `insultWait` after he insults you (F1a) |
| `pounce.js` `mayWarOn` | `vassalOf === 0 && d.opinion > -20` holds a house off a sworn house; `protectedFrom` | `houseOpinion(w, h.index) > -20` | also false on a side whose lord is the house lord's **friend** (F1), for any side, not only you, and on a side he insulted less than `insultWait` ago (F1a) |
| `rivals.js` `thinkWars` prey score | `× (1 + min(0.5, grudgeWeight(w, h, i) / 40))` | same | `illWill` in place of `grudgeWeight`; and a **rival** side's places `× OPINION_T.rivalPrey` (1.5) and its odds line lowered by `OPINION_T.rivalOdds` (R2); a **friend's** side is still reckoned, and its want, at `insultPrey` and `ODDS.win`, insults rather than declares (F1a) |
| `rivals.js` `cornered` | `grudgeWeight(w, h, o.index) > 0` (a wrong, or a host at its places) | same | `illWill > 0` |
| `rivals.js` `preyScore`, `choosePlan` | `wantsBack` (a `took` grievance) | same (grievance marks) | same |
| `peace.js` `wouldAccept` | the war score and weariness | same | a **rival** takes no white peace and no `return` from his rival unless he is behind (R2: "Not while you live") |
| `threat.js` bad terms | you: `d.opinion < THREAT.bad` or `grudgeWeight > 0`; two houses: a grudge either way | `houseOpinion` for you; `grudgeWeight` for houses | `illWill` either way; **rivals** are always on bad terms |
| `crown.js` `DEEDS.marriage.possible` | no `father` grudge against you in `H.grudges` | no `father` grievance held by its lord about your lord | same |
| `crown.js` die-hards (the pretender's men) and `coldest` | `d.opinion < CROWN_T.cold`, sorted by `d.opinion` | `houseOpinion` | same |
| `vassals.js` `tickVassals`, `tickFaction`, `claimant`, `defectToKin`, `arrestOdds`, `demand`; `claims.js`; `alerts.js` | `opinion(w, v).total` | `opinion()` is now the wrapper: same numbers | a **friend** never joins a faction, refuses dues, rises or defects (F1); a **rival** of a faction member joins no faction he is in (R1) |
| `vassals.js` `claimant` | sorts houses by `d.opinion` | `houseOpinion` | same |
| `captains.js` `lordFell` | clears the old `father` grudges, adds one | same, on marks (section 1.3) | the heir becomes the **rival** of the lord whose side killed his father (section 3.2) |
| `events.js` `scheme` (`turncoat`) | any captain of yours | same | never your **friend** |
| `diplomacy.js` `claimLeague` (the league against your pressed claim) | `declareWar(h, 0, true)` for every house against the claim | same | forced, not chosen: friendships with you end openly first, hostages go home, and R1 does not bind it (F1b) |
| `trial.js` (a trial offered, refused, won) | `d.opinion` | marks (section 2, "Writes") | same |

### Writes: each becomes a mark (section 1.3), about your lord unless said

| Where | Today | Mark: `n`, words, fade |
|---|---|---|
| `diplomacy.js` `thinkDiplomacy` | drift toward `target`, `d.gift −= 1.5` | removed |
| `tendEnvoy` `answer` | `d.envoy`, jump `±10` | one mark, `±ENVOY.warmth`, fade `ENVOY.fade` (the jump is folded into it) |
| `offerFrom` declines | `−5` (marriage, terms), `−3` (alliance) | "Turned away", `−5` / `−3` |
| tribute refused / paid | `−15` / `+15` | "Refused my demand" `−15`; "Paid what I asked" `+15` |
| `answered` (a call answered) | `−2` or `−5` | "Called to your host", same `n` |
| `act` riders paid | `+5` | "Paid to turn back", `+5` |
| `act 'vassal'` | floor at 20 | "Took your peace on their knees", sized to the floor (section 1.3), fade 600 |
| `act 'gift'` | `+12`, `d.gift += 18` (cap 45) | "Your gifts", `OPINION_T.giftHouse`, capped |
| `act 'ally'` | `+10` | dropped: the standing +20 counts at once |
| `act 'marry'` | `+30` | dropped: the standing +40 counts at once |
| `act 'tribute'` (you demand) | `−20` | "You demanded tribute", `−20` |
| `act 'war'` on a truce or tie | every other house `−10` | on every other house's lord: "Broke your word to {house}", `−10` |
| `crown.js` `handedBack` | `+30` (and standing +30) | dropped: the standing line counts at once |
| `world.js` ~1548, a place of theirs taken | `−8` | "You took {place}", `−8` (beside the `took` grievance, as today) |
| `world.js` ~1676, a ransom you took for their men | `−5` | "Ransomed their men", `−5` |
| `world.js` ~2244, every house sworn at the crowning | floor at 40 | "Swore to the crown", sized to the floor, fade 600 |
| `world.js` ~2400, a place given to a house | `+20` | "Given {place}", `+20` |
| `world.js` ~2551, allied at your vassals' demand | `+15` | "Made your ally by your vassals", `+15` |
| `world.js` ~2576, a faction's king | ceiling at 0 | "Named king by your vassals", sized to the ceiling, fade 600 |
| `world.js` ~2614, a spy caught | `−10` | "Caught your spy", `−10` |
| `events.js` knight feasted, tournament won, pilgrims | `+3`, `+6`, `+2`, every house | on every house's lord, same `n`, the event's words ("Heard of your table") |
| `events.js` toll fight / shared | `∓8` | same `n` |
| `events.js` coronation | `+10`, `+5`, `−4` | same `n` |
| `works.js` cathedral | `+10`, capped at 100 | "Your cathedral", `+10` |
| `outlaws.js` king broken | `+T.thanks` | "Broke the outlaw king", `T.thanks` |
| `vassals.js` `interact 'marry'` | the house `+8` | "Matched with your vassal", `+8` |
| `diplomacy.js` `claimLeague` | sets `married: false` | V2-2 has made marriage a tie of people: leave the couple married and set `betrayed` (V2-2 rule 6) |
| `trial.js` ~205, a trial refused | `+t.refused` | "Refused my trial", same `n`, fade `jumpFade` |
| `trial.js` ~233, a trial won | `+t.respect`, kept | "Beat us fairly in the trial of arms", `t.respect`, fade `Infinity` |
| `trial.js` ~245, no grudge for the trial's dead | filters `H.grudges` | no mark of a `GRUDGES` kind and no slight is written for that battle; `lordFell` makes no rivalry for a lord who falls in it |

### Displays (read `houseOpinion`; no other change on day one)

- `realmscreen.js`: the Realm tab's houses lines (~371), the steward's advice (~454 to 459), and the Houses tab "Feeling" (~778).
- `campaign.js`: the house card's mood (~1444) and grudges line (~1447, `grudgeLines`).
- `muster.js` ~262: the cooling note.
- `runlog.js` ~96: the opinion column.

**Hover reasons.** Hovering the Feeling cell or the house card's mood shows `why` as the vassal hover does: "+40 Your houses are joined by marriage · −10 Your lands press on theirs · −12 You took Wick". It replaces the grudges line on the house card, whose lines are now among the reasons.

Search before you finish: `grep -rn "\.opinion\b" src`. Nothing may read or write `w.dip[…].opinion` once step 1 is done. The checks file's own uses become `houseOpinion`.

## 3. The three ties

`tieOf(w, a, b)` returns `'spouse'`, `'kin'`, `'friend'`, `'rival'` or `null`, in that order of looking (a brother can also be a rival; a husband cannot). Spouse and kin come from V2-2's fields and are never stored. Friend and rival are kept in one saved list, `w.ties = [{ a, b, kind, at, why }]`, with `a < b` (pids), `why` the words of how it began ("since the field at Rookdale", "since you took Wick").

| Tie | In `opinionOf`, each way | Words |
|---|---|---|
| Spouse | `+OPINION_T.spouse` (30) | "Her husband" / "His wife" |
| Kin: parent, child, brother or sister (they share a parent, from V2-2's `parents`) | `+OPINION_T.kin` (20) | "His brother" (sister, father, mother, son, daughter) |
| Friend | `+OPINION_T.friend` (20) | "Friends {why}" |
| Rival | `−OPINION_T.rival` (25) | "Rivals {why}" |

Grandparents, cousins and in-laws are not kin: three ties, kept small.

### 3.1 Bonds, and how friends are made

The design: friends come "from fighting side by side, or favours kept". Both leave a **bond**: a mark of `kind: 'bond'`, `n = OPINION_T.bond` (5), fading over `OPINION_T.bondFade` (40 min), written on **both** people about each other. Bonds count in opinion like any mark.

- **Fighting side by side.** When a battle is resolved, fought or auto-resolved (the one place in `world.js` that writes the `beaten` grudge after a field fight, ~1441), every two people who fought on the same side and are alive after it get a bond: "Fought beside {name} at {place}". Who fought, today: each side's riding lord (`a.lord`), and the captain of each army in it (`a.captain`). V2-5's "who rides with this host" row adds everyone on it, and this rule needs nothing more from V2-5. Lost battles bond too: men who ran together remember it.
- **Leagues.** When a league's host (yours to fear, or a league against a house) wins a battle or takes a place, every two lords of its members get a bond: "Stood together against {side}".
- **Favours kept.** Every call of `owe(w, v, why)` (`vassals.js`: a gift when they wanted gold, a good match, a feud judged for them, a place granted, a pardon) writes a bond between the vassal and your lord: "{why}". A ransom paid for a captain (`tickRansoms`, the accept that brings your captain home) writes one between him and your lord: "Ransomed by you". V2-4 adds its own (sponsoring a feud, standing surety, fostering).

**A friendship begins** when two people, neither spouse, kin nor rival of the other, each hold at least `OPINION_T.friendBonds` (2) live bonds about the other, and each one's opinion of the other is at least `OPINION_T.friendAt` (30). `tickTies(w)` looks every 30 s, and once at once after any bond is written. No one has more than `OPINION_T.friendsMax` (3) friends; at the cap, no new friendship forms for them.

### 3.2 Slights, and how rivals are made

A **slight** is a mark written with `slight: true` in `markOn`'s `extra`. After a slight is written, if the holder's opinion of the one it is about is now `OPINION_T.rivalAt` (−30) or worse, they become rivals (not spouses; kin may). No one has more than `OPINION_T.rivalsMax` (3) rivals; at the cap, no new rivalry forms.

The slights (the design's "slights, a lost duel, a town taken"):

| Slight | Holder → about | The mark |
|---|---|---|
| A place taken | the lord of the side that lost it → the lord of the side that took it (the `took` grievance) | as `GRUDGES.took` |
| A place of your vassal's taken by a house | the vassal → that house's lord | new: "Took {place} from me", −12, fade 3600, kind `took` |
| A village burned | as the `burned` grievance | as `GRUDGES.burned` |
| A lord killed in battle | the heir, now lord → the killer's side's lord (`father`) | as today, and **always** rivals whatever the opinion (a friendship between them ends first) |
| A lost duel, the loser living | the loser → the winner | new: "Beat me in single combat at {place}", −15, fade 3600. `battle.js` `duelTick` knows the winner; if the battle's report does not carry the duel's two champions out to the world, add `duel: { won, lost }` (their people) to it |
| A feud judged against | the loser → the winner of the judgement, **and** they become rivals at once (`world.js` `vassalAct 'judge'`, ~2503) | the loser's −20 about you stays a slight too |
| A feud left to burn out | the two feuders become rivals ("have tired of their feud": `tickFeuds`) | none |
| Arrested, banished, put off your council, refused a demand for gold, a war on their spouse's or kin's house | the vassal → your lord | the marks as today, now slights |
| A broken word (`act 'war'` on a truce or tie) | that house's lord → your lord (the `broke` grievance) | as today |

### 3.3 How ties end

- **A friendship ends** when either one's opinion of the other, less the friend line itself, falls below `OPINION_T.friendEnd` (0). It ends **openly** by an insult (F1a, section 4). It also ends **at once, as a betrayal,** when one side declares war on the other's side, or one arrests, banishes, judges against or (V2-4) shames the other. The betrayed one becomes the betrayer's rival, and every other friend of the betrayer holds "Betrayed {name}", −10, fade 1800.
- **A rivalry ends** when both opinions of each other, less the rival line, are `OPINION_T.rivalEnd` (0) or better; or when two vassals are reconciled (`vassalAct 'reconcile'`, today's 80 gold); or (V2-4) when their families are joined by a marriage.
- **Death** ends the dead person's friendships and rivalries (spouse and kin describe the dead and stay).
- Heralds, each once: a friend of yours made, a friend of yours lost (and why), an insult, a rival of yours made. A tie between two other people you know is a log line. Section 7 has the words.

### 3.4 Who has met

`met(w, a, b)` is true when:
- they serve the same side or live at the same court;
- one is a lord of a house the other's side knows (`w.knows(h)` for you; every house knows every house);
- one is of a family whose house the other's side knows;
- or either holds a mark or a tie about the other.

`opinionOf` answers for any pair, and the views show only those who have met.

## 4. What each tie does

Each rule here is a state someone acts on, not a number. Section 6 shows the player acting on it.

**Friend**
- **F1. A friend keeps faith.** While the tie lasts, neither takes up arms against the other's side:
  - no war declared, no pounce (`mayWarOn` false), and no league against the other's side (`leagueReason`);
  - for your vassals: never refusing dues, never in a faction, never rising, never defecting (`tickVassals`, `tickFaction`, `defectToKin`).
  - You may still declare war on a friend's house, or arrest a friend. That breaks the tie as a betrayal (section 3.3), and the confirm prompt says so (`warCost` adds "Lady Carrow is your friend: this ends it, and she becomes your rival"). The honest way out is the insult below.
- **F1a. Wanting war badly enough: the insult** (decided by the creator, 2026-11-28: "yes, but if they want to attack you bad enough, they insult you to end the friendship"). A house lord never betrays a friend; when he wants that friend's side badly enough, he ends the friendship openly first, and warns before he marches.
  - **"Badly enough" is his own reckoning.** `thinkWars` keeps a friend's side in its reckoning (F1 only bars it in `mayWarOn`). The want is there when its best place on that side scores at least `OPINION_T.insultPrey` (2.5) times `PREY_BAR`, where an ordinary war needs 1 times, and his odds there are at least `ODDS.win` (1.25), not merely his temper's line. Then, instead of declaring, he insults his friend. Nothing else makes a house lord insult anyone.
  - **The insult.** The friendship ends at once. It is not a betrayal: no "Betrayed" marks on the insulter's other friends (section 3.3). The insulted one holds a slight by section 3.2's rules: the mark "Insulted me before his court", `OPINION_T.insult` (−15), fading over `insultFade` (3600 s). If that leaves opinion at `rivalAt` or below, the two are rivals, as any slight would make them.
  - **The herald**, at once, in his voice, naming the place he wants: "**Lord Carrow insults you before his court.** 'A friend who sits on Wick, at my border, is no friend of mine. I am done with you.' Your friendship is over. In four minutes his house may come for you as any house may."
  - **The wait.** `h.ai.insulted = { on, at }`. For `OPINION_T.insultWait` (240 s) after the insult, that side stays barred to him in `mayWarOn`, and `protectedFrom` stays true, exactly as if the friendship held. His house arms and gathers in that time as for any war, so its plan names the place. When the wait runs out, the ordinary rules decide: his opinion above 30 still protects you, and his odds and prey must still hold. The herald is a warning, not a declaration.
  - **Your answers in the wait** are the ones you already have: a gift (V1; a gift to him during the wait also takes back his insult mark, V2-4 section 4), a feast (V2-4 section 2.1), or arming the border until his odds fall below his line. Any of them can mean the war never comes. The friendship does not return by itself; it can be made again by the ordinary rule (section 3.1).
  - **You may end a friendship the same way.** A friend's page (section 7.1) has "Insult her": the friendship ends openly, she holds the same slight, and your own war button on her side waits `insultWait` ("You insulted Lady Carrow: you may march in 3 minutes"). Declaring war on a friend's side without it stays a betrayal (section 3.3).
  - Between two house lords it is the same rule, both ways. Vassals do not insult: a vassal's friendship ends by opinion (section 3.3), and F1's bars on refusing and rising lift when it ends.
- **The same way out of every lock** (orchestrator's ruling, 2026-11-29, for the creator to confirm: the played QC found a diplomat could make every house unable to declare war, for good, which fails "being strong or clever must never mean being safe"). Whatever keeps a lord from a side may be broken openly by one who wants war with it by F1a's own measure (`insultPrey`, `ODDS.win`, and no less than his best ordinary prize), or by you: a friendship (the insult), a ward (the child sent home, or taken back, with a cold word), a hostage (sent home, or asked back: the word given up openly, before any blow, so no broken word), a marriage tie made in play (set aside: the couple stay wed, the houses are no longer bound, and the one cast off holds a grievance), an alliance, and a goodwill above 30. A surety truce (V2-4c) will go the same way. One herald names what was broken; one `insultWait` covers all of it; "Needs you" warns while it lasts; a house that has broken off takes no new bond (alliance, match, ward) for half an hour unless mended; a gift in the wait, or his place at your feast, mends it for ten minutes (alliance and tie stand again; children and hostages sent home stay home). Every lock broken adds its own slight on the one broken with, and each but a friendship its own mark from every other lord, so stacking locks buys time and warning, never safety. Truces, a trial's honour, a knee, your claim's answers, born kin and marriages from before the campaign are not locks of this kind.
- **F1b. A pressed claim ends it openly.** When `claimLeague` puts a house into the league against your claim, any friendship between its lord and yours ends at once, as an insult would end it, but with no slight on either side. One herald lists them all: "Lady Carrow will not have you for king. Your friendship ends with the claim." Hostages held between you and that house go home, with no broken word on either side. R1 does not apply to the league against your claim: it is forced, not chosen. Two rivals in it each hold "Made to stand beside {name}", −5. A marriage tie between that house and another house holds no member back from it. Check 8 excepts the league against your claim.
  (Backing the claim stays as the crown spec made it: by deeds, never by friendship.)
- **F2. A friend sends word.** A friend of yours who lives at a house's court and is not its lord tells you what that house means to do:
  - On that house's card and its Houses tab row, a line built from its mind (`h.ai.stance`, `h.ai.plan`, `h.ai.eye`): "Odo Varn tells you: Varn arms. Its host gathers at Stowe for Wick." When there is nothing to tell: "Odo Varn tells you: Varn builds, and means no war."
  - One herald for each plan of that house that names a place of yours (once per plan, however long it stands), or when the house joins a league against you: "Word from Odo Varn: his brother means to march on Wick from Stowe."
  - Write it in `courtWord(w, h)` in `opinion.js`.

**Rival**
- **R1. Rivals never stand together.**
  - Two rivals never join one league or one faction (`formLeagues`, `tickFaction`).
  - A vassal sends no men to a host that his rival leads or rides with (the Muster's call of the banners, `muster.js`; its row says "Sir Odo will not march beside Dame Maud").
  - A vassal will not take a council seat while his rival sits on your council (the seat button is greyed: "Will not sit with Dame Maud").
  - A rival of yours is never friendly to you (`friendlyToYou`), never answers your call, and makes you no proposal.
- **R2. A rival seeks the fight.**
  - A house lord weighs his rival's places at `rivalPrey` (×1.5) in `thinkWars`, and goes to war on his rival at odds `rivalOdds` (0.2) worse than his temper's line, though never below `ODDS.longShot`.
  - He takes no white peace and no place handed back from his rival unless he is behind: "Not while you live."
  - In battle he accepts any duel his rival offers (`battle.js`: the challenge is taken, whatever the odds), and challenges his rival's champion when one is on the field.
  - His taunts come from the rivalry first: "We will meet, you and I, as at Wick."

**Spouse and kin**
- **K1. Nobody takes up arms against their spouse or kin.** V1's rule for a wed vassal (`kinWar`: they will not march on their spouse's house, and rise with it when already aggrieved) widens to the house whose lord is their spouse **or kin**. V2-2's kin vassal (never in a faction, a rising or a defection) is this rule for your own family.
- **K2. Your kin may sit on your council.** (V2-2 left this to V2-3.) A grown kin at your court can be seated like a vassal. A kin councillor never refuses. Each kin gets a `knack` (and, for kin who become vassals, a `temper` of `loyal` as V2-2 says) rolled once by `roll(w, pid, …)` at the migration, or at birth. `seatHolder` and the Council box take kin as they take vassals. Houses have no council, so there is no house version.
- **K3.** The tie between houses (V2-2's `married(w, h)`) and the line of succession are V2-2's, unchanged. V2-4 widens the house tie to two houses.

## 5. Kin who disagree with their lord

The design's opening: "a brother who would back you".
- A kin's opinion of you is their house's standing and **half** its wrongs, plus their own marks and ties (section 1.2). Feasts, gifts, fostering (V2-4) and battles fought beside them move it, and do not move the lord's.
- **A voice at court.** A house lord's opinion of you gains "{name} speaks for you", `+OPINION_T.voice` (5), for each grown member of his family at his court who is your friend, and loses as much, as "{name} speaks against you", for each who is your rival; at most `voiceMax` (2) each way.
- **F2 above** is the other half: a friend at their court tells you what the house means.
- **When the lord changes, the house reads the new lord.** On day one, `setHouseLord` copies the old lord's marks to the heir (section 1.3). But the heir's **own** marks and ties come with him: a fostered son, or a brother who is your friend, becomes a lord who keeps faith with you (F1). V2-6 writes the full rule of succession. This one needs nothing from it.
- On the house's family line (V2-2's line under the lord, on its card and its Houses row), a member whose opinion of you differs from the lord's by `OPINION_T.disagree` (20) or more is marked "warm to you" or "cold to you", and a friend or rival of yours is marked "your friend" or "your rival".

## 6. The test: when does a tie change what the player does?

1. **The border you can leave bare.** Lady Carrow is your friend (you fought the outlaw king beside her captain twice, and ransomed him). F1: Carrow will not declare war on you, pounce or league against you while it lasts. You pull 200 men off the Carrow border to meet Varn. You also watch what could end it: taking a place from a house she is married to would drop her opinion under the line. The herald "Lady Carrow is your friend no longer" is your warning to man that border again. And if Carrow comes to want Wick badly enough, she insults you first: four minutes to send a gift (which also takes back the insult), feast her, or march the 200 men back.
2. **Whom you call.** Sir Odo and Dame Maud are rivals since you judged their feud for her. The Varn host is coming. R1: Odo will not march beside Maud. You call one of them, or pay 80 gold to reconcile them first, or let Maud lead and leave Odo home.
3. **The league that cannot form.** Varn's lord and Penhallow's are rivals since Penhallow took Cobb. R1: they never stand in one league, so the coalition against you can hold one of them, not both. The People view shows you the rivalry. You can take a place from the third house, knowing who it could league with.
4. **The heir you court.** Lord Edric Varn hates you, and his heir Robert is grown. You feast Robert (V2-4) and foster his young brother. When Edric dies of age (V2-2), Robert is lord. His own marks and his friendship hold Varn off you (F1), and the house's old grievances still weigh on him. The decision was to spend on the heir, not the lord.
5. **A friend inside their court.** Odo Varn, the lord's brother, is your friend. F2: the Varn card says "Varn arms. Its host gathers at Stowe for Wick." You march to Stowe before the host is whole.
6. **The rival you must garrison against.** Lord Dunmore became your rival when you took Fenwick. R2: he goes to war on you at worse odds, weighs your places more, and takes no white peace while he is not behind. You keep the Fenwick border thicker than its numbers say, or you make peace on his terms, or you break him.

A tie that does none of these is cut. Spouse and kin are tested by K1 (a vassal who will not march on his brother's house) and K2 (a brother on your council who never refuses).

## 7. What the player sees

### 7.1 The People tab

The Realm screen's **Vassals tab becomes the People tab** (`realmscreen.js` `TABS`: `['vassals', 'Vassals']` → `['people', 'People']`, and `tab_vassals` → `tab_people`). It is not a new tab: everything the Vassals tab has today stays inside it, on a vassal's own page. It shows from the start of a campaign, since you have a lord, an heir and captains from the first minute. **One home for your family:** V2-3a removes V2-2's Your family box from the Realm tab, and the People tab opens on its Your family group. The Realm tab keeps one line for your heir, where V2-7 puts the lord ("Your heir: Aelis, 14 · see People").

It keeps the Vassals tab's layout: a list on the left, the picked person's page on the right.

**The list, by default.** One line a person, living only, in groups. Each line:
- face (32×40, V2-2's `faceOf`);
- name;
- what they are to you: "your sister, your heir", "Sir Odo, holds Wick", "captain of the Ashford levy", "lord of House Varn";
- one chip if any of `friend`, `rival`, `kin`, `spouse` ties them to your lord;
- their opinion of you: number, word, and V1's trend arrow, as the vassal card shows it today;
- and the trouble chips the vassal cards already have (refusing, faction, feud, `!`).

| Group | Who | Order | Shown |
|---|---|---|---|
| Your family | your lord's family (V2-2) | lord, heir, then by age | always open |
| Your vassals | as the Vassals tab lists them, the dungeon below | trouble first, then lowest opinion (today's pick order) | always open |
| Your captains | living captains of yours, captives too | by level | open |
| One per known house | its family | lord first, then heir, then by age | **closed**: its lord's line, every member who is your friend, rival or kin, and "and 4 more" to open it |

With six houses of six and a dozen of your own, the list opens at about twenty lines, not sixty.

Above the list is **one line**: "2 friends · 1 rival · 3 who need you". Each count is a filter (click again to clear). "Who need you" lists only trouble that hurts: a faction forming, a feud unjudged, a ransom waiting, a vassal refusing. Never a falling arrow alone, and never someone who could merely be gifted. No other filter, no sort control.

**One click away: the person's page.**
- **Who they are:** their face and their line, as above.
- **Their opinion of you, every reason:** the vassal page's reasons list exactly, from `opinionOf(…).why`.
- **Their ties:** one line each. "Friends with Lady Carrow, since Rookdale". "Rival of Lord Dunmore, since he took Cobb". "Brother of Lord Edric Varn". Hover a tie line for that pair's reasons both ways ("Odo of Edric: +20 his brother, −25 rivals since …").
- **What they think of others:** the three strongest opinions they hold of people you know, other than you, as a number and a word.
- **Their memory:** as today.
- **What you can do with them:** V2-4's row of actions, and, for a vassal, everything the vassal page has today. A house lord who is your friend has "Insult him" (F1a), with a confirm: "This ends your friendship openly. He will remember it."

**Never needs opening:** opinions between two other people, beyond the top three on a page and the hover on a tie line. Nobody is shown as a grid or a web.

### 7.2 Elsewhere

- **The Houses tab**: the Feeling cell's hover lists the lord's reasons (section 2). Under the house's row, its family line (V2-2) carries the marks of section 5, and the F2 line when you have a friend there.
- **The house card** on the world map (`campaign.js` ~1438): the mood line's hover is the reasons; the grudges line is replaced by the F2 line, or by the lord's two heaviest grievances when you have no friend there ("Holds against you: you took Wick; you burned Cobb.").
- **The Muster** (`mustersheet.js`): a vassal kept home by R1 or K1 shows why, on his row.
- **The council box**: kin among the candidates (K2); a seat a rival will not take shows why.
- **Prompts** (`warCost`): "Lady Carrow is your friend: this ends it, and she becomes your rival." After you insult her, the war button waits out `insultWait` and says so.

### 7.3 Heralds and lines, in the game's voice

- Friend made (herald, once): "**A friend in Lady Carrow.** Twice now you have stood together, and she has not forgotten the ransom. While this holds she will not take up arms against you."
- Friend lost (herald, once): "**Lady Carrow is your friend no longer.** Wick weighed more with her than Rookdale. Her house may come for you now as any house may."
- Insulted (herald, F1a): "**Lord Carrow insults you before his court.** 'A friend who sits on Wick, at my border, is no friend of mine. I am done with you.' Your friendship is over. In four minutes his house may come for you as any house may."
- You insult a friend (log): "You have insulted Lady Carrow before your court. The friendship is over." Between two others you know (log): "Lord Varn has insulted Lord Penhallow. They are friends no longer."
- Betrayed (herald): "**You have made an enemy of a friend.** Lord Carrow will not forgive this war. Your other friends have heard of it."
- Rival made (herald, once): "**Lord Dunmore is your rival.** He will not forget Fenwick. He will seek you out, and take no easy peace."
- A tie between others you know (log): "Lord Varn and Lady Penhallow are rivals now, since Cobb." · "Sir Odo and Dame Maud are friends now."
- Word from a friend (herald, F2): "**Word from Odo Varn.** His brother gathers men at Stowe. They mean to march on Wick."

## 8. The bloat test

| New thing the player must learn | Could it be a line on something that exists? |
|---|---|
| The People tab | It is the Vassals tab, renamed and widened. No tab is added. |
| Opinion reasons for houses | The vassal hover, on the Feeling cell and the mood line that exist. |
| Three tie chips | Chips like the feud and faction chips the vassal cards already have. |
| Friend's word (F2) | A line on the house card and Houses row, in place of the grudges line. |
| Filters | Three counts on one line, each a click. |
| Numbers | Only the opinion of you, as today. Opinions of others only on a person's page and a hover. |

No new screen, no new button that does nothing but show, and no number on a list line that was not there before.

## 9. Rules that stay

- **Day one is V1** (the day-one bar, section 10): the same seed gives the same wars, and every threshold a house acts on (25, 30, 35, 40, 45, −10, −20, `CROWN_T.cold`) keeps its value.
- Every vassal reason, mark size and fade; tempers; wants; factions; feuds and their prices; the faction's king.
- Grudge kinds, sizes and fades (`GRUDGES`); "ten at most against one side"; a father's never fades.
- A house's temper is the house's (V2-6 moves it).
- Houses still decide wars by prey, odds and stance (`thinkWars`); ties change weights and permissions, never add a new kind of war.
- V2-2's marriage tie between your house and a house, its betrayal, and the line of succession.
- No `w.rand()` in this spec: nothing here rolls, except the knack and temper by V2-2's `roll(w, pid, k)`.
- No help for the AI (`HOW_WE_BUILD.md` section 8). F1 and R2 bind houses exactly as they bind your vassals and as you choose for yourself. F2 is the one rule only the player has: houses already read the map in full, and a house's mind needs no spy at your court. It is written in "Where the spec is silent".

## 10. Numbers (`OPINION_T`, one exported table in `src/world/opinion.js`; every value a draft)

| Key | Draft | What it does |
|---|---|---|
| `jumpFade` | 150 s | How long a V1 opinion jump lasts as a mark (section 1.3: equal weight to the old drift) |
| `giftHouse`, `giftCap` | 30, 45 | A gift's mark on a house's lord, and the most all of them add to (V1's +12 and +18, cap 45) |
| `kinShare` | 0.5 | Of their house's wrongs, what a lord's kin hold |
| `spouse`, `kin` | 30, 20 | Spouse and kin lines |
| `friend`, `rival` | 20, 25 | Friend and rival lines (a rival's is subtracted) |
| `bond`, `bondFade` | 5, 2400 s | A shared battle or a favour: the mark on both |
| `friendBonds`, `friendAt` | 2, 30 | Bonds each needs, and the opinion each way, for a friendship |
| `friendEnd` | 0 | A friendship ends when either opinion, less the tie, falls below this |
| `rivalAt` | −30 | A slight that leaves opinion this low makes rivals |
| `rivalEnd` | 0 | A rivalry ends when both opinions, less the tie, reach this |
| `friendsMax`, `rivalsMax` | 3, 3 | Friends and rivals a person can have |
| `betrayedOthers` | −10, 1800 s | What a betrayal costs you with your other friends |
| `insultPrey` | 2.5 | How far above an ordinary war's want (`PREY_BAR`, 1 times) a friend's side must score before its lord insults (F1a); odds must also be `ODDS.win` |
| `insult`, `insultFade` | −15, 3600 s | The slight an insult leaves on the insulted (section 3.2's rules make rivals of it) |
| `insultWait` | 240 s | From an insult to the first moment either may declare war on the other's side |
| `rivalIll` | 20 | A rivalry's weight in `illWill` (prey, leagues, bad terms) |
| `rivalPrey`, `rivalOdds` | 1.5, 0.2 | A rival side's places weigh more, and war on it is made at worse odds |
| `voice`, `voiceMax` | 5, 2 | A friend or rival at a lord's court, and how many count |
| `disagree` | 20 | How far a member's opinion of you must differ from the lord's to be marked |
| `kinAge` | 10 years | From this age a family member has a view (section 1.2); never applies to a lord |

**The bars** (set before measuring):
- **Day one, V2-3a's check:** on 10 seeds run passive for 60 minutes with `tools/housesim/run.py --root`, the totals of wars between houses, wars on you, leagues and the minute the passive player falls are each within 15% of the baseline, and each house's opinion of you is within 5 of the old number on average over minutes 0 to 45. Wars need not fall on the same minute: standing reasons now count at once instead of drifting, so thresholds are crossed earlier, and the random draws behind them shift. Trace the first difference in two seeds and write it in the report.
- **With ties, V2-3b's check:** on the same 10 seeds to 90 minutes, averaged:
  - wars between houses at least 0.8 times the V2-2 build's, and wars on you 0.8 to 1.3 times;
  - leagues against you 0.7 to 1.3 times;
  - the minute the passive player falls within 20%;
  - and at least one rivalry and one friendship between houses' people by minute 90 in at least 7 seeds. Ties that never form are numbers.
  - The report also gives the insults by houses over the 10 seeds, and how many were followed by war after the wait. None is a bar; an insult that never happens in 10 seeds is said so.
  Tune `rivalAt`, `friendAt`, `friendBonds` and `rivalPrey` to meet it; change nothing else for it.

## 11. Checks (a new "Opinion" group in `src/checks.js`)

1. No `w.dip` entry has `opinion` or `gift`; no house has `grudges`; every person has `marks` (an array).
2. Every mark's `of` names a person in `w.people`; `n` is a finite number; `fade` is positive or `Infinity`; a grievance's `kind` is a key of `GRUDGES` (or V2-4's `shamed`, `harm`).
3. `opinionOf(w, a, b).total` equals the sum of its `why`, clipped to −100 … 100, for every pair the People view shows, and is the same read twice in one moment (the cache).
4. `houseOpinion(w, h)` equals `opinionOf(lordOf(h), lordOf(0)).total`; `opinion(w, v)` equals `opinionOf(v, lordOf(0))` for every vassal.
5. **The old target, kept as a check.** A copy of V1's `target()` lives in `checks.js` as `oldTarget(w, h)`. For every house with no V2 mark or tie about you, the standing lines plus grievances of `opinionOf` equal `oldTarget(w, h)` less its `d.gift` term.
6. `grudgeWeight` from marks equals the V1 formula for a fixture: load `tools/fixtures/save-v1-people.json`, migrate it, and compare each house's `grudgeWeight` against each side, and `grudgeLines`, with the values the old code gave (recorded in step 0).
7. Every tie in `w.ties` names two living people, `a < b`, no pair twice, `kind` friend or rival; nobody past `friendsMax` or `rivalsMax`; no spouses are rivals; no friend tie between kin.
8. No two members of one league or one faction are rivals; no house is at war with or leagued against a side whose lord is its lord's friend; no house lord ever betrays a friend (every friendship a house lord ends for war ends by insult); and no war is declared on a side less than `insultWait` after its declarer's lord insulted that side's lord. The league against your pressed claim is excepted (F1b): it is forced.
9. Every heir who became lord after a parent fell in battle is a rival of the killer's side's lord.
10. A save and reload gives back every mark and tie, field by field.
11. An old save loads: both V1 fixtures and V2-2's (`tools/fixtures/save-v2-2.json`) migrate; every house's grudges are marks of the same weight; every house's opinion of you after the load is the saved number (V2-3a step 1's migration).
12. A trial of arms writes no grievance and no slight for its dead, and its refusal and respect are marks (section 2).

## 12. Build order (`HOW_WE_BUILD.md` section 9: build the batch, then check it once, then revise)

Two batches, each one builder's, each with its own steps and one checking pass. Commit and push after every step (`git pull --rebase origin main` first) so a stop loses nothing; a commit needs no browser. **Within a batch, do not load the game, open a test world or run `checks()` between steps.**

### V2-3a: one model, everyone's view, the People tab

0. **Baseline, before any game code changes.**
   - Run `tools/housesim/run.py` on 10 seeds for 90 minutes on the V2-2 build. Keep the JSON outside the repo, and record the bar numbers of section 10 in `tools/fixtures/opinion-baseline.json`: wars by minute, leagues, the player's fall, each house's opinion of you each minute.
   - From the V2-1 fixture, record each house's `grudgeWeight` against each side and its `grudgeLines` (check 6).
   - Commit.
1. **One model, V1's numbers.**
   - `opinion.js`: `OPINION_T`, `opinionOf` with nature, standing (house lords' lines about one another included) and marks, the cache; `markOn`; `mark` and `grudge` writing marks; the lord-change copy (section 1.3); `kinAge` never for a lord.
   - Every read and write in section 2's "day one" column, the trial of arms' three rows among them, and the drift removed.
   - Save: `marks` on people, no `d.opinion`, `d.gift`, `d.envoy` or `H.grudges`. **One save version.** Its migration, on the raw save:
     - every house's `grudges` become marks on its lord about the doer's lord;
     - each vassal's `marks` gain `of` = your lord;
     - `d.gift` and `d.envoy` become their marks;
     - and **the drift is settled**: the saved `d.opinion` minus what the new model sums becomes one mark "Of late", fading over `jumpFade`, so the loaded number is the saved one.
   - Checks 1 to 6, 10 to 12 written (not yet run in the browser).
   - Commit.
2. **Everyone's view.** Kin, spouses, captains and sellswords hold opinions (section 1.2); `met`; kin knacks by `roll`; kin on your council (K2); the People tab (section 7.1) with its Your family group, and V2-2's Your family box removed from the Realm tab (the heir's one line kept); hovers on the Feeling cell and the mood line. Commit.
3. **Check V2-3a once, then revise.**
   - The day-one bar of section 10, by `tools/housesim/run.py --root` against the baseline. If it fails, find the cause before tuning; do not tune around a cause.
   - `checks()` on a fresh campaign and every test world, and V2-3a's part of "Done means" played by hand, in one pass, with the screenshots.
   - Revise what the pass found, and re-check only what you changed. Export `tools/fixtures/save-v2-3a.json` (section 13). Commit.

### V2-3b: ties, insults, heralds (after V2-3a has landed)

1. **Ties.** `w.ties` and `tieOf`; bonds from battles, leagues and `owe`; slights (section 3.2, including the vassal's new `took` mark and the lost duel); ending (3.3); `tickTies` every 30 s beside `tickVassals`. **One save version** (`ties`). Commit.
2. **What ties do.** Every rule of section 4 (F1, F1a's insult, wait and "Insult him", F1b at the pressed claim, F2's `courtWord` once per plan, R1, R2, K1, K3) and every "with ties" cell of section 2; the voice at court and the marks on the family line (section 5); tie chips in the People tab; heralds (section 7.3). Checks 7 to 9 written. Commit.
3. **Check V2-3b once, then revise.**
   - The "with ties" bar of section 10, with its table.
   - `checks()` on a fresh campaign and every test world, and V2-3b's part of "Done means" played by hand, in one pass, with the screenshots.
   - Revise what the pass found, and re-check only what you changed.
   - Export `tools/fixtures/save-v2-3b.json` (section 13); `DESIGN_NOTES.md`; the report. Commit.

## 13. Done means

**V2-3a:**
- `checks()` 0 fails on a fresh campaign and on the Lord, Count, Duke and King test worlds; the Opinion group's checks 1 to 6 and 10 to 12 pass, and V2-1's People and V2-2's Families groups still pass.
- The day-one bar of section 10 met, with its table in the report.
- **Played by hand**, in your own clone and on your own port:
  - A fresh campaign: the People tab at minute 1 (your lord, heir and captain), opening on Your family; the Realm tab with the heir's one line and no family box.
  - A house's reasons on the Houses tab hover, compared with what the old number would have said (its standing lines).
  - A trial of arms refused and one won: the marks, and no grievance for the dead.
  - Screenshots of the People tab with twenty or more people, a person's page, and the council box.
- A V1 save and a V2-2 save each load by the menu and play five minutes with no console error, and every house's opinion of you reads the same as before the load.
- Export `tools/fixtures/save-v2-3a.json` from the Duke test world holding at least: marks of every V1 jump and of every `GRUDGES` kind, an "Of late" mark, a trial's marks, a kin member's opinion of you, a child lord's opinion (by script, said so). List them in the report.

**V2-3b:**
- `checks()` 0 fails on a fresh campaign and every test world; the whole Opinion group passes.
- The "with ties" bar of section 10 met, with its table in the report.
- **Played by hand**:
  - Two battles with your lord riding beside the same captain → "A friend in Captain …" herald; his chip; the bond lines on his page.
  - On the Count test world: a feud judged → the two vassals rivals; the rival kept off the Muster ("will not march beside"); the council seat greyed; 80 gold to reconcile them and the rivalry gone.
  - On the Duke test world:
    - a house's place taken → its lord your rival (or why not: his opinion), and his R2 weights in the console (`illWill`);
    - a friend at a house's court made by script (said so) → the F2 line on the card, and one herald when its plan names your place (forced by script if needed, said so), not two;
    - war declared on a friend's house → the betrayal herald and the prompt line before it;
    - a friend's house given a place it wants badly enough (by script, said so) → the insult herald, no war for four minutes, and the war after it; then again, answered by a gift that lifts his opinion over 30 and takes back the insult → no war;
    - "Insult him" on a friend → the log line, his slight on his page, and the war button waiting;
    - a claim pressed with a friend among the houses against it (by script, said so) → F1b's one herald, the friendship gone, and no check failing.
  - Screenshots of a house card with F2, the Muster row, and a person's ties.
- Export `tools/fixtures/save-v2-3b.json` from the Duke test world holding at least: a friendship and a rivalry with you, one between two houses' lords, a bond, an insult in its wait. List them in the report. Every later spec's "an old save loads" check loads it.
- `DESIGN_NOTES.md`: "Opinion and ties": the one model (nature, standing, marks, ties), grievances, the three ties with their rules F1, F1a (the insult), F1b (the pressed claim), F2, R1, R2 and K1 to K3, the table, and the six cases.
- Each report says what was played by hand, what was set up by script, and what was not seen.

## Decided by the creator (2026-11-28)

1. **Does a friendship hold a house off war entirely, while it lasts?** "Yes, but if they want to attack you bad enough, they insult you to end the friendship." Written as F1 and F1a (section 4): a house lord who wants a friend's side well beyond an ordinary war's want, at odds he expects to win, insults instead of declaring; the friendship ends, and he may not march for four minutes, which is your time to answer. You may end a friendship the same way.
2. **A friend at a house's court tells you what it means to do (F2).** The recommendation stands: yes. It is the one rule here that only you have, because the houses' minds already see the whole map.
3. **The Vassals tab becomes "People".** Yes.

## Where the spec is silent

Choose the simplest thing that keeps the goal (one model, and ties that change what someone does), and list every such choice in the report. Choices already made here, for the reviewer:

- Opinion is not stored. It is summed each time from nature, standing, marks and ties, with a one-second cache. The old drift is gone; its weight is kept by sizing each jump's mark (`jumpFade`).
- Grievances are marks with a `kind`. `grudgeWeight` keeps its meaning so that day one is V1, and `illWill` is what decisions read once ties exist.
- Until V2-6, a new lord takes over his predecessor's marks, and marks about the old lord pass to him: today's "the house remembers".
- House lords hold standing lines about one another from day one: at war, −40; at war with a common enemy, +10. Borders, alliances and everything else marked "you" count only toward you. No V1 decision reads a house lord's opinion of another; V2-3b's ties and V2-4's marriages do.
- Bonds come from shared battles, league victories and `owe`; feasts do not make friends (V2-4: they warm, they do not bond).
- Kin are parents, children, brothers and sisters. Kin may be rivals; spouses may not; kin are never "friends" (they are kin).
- A lost battle is not a slight; a lost duel is, if the loser lives.
- At the cap of friends or rivals, no new tie forms; nothing is replaced.
- Children under `kinAge` hold no opinion lines but their ties (a child is fond of a parent, and that is all). A child lord is the exception (section 1.2).
- F2 is a line and a herald, never a map marker.
