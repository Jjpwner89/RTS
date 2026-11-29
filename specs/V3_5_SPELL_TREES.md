# Spec: the spell trees (V3-5)

Opus, 2026-11-28, for a Sonnet builder. Follow it literally. Sources: `V2_V3_DESIGN.md` (V3 section 5 and "Spells (final)", which is the decided table), `V2_V3_BUILD_PLAN.md` V3-5, and the code on `main` at `bda7dd4`, where V3-3 Part A is built (`src/spells.js`, `src/magic.js`, the sandbox's Magic mode). Not yet reviewed by the creator or a second designer. Read `HOW_WE_DECIDE.md` and `HOW_WE_BUILD.md` first.

**What this spec builds on:**
- **V3-3** (`specs/V3_3_SPELLS.md`, built): the mage in battle; `SPELLS`, `FORMS`, `AUTO`, `MAGIC_SET`, `spellNumbers` in `src/spells.js`; `castSpell`, `wantSpell`, `selfCast`, `touch`, `burst` and the rest in `src/magic.js`; the spell bar; the sandbox's Magic mode.
- **V3-2** (`specs/V3_2_THE_MAGE.md`): `p.magic` (`level`, `xp`, `spells`, `school`, `casts`); every Mage starts with the bolt, **Mend, Firebolt and Wither**, and once schooled keeps only the bolt and his school's basic (creator, 2026-11-28); `seatRiders` gives a mage rider his regiment with `r.spells`.
- **V3-4** (`specs/V3_4_THE_THREE_SCHOOLS.md`): `p.magic.school`, schooling, study.

**This spec has two halves, like V3-3:**
- **The battle half** (every spell's rules, look and sound; casting a mixed group with one click; the four bars in the sandbox) needs only V3-3 Part A. **It can be built now.**
- **The campaign half** (learning spells by level, upgrades by use, the default path) needs V3-2 and V3-4, and is marked **after V3-4**.

## Why

- **The design** (`V2_V3_DESIGN.md`, "Spells (final)"):
  - "New spells come from levels. A mage gains experience by fighting (and slowly at his building); each level lets him learn one new spell, the next in any branch of his class."
  - "A spell's upgrade comes from using it, not from a point to spend. Cast a spell enough and it is ready to be upgraded; the player then picks one of three forms, each with a price, and that is this mage's version of the spell for good": **Potent** (hits much harder, costs more mana), **Wide** (a bigger area or more targets, each taking less), **Swift** (cheaper and sooner cast again, a little weaker).
  - "A later spell in a branch adds an effect or is more intense; it is not simply a bigger area." "No spell is only for one kind of target, such as walls or engines."
  - "A small perk tree for each class… Perhaps eight in a tree, of which one mage learns four or five, so two mages of a class can differ."
  - "The player picks each mage's spells by hand. A default path to save clicking may be offered, but it is off by default."
  - Earth "does break walls, and that is acceptable because a wizard with that spell is hard to get. Sieges and engines stay the normal way." "Raise the fallen needs balancing, but the player still has to win the battle."
- **The creator's standing rules:**
  - Magic is strong and has answers. Every spell below names its answer.
  - Spells are the game's only active abilities, and a mage left alone must still give most of his worth (V3-3's share left alone). **Decided by the creator on 2026-11-28:** left alone, a mage casts every spell he knows, the great ones too, by plain logic and not optimally: "when not managed they should overfill their mana and use their spells as they see fit. basic logic on it though. threatened ally - close to enemy or taking damage, then heal or protect. on attacks on enemies, attack the nearest or whatever." So no spell here is cast by hand only, and every spell has a one-line rule for casting by himself (rule 16).
  - **Friendly fire, decided:** an area spell cast by the player hurts anyone in its circle; a mage casting by himself never casts onto his own men.
  - Thirty mages must not be busywork (build plan: "design the default and the group action first, the single case second"). So this spec designs, in order: what happens if the player never opens a tree (rules 9 to 12); how thirty mages with different spells cast with one click (rules 24 to 27); then the single mage (rules 5 to 8).
  - The creator fears bloat. This spec adds: on a mage's page, a small tree; on the Academy, one toggle; on the spell bar, three buttons that appear only for a big mixed group. No new screen.
- **What the code says today** (`main` at `bda7dd4`):
  - `SPELLS` rows already carry `aim`, `sounds`, `color`, `desc` and their own test numbers; `SPELL_SHEETS` in `fx.js` names each spell's painted burst.
  - V3-3's casting by himself (`selfCast`, rule 21 as amended on 2026-11-28) is plain: he waits until his mana is `AUTO.full` (0.9) of the bar, then protects the nearest threatened ally (Shield, Mend, Raise) or hits the nearest enemy with the dearest attack spell he can pay, **his school deciding which he tries first** (`AUTO.first`: a cleric protects first; a wizard, a sorcerer and a plain Mage attack first, protecting first only an ally in real trouble).
  - **Decided by the creator on 2026-11-28:** "once a mage picks a specialty they should lose the unrelated skills. so just keep the basic from their new tree." A schooled mage keeps the bolt and his school's own basic (cleric Mend, wizard Firebolt, sorcerer Wither) and forgets the other two for good (V3-4 rule 12). So each tree below starts from its one kept basic, no wizard or sorcerer heals, and the four bars measure the spells, not Mend. This spec extends those two lists to every spell (rule 16); it adds no third step and no scoring. `wantSpell` is now only the sandbox's hand (V3-3 rule 22).
  - `spellNumbers` scales a fixed list of fields by the form and the power dial. The new spells have new fields, so it must read them from the row (Changes asked of V3-3, 1).
  - `ONCE` in `magic.js` already stops two mages casting the same spell on one regiment at once. The group cast reuses it.

**The goal: every mage grows into his own version of his school, by fighting and by what he casts most, without the player having to tend thirty of them, and every spell he can learn is strong, readable on the field, and answered by something the enemy can see coming.**

## The trees

1. **`TREES` in `src/spells.js`**, the decided table, branch by branch, first to third:

   | School | Branch | First | Second | Third |
   |---|---|---|---|---|
   | Cleric | Healing | Mend | Renew | Raise the fallen |
   | Cleric | Wards | Shield | Spell ward *(draft, confirm)* | Sanctuary |
   | Cleric | Blessings | Vigour | Zeal | Hallowed ground |
   | Wizard | Fire | Firebolt | Fireball | Wall of flame |
   | Wizard | Frost | Chill | Ice wall | Blizzard |
   | Wizard | Earth | Boulder | Tremor | Earthquake |
   | Wizard | Lightning | Strike | Chain | Storm |
   | Sorcerer | Curses | Wither | Rot | Doom |
   | Sorcerer | Fear | Dread | Terror | *(Despair: a draft, built off; see For the creator 2)* |
   | Sorcerer | Control | Snare | Blind | Madness |

   In code: `TREES = { cleric: { healing: ['mend', 'renew', 'raise'], wards: ['shield', 'spellward', 'sanctuary'], blessings: ['vigour', 'zeal', 'hallowed'] }, wizard: { fire: ['firebolt', 'fireball', 'flamewall'], frost: ['chill', 'icewall', 'blizzard'], earth: ['boulder', 'tremor', 'earthquake'], lightning: ['strike', 'chain', 'storm'] }, sorcerer: { curses: ['wither', 'rot', 'doom'], fear: ['dread', 'terror'], control: ['snare', 'blind', 'madness'] } }`. With `FEAR_THIRD` (rule 3) on, `fear` gains `'despair'`.
2. **Every spell's place** is read from `TREES` by one helper, `placeOf(k)` → `{ school, branch, tier }` (tier 1, 2 or 3). Nothing else holds a spell's school.
3. **`FEAR_THIRD = false`** in `src/spells.js`. Despair's row is in `SPELLS` and built and testable in the sandbox, but no mage can learn it while this is false. One line turns it on if the creator says yes.

## Learning spells (after V3-4)

4. **A level opens a pick.** A mage of level `L` has `picks(p) = min(L, LEARN.top) − 1` spells to learn in all (`LEARN.top` 5: picks at levels 2, 3, 4 and 5). `owed(p) = picks(p) − learned(p)`, where `learned(p)` counts the spells in `p.magic.spells` that are not the bolt or a basic spell (Mend, Firebolt, Wither). A plain Mage owes his picks but can learn nothing until he is schooled (V3-4 rule 3); then they all wait for him.
   - **Schooled, he forgets the other two basics** (decided by the creator, 2026-11-28; done by V3-4 rule 12). So a schooled mage at level 5 knows the bolt, his school's basic and four of his tree: five spells, all his school's, as the design's "four or five". A plain Mage knows the bolt and the three basics, and nothing more at any level.
   - Levels above `LEARN.top` give V3-2's health, mana and worth, and no spell.
5. **What he may learn** (`learnable(p)`): in each branch of his school, the first spell he does not know, if he knows the one before it. A third spell also needs level `LEARN.thirdAt` (4), so the great spells come from fighting (V3-2's study stops at level 3).
   - A cleric knows Mend, so Renew is open to him at once; Shield and Vigour open the other two branches.
   - A wizard knows Firebolt: Fireball, Chill, Boulder and Strike are open.
   - A sorcerer knows Wither: Rot, Dread and Snare are open.
6. **`learnSpell(w, pid, k)`** is the one way a spell is learned, called by the page, the path and houses. It checks `owed > 0` and `learnable` includes `k`, appends `k` to `p.magic.spells`, writes a memory (*"Learned Fireball"*) and a log line (*"Maud of Ashford has learned Fireball."*; by the path, rule 10's one line instead).
7. **The spell bar's six keys are enough** (V3-3's `CAST_KEYS`, unchanged): a mage knows at most five spells besides the bolt, so every spell of a single mage has a key, and a group of one school (at most 1 + 9 or 1 + 12 spells) uses the kind bar of rule 26 only when it knows more than six.

## A spell's upgrade, from using it (after V3-4)

8. **Cast enough, and it is ready.** `p.magic.casts[k]` (V3-2) counts every cast that was loosed, by hand or by himself. It is written after each battle from the battle's own count (`riderReport`, as V3-2 rule 8 writes xp). When `casts[k] ≥ UPG.casts[tier]` (tier 1: 20, tier 2: 12, tier 3: 6) and `p.magic.forms[k]` is unset, the spell is **ready to upgrade**.
   - The bolt has no upgrade. His school's basic upgrades like any other. A plain Mage's three basics count casts and may take forms; a form on a basic he forgets at schooling is lost with it, and the one he keeps keeps its form.
   - **`upgradeSpell(w, pid, k, form)`** sets `p.magic.forms[k]` to `'potent'`, `'wide'` or `'swift'`, for good. One code path for the page, the path and houses. Log: *"Maud of Ashford's Fireball is Wide now."*
   - In battle, `seatRiders` copies `p.magic.forms` to `r.forms`, and `spellOf(r, k)` uses `r.forms[k]` (Changes asked of V3-3, 3).
   - **The realm's form** (one decision, one place). The first time any mage of yours has a spell ready, you choose its form on his page, as above. From then on, every mage of yours whose same spell becomes ready takes that same form at once, with one log line (*"Wren of Stowe's Fireball is Wide, as your realm's"*). Saved as `w.realmForms[side][k]`; houses' are their path's. On any mage's page you can choose differently before his spell is ready, by clicking a form in that spell's cell ahead of time (it is kept in `p.magic.forms[k]` as `'potent'` etc. with `ahead: true` until the spell is ready). With "Choose by each school's path" on, the path's form is the realm's form.
   - **What each form means for each spell** is the row's own: Potent multiplies the row's `fx` fields (rule 21); Wide multiplies the field the row names in `wide` and its `fx` by 0.7; Swift cuts mana and cooldown and its `fx` by 0.85. The numbers are V3-3's `FORMS`, unchanged.

## If the player never opens a tree: the path (after V3-4)

9. **Each school has a default path**, `PATHS` in `src/spells.js`: the order of its picks, and a form for every spell it can know.

   | School | Picks, in order (levels 2 to 5) | What it makes | Forms |
   |---|---|---|---|
   | Cleric | Shield, Renew, Raise the fallen, Spell ward | A healer who also wards against magic | Mend Swift, Renew Potent, Raise Potent, Shield Wide, Spell ward Wide, Sanctuary Potent, Vigour Wide, Zeal Potent, Hallowed ground Wide |
   | Wizard | Fireball, Strike, Chain, Storm | Fire and lightning: killing at range | Firebolt Swift, Fireball Wide, Wall of flame Wide, Chill Swift, Ice wall Potent, Blizzard Wide, Boulder Potent, Tremor Wide, Earthquake Potent, Strike Potent, Chain Wide, Storm Potent |
   | Sorcerer | Dread, Snare, Terror, Blind | Breaks and holds the enemy | Wither Swift, Rot Wide, Doom Potent, Dread Swift, Terror Potent, Snare Swift, Blind Potent, Madness Potent |

   A plain Mage's basics, by the path: Mend Swift, Firebolt Swift, Wither Swift.
   - **A second path for wizards and sorcerers, `PATHS.alt`,** so that no rule is only the player's (the review's 2.4: a house never chooses by hand, so a path without Earth or Madness would keep them from every rival). Wizard alt: **Boulder, Tremor, Fireball, Earthquake** (earth and fire: breaking lines and walls). Sorcerer alt: **Snare, Blind, Dread, Madness** (holding them, then turning them). Forms as the table above. `schoolMage` (V3-4 rule 11) sets `p.magic.path` to `'alt'` for every second mage a side schools into that school (its count of that school, made so far, is odd), else `'main'`; clerics are always `'main'`. The path, yours and the houses' alike, follows `p.magic.path`.
   - **The path's next pick** is the first spell in its order he does not know and may learn now (rule 5). If none in the order is open (he chose others by hand), the first open spell in `TREES` order.
10. **"Off by default", in practice:**
    - **Nothing ever stops the game or waits on the player.** A mage with a pick or a form owed fights exactly as he did before, with what he knows.
    - **A quiet marker** where the player already looks: a small ✦ and *"1 spell to choose"* (or *"Fireball is ready to upgrade"*) on his row in the Muster's mage list (V3-2 rule 11) and on his line in the People tab (V2-3), and on his page. The folded mage line on the Muster says *"Mages: 6 ride (of 6 here) · 3 have spells to choose ▸"*.
    - **Once a campaign**, the very first time any mage of yours has a pick, one line on the Needs-you list (`alerts.js`): *"Maud of Ashford can learn a new spell"*, which opens her page. Never again: after that the markers are the whole of it.
    - **The Academy's panel** (V3-1 rule 26) gains one line and **one toggle**:
      - *"4 mages have spells or upgrades to choose ▸"*: the hover lists them; a click opens the People tab on the first.
      - **"Choose by each school's path"**, **off** by default. Turned on, it at once makes every pick and upgrade waiting, for every mage of yours, by the path, and from then on every new pick and upgrade is made the moment it comes. Turned off, nothing already chosen is undone.
      - While it makes choices, the log gets one line a tick at most: *"By the path: 3 mages learned new spells, 1 spell took its form."* The hover names who learned what.
    - That is one switch for thirty mages, as "Keep training" is one switch for making them.
11. **Choosing by hand** is on the mage's page (V2-3's person page), in one block, **Spells** (rule 13). One click learns a spell; one click picks a form. Nothing else.
    - **One pick for everyone waiting.** When you learn a spell on one mage's page, and other mages of yours of the same school owe a pick and may learn it now, one more button shows beside it for 10 s: *"Teach Fireball to the 3 other wizards who may learn it"*. One click calls `learnSpell` for each. The Academy's line (rule 10) offers the same from its hover, one line per spell: *"5 wizards may learn Fireball: teach all"*.
12. **Houses always choose by the path** (their toggle is on), with the same picks, forms, levels and casts as you (`HOW_WE_BUILD.md` section 8). The north's mages (`p.magic.north`) learn nothing by level and take no forms: their spells are `NORTH_SPELLS` (V3-6), set when they are made, and `owed` is 0 for them. `learnSpell` and `upgradeSpell` refuse them. Any upgrades the creator cleared for the north's king and mages (2026-11-28) are V3-6's, by its own rules, not V3-5's picks, path or forms.

### What the player sees on a mage's page

13. **The Spells block** on a mage's page, under his name and level:
    - **A small grid, one row per branch of his school**, three cells a row (the branch's spells in order). Known: lit, in the spell's colour, with its form's word if it has one (*"Fireball · Wide"*). Open to learn now, with a pick owed: a button. Not yet open: dim, with the reason on hover (*"After Fireball"*, *"From level 4"*). A plain Mage's page shows his three basics on one row, and the line of V3-4 rule 14 with what each school would make him forget.
    - **Above the grid**, when picks are owed: *"✦ 2 spells to choose"*. When the path would choose: a small *"Path: Renew"* beside it, so the player can see the default and click it.
    - **A spell ready to upgrade** shows, in its cell, three small buttons: **Potent · Wide · Swift**, each with a one-line hover in numbers for this spell: *"Potent: 22 damage, 82 mana"*, *"Wide: a 11 m circle, 7 damage each"*, *"Swift: 36 mana, every 18 s, 8.5 damage"*. Under the cell, how near the others are: *"Strike: 8 of 20 casts"*.
    - **Each lit cell's hover:** the spell's one line (`desc`), its mana, cooldown and range after his form, and how many times he has cast it.
    - A plain Mage's page shows V3-4's line (*"School him as…"*) and, if he owes picks, *"3 spells will wait for his school"*.

## Every spell

14. **Every spell is a row in `SPELLS`, in V3-3's shape:** `name`, `aim`, `mana`, `cd`, `wind`, `range`, `area` where it has one, its own effect numbers, `morale`, `ai`, `color`, `sounds`, `desc`, and the test numbers its `wantSpell` branch reads. This spec adds four fields to every row (V3-3's six included, with values that keep them as they are):
    - **`kind`**: `'strike'`, `'break'` or `'aid'`, for the group cast (rule 25);
    - **`fx`**: the effect fields Potent, Wide and Swift and the power dial scale (rule 21);
    - **`muls`**: the subset of `fx` that are multipliers, which a form moves away from 1 (as `spellNumbers` does today for Shield's `cut`);
    - **`wide`**: what Wide widens: `'area'`, `'spread'` (V3-3's 25 m round the target regiment), or the name of a field (`'jumps'`, `'length'`, `'spreads'`).
15. **V3-3's six and V3-2's Wither stay exactly as they are.** Their numbers are not touched. They gain only `kind` and `fx`/`muls`/`wide` matching today's behaviour (Firebolt, Fireball: strike; Shield, Mend, Raise: aid; Terror: break; Wither: strike).
16. **Every spell is cast by himself, and he takes them in turn.** (Rewritten on 2026-11-29 as built, on the orchestrator's ruling: "take turns, dearest when the bar is full". It replaces this rule's first wording and, for the order of casting, V3-3 rule 21's.) No spell is hand-only. Once a second, with his mana at least `AUTO.full` of the bar (that waiting is his waste), he protects if he can, else attacks; he does not look for the best target and does not score.
    - **Protecting comes first** for anyone who knows a protecting spell. A schooled wizard or sorcerer knows none, so he attacks.
    - **In turn** (`AUTO.order` `'turns'`): in each step he takes the spells that are off their cooldown starting with the one he has gone longest without, and of those he has not cast yet the dearest. The first whose condition holds is his choice. **If he cannot pay for it yet he waits for the mana**, so a spell that costs the whole bar is cast too. So a full bar goes on his dearest, the next on the next dearest, and so down to his basic, and round again.
    - `'cheap'` and `'dear'` stay in the code to measure against. Neither passed: in a five-minute fight both left most of a mage's spells uncast.
    1. **Protect** the most threatened ally in range (the largest share of its men in blows, then the nearest; threatened is a foe within `AUTO.close`, or in melee, or hit in the last `AUTO.hurt` s), with a spell whose one condition holds:

       | Spell | Its one condition, left alone |
       |---|---|
       | Sanctuary | the ally's morale is below half its top, and no Sanctuary of ours lies over it; centred on the ally |
       | Spell ward | an enemy mage stands within 100 m of the ally, it is not warded, and no Spell ward of his own is up |
       | Shield | it is not shielded, and no Shield of his own is up |
       | Hallowed ground | the ally is in melee and no Hallowed ground of ours lies under it; centred on the ally |
       | Zeal | the ally is in melee and not already zealous |
       | Renew | it has at least 10 hurt men and is not renewing |
       | Mend | at least `AUTO.mendHurt` of its living men are below half their health |
       | Raise the fallen | at least `raise.men` of its dead lie within `raise.within` of its centre |
       | Vigour | the ally is moving and not already quickened |

    2. **Attack** the nearest enemy regiment in range that has come within `AUTO.bowshot` of our line (a lone mage is a regiment; each mage of a side keeps to his own where he can):

       | Spell | Its one condition, left alone |
       |---|---|
       | Earthquake, Storm, Blizzard, Tremor, Fireball | centred on a regiment's centre, no man of ours inside the circle, else on a part of its line that is clear and holds 5 or more; his own target, else the nearest that serves |
       | Boulder, Firebolt | on a regiment's nearest clump, no man of ours inside the burst (Boulder: its push): his own target, else the nearest that is clear |
       | Wall of flame, Ice wall | an enemy not yet in blows, 18 to 60 m from one of ours; laid across between them, 10 m in front of ours, no man of ours on the line (one Ice wall at a time) |
       | Dread, Terror, Despair, Snare, Blind (fear and control) | only a regiment already in melee with ours |
       | Madness | it is in melee with ours, and has a regiment of its own side close by |
       | Doom, Rot, Chain, Chill, Strike, Wither | none: on it |

    - A spell whose condition fails is passed over for the next in turn; if none passes he does nothing this second.
    - **A wall or a great circle does not wait for a full bar** the first time: one he has not yet used in this fight (Wall of flame, Ice wall, Earthquake, Tremor, Blizzard, Storm, Fireball) he casts as soon as it has its moment and he can pay.
    - **Mana is let build** (creator, 2026-11-29): a spell of `AUTO.small` (40) or less never takes the bar below what his dearest costs (counted as at most `AUTO.reserve` of the bar), and below a full bar he casts a protecting spell only to save a regiment about to break or die. Raise the fallen costs 60, Earthquake 80.
    - **Pressed** (an enemy at hand, or horse coming for him), only spells that wind up in `AUTO.quick` s or less.
    - **Never on his own men** (V3-3): an area or line spell that would hold a man of ours is never cast by himself.
    - **Not optimally, as decided:** two mages may Terror one regiment (V3-3 rule 33's floor keeps that from routing it); a Raise may go on a small regiment while a big one bleeds. The hand (yours) is what does better.
    - The two lists are data, `PLAIN.protect` and `PLAIN.attack` in `src/spells.js` (and `PLAIN.inBlows`); the conditions are in `magic.js`. A house's mages cast by the same lists and nothing else (V3-3 rule 35).
17. **Aims.** V3-3's three (`'enemy'`, `'ours'`, `'ground'`) and one more, **`'line'`** (Wall of flame, Ice wall): click a point on the ground; the line is laid across, square to the line from the casting mage to that point, centred on it. The aiming shape is the line itself, drawn on the ground as V3-3 draws a circle, gold or grey by range, with men of yours tinted red inside it (V3-3 rule 25).

### The spells, what they do

Numbers are in the code block (Numbers). "His men" means the men of the regiment it lands on. "Both sides" means everyone inside, friend and foe, as V3-3's Fireball. Every effect is scaled by the power dial and the mage's form through `spellNumbers`, never by hand. Spells ignore armour; Shield, Spell ward, Hallowed ground and Doom multiply what lands, all together.

18. **The Cleric.**

    | Spell | Kind, aim, cost | On men | On morale | On formation | Its answer |
    |---|---|---|---|---|---|
    | **Mend** | V3-3 | V3-3 | V3-3 | — | Kill faster than he heals; he heals hurt men, never the dead |
    | **Renew** | aid, ours; 50 mana, 40 s | For 30 s, the 30 most hurt men of the regiment each regain 0.4 health a second, never above their type's | +3 on the cast | — | Men killed outright stay dead: a charge, a Fireball or a Storm outruns it. Doom on the same regiment cancels most of it |
    | **Raise the fallen** | V3-3 | V3-3 | V3-3 | V3-3 | It costs the whole bar; the enemy still has to be beaten; kill the cleric before he winds up for 4 s. **Bar 1** |
    | **Shield** | V3-3 | V3-3 | V3-3 | — | It cuts a fifth: weight of numbers still tells |
    | **Spell ward** *(draft)* | aid, ours; 40 mana, 30 s | For 40 s, enemy spells and bolts on its men ×0.4. Enemy spells that leave a state on it (Chill, Snare, Blind, Dread, Terror, Madness, Wither, Rot, Doom) last half as long, and the morale they take is halved | +3 | — | It does nothing against steel and arrows. It wards one regiment: aim at the next one |
    | **Sanctuary** | aid, ground; 80 mana, 90 s; 10 m circle | — | For 25 s, a regiment of ours whose centre is inside **does not rout by its own morale**; its morale stops at 1. If its army breaks, it routs with the rest. +5 on the cast | Men stay in it of their own will only if they have no order | Men who cannot run still die: fire and storm into a packed circle. It lasts 25 s, and a regiment that steps out may rout at once |
    | **Vigour** | aid, ours; 25 mana, 20 s | For 30 s, speed ×1.2, and fatigue builds at half its rate and recovers twice as fast | +4 | — | Small by design; Snare and Chill stop a quick regiment as well as a slow one |
    | **Zeal** | aid, ours; 50 mana, 40 s | For 25 s, its men's blows do ×1.25 damage and hit +0.05 more often | +6 | — | Blind halves their blows; Snare keeps them off; it lasts 25 s |
    | **Hallowed ground** | aid, ground; 90 mana, 100 s; 14 m circle | For 40 s, our men inside hit +0.05 more often and do ×1.1 damage; every enemy spell landing inside (its point, or the centre of the regiment it lands on) has its effect ×0.5 | Our regiments inside +0.5 a second | — | It does not move: draw them out of it, or shoot into it (arrows are not weakened) |

19. **The Wizard.**

    | Spell | Kind, aim, cost | On men | On morale | On formation | Its answer |
    |---|---|---|---|---|---|
    | **Firebolt** | V3-3 | V3-3 | V3-3 | V3-3 | Loose order (fewer men in 3 m); Shield; Spell ward |
    | **Fireball** | V3-3 | V3-3 | V3-3 | V3-3 | Loose order; close with his line so he cannot fire without burning his own; Blizzard puts the ground fire out |
    | **Wall of flame** | strike, line; 85 mana, 80 s; 30 m long, 3 m wide | For 20 s, every man inside takes 4 a second. **Men will not walk into it**: their paths go round (the fire avoidance V3-3 built for Fireball, `avoidFire`, along the line). A man it rises on walks out by the nearer side | −8 on the cast to each regiment it lands on; −2 a second to each with men inside | Splits a line; closes a gap for 20 s. **Wood burns** (rule 22) | Go round its ends; wait 20 s; Blizzard puts it out; archers shoot over it |
    | **Chill** | strike, enemy; 25 mana, 10 s | The 15 men nearest its centre take 5; for 10 s the regiment moves ×0.6 and its blows and shots come ×1.25 slower | −3 | Slows a charge before it lands | Spell ward halves it; it is short; Vigour |
    | **Ice wall** | strike, line; 70 mana, 70 s; 20 m long, 2 m thick | Blocks men like a wall piece (nav) and blocks missiles and spells like a standing wall (V3-3 rule 39) for 30 s, or until 300 damage of blows breaks it, or fire or Earth lands on it. Men where it rises are pushed out to the side nearer the mage's line and chilled for 5 s | — | Blocks a gap; cuts a regiment off from its friends | Go round; hack through it (300: a regiment of foot in about 20 s); **fire melts it**: a Firebolt or Fireball landing on it, or a Wall of flame laid across it, breaks it at once; any Earth spell on it shatters it at once; wait |
    | **Blizzard** | strike, ground; 90 mana, 90 s; 16 m circle | For 20 s, both sides inside move ×0.5 and take 1.5 a second. **Fire inside it goes out** (Fireball's burning ground, Wall of flame, burning wood) | −1 a second to each regiment with men inside | Slows a whole stretch of the line | Walk out (slowly); it hurts his own side too; Spell ward |
    | **Boulder** | strike, enemy (lands on the man nearest the centre, as Firebolt); 30 mana, 12 s; 1.5 s in the air | 10 within 2.5 m; men within 5 m are knocked 3 m out and **down for 1.5 s** (no blows, no moving). A braced regiment hit loses its brace. A wall piece, gate, tower or engine it lands on takes 60 | −6 to the regiment hit | **Breaks a formation**: a hole opens where it lands | Loose order; the boulder is slow in the air (1.5 s) and seen coming; Spell ward |
    | **Tremor** | strike, ground; 55 mana, 40 s; 8 m circle | Both sides inside: 3 damage and **down for 2.5 s**; riders inside take 6 more. **A charging regiment caught in it loses its charge** (no charge bonus until it reforms, as after a failed charge) | −8 to each regiment caught | Breaks a charge where it stands | Loose order; it hurts his own men in the circle; Spell ward halves the time down |
    | **Earthquake** | strike, ground; 100 mana, 120 s; 18 m circle; 4 s wind-up | Four pulses a second apart. Each pulse: both sides inside take 2 and go **down for 1.5 s**; every wall piece, gate, tower and engine inside takes 150. Men on a piece that falls come down with it, by the wall's own rule | −3 a pulse to each regiment with men inside | Knocks a whole stretch apart; **breaks walls** (rule 23) | A 4 s wind-up: close with him and break the cast; archers on him; it hurts his own men; on stone it is slower than engines. **Bar 4** |
    | **Strike** | strike, enemy; 25 mana, 9 s; **130 m** | 22 to one man (an enemy mage if the regiment is one, else the man nearest its centre); 4 to men within 1.5 m | −3 | — | It is one man a cast; Shield; Spell ward; close the range |
    | **Chain** | strike, enemy; 55 mana, 35 s | 14 to the first man, then leaps to the nearest man of **the same side** within 2.5 m, 8 leaps, each ×0.85 | −6 to each regiment it touches | — | **Loose order breaks the chain** (men stand further apart than it leaps); Spell ward |
    | **Storm** | strike, ground; 95 mana, 100 s; 20 m circle | For 12 s, every half second a strike falls on a man inside, either side: 18 to him and 4 within 1.5 m | −1.5 a second to each regiment with men inside | Men under it scatter as from Fireball's ground fire | Leave the circle; it hits his own side; Spell ward |

20. **The Sorcerer.**

    | Spell | Kind, aim, cost | On men | On morale | On formation | Its answer |
    |---|---|---|---|---|---|
    | **Wither** | V3-2 | V3-2 | V3-2 | — | Mend and Renew; Spell ward halves it |
    | **Rot** | strike, enemy; 50 mana, 35 s | For 20 s, its 20 men nearest the centre take 1.2 a second. Every 4 s it **passes to each regiment of the same side** with men within 3 m of its men, at most 3 regiments in all, each for its own 20 s | −0.5 a second while it lasts | — | Keep regiments apart (it passes only where men touch); Mend; Spell ward |
    | **Doom** | strike, enemy; 75 mana, 70 s | For 25 s, its men take ×1.35 damage from everything | −5 on the cast | — | Shield nearly cancels it (0.8 × 1.35); Spell ward halves the time; it does nothing until something hits them |
    | **Dread** | break, enemy; 25 mana, 12 s | — | −4 on the cast, then −1.2 a second for 15 s; never below `terror.floor` of its top (V3-3 rule 33: no spell routs a regiment by itself) | — | A lord or captain nearby steadies them; Sanctuary; Spell ward halves it |
    | **Terror** | V3-3 | V3-3 | V3-3 | — | It cannot break them by itself; Sanctuary; Spell ward; kill the sorcerer through his 2.5 s wind-up. **Bar 2** |
    | **Despair** *(draft, off)* | break, enemy; 80 mana, 90 s | — | For 20 s its morale cannot rise (no recovery, no steadying by lords or captains, no aid's morale), and each of its men killed costs it twice the usual nerve | — | Kill the sorcerer; Spell ward; it adds nothing until they are hurt |
    | **Snare** | break, enemy; 30 mana, 15 s | For 6 s the regiment **cannot move**: it can still turn, fight and shoot. A charging regiment stops dead and loses its charge | −2 | Stops a charge | Short; Spell ward halves it; shoot him (he must see them, 80 m) |
    | **Blind** | break, enemy; 55 mana, 45 s | For 15 s every attack its men make (blows, arrows, bolts, a mage's spells) does ×0.5 | −4 | — | Spell ward; time; kill the sorcerer |
    | **Madness** | break, enemy; 100 mana, 100 s; 3 s wind-up | Cast only on a regiment **in melee with ours** (its button is greyed *"Only on a regiment in melee"* otherwise). For 8 s the regiment (men only: never a mage or an engine) and **its own side's nearest regiment within 30 m** are foes to each other: they fight, and neither fights ours unless struck. With no regiment of its own within 30 m, it mills and cannot move or strike for 4 s | −10 to the mad regiment; −6 to the one it falls on | Tears a hole in a locked line | Kill or break the cast in its 3 s wind-up (it is the dearest spell and its glow is the longest); Spell ward halves it; it costs the whole bar. It lands only on a regiment in melee with ours. **Bar 3** |

21. **How a form scales a row** (`spellNumbers`, Changes asked of V3-3, 1): `E = power × form.effect`; each field in the row's `fx` is multiplied by `E`; each field in `muls` is moved away from 1 instead (`1 + (m − 1) × E`, as `cut` is today, kept within `[0.2, 3]`); Wide multiplies the row's `wide` field by `FORMS.wide.area` (1.6, rounded for counts) or sets `spread` as today. A row's durations (`lasts`) are in `fx` only where the duration is the spell's effect (Snare, Sanctuary, Madness).
22. **Fire sets wood alight.** Firebolt, Fireball and Wall of flame landing within 2 m of a wooden wall piece, wooden gate or tower, or any engine, set it burning as a bridge burns today (`battle.js` 412–430): `FIRE_WOOD.hp` (6) a second for `FIRE_WOOD.secs` (20), through `hitStructure`. A stone piece does not burn. Blizzard puts it out. This is fire doing what fire does to everything it touches, not a spell for walls.
23. **Earth breaks walls.** Boulder (60 on the piece it lands on) and Earthquake (150 a pulse to everything built inside) strike structures through `hitStructure(piece, dmg, 'spell')`, as stones from engines do. A piece that falls is a breach by the wall's own rule. Any Earth spell landing on an Ice wall shatters it.
    - **What this costs a siege:** a stone wall piece holds 2,400 (`walls.js`). One Earthquake gives 600 to each piece inside, and its wizard can cast it once every two minutes. Two trebuchets put about 45 a second into one stretch. So on stone the engines are faster, and the wizard's gift is that he hits every piece, gate and tower in 18 m at once and walks there with the host. A palisade (450) falls to one Earthquake, as it falls to a ram.

### The look and the sound of each spell

24. **The sounds and sprites**, copied from Breachline (its `sfx/` and `art/web/fx/`) into `assets/audio/spell/` and `assets/fx/` as V3-3 did, or the game's own sounds where those are better. New `audio.js` entries are named in the table; each new file's credit line goes into `assets/audio/CREDITS.md` and `credits.html` (the licence column). Effect sheets scaled to 768 × 512 with `sips -Z 768`.

    | Spell | Wind | Loose | Land | Sprite (`SPELL_SHEETS`) | Colour |
    |---|---|---|---|---|---|
    | Renew | — | `heal` | `enchant` (pitched down) | `heal`, under the regiment, playing again every 5 s while it lasts | soft green-gold |
    | Spell ward | — | `ward` | `enchant` | `impact-holy`, tinted pale blue; a faint blue ring under the regiment while it lasts | pale blue-white |
    | Sanctuary | `raising` | `ward` | `vigil` | `legendary-burst`, gold, at the circle; a gold rim on the ground while it lasts | gold |
    | Vigour | — | `enchant` (pitched up) | — | `rare-burst`, small, under the regiment | warm yellow |
    | Zeal | — | `enchant` | the game's `warcry` | `impact-holy`, tinted red-gold | red-gold |
    | Hallowed ground | `raising` | `vigil` | the game's `bells`, quiet | `legendary-burst`, white; a white rim on the ground while it lasts | white-gold |
    | Wall of flame | `chargefire` | `flyfire` | `burst`, then the game's `amb/fire` bed while it burns | `impact-fire` along the line every 4 m; then fx.js's town-fire flames and smoke along it | deep orange |
    | Chill | new `chargeice` (`charge-ice.wav`, CC0) | new `launchice` (`launch-ice.wav`, CC-BY 4.0 JC Sounds) | new `shatter` (`spell-ice.wav`, lentikula) | `impact-frost` | pale blue |
    | Ice wall | `chargeice` | new `flyice` (`flight-ice.wav`, CC0) | `shatter`; the game's `stone` when it breaks | none: the wall is made in code, pale blue-white blocks the length of the line | pale blue |
    | Blizzard | `chargeice` | `flyice` | the game's `amb/blizzard` bed while it lasts | `impact-frost`, large; snow particles inside the circle (fx.js's winter snow, local) | white-blue |
    | Boulder | new `creak` (`charge-genesis.wav`, CC0) | the game's `catapult` | the game's `stone` | `crush` | ochre |
    | Tremor | `creak` | — | the game's `boom` | `crush`, large | ochre |
    | Earthquake | `creak`, long | — | the game's `collapse` on the first pulse, `stone` on each | `crush` on each pulse; the camera shakes a little if the circle is on screen (fx.js's existing shake, if it has one; else none, and say so) | dark ochre |
    | Strike | new `chargezap` (`charge-lightning.wav`, CC-BY 4.0 JC Sounds) | new `zap` (`launch-lightning.wav`, CC-BY 4.0 JC Sounds) | the game's `thunder` | `impact-storm`, small, on the man | white-blue |
    | Chain | `chargezap` | `zap` | new `crackle` (`flight-lightning.wav`, CC-BY 4.0 JC Sounds) at each leap | a line drawn in code from man to man, white-blue, 0.15 s each; `impact-storm` small at each | white-blue |
    | Storm | `chargezap` | — | the game's `thunder` and `thunder2`, one per strike (its gap keeps it from a din) | `impact-storm` at each strike | white-blue on dark |
    | Rot | `chargedread` | `curse` (pitched down) | — | `impact-blight`, tinted green-black (as Wither), again on each regiment it passes to | green-black |
    | Doom | `chargedread` | `dread` | the game's `gasp` | `death` | black-red |
    | Dread | — | `dread` | `curse` | `impact-blight`, small | violet |
    | Despair | `chargedread` | `dread` | new `drain` (`flight-dominion.wav`, CC0 qubodup) | `death`, tinted violet | violet-black |
    | Snare | new `rustle` (`launch-genesis.wav`, CC0) | — | `curse` | `impact-thorns` (roots round their feet) | dark green |
    | Blind | `chargedread` | `drain` | — | `impact-blight`, tinted grey | grey-violet |
    | Madness | `chargedread` | `dread` | the game's `mob` | `impact-blight`, tinted red | red-violet |

    - **Do not use** `impact-lightning.wav`, `impact-genesis.wav` (no credit line in Breachline's `CREDITS.md`), nor any `.ogg` (Safari), nor `attack-magic.wav` and `impact-fire.wav` (V3-3's list).
    - **What is missing:** a proper rumble for Earthquake (the game's `collapse` stands in); a frozen-man look (Chill and Ice wall show only their sprite and tint). Neither blocks the build.

## Casting many mages with different spells, with one click

25. **Three kinds.** Every spell is one of: **Strike** (hurt them: every wizard's spell and the sorcerer's curses), **Break** (unman or hold them: Dread, Terror, Snare, Blind, Madness, Despair) or **Aid** (help ours: every cleric's spell). The row's `kind` says which.
26. **The bar for a big mixed group.** When the selected mages between them know more spells than `CAST_KEYS` has keys (more than six), the spell bar shows **three buttons instead: Strike · Break · Aid**, on keys Y, I and O, each with V3-3's counts (*"7 of 12 ready"*), greyed with why if none is (*"No mage here can aid"*). At its end, a small **"Spells ▸"** unfolds the full list of spells, as V3-3's bar, with keys for the first seven and the rest by click; **"◂ Kinds"** folds it back. A selection that knows seven spells or fewer shows V3-3's bar as it is.
27. **A kind cast:** press Strike, Break or Aid, then click a regiment (theirs for Strike and Break, ours for Aid) or the ground near one. `castKind(regs, kind, target, { one })` in `magic.js`:
    - each selected mage who is **in range of the target now**, not casting, and not on Hold chooses **his own best ready spell of that kind** that fits the target: the one whose `ai` weight × the size it would touch (`wantSpell`'s scoring, run at that target) is greatest;
      - a spell aimed at a regiment is cast at it; one aimed at the ground is cast at its centre; **line spells are never chosen** (they need their own button);
      - an area spell that would catch any man of ours is never chosen (a kind cast never burns your own; a spell's own button still can, as V3-3 allows);
      - a spell that leaves a state the regiment already has, or that another mage of this click is already casting on it (`ONCE`), is passed over for his next best;
    - mages out of range, with no fitting spell, or without the mana are skipped, each with a word on his card (*"Out of range"*, *"Nothing to strike with"*);
    - **Shift-click:** only the one ready mage nearest the target;
    - it is an order, stamped as V3-3's `castSpell` is, and the sandbox's proxy copies `castKind` beside `castSpell` (never into "Left alone").
    - The ask line while aiming: *"Click a regiment of theirs: each mage strikes with his best. 7 of 12 ready, 640 mana."*
28. **Houses and the north cast by rule 16 alone** in the live game (V3-3 rule 35: no AI cast orders). The sandbox's hand (V3-3 rule 37) may give a kind cast, scored as the sum of what each mage's chosen spell would touch, when that beats its best single spell: the same pace, one order every `AUTO.hand`.
29. **Each new spell's test for the hand** (`wantSpell`: the sandbox's hand, V3-3 rule 22, and the kind cast's scoring; never casting by himself):
    - **Vigour:** ours with an order to move or attack more than 30 m away, or tired past half; not already quickened.
    - **Chill:** theirs within 60 m of ours or of one of our mages, moving toward it, at least 15 men; mounted first.
    - **Boulder:** theirs with at least 8 men inside 5 m of a point on it and none of ours within 6 m; a braced regiment facing our horse first.
    - **Strike:** an enemy mage in range first; else theirs beyond 90 m (where only Strike reaches); else the strongest in range.
    - **Dread:** theirs in melee with ours or within 40 m, morale above 30% of its top, not already dreaded.
    - **Snare:** theirs within 60 m of ours or of one of our mages and moving toward it, charging first, mounted first.
    - **Renew** ours in melee with at least 10 hurt men; **Spell ward** ours that an enemy spell struck in the last 10 s, or within an enemy mage's range plus 10 m, biggest first; **Sanctuary** the point with the most of our men in melee below half morale; **Zeal** ours in melee, biggest first; **Hallowed ground** the point inside our line with the most of our men within 14 m, once a battle is joined; **Wall of flame** across the path of theirs within 60 m coming at ours, laid 15 m in front of ours, none of ours inside; **Ice wall** across the path of an enemy mounted regiment within 80 m coming at our mages or bows; **Blizzard**, **Tremor**, **Storm**, **Earthquake** the point with most enemy men inside its circle (at least 20, 10, 20, 25), fewest of ours (none for Storm and Blizzard; for Tremor and Earthquake at most a fifth as many of ours), Earthquake also on a gate or wall stretch the host is attacking; **Chain** the theirs with most men in close order; **Rot** theirs with the most of its own side's men within 3 m of it; **Doom** theirs our foot are about to hit or are fighting; **Blind** the strongest theirs in melee with ours or shooting at ours; **Madness** theirs in a locked line with one of its own within 30 m, the biggest; **Despair** theirs in melee below 60% morale.

## The four spells most likely to break battles: a fight and a bar each

The plan names them. Each gets a fight in the sandbox's Magic mode (after V3-3's eight) and a bar, as V3-3's cavalry bar. The bar is checked with "Run all" (V3-3 rule 14: three runs each), **both left alone (rule 16, the live game) and with a hand for blue**, and must hold both ways: a mage left alone now casts these spells too. Blue's mages are schooled and know only their school's spells (no wizard or sorcerer has Mend), so each bar measures its spell. **If a bar is missed, tune the named numbers in the order given, say what changed, and do not change the rules.** If tuning cannot meet a bar, report it for the creator.

30. **Fight 8, "Raise and the grind"** (Raise the fallen). Fight 6's armies (about 300 a side). Blue: three clerics knowing Mend and Raise the fallen. Red: three wizards knowing Firebolt and Fireball.
    - **Bar 1:** over three runs, (a) blue's men raised are **at most a fifth of blue's men lost**; (b) the battle ends no later than **1.25 times** the same fight with Raise unticked; (c) with ten clerics (Mages 10) in fight 7's armies, raised men are at most a quarter of blue's lost.
    - Tune in order: `raise.men`, `raise.cd`, `raise.within`.
31. **Fight 9, "Terror before the clash"** (Terror). Two foot lines of fight 6, 140 m apart, both told to advance. Blue: five sorcerers knowing Dread and Terror. Red: no mages. With a hand, also one run where all five cast on one red regiment at once by a Break kind cast (rule 27).
    - **Bar 2:** over three runs, **no red regiment routs before the lines first meet in melee, and red's first rout comes at least 15 s after that.** Magic may tip a battle; it must not end one before it is fought.
    - Tune in order: `terror.cd` (up), `dread.drain` (down), then `terror.floor` (up). Stacked fear is held by V3-3 rule 33's floor, a rule: do not tune the spells down to make up for stacking.
32. **Fight 10, "Madness in the press"** (Madness). Fight 6's armies, the lines left to lock. Blue: two sorcerers at level 5 knowing Madness, With a hand: each casts it once on red's centre regiment, the first 10 s after the lines lock (the sandbox's "A hand for blue" casts it for the test). Left alone: as rule 16 has them cast it, and the bar is per cast.
    - **Bar 3:** one Madness costs red **at most 12 men killed by its own side**, and neither red regiment it touched routs within 10 s of its end; a Wide Madness (form dial) at most 20.
    - Tune in order: `madness.lasts`, then `madness.cd`.
33. **Fight 11, "Earthquake at the wall"** (Earthquake). The sandbox's fort (`buildFort`, as "Storm a palisade" uses it) in **stone**, held by red spearmen and archers on the walls. Blue three ways, by a row of buttons on the fight: **two wizards knowing Earthquake**; **two trebuchets**; **both**. Then the same with the fort in wood.
    - **Bar 4:** on stone, two Earthquake wizards take **no less time to open a breach than two trebuchets** (from the first cast or shot); defenders inside a quake's circle lose **at most a third** of their men to it; on wood, one Earthquake may open the palisade (accepted, as a ram does).
    - Tune in order: `earthquake.wallDmg`, then `earthquake.cd`.

The sandbox's **Spells known** row (V3-3 rule 13) becomes three rows, one per school, a box per spell, plus Wither and the bolt as now. Fights 8 to 11 tick their own spells by default.

## Rules that stay

- V3-3's six spells and V3-2's Wither: every number, test and look.
- `FORMS`' numbers, `AUTO`, `MAGIC_SET` and the sandbox's eight fights.
- V3-3 rule 21's plain casting by himself: its full-mana wait and its two steps. This spec only lengthens their lists.
- No spell for one kind of target only: Earth and fire touch walls because they touch everything.
- Sieges stay the work of engines; Earth adds to them, slower on stone (Bar 4).
- No active ability but a mage's spells. Nothing here is for a lord or captain (V3-7 is passive and separate).
- A mage's spells, once learned, and his forms, once chosen, are never unlearned.

## Numbers (in `src/spells.js`, every value a draft)

New tables beside V3-3's: `TREES` (rule 1), `PATHS` (rule 9), `LEARN`, `UPG`, `FIRE_WOOD`, `FEAR_THIRD`. Each row below joins `SPELLS` in `TREES` order after V3-3's. V3-3's six and Wither only gain `kind`, `fx`, `muls`, `wide` (shown last). Test numbers (`least`, `near` …) are named in rule 29; add them to each row as V3-3's rows carry theirs.

```js
export const LEARN = { top: 5, thirdAt: 4 };          // picks at levels 2 to top; a third spell of a branch from thirdAt
export const UPG = { casts: [0, 20, 12, 6] };         // casts before a spell of tier 1, 2, 3 is ready to upgrade
export const FIRE_WOOD = { hp: 6, secs: 20, near: 2 }; // fire on a wooden piece or an engine: damage a second, how long, how near
export const FEAR_THIRD = false;                      // Despair learnable (creator to confirm)

// The cleric
renew:     { name: 'Renew', kind: 'aid', aim: 'ours', mana: 50, cd: 40, wind: 1.2, range: 60, men: 30, heal: 0.4, lasts: 30, morale: 3, ai: 1, color: '#d8ec9a',
             fx: ['heal', 'morale'], wide: 'spread' },
spellward: { name: 'Spell ward', kind: 'aid', aim: 'ours', mana: 40, cd: 30, wind: 0.8, range: 60, cut: 0.4, short: 0.5, lasts: 40, morale: 3, ai: 0.9, color: '#cfe6ff',
             fx: ['cut', 'short', 'morale'], muls: ['cut', 'short'], wide: 'spread' },
sanctuary: { name: 'Sanctuary', kind: 'aid', aim: 'ground', mana: 80, cd: 90, wind: 2, range: 60, area: 10, lasts: 25, morale: 5, ai: 1.3, color: '#ffd35c',
             fx: ['lasts', 'morale'], wide: 'area' },
vigour:    { name: 'Vigour', kind: 'aid', aim: 'ours', mana: 25, cd: 20, wind: 0.6, range: 60, fast: 1.2, rest: 2, lasts: 30, morale: 4, ai: 0.6, color: '#ffe27a',
             fx: ['fast', 'rest', 'morale'], muls: ['fast', 'rest'], wide: 'spread' },
zeal:      { name: 'Zeal', kind: 'aid', aim: 'ours', mana: 50, cd: 40, wind: 1.2, range: 60, hits: 1.25, sure: 0.05, lasts: 25, morale: 6, ai: 1.1, color: '#ffb35c',
             fx: ['hits', 'sure', 'morale'], muls: ['hits'], wide: 'spread' },
hallowed:  { name: 'Hallowed ground', kind: 'aid', aim: 'ground', mana: 90, cd: 100, wind: 2.5, range: 60, area: 14, lasts: 40, sure: 0.05, hits: 1.1, steady: 0.5, weaken: 0.5, ai: 1.2, color: '#fff6d8',
             fx: ['sure', 'hits', 'steady', 'weaken'], muls: ['hits', 'weaken'], wide: 'area' },
// The wizard
flamewall: { name: 'Wall of flame', kind: 'strike', aim: 'line', mana: 85, cd: 80, wind: 2.5, range: 80, length: 30, width: 3, lasts: 20, tick: 4, morale: 8, burnMorale: 2, ai: 1.3, color: '#ff5a14',
             fx: ['tick', 'morale', 'burnMorale'], wide: 'length' },
chill:     { name: 'Chill', kind: 'strike', aim: 'enemy', mana: 25, cd: 10, wind: 0.8, range: 85, men: 15, dmg: 5, slow: 0.6, stiff: 1.25, lasts: 10, morale: 3, ai: 0.9, color: '#a8dcff',
             fx: ['dmg', 'slow', 'stiff', 'morale'], muls: ['slow', 'stiff'], wide: 'spread' },
icewall:   { name: 'Ice wall', kind: 'strike', aim: 'line', mana: 70, cd: 70, wind: 2, range: 70, length: 20, width: 2, lasts: 30, hp: 300, chill: 5, ai: 1, color: '#d4f0ff',
             fx: ['hp', 'lasts'], wide: 'length' },
blizzard:  { name: 'Blizzard', kind: 'strike', aim: 'ground', mana: 90, cd: 90, wind: 2.5, range: 80, area: 16, lasts: 20, slow: 0.5, tick: 1.5, burnMorale: 1, ai: 1.2, color: '#eaf6ff',
             fx: ['slow', 'tick', 'burnMorale'], muls: ['slow'], wide: 'area' },
boulder:   { name: 'Boulder', kind: 'strike', aim: 'enemy', mana: 30, cd: 12, wind: 1, range: 90, area: 2.5, push: 5, knock: 3, down: 1.5, dmg: 10, flight: 1.5, morale: 6, wallDmg: 60, ai: 1, color: '#c8a060',
             fx: ['dmg', 'down', 'morale', 'wallDmg'], wide: 'area' },
tremor:    { name: 'Tremor', kind: 'strike', aim: 'ground', mana: 55, cd: 40, wind: 1.8, range: 70, area: 8, dmg: 3, down: 2.5, unhorse: 6, morale: 8, ai: 1.3, color: '#b08850',
             fx: ['dmg', 'down', 'unhorse', 'morale'], wide: 'area' },
earthquake:{ name: 'Earthquake', kind: 'strike', aim: 'ground', mana: 100, cd: 120, wind: 4, range: 70, area: 18, pulses: 4, every: 1, dmg: 2, down: 1.5, morale: 3, wallDmg: 150, ai: 1.5, color: '#8a6a3a',
             fx: ['dmg', 'down', 'morale', 'wallDmg'], wide: 'area' },
strike:    { name: 'Strike', kind: 'strike', aim: 'enemy', mana: 25, cd: 9, wind: 0.6, range: 130, dmg: 22, splash: 4, near: 1.5, men: 1, morale: 3, ai: 1, color: '#e8f4ff',
             fx: ['dmg', 'splash', 'morale'], wide: 'men' },
chain:     { name: 'Chain', kind: 'strike', aim: 'enemy', mana: 55, cd: 35, wind: 1.4, range: 100, dmg: 14, jumps: 8, reach: 2.5, fall: 0.85, morale: 6, ai: 1.3, color: '#dcecff',
             fx: ['dmg', 'morale'], wide: 'jumps' },
storm:     { name: 'Storm', kind: 'strike', aim: 'ground', mana: 95, cd: 100, wind: 3, range: 100, area: 20, lasts: 12, every: 0.5, dmg: 18, splash: 4, near: 1.5, burnMorale: 1.5, ai: 1.4, color: '#c8dcff',
             fx: ['dmg', 'splash', 'burnMorale'], wide: 'area' },
// The sorcerer
rot:       { name: 'Rot', kind: 'strike', aim: 'enemy', mana: 50, cd: 35, wind: 1.5, range: 80, men: 20, dps: 1.2, lasts: 20, morale: 0.5, every: 4, touch: 3, spreads: 3, ai: 1.2, color: '#5a7a3a',
             fx: ['dps', 'morale'], wide: 'spreads' },
doom:      { name: 'Doom', kind: 'strike', aim: 'enemy', mana: 75, cd: 70, wind: 2, range: 80, harm: 1.35, lasts: 25, morale: 5, ai: 1.4, color: '#7a2020',
             fx: ['harm', 'morale'], muls: ['harm'], wide: 'spread' },
dread:     { name: 'Dread', kind: 'break', aim: 'enemy', mana: 25, cd: 12, wind: 1, range: 80, drain: 1.2, lasts: 15, morale: 4, ai: 0.9, color: '#9a6ad8',
             fx: ['drain', 'morale'], wide: 'spread' },
despair:   { name: 'Despair', kind: 'break', aim: 'enemy', mana: 80, cd: 90, wind: 3, range: 70, lasts: 20, loss: 2, ai: 1.3, color: '#5a2a7a', draft: true,
             fx: ['loss'], muls: ['loss'], wide: 'spread' },
snare:     { name: 'Snare', kind: 'break', aim: 'enemy', mana: 30, cd: 15, wind: 1, range: 80, lasts: 6, morale: 2, ai: 1, color: '#4a6a2a',
             fx: ['lasts', 'morale'], wide: 'spread' },
blind:     { name: 'Blind', kind: 'break', aim: 'enemy', mana: 55, cd: 45, wind: 1.5, range: 80, weak: 0.5, lasts: 15, morale: 4, ai: 1.3, color: '#8a809a',
             fx: ['weak', 'morale'], muls: ['weak'], wide: 'spread' },
madness:   { name: 'Madness', kind: 'break', aim: 'enemy', mana: 100, cd: 100, wind: 3, range: 70, lasts: 8, ally: 30, mill: 4, morale: 10, shock: 6, ai: 1.5, color: '#b0306a',
             fx: ['lasts', 'morale', 'shock'], wide: 'spread' },

// What V3-3's six and Wither gain (nothing else changes):
// firebolt: kind 'strike', fx ['dmg','morale'], wide 'area'      fireball: kind 'strike', fx ['dmg','tick','morale','burnMorale'], wide 'area'
// shield:   kind 'aid', fx ['cut','morale'], muls ['cut'], wide 'spread'   mend: kind 'aid', fx ['heal','morale'], wide 'spread'
// terror:   kind 'break', fx ['falter'], wide 'spread'  (its floor keeps its own rule, floor / E, as spellNumbers does now)
// raise:    kind 'aid', fx ['men','morale','dread'], wide 'spread'      wither: kind 'strike', fx ['dps','morale'], wide 'spread'
```

**Why these numbers, so a tuner knows what to move:**
- **First spells cost 25 to 30** and come round in 9 to 20 s, about a Firebolt each. A mage left alone waits for 90% of his bar, so he casts a first spell about as often as his mana refills 25 to 30 (20 to 25 s).
- **Second spells cost 50 to 70**, about half the bar or more, so a mage casts one or two a fight. **Third spells cost 80 to 100**: one a fight, perhaps two in a long one. Left alone, the dearest-first rule means a mage who knows a third spell spends his first full bar on it.
- **Strike's 130 m** is the one reach past a crossbow's (100): the wizard who hunts mages. Its 22 kills any unarmoured man and leaves a knight (30) standing.
- **Chain's 2.5 m leap** is just over a line's spacing and short of Loose's (1.75 × spacing, 2.8 m for spearmen): Loose is its answer by arithmetic.
- **Snare's 6 s** is half a heavy horseman's crossing of 90 m: enough for the archers behind the mage, and his bolts, to hit them twice more.
- **Against the bolt.** V3-3 is bringing the bolt down to about an archer's arrow (the review's R1: 10 damage, 80 m, armour and setting F apply). No number here is set as a multiple of the bolt. The two that lean on it: **Strike** (22 to one man at 130 m for 25 mana) is worth two bolts beyond any bow, which is now its point; **Spell ward**'s ×0.4 on "spells and bolts" stays. **Snare and Chill** were reasoned on bolts killing a rider a shot; with the bolt at 10 they hold a charge for the line's spears and bows, not for the mage alone, which is the cavalry answer V3-2 wants.
- **Madness's 8 s** under F is about 10 blows a man: the bar's 12 men.

## Checks (`src/checks.js`, the "Magic" group)

1. **The tree:** every spell in `TREES` has a row in `SPELLS` with `kind`, `aim`, `fx` and `wide`; every `fx` field exists on its row; every `muls` field is in `fx`; `placeOf` gives every spell one school, branch and tier; Despair is in no tree while `FEAR_THIRD` is false.
2. **Left alone:** every spell in `TREES` is in exactly one of `PLAIN.protect` and `PLAIN.attack`; in a 120 s scratch battle with one mage of each school at level 5 left alone, every cast began at `AUTO.full` or more, no area or line spell cast by himself held a man of his side, and each mage cast at least one second- or third-tier spell; the schooled wizard and sorcerer cast no protect spell (they know none). A mage with three attack spells casts them dearest first, and waits for the mana when the one whose turn it is costs more than he has.
3. **The look and sound:** every sound name and sprite a row or `SPELL_SHEETS` names exists (V3-3 check 1, widened).
4. **Forms:** for every spell and every form, `spellNumbers` gives finite numbers, mana within the bar, each `muls` field within `[0.2, 3]`, and Wide's widened field larger than plain.
5. **Learning:** a mage schooled as each school knows exactly the bolt and that school's basic, and his `casts` and `forms` for the two forgotten basics are gone; on a test mage of each school stepped from level 1 to 6, `owed` is 0, 1, 2, 3, 4, 4; `learnable` never offers a spell whose earlier branch spell he lacks, nor a third before level 4; a plain Mage learns nothing and his `owed` survives his schooling.
6. **The path:** with the toggle on, every pick and form waiting is made in one tick; the picks follow `PATHS` (main or alt, by `p.magic.path`); no mage learns Despair by the path, and Earth spells and Madness only by the alt path; a second schooled wizard gets `'alt'`, the first and third `'main'`. **The realm's form:** after one mage's Fireball takes Wide by hand, a second mage's Fireball made ready takes Wide in the same tick. **One pick for all:** "Teach all" calls `learnSpell` once per waiting mage and never for one who may not learn it.
7. **Upgrades:** `casts` after a battle equals the battle's count of his loosed casts; a spell becomes ready at its tier's count and not before; a form, once set, never changes.
8. **The kind cast:** in a scratch battle with five mages of mixed schools, one Strike click casts at most one spell per mage, none an area spell over men of ours, none a line, no two the same `ONCE` spell on one regiment.
9. **Structures:** a Fireball on a palisade piece sets it burning and costs it `FIRE_WOOD.hp × secs` (± one tick) unless Blizzard falls on it; on a stone piece, nothing; an Earthquake gives every piece within its circle `wallDmg × pulses`.
10. **No help:** a house's mage learns by the path at the same levels as yours, and no AI cast uses a spell its mage does not know (V3-3 check 3, widened to every spell). A mage with `p.magic.north` has `owed` 0 and no `forms`, and his spells are his `NORTH_SPELLS` list.
11. A save and reload gives back every mage's spells, forms and casts.

## Done means

- **The battle half** (buildable now), in the sandbox's Magic mode, in your own clone on your own port:
  - every new spell cast by hand once in "A mage behind a line" (fight 0), its effect seen on the men and on the cards, its sprite and its sound;
  - a line spell aimed both ways; a kind cast with ten mixed mages (fight 7, Spells known ticked across schools), Strike, Break and Aid each once, and the "Spells ▸" unfold;
  - fights 8 to 11 with "Run all" and each bar's numbers, met or missed, and anything tuned;
  - the share left alone (V3-3 rule 14) in fight 6 with three mages of each school in turn, against V3-3's 60% bar (report; do not change rules to meet it);
  - screenshots: each school's spells landing (one each of fire, frost, earth, lightning, curse, fear, control, ward, healing, blessing), a line being aimed, the kind bar, the results of fights 8 to 11.
- **The campaign half (after V3-4):** on the Duke test world with a mage of each school (test helper), level them by console on a throwaway copy:
  - see the markers, the Needs-you line once, the page's tree; learn by hand; upgrade by hand;
  - turn the path on with three mages waiting and see them choose at once, one log line;
  - a house's mage seen with path spells in a battle against you.
- `checks()` 0 fails on `sandbox.html` (both modes), `battle.html`, and the Duke test world; no console errors on those and `world.html`.
- `DESIGN_NOTES.md`: a "Spell trees" section: the table, learning, upgrades by use, the path toggle, the kind cast, the four bars and what they measured, and the open numbers.
- The report says what was played by hand, what was scripted, and what was not seen; in particular the frame rate with Storm and Blizzard over fight 7.

## Build order

Build the batch, then check the batch, then revise (`HOW_WE_BUILD.md` section 9). Commit and push as you go, at least once per step (`git pull --rebase origin main` first); a commit needs no browser. Do **not** load the game, run `checks()` or play anything between steps, except the one mid-way check named below.

**The battle half, buildable now, in two batches** (the review: one batch would be too big for one builder):

**Batch A, the spells themselves (three steps):**

1. **The rows and `spellNumbers`.** Every new row; `kind`, `fx`, `muls`, `wide` on the old ones; `spellNumbers` reading them (Changes asked of V3-3, 1 and 2); `TREES`, `placeOf`, `FEAR_THIRD`; `PLAIN.protect` and `PLAIN.attack`.
   - **The one mid-way check:** from a console script, checks 1, 2's first half and 4, and that V3-3's six give exactly the numbers they gave before (`spellNumbers` for each, every form, against a copy taken before the change), except Terror's floor (Changes asked of V3-3, 1). Everything after stands on this table.
2. **The effects, the look and the sound,** for every spell but the two lines: each effect in `magic.js` (rules 18 to 20), the conditions of rule 16, sounds and sprites with their credits (rule 24), the tests (rule 29).
3. **The checking pass over batch A, once, then revise.** Checks 1 to 4; every spell but the lines cast by hand once in fight 0; the share left alone in fight 6 with three mages of each school in turn. Report.

**Batch B, the spells on the field (three steps), after batch A:**

4. **Lines and structures.** Aim `'line'`, Wall of flame and Ice wall (with fire and Earth breaking ice), fire on wood and Earth on walls (rules 17, 22, 23).
5. **The kind cast and the sandbox.** Rules 25 to 28; the Spells-known rows by school; fights 8 to 11 with their buttons.
6. **The checking pass over batch B, once, then revise.** Checks 8, 9, and 2 in full; the rest of the battle half of Done means with the four bars, both left alone and with a hand; revise and re-check only what changed. Report.

**Stop and send the report.** The creator looks at the four bars and the share left alone before the campaign half.

**The campaign half, after V3-4 is built:**

7. Learning, upgrades by use (with the realm's form), "Teach all", the page's Spells block, the markers and the once-a-campaign line, `PATHS` with `alt` and the Academy's toggle, houses on the path, the north refused, `r.forms` through `seatRiders`; then one pass: checks 5 to 7, 10, 11 and the campaign half of Done means; revise.

## For the creator

Already decided by the creator on 2026-11-28 and written in: a mage left alone casts every spell by plain logic (rule 16); friendly fire from your own area casts; a mage is made and schooled for good and draws no pay (V3-2 rule 16a, V3-4 rule 3); a schooled mage forgets the two basics not of his school (rule 4, V3-4 rule 12).

1. **Spell ward** (a draft, replacing a dropped spell): for 40 s one regiment takes 0.4 of enemy magic, and enemy curses, fear and snares on it last half as long. **Recommended: yes.** You want magic strong and answered; Shield cuts a fifth of everything, and without Spell ward the only answer to a sorcerer is to kill him. It gives the cleric a reason to be in an army facing mages, and it is the cleric path's last pick.
2. **A third Fear spell.** Drafted as **Despair**: for 20 s the regiment's nerve cannot recover and every man it loses costs it twice the usual nerve, so the next blow breaks it. It is in the sandbox to try, and off in the campaign. **Recommended: no, leave Fear at two.** Terror is already the spell most likely to break battles (Bar 2), a third would make Fear the branch every sorcerer takes, and a short branch is a real choice: a sorcerer who loves fear must spend his other picks on curses or control. If you try Despair in the sandbox and like it, it is one line to turn on.
3. **The path is one toggle on the Academy, off by default.** Off: each level waits quietly with a ✦ on the mage's row and page, and never stops the game; you choose on his page. On: everyone waiting chooses at once by his school's path, and every later pick and upgrade is made the moment it comes. **Recommended: as written.** The other way is one button that chooses for everyone waiting without a standing switch; the toggle does that and also spares you the thirtieth level-up.
4. **A big mixed group gets three buttons, Strike, Break and Aid,** and each mage casts his own best spell of that kind at your target. A group knowing six spells or fewer keeps the full bar. **Recommended: as written.** It is what lets thirty mages of three schools be used with one click. A kind cast never burns your own men; a spell's own button still can. **One question (the review's 2.3):** for a big group the kind cast is the button you will use most, so in the late game friendly fire will mostly come only from casting one spell by its own button. Should a kind cast also be free to burn your own men? Recommended: no, keep it careful; the spell's own button is there when you want the risk.
5. **Third spells from level 4.** Study stops at level 3, so Raise the fallen, Earthquake, Madness and the rest come only from fighting. **Recommended: yes.** The design's rule "the next in any branch" alone would let a cleric who never fought raise the dead.
6. **The four bars** (fights 8 to 11): raised men at most a fifth of the dead; no rout before the lines meet; one Madness costs at most 12 men; Earthquake slower than engines on stone. **Recommended:** try them in the sandbox and judge by eye, as you picked setting F.
7. **A second path for wizards and sorcerers** (rule 9): every second one on the path takes Earthquake or Madness. **Recommended: yes,** because a house only ever uses the path, and without it no rival would field the two strongest spells you can choose.
8. **The realm's form and "Teach all"** (rules 8, 11): a form chosen once holds for every mage of yours whose same spell comes ready; a spell learned on one page can be taught to everyone of that school who waits. **Recommended: yes:** the thirtieth wizard's Fireball is the same decision as the first.

## Changes asked of V3-2 and V3-3

**Of V3-3 (built; these are small edits to `src/spells.js` and `src/magic.js`):**
1. **`spellNumbers` reads each row's `fx`, `muls` and `wide`** instead of its fixed list of fields, with the six rows given values that keep them exactly as they are (Build order step 1's mid-way check proves it). Raise's `men` stays rounded and at least 1. **One deliberate change:** Terror's `floor` is no longer in its `fx`, so Potent strengthens its falter, not its floor (the review's R6, V3-3 rule 33); the mid-way check expects that one difference and no other.
2. **Potent on a spell already at the whole bar** (Raise the fallen, Madness, Earthquake: mana 100) cannot cost more mana, because the bar is the limit (`Math.min(MAGE.mana, …)`). So Potent there is free today. Make Potent's price on such a spell its cooldown ×1.5 instead (`FORMS.potent.cdCapped: 1.5`).
3. **A mage's own forms:** `spellOf(r, k)` uses `r.forms?.[k]` when `magic.form` is `'plain'`; the sandbox's form dial, when set, still sets every spell's form.
4. *(Withdrawn: `CAST_KEYS` keeps V3-3's six; rule 7.)*
5. **`castKind`** joins `castSpell` in the sandbox proxy's `ORDERS`, and is never copied into "Left alone" (V3-3 rule 29).
6. **Aim `'line'`** joins `'enemy'`, `'ours'` and `'ground'` (rule 17), and the aiming draws it.
7. **V3-3 rule 39's "Earth magic breaking walls is V3-5's"** is rules 22 and 23 here: fire sets wood alight, Earth strikes structures. A spell still never passes through a standing wall.
8. **The Spells known row** becomes one row per school (the paragraph after rule 33), and the fight list gains fights 8 to 11.
9. **No spell routs a regiment by itself** (the review's R6, in V3-3 rule 33): the morale spells take directly never takes a regiment below `terror.floor` of its top. V3-5's Dread, Wither, Rot, Blind, Doom, Despair and every cast morale fall under it. If V3-3's writer has not added it, it is asked here.
10. **The school decides the order of casting by himself** (V3-3 rule 21, `AUTO.first`, now on main). Rule 16 here slots its tables into V3-3's steps.
11. **A schooled mage forgets the other two basics** (creator, 2026-11-28; V3-3's and V3-2's writer is making the change). V3-3's fights that seat a schooled mage give him only his school's basic and spells; the sandbox's Spells known row lets any mix be ticked, as a test, and says so in its hover (*"In the campaign a wizard knows no Mend"*).

**Of V3-2:**
1. **`p.magic` gains `forms`** (`{ [spell]: 'potent' | 'wide' | 'swift' }`, empty at first). `casts` (already there) is written after each battle by `riderReport` from the battle's own count of loosed casts, by hand and by himself.
2. **`seatRiders`** copies `p.magic.forms` to `r.forms` beside `r.spells`.
3. **V3-2 rule 8's "A new spell a level is V3-5's"**: it is rule 4 here, with no spell above level 5.
4. **The Muster's mage rows** (V3-2 rule 11) carry the ✦ marker and the folded line's *"3 have spells to choose"*.
5. **Wither's test** (V3-2 rule 7): casting by himself, it is `PLAIN.attack`'s row here (none: on the nearest enemy in range); its cost is 25 mana. `AUTO.most` no longer exists, so V3-2 rule 7's "under `AUTO.most`" goes.
6. **`p.magic` gains `path`** (`'main'` or `'alt'`, set by V3-4's `schoolMage`) and keeps `forms` with `ahead` for a form chosen early (rule 8). V3-2 check 1 begins "Every person with a `p.magic` block not marked `north`".

## Where the spec is silent

Choose the simplest thing that keeps the goal, and list every such choice in the report. Choices already made here, for the reviewer:

- Despair is built and testable but no mage learns it until `FEAR_THIRD` is turned on.
- A kind cast uses only mages already in range; nobody walks up for it (thirty mages walking forward would leave the line).
- A kind cast never chooses a line spell or an area spell over our own men; friendly fire is for a spell's own button (the creator's yes).
- Chain and Rot pass only to men of the struck regiment's own side.
- Madness never touches a mage or an engine; a mad regiment that kills its friends' men counts them as its own side's losses.
- Blizzard puts out every fire inside it, its own side's included.
- The bolt has no upgrade.
- The main path never takes an Earth spell or Madness; the alt path takes Earthquake or Madness as its fourth pick, so every second wizard or sorcerer on the path has one.
- A form a plain Mage took on a basic is lost if schooling makes him forget it; nothing is refunded (there was nothing to pay).
- Spells learned are never forgotten; forms are never changed.
