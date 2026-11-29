# Spec: spells as abilities (V3-3)

Opus, 2026-11-28, for a Sonnet builder. Sources: `V2_V3_DESIGN.md` (V3 section 3, "More decisions", "Spells (final)"), `V2_V3_BUILD_PLAN.md` V3-3, the V3 asset scout's report (side-session notes, `v3-assets-report-2026-11-28.md`), and the code on `main` at `ab420c6`. Not yet reviewed by the creator or a second designer. Read `HOW_WE_DECIDE.md` and `HOW_WE_BUILD.md` first.

This spec has two parts.

- **Part A, the spell sandbox.** It needs nothing but V1's battle code. Build it first, before any other V3 spec, so the creator can try magic and pick its strength.
- **Part B, the full rules.** Its battle half (casting by hand and by group, targeting, the card, the battle AI) is built and tried in the sandbox and on `battle.html` too. Its campaign half (which spells a given mage knows, mages riding in hosts, what auto-resolve does with them) needs V3-2's mage and is marked **after V3-2**.

V3-2 (the mage as a person) and V3-1 (wyrdstone and the Academy) build on the battle unit this spec defines. V3-5 (the spell trees) adds the other spells to the table this spec creates.

## Why

- **The creator's rules for magic** (`V2_V3_DESIGN.md`):
  - "Spells are active abilities, the only ones in the game."
  - A mage "casts by himself by default, but not as often as he could, so he is more effective in the player's hands."
  - "Any mage you select can be told to cast; a selected group of mages can all cast at once."
  - "Mana is each mage's own bar, refilling like stamina."
  - "Strong at range; somewhat weak to melee and to a charge. A full cavalry regiment that reaches a mage kills him, and loses a few men doing it."
- **Spells are the only active abilities, and autocast must carry most of a mage's worth** (creator, 2026-11-28). Lords and captains get passive upgrades only, because active abilities "are not actually that fun to me" for them. So a player who never presses a spell button must still get most of what a mage is worth from casting by himself (rule 21). The sandbox is built to show exactly that: the same fight left alone and with a hand casting (rules 13, 14 and 29).
- **Left alone, a mage casts every spell he knows, plainly and not optimally** (creator, 2026-11-28): "no they can cast big spells themselves but like not optimally so like if im controlling a mage i am min maxing mana usage and stuff, when not managed they should overfill their mana and use their spells as they see fit. basic logic on it though. threatened ally - close to enemy or taking damage, then heal or protect. on attacks on enemies, attack the nearest or whatever. like not complex logic on this one." So casting by himself (rule 21) covers the great spells too, by plain logic with no scoring or look-ahead. The player's hand is worth more because it spends mana as it comes and picks its targets.
- **Thirty mages must not be busywork** (build plan: "design the default and the group action first, the single case second"). A realm at its limit fields about thirty. So this spec designs, in order:
  1. what a mage does left alone;
  2. what a group does with one click;
  3. only then, the single mage.
- **The creator tunes by trying.** They picked battle setting F in the combat sandbox "quickly and with confidence" (`HOW_WE_DECIDE.md` section 8; `DESIGN_NOTES.md` "Combat sandbox": "F it is!"). Magic is the thing most likely to break battles. Its strength should be chosen on a screen, with numbers beside it, before it reaches the campaign.
- **Rivals and the north use magic by the player's rules** (`HOW_WE_BUILD.md` section 8, `HOW_WE_DECIDE.md` section 1). A house's mages may not see further, cast more or pay less than yours. A house's mages cast by the same autocast as a player's mages left alone (rule 35): one code path, the same spells, mana and cooldowns.
- **The creator fears bloat.** This spec adds:
  - **One new control:** a spell bar on the orders bar, shown only when a mage is selected.
  - **One new bar on the card:** mana.
  - It reuses the existing **Fire at will** toggle (R): on, a mage looses his bolt and casts his spells by himself; off, he waits for you.

**The goal: magic is the strongest thing on the field, left alone a mage gives most of his worth without being watched, in your hands he and his fellows are much more than that, and every spell has an answer the enemy can see coming.**

## The mage in battle (shared by both parts)

The mage is a regiment of one man. Selection, cards, control groups, orders, routing, the battle AI and the sandbox all work on regiments, so a one-man regiment gets all of that without a second code path. V3-2 makes him a person; in battle he is this unit.

1. **A new type `mage` in `TYPES`** (`src/battle.js`):
   - `{ key: 'mage', name: 'Mage', role: 'Bolts and spells at range; weak in melee and to a charge', count: 1, files: 1, spacing: 2, speed: 3.0, hp: MAGE.hp, atk: 3, def: 1, dmg: 3, reach: 1.8, cooldown: 1.4, morale: 100, armour: 'none', range: SPELLS.bolt.range, reload: SPELLS.bolt.cd, mage: true, lone: true, look: 'folk' }`.
   - No `kit`, no `shield`, no `quiver`: the bolt costs nothing and never runs out.
   - `look: 'folk'` is the placeholder model: the village militia's figure, already baked (`unit.folk` in `assets/models.glb`), in the side's colours. V3-2 replaces it with the robed man and the Witch.
   - `value` in `VALUE`: `mage: MAGE.worth`, so a mage regiment counts in the battle's own strength sums (`economy.js` `strength`, `checkHeart`, the AI's odds) as one man worth 40 (rule 44).
2. **A mage has no nerve of his own.**
   - `updateMorale` returns at once for `r.T.mage`.
   - He never routs by himself. He runs only when his army breaks (`checkBreak` already routs every regiment of a broken side) or when every other regiment of his side has gone or is running (rule 3).
   - The card shows **Health** and **Mana** where other cards show Men and Nerve (rule 34).
3. **He does not keep a beaten army on the field.**
   - `checkVictory`: a side whose only standing regiments are mages has lost. Add `&& !r.T.mage` to its `standing` test.
   - `checkBreak` leaves mages out of `start` and `standing`, as it leaves engines out.
   - When `checkVictory` finds a side beaten, its standing mages `startRout`.
4. **A lone man is mobbed.** `TUNING.crowd` (two men on one foe in F) does not apply to a man of a `lone` type:
   - in `findTarget`: `const cap = o.reg.T.lone ? MAGE.mobbed : crowd;` and test `o.onMe >= cap`;
   - in `swarmFoe`: test `e.onMe >= (t.T.lone ? MAGE.mobbed : crowd)`.

   This is what lets a cavalry regiment that reaches a mage kill him (rule 5). Without it, two riders at a time would take twenty seconds.
5. **The charge kills him.** These are the numbers under F (`TUNING.F`: blows at half damage, soak 0 on no armour):

   | Who reaches him | First blow of each rider | Then | A mage of 45 health |
   |---|---|---|---|
   | Knights (24) | 7 × 0.5 × 2.5 = 8.75, near-certain | 3.5 a blow | dead on impact (6 riders) |
   | Heavy cavalry (40) | 5 × 0.5 × 2 = 5, near-certain | 2.5 a blow | about 30 on impact, dead within 2 s |
   | Light cavalry (40) | 4 × 0.5 × 1.5 = 3 | 2 a blow | dead within about 5 s |
   | Swordsmen (72) on foot | 2.5 | 2.5 at 0.75 | dead within about 5 s |
   | Spearmen (80) on foot | 2 | 2 at 0.55 | dead within about 10 s |

   What the cavalry lose:
   - **his one Firebolt on the way in.** A mounted regiment coming at him makes him reach for a quick spell (rule 21, "quick spells when pressed"). He starts at full mana, so it lands as they close: 20 in a 3 m circle, two or three heavy horsemen (20 health);
   - his bolts: a rider crosses 80 m in about 11 s, so two or three bolts. Each is an arrow against mail (rule 19), so perhaps one wound and no kill;
   - his last blow.

   The bar for the sandbox's "Knights onto a mage" and "Horse onto a mage" fights: **a full heavy cavalry regiment charging a lone mage from 110 m kills him within 5 s of reaching him and loses 2 to 4 men.** If the numbers miss that bar, say what changed, and tune only these:
   - **for how fast he dies:** `MAGE.mobbed`, then `MAGE.hp`, then rule 6's step-back (how far and how often he falls back);
   - **for what the riders lose:** `SPELLS.firebolt.dmg`.
   - **Never the bolt.** The bolt has its own bar (rule 19). Raising it to meet the charge makes thirty mages a massacre (2026-11-28 review: at 20 damage, free, and through armour, thirty mages killed about 600 men a minute).
6. **Where he stands, and what keeps him alive without you.** The player must not have to babysit thirty mages, so these are the defaults:
   - **Deployed behind the line.** In `deploy`, and in the sandbox's fights, mages stand 30 m behind the centre of the foot line, spread 12 m apart. `LAYOUT` and `NORRHOLD` gain no mages; a side's mages are added after the layout, by `addMages(side, n)`.
   - **He falls back from melee.** A mage with no order of yours and not on Hold steps back when an enemy regiment that fights hand to hand (not routing, not an engine, not shooting) is within `MAGE.near` (25 m) and coming toward him (its `targetReg` is him, or it is closer than 2 s ago). He walks `MAGE.back` (30 m) away from it, toward the nearest of his own foot regiments, and stops behind it. He does this at most once every `MAGE.backEvery` (6 s), so he keeps shooting between steps. It is not kiting: a rider still catches him.
   - **His own side answers for him.** In `answerFoes`, a foot regiment of his side with no order, within 40 m of a mage that is being struck, goes for the regiment striking him. This uses the regiment's own rule today (it already answers a foe within 25 m); the mage only widens it.
   - **The battle AI's horse hunts him.** In `ai.js` `pickFight`, mages come first in the horse's `soft` list, before archers and engines (rule 40). The player's horse left to itself (unwatched battles) does the same. This is the answer coming at him; it is not his protection.
7. **His death.** In `kill`, when `t.reg.T.mage`, call `mageDied(r, by)`:
   - an event "The mage <name> has fallen!" (or "Our mage <name> …");
   - his side's regiments within 60 m lose 8 morale; the enemy's within 60 m gain 4.
   - The campaign records are V3-2's (a mage struck down may be dead, wounded or taken). In battle he is down.

## Part A: the spell sandbox

### Rules

8. **One page, two modes.** `sandbox.html` gains a switch at the top of its sidebar: **Combat · Magic**. URL: `?mode=magic`.
   - Combat is the page as it is today, unchanged.
   - Magic swaps the fight list and the settings panel and keeps everything else: the panes, side by side, one camera, orders copied to both, "My orders count", the results panel and "Run all".
   - Do not copy `sandbox.js`. Make its fight list and its setting picker depend on the mode, and keep one `build()`, one `advance()`, one `draw()` and one `runAll()`. One code path (`HOW_WE_BUILD.md` section 2).
9. **The battle gets a magic setting.** `Battle.magic` is a plain object, like `Battle.tuning`. The live game uses `MAGIC_SET.live`, and the sandbox swaps it while you watch. Its fields:

   | Field | Values | What it does |
   |---|---|---|
   | `power` | 0.5, 0.75, 1, 1.5, 2 | Multiplies every spell's damage, healing, morale effect and the number of men raised. Not the bolt (that is `bolt`). |
   | `bolt` | 0.5, 1, 1.5 | Multiplies the bolt's damage. |
   | `refill` | 0.5, 1, 2 | Multiplies how fast mana refills. |
   | `cool` | 0.5, 1, 2 | Multiplies every cooldown. |
   | `auto` | `'off'`, `'plain'`, `'free'` | How a mage casts by himself (rule 21). `'plain'` is the live game; `'free'` (no waiting for full mana) exists only to show the ceiling of the plain logic. |
   | `form` | `'plain'`, `'potent'`, `'wide'`, `'swift'` | Every spell takes this form (rule 20). A preview of V3-5's upgrades; `'plain'` is the live game. |
   | `general` | `false`, `true` | **Sandbox only:** rule 37's hand casts for red, on top of its mages' autocast. `false` in the live game and the presets: houses' mages cast by autocast alone (rule 35). |
   | `blueHand` | `false`, `true` | **Sandbox only:** rule 37's hand also casts for blue, as a stand-in for a player who casts well. Never set in the live game, where your mages are yours. Not in the presets; default `false`. |

   Each pane has its own setting, so two can be put side by side. `MAGIC_SET` holds four named presets:
   - **A** "As drafted";
   - **B** "Stronger" (`power` 1.5, `bolt` 1.5);
   - **C** "Often" (`refill` 2, `cool` 0.5);
   - **D** "Weaker" (`power` 0.75, `bolt` 0.5).

   Under the presets, each dial is its own row of buttons, so any mix can be tried.
10. **Six spells and the bolt**, chosen to cover each kind of spell once, plus the one I judge most likely to break battles. All are from the decided table; their numbers are in `SPELLS` (Numbers).

    | Spell | Class, branch | Kind | Why it is in |
    |---|---|---|---|
    | **Bolt** | every mage | Standard attack | The mage's own arrow. Sets how dangerous a mage is with no mana. |
    | **Firebolt** | Wizard, Fire 1 | Damage | Burst on one regiment; the plain damage spell. |
    | **Fireball** | Wizard, Fire 2 | Area | An area that keeps burning; tests friendly fire and spreading out. |
    | **Shield** | Cleric, Wards 1 | Ward | Less damage of every kind; the first answer to magic and arrows. |
    | **Mend** | Cleric, Healing 1 | Heal | Heals the wounded; does healing make fights drag? |
    | **Terror** | Sorcerer, Fear 2 | Fear | Drives a regiment's morale down hard, to flagging, without breaking it. **My pick for most likely to break battles:** morale decides every fight in this game (the army breaks at 40% left; `startRout` shakes neighbours), and several mages casting Terror down a line at once could rout an army before contact. |
    | **Raise the fallen** | Cleric, Healing 3 | Heal (great) | A great deal of mana and no once-a-battle limit; the second candidate for breaking battles. Can thirty mages make an army that cannot lose men? |

    Firebolt, Mend and the Sorcerer's first curse are also my recommendation for the three basic spells every Mage starts with (V3-2 rule 6). Terror stands in for the fear branch here because it is the one to tune. V3-5 adds Dread, Wither and the rest to the same table.
11. **The mage regiment in the sandbox** is TYPES.mage (rules 1 to 7) at level 1, knowing all six spells and the bolt. A sandbox mage's name is "Mage 1", "Mage 2"… (the battle's own numbering). A mage in the sandbox has the same rules as one in a battle. The sandbox only chooses how many there are and which spells they know (rule 13).
12. **The magic fights.** Each side is a list, as the combat fights are; `['mage', x, z, 1]` adds a mage. Every fight is mirrored unless it says otherwise. Mages per side can be changed on the page (rule 13); the numbers below are each fight's default.

    | # | Name | What stands | Mages blue / red | The question |
    |---|---|---|---|---|
    | 0 | A mage behind a line | Three foot regiments a side (spear, sword, spear, 60 each) | 1 / 0 | What is one mage worth? |
    | 1 | Mage against mage | The same lines | 1 / 1 | Does a duel of mages look like anything? Is Shield the answer to Firebolt? |
    | 2 | Horse onto a mage | One heavy cavalry regiment (40) 110 m from a lone mage | 1 / 0 (blue's mage, red's horse) | Rule 5's bar: dead within 5 s of contact, 2 to 4 riders lost |
    | 3 | Knights onto a guarded mage | The mage 10 m behind a spear regiment (60); knights (24) and light cavalry (40) come at him round its flank | 1 / 0 | Does the guard and the step back save him? (It should not, against a good charge.) |
    | 4 | Archers hunt a mage | A mage and a spear regiment against an archer regiment (60) and a spear regiment | 1 / 0 | How long does a mage live under arrows (about 20 s on the arithmetic)? |
    | 5 | Spread out against fire | Blue: two archer regiments and two spear regiments, one of each in Loose. Red: three mages | 0 / 3 | Does Loose take fewer men from Fireball? |
    | 6 | About 300 a side, three mages each | The combat sandbox's fight 7, with three mages each | 3 / 3 | Does magic decide a real battle, and how fast? |
    | 7 | Ten mages | 600 a side (fight 7 doubled) and ten mages each | 10 / 10 | The late game: is it a spectacle or a mess? Does the page keep its frame rate? |

13. **What the creator can change on the page** (Magic mode), each as a row of buttons:
    - **Fight**: the eight above.
    - **Mages**: blue 0, 1, 2, 3, 5, 10; red the same. Changing it rebuilds the fight.
    - **Spells known**: six checkboxes, one per spell. A mage always has his bolt.
    - **Left alone, first**: attack or protect (`AUTO.first` for the sandbox's mages, per side). Attack is a plain Mage's order; protect shows how a cleric will behave (V3-4).
    - **Setting** (per pane when side by side): the presets A to D, then the dials of rule 9, each a row of buttons.
    - **A hand for red**: off or on (`magic.general`). On, the hand (rule 37) casts for red on top of its mages' autocast.
    - **A hand for blue**: off or on (`magic.blueHand`). On, the battle AI's hand (rule 37) casts for blue too: a stand-in for a player who casts well.
    - The existing **Side by side** and **My orders count**.
    - Blue's mages are under your hand like any regiment: select, spell bar, group cast (rules 24 to 32).
    - **Left alone against a hand, in two panes.** With Side by side on in Magic mode, the right pane is titled **"Left alone"**: your other orders are copied to it as today, but **your casts are not** (rule 29), and `blueHand` is off there. So the left pane is the fight with you casting, and the right is the same fight with the mages casting only by themselves.
14. **What the page shows** (the results panel, `renderStats`):
    - For each pane, beside what it shows today (first rout, end, losses by type):
      - **Kills by magic**: the bolt and each spell, each side.
      - **Casts**: each spell, each side, and whether by hand or by himself.
      - **Healed and raised**: health given back and men stood up again.
      - **Mages fallen**: each one and the second he fell, and who killed him (the regiment).
    - **Run all, for magic.** Not "every setting": this setting, played four ways, three runs each, unwatched (`runAll`'s loop):
      1. **Left alone**: blue's mages cast only by themselves (`auto` as set, `blueHand` off);
      2. **With a hand**: the same, with `blueHand` on (rule 37's hand casting for blue, on top of autocast);
      3. **Without mages** (the same fight, every mage taken out);
      4. **Their worth instead**: every mage replaced by `MAGE.worth` spearmen in a regiment at his place.

      The table shows, for each of the four: blue's wins, the seconds to first rout and to the end, and each side's losses. It then gives **the share left alone**: with `gain = red's men lost − blue's men lost`, share = (gain left alone − gain without) ÷ (gain with a hand − gain without). Its last lines read, for example: "Three mages left alone won 3 of 3 and gave 70% of what a casting hand gave. Without them blue won 1 of 3; their worth in spearmen won 1 of 3." The share is the creator's test that autocast is good enough; the spearmen line is the number auto-resolve needs (rule 44).
      - **The bar (draft): the share left alone is at least 60% at preset A** in fights 0, 2 and 6. If it is not, report the shares and **do not change the rules to meet it**; the creator decides. The first dial to offer is `AUTO.full` (how full he waits to be). The bar has a top too: **if the share is above 90%, say so**, because then the hand is worth little and the creator's "not optimally" is not showing.
    - In Magic mode the existing autopilot (`autopilot`, everyone fights the nearest regiment) leaves mages alone. Mages are run by their own rules (rule 6 and rule 21) and, in the sandbox only, by the hand (rule 37): for red when `general` is on, for blue when `blueHand` is on.
15. **Nothing the sandbox does reaches the live game** until the creator picks. Then the chosen dials become `MAGIC_SET.live` and the numbers in `SPELLS` and `MAGE`, in one commit that says what was picked and when.

### What the creator sees (Part A)

- The sandbox opens as it does today. At the top of the sidebar, **Combat · Magic**. In Magic, the fights above; under them, **Mages** (blue and red rows), **Spells known** (six boxes), **Setting** (A to D, then the dials), **A hand for red**, **A hand for blue**. With Side by side on, the right pane is **Left alone**: the same fight, your casts not copied to it.
- A mage on the field: one robed or villager figure (placeholder) in his side's colour, with a faint glow at his hands while he winds up a spell. Over him, his banner shows a small blue mana bar under the morale bar fx.js draws for regiments.
- The bolt: a small bright ball with a short trail, from his hands to one man. Spells as in Part B (rule 33).
- The results panel, as in rule 14.
- `?` Controls in Magic mode adds one paragraph: "Mages are regiments of one. Select one, or a group, and use the spell bar (or its keys) to cast; click the ground or a regiment to aim. Fire at will (R) lets them cast their spells by themselves."

## Part B: the full rules

### Mana and cooldowns

16. **Mana is the mage's own bar.** `r.mana` from 0 to `r.manaMax` (`MAGE.mana`). It refills by `MAGE.refill × magic.refill` a second, at half that rate while he has been struck in the last 4 s (`r.lastHit`). It refills whether or not he moves: "like stamina", but it is not fatigue, and fatigue does not touch it. A battle starts with every mage at full mana.
17. **Each spell has a cooldown,** per mage: `r.cd[spell]`, the battle time it is next ready. It starts when the spell is loosed, not when the wind-up begins.
18. **A cast has a wind-up** (`SPELLS[k].wind`, seconds). He stands still, plays the casting clip and the charge sound, and a glow gathers.
    - **A blow on him during the wind-up breaks the cast.** Nothing is spent, no cooldown starts, and the card says "Cast broken". This is the melee answer, and it is why the wind-up exists.
    - An arrow or bolt does not break a cast.
19. **The bolt** is his standard attack. It is like an archer's shot, so it goes through `updateArchers`: the mage is `r.T.range`, so he is already a shooter there.
    - It differs in three ways:
      - it costs no mana and never runs out: `restock` and `arrowsLabel` skip mages;
      - it is aimed at one man (spread 0.4 m, not an arrow's);
      - its projectile is its own (rule 33).

      **Otherwise it is an arrow.** Battle setting F's `arrow` share, the struck man's armour (`arrowGuard`) and his shield apply to it exactly as they apply to an arrow in `updateArrows`, and Shield cuts it. A mage's bolt is an archer's shot that seldom misses: about the harm of two or three archers, not of a regiment.
    - It goes into a new `b.missiles` list, not `b.arrows`, with `{ kind: 'bolt', x0, y0, z0, x1, y1, z1, t, T, dmg, side, from }`. `updateMissiles(dt)` lands them as `updateArrows` lands arrows: the man nearest the landing point within 1 m takes `dmg`.
    - Its morale cost is an arrow's (0.25).
    - **Shield cuts it, and so does Spell ward when V3-5 adds it.** So does armour, as for any arrow.
    - **The bolt bar** (the sandbox's "Ten mages" fight with every spell unticked, or a console script): ten level-1 mages loosing at a standing regiment of 80 unarmoured spearmen from 70 m for 60 s **kill 15 to 40**. If they kill more, lower `SPELLS.bolt.dmg`; if fewer, shorten `SPELLS.bolt.cd`. This bar, and not the charge, sets the bolt.
    - **What thirty mages do with bolts alone** (arithmetic at 5 damage every 4.5 s, near-certain to reach its man):
      - against unarmoured men (a spearman takes 3 wounds; a wound lands 0.61 of the time): one kill every 22 s a mage, so **about 80 men a minute for thirty mages**, about 30 of them in the 25 s before the lines meet;
      - against mail: about 50 a minute; against plate: about 35.
      - That is about what a regiment or two of archers does from a good position. It is the realm's whole late-game magic, which cost thirty stone and 4,500 gold, doing what a few hundred gold of archers do. **That is acceptable, and meant:** the bolt is the floor, and a mage's worth is in his spells. Archers stay worth fielding: they are cheap and they outrange him (85 m to 80).
    - Fire at will (R) on: he looses at the nearest enemy in range by the archers' rule. Off: only at a regiment you set him on.
20. **Spell forms** (a preview of V3-5; `magic.form`):
    - **Potent:** effect ×1.6, mana ×1.5. Terror's Potent form strengthens its falter, not its floor: the floor stays `SPELLS.terror.floor` (rule 33).
    - **Wide:** area ×1.6 (Terror: also the regiments within 25 m of the target), effect on each ×0.7.
    - **Swift:** mana ×0.65, cooldown ×0.6, effect ×0.85.

    `spellOf(r, k)` returns the spell's numbers after the form and the setting; nothing else reads `SPELLS` directly.

### Casting by himself

21. **A mage casts by himself** (`magic.auto`; the live game is `'plain'`): **every spell he knows, the great ones too, by plain logic and not optimally** (creator, 2026-11-28; Why). Decided: no scoring, no look-ahead, no waiting for a better target.
    - **Plain** (the game):
      - **He lets his mana sit full.** He casts a spell only when his mana is at least `AUTO.full` (0.9) of `manaMax`. After a cast he waits until it is that full again. The refill lost at the top is the waste a managing player avoids. The bolt is free and goes on all the while.
      - **Once a second he looks, in his school's order, and casts the first that passes.** Which comes first depends on his school (`AUTO.first`), so that the schools stay different when the lines meet (2026-11-28 review: with every mage protecting first, every wizard spent every bar on Mend after contact):
        - **Attack first: a wizard, a sorcerer and a plain Mage** (every mage in V3-3 and V3-2, the sandbox's included):
          1. **An ally in real trouble:** the nearest regiment of ours in range that is in melee or was hit in the last `AUTO.hurt` (3 s), **and whose morale is below `AUTO.trouble` (0.4) of its top.** Protect it (below).
          2. **The nearest enemy:** attack it (below).
          3. **A threatened ally,** only when no enemy is in range: protect it.
        - **Protect first: a cleric** (V3-4):
          1. **A threatened ally:** the nearest regiment of ours in range that is **close to an enemy** (a foe within `AUTO.close`, 15 m, or in melee) **or taking damage** (hit in the last `AUTO.hurt`, 3 s). Protect it.
          2. **The nearest enemy:** attack it.
        - These are the creator's two plain tests, "threatened ally: close to enemy or taking damage, then heal or protect" and "attack the nearest", put in an order each school would choose.
      - **Protect** the chosen regiment with the first that passes: Shield if it is not shielded; else **Mend if at least `AUTO.mendHurt` (a quarter) of its living men are hurt and at least 60 health is missing among them** (not merely "it has hurt men", which is true of every regiment after contact); else Raise the fallen if at least `SPELLS.raise.men` of its dead lie within 15 m of its centre. If none passes, the step fails; he does not look for another regiment.
      - **Attack** the nearest enemy regiment in range with the dearest attack spell he knows that he can pay for and is off its cooldown. Dearest is by mana; ties go in `SPELLS` order. In V3-3 that is Terror, Fireball, then Firebolt; V3-2 adds Wither. An area spell is centred on that regiment's centre: its nearest clump.
      - **Quick spells when pressed.** While an enemy is within 25 m of him (rule 6's step-back distance), or a mounted enemy regiment whose target is he is within 100 m, he begins only spells with a wind-up of 1 s or less (Firebolt, Shield, Mend, Wither). A long wind-up would be broken by a blow (rule 18). This is also what makes a charge cost its riders (rule 5).
      - **Never on his own men:** an area spell whose circle holds a man of ours is not cast at that target; he tries the next spell in the list on the same target (a smaller circle, or Terror, which hits no one), then does nothing this second. Friendly fire is the hand's (rule 33, creator question 2).
      - **Not optimally:** he does not check whether the target is already shielded by another's cast this second, already burning, or already in terror. Two mages may put two Fireballs on one regiment. He picks the nearest, not the best.
    - **Free** (sandbox only): the same order and tests, but he casts whenever he can pay. It shows the ceiling of the plain logic.
    - **Off:** bolts only (if Fire at will is on).
    - **Fire at will (R) is the one toggle.** On, which is the default: the bolt and his spells by himself. Off: he does nothing unless told, and keeps his mana for you. No new button.
    - **What your hand adds:** it spends mana as it comes instead of waiting for full, picks the target that matters, and keeps spells from overlapping. The sandbox's share left alone (rule 14) measures how much that is worth.
22. **Each spell's test for the hand.** `want(b, r, k)` returns the best target, or null. It is used **only by the hand** (rule 37, the sandbox's stand-in for a managing player), never by autocast, which uses rule 21's plain order:

    | Spell | Target it looks for (within range, seen by his side) |
    |---|---|
    | Firebolt | The enemy regiment with the most men inside a 3 m circle somewhere on it (at least 5), no man of ours inside it; a regiment in melee with ours only if the circle can be put on its far half. |
    | Fireball | The ground point with the most enemy men inside 7 m (at least 15), none of ours. |
    | Shield | Our regiment in range that is in melee or was hit by arrows in the last 3 s, not already shielded, the biggest first. |
    | Mend | Our regiment in range with at least 10 hurt men and at least 60 health missing among them. |
    | Terror | An enemy regiment in range, in melee with ours or within 40 m of ours, with morale above 50% of its top, the strongest first (`alive × value`). |
    | Raise the fallen | Our regiment in range with at least `SPELLS.raise.men` of its dead lying within 15 m of its centre. |

### Casting by hand, one mage or many

23. **The spell bar.** When the selection holds at least one mage, the orders bar (`hud.js` `buildOrders`) shows a third group after the formations: one button per spell that any selected mage knows, in `SPELLS` table order.
    - The formation buttons are hidden while only mages are selected: a man alone takes no formation.
    - Each button shows the spell's name and a key letter, plus:
      - a dark sweep that empties as the cooldown runs out (the readiest selected mage's);
      - when the selection holds several mages, "3 of 5": ready to cast now, of those who know it.
    - Hovering a button gives one line: what it does, its mana, its cooldown and its range.
    - A greyed button says why on hover (the `why()` helper): "No mana", "Ready in 12 s", "None of these knows it".
24. **Keys for the spell bar:** Y, I, O, P, J, K, by position on the bar (these are the letters the battle does not use today: `controls.js` `command` and `onKey`). A seventh or eighth spell is cast by click only until V3-5 decides.
25. **Aiming.** Press a spell (button or key). The bar shows the ask line, as Move and Attack do (`askOrder`): "Click the ground to cast Fireball. Shift-click: one mage only. Esc cancels."
    - **A spell aimed at the ground** (Fireball): a circle the size of its area follows the cursor on the ground.
      - The rim is gold if at least one selected mage can reach and pay.
      - Men of yours inside it are tinted red, with a small count beside the circle: "2 of ours".
      - Beyond every selected mage's range, the rim is grey and the line says "Out of range: they will walk up first".
      - Each selected mage shows his range as a faint circle round him.
    - **A spell aimed at a regiment** (Firebolt, Terror at an enemy; Shield, Mend, Raise at ours): the regiment under the cursor gets a ring in the spell's colour (the `fx.ring` style), and nothing else lights up.
      - A click on open ground picks the nearest fitting regiment within 10 m of the click.
      - A click on the wrong side's regiment does nothing and says so on the ask line.
    - Firebolt aims at a regiment but lands as a 3 m burst on the man nearest its centre, so its circle is drawn too.
    - Right-click or Esc cancels (as `askOrder` does today).
26. **One click casts with all of them.** A click casts with every selected mage who knows the spell, has the mana and is off its cooldown, all at that target.
    - **Shift-click casts with one:** the ready mage nearest the target.
    - Those not ready are skipped, each with a word on his card ("Not enough mana", "Ready in 8 s").
    - Area spells from several mages all land on the same point. Spreading them is the player's choice: Shift-click several times.
27. **Out of range, he walks up first.** A mage told to cast beyond his range moves until he is in range (as `orderAttack` brings bowmen up), then winds up. While walking he does not bolt. A new order of any kind cancels the cast.
28. **After a cast** he goes back to what he was doing (his last order, or standing and bolting at will).
29. **A cast is an order.** In the sandbox it is stamped "by hand" like other orders (`handed` in `sandbox.js` copies it to the right pane). `castSpell(regs, k, target, { one })` is added to the list of orders the sandbox proxy copies (`ORDERS`), **except into the "Left alone" pane** in Magic mode (rule 13), which never receives a cast.
30. **Selecting all your mages** uses what exists:
    - a double-click on one mage selects every mage of yours on screen (`controls.js` already selects every regiment of the clicked kind on screen);
    - control groups (Ctrl+1 to 9) hold mages like any regiment.

    No new button.
31. **Mages on the cards.** A mage's card (`hud.js` `makeCard`):
    - the bars are **Health** (hp over max) and **Mana** (blue);
    - the state line reads, for example, "Casting Fireball", "Walking up to cast", "Bolts at will", "Cast broken", or "Ready: Firebolt, Shield · Fireball in 12 s". When the card is narrow, only the first part shows.
    - In a dense army (over 16 cards, `fitCards`), mages' tiles keep both bars and sit together, as every kind does now.
32. **A group of mages reads as a group.** When the selection is mages only and more than one, the orders bar's spell buttons carry the "3 of 5" counts, and the ask line shows the group's mana: "5 mages, 310 of 500 mana". No group card.

### What each spell does

33. **Each spell's effect, on men, on morale and on formation.** Numbers are in `SPELLS`; `power` multiplies effects (rule 9). Spells ignore armour. Shield cuts spells as it cuts blows. "Area" hits every man inside it, of either side.

    | Spell | Target and travel | On men | On morale | On formation |
    |---|---|---|---|---|
    | Bolt | One man, a fast missile | `dmg` to him | −0.25 to his regiment | None |
    | Firebolt | A regiment; a missile lands on the man nearest its centre and bursts | `dmg` to each man within `area` | −6 to each regiment hit | Men inside are knocked 1 m out from the centre, as a charge knocks a man (`strike`) |
    | Fireball | A ground point; a slow arcing missile (2 s to land) | `dmg` on landing within `area`; then the ground burns for `burn` s, `tick` damage a second to every man inside | −10 on landing to each regiment hit; −1.5 a second to each regiment with men in the fire | A man inside who is not locked in melee walks out by the nearest edge: the regiment opens round the fire and its front loosens |
    | Shield | Our regiment, at once | Every blow, arrow, bolt and spell on its men ×`cut` for `lasts` s | +5 to it on the cast | None |
    | Mend | Our regiment, at once | Its `men` most hurt men each regain `heal` health, never above their type's `hp` | +4 to it | None |
    | Terror | An enemy regiment, at once | None | Its morale drops to at most `floor` × its top ("Wavering", `moraleLabel`), never below 1 from this spell, so it does not break by itself; its men's hit chance −0.08 for `lasts` s | None. Its neighbours feel nothing (a Wide form spreads it, rule 20) |
    | Raise the fallen | Our regiment, at once | Up to `men` of its dead within 15 m of its centre stand up again, the latest fallen first, at half health (`s.alive = true`, `hp = T.hp × 0.5`, `r.alive++`, `losses[side]--`, their armour taken back off `lostKit`) | +6 to it; −4 to enemy regiments within 40 m | They stand where they fell and walk back to their slots |

    The raised count as living men when the battle ends: they march home and are paid for. The player still has to win the battle.
    **No spell routs a regiment by itself.** The morale that spells take directly (Terror, Wither, the cast morale of any spell, and V3-5's Dread, Rot, Blind and Doom) never takes a regiment below `SPELLS.terror.floor` of its top, however many land. Only the men it loses, blows, charges and its army breaking take it lower. This keeps five mages' Terrors on one regiment from being a rout, without weakening Terror itself.
34. **How each spell looks and sounds.** Sounds are copied from Breachline's `sfx/` folder into `assets/audio/spell/`, effect sheets from Breachline's `art/web/fx/` (the game copies, 3 × 2 frames) into `assets/fx/`. Each sound's credit line goes into `assets/audio/CREDITS.md` and `credits.html`.

    | Spell | Wind-up sound | Release / flight | Landing | Sprite | Colour |
    |---|---|---|---|---|---|
    | Bolt | none | `flight-gnosis` (CC-BY 4.0, JC Sounds) | the existing `arrowhit`, pitched up | none: a small glowing ball and trail made in code | pale blue |
    | Firebolt | `charge-fire` (CC0) | `flight-fire` (CC-BY 4.0, JC Sounds) | `spell-fire` (lentikula, itch.io) | `impact-fire.png` | orange |
    | Fireball | `charge-fire` | `flight-fire` | `spell-fire`, then the existing `amb/fire` bed while it burns | `impact-fire.png`, larger; then fx.js's own fire and smoke particles (town fires) on the burning ground | deep orange |
    | Shield | none | `ward` (VCSL) | `enchant` (VCSL) | `impact-holy.png` on the regiment; a faint gold ring under it while it lasts | gold |
    | Mend | none | `heal` (lentikula) | none | `heal.png` | soft green-gold |
    | Terror | `charge-dominion` (CC-BY 4.0, JC Sounds) | `launch-dominion` (CC-BY 4.0, JC Sounds) | `curse` (lentikula) | `impact-blight.png` | violet-black |
    | Raise the fallen | `launch-vigil` (VCSL, CC0) | `flight-vigil` (CC-BY 4.0, JC Sounds) | `spell-vigil` (lentikula) | `summon.png` on each man raised | white-gold |

    **How to play a sheet in 3D.** The sheets are painted seen from above (Breachline's board). Lay each one flat on the ground as a decal at the landing point, sized to the spell's area (at least 4 m across), playing its six frames over 0.6 s, then fading. Use a plane with a `MeshBasicMaterial` (transparent, `depthWrite: false`) whose texture offset steps through the frames. `fx.js` owns them: one pool, `fx.spell(kind, x, z, radius)`. For Shield and Mend, the decal goes under the regiment.

    **What is missing (asset list for the orchestrator):**
    - **A bolt landing sound.** `arrowhit` will do for the sandbox.
    - **A frost, earth or lightning look.** Not needed for these six. `impact-frost.png`, `impact-storm.png` and Breachline's `charge-ice`, `launch-lightning` and the like are there for V3-5.
    - **A casting clip on the placeholder model.** The KayKit `Ranged_Magic_*` and UAL `Spell_Simple_*` clips are in `assets/scout/anims/`, but `skin.js` does not load them yet; V3-2's model work does. Until then the folk figure plays its attack swing for a cast.
    - **`attack-magic.wav` and `impact-fire.wav`** are in Breachline's folder but have **no line in its `CREDITS.md`**. Do not use them until their source is found.
    - **`launch-fire.ogg`**: Ogg may not decode in Safari, and V1 must be tried there. Use the `.wav` files listed above.
    - **No MP3 encoder on the build machine** (no ffmpeg or lame; `afconvert` cannot write MP3). Rather than add a tool, `audio.js` `load(path)` appends `.mp3` only when the path has no extension of its own, so `files: ['spell/heal.wav']` loads a WAV. The 13 WAV files come to about 3.3 MB. Convert them to MP3 later if an encoder is to hand.
    - **Effect sheets are 0.1 to 0.6 MB each.** Scale them to 768 × 512 with `sips -Z 768` before committing.

### The battle AI casts by the same rules

35. **The player's mages and the AI's are the same unit with the same rules.** Mana, cooldowns, wind-ups, the broken cast and casting by himself (rule 21, plain) are one code path for every side. **A house's mages cast by that autocast alone** (creator, 2026-11-28: rivals' mages use the same autocast). The battle AI still places them (rule 6) and its horse and bows still hunt yours (rule 40); it gives them no cast orders in the live game.
36. **No help** (`HOW_WE_BUILD.md` section 8):
    - no extra mana, no shorter cooldowns, no casting through walls or fog;
    - no target the AI's side cannot see (`b.sees`);
    - no cast orders at all in the live game: its mages cast as yours do when you leave them alone.
37. **The hand: a stand-in for a player who manages his mages** (`ai.js`, **sandbox only**). When `magic.blueHand` (blue) or `magic.general` (red) is on, once a second, that side may give **one cast order every `AUTO.hand` (4 s)**: a player's pace. The order may be a group cast (all its ready mages at one target), as a player's one click is.
    - What it chooses: of every spell its ready mages know, the one whose test (rule 22) passes with the best score. The score is the spell's `ai` weight in `SPELLS` × the size of the target (`alive × value` of the men it would touch).
    - It spends mana as it comes; it does not wait for full.
    - It exists so "Run all" can measure the share left alone (rule 14). Both are `false` in `MAGIC_SET.live`; nothing in the live game reads them.
    - **The enemy's first great spell is said aloud** (live game, by autocast): the first Fireball, Terror or Raise an enemy mage casts in a battle gives one event: "<general>'s mages turn their fire on your centre."
38. **Norrhold's frost wizards and shamans** are V3-6. When they come, they are the same unit with other spells, cast by the same autocast (rule 21) and nothing else. Nothing here is Norrhold-only.
39. **Garrisons cast from walls.** A mage on a wall (`posts`) casts as on the ground, from his perch. Spells do not pass through a standing wall:
    - an area spell's circle stops at a standing wall piece: men behind it are not hit, using the line test `nav.clear` already makes;
    - a missile aimed through a wall hits the wall and does nothing.

    Earth magic breaking walls is V3-5's.
40. **The answers to magic** (what the battle AI does, and what the player can do):
    - **Cavalry:** rules 4 and 5. The AI's horse hunts mages first (`pickFight`, rule 6).
    - **Archers:** a mage is one man in no armour. The AI's bows weigh a mage as a soft target, ×0.6 on distance in `pickFight`'s bow choice, as walls weigh engines. Most arrows at one man miss (the arrow spread), so it takes a regiment of bows about 20 s.
    - **Wards:** Shield (×0.8 on everything); Spell ward later (V3-5).
    - **Spreading out:** Loose formation puts fewer men in a circle. Fireball and Firebolt hit only the men inside. The AI's foot go Loose when an enemy mage has cast an area spell on them in the last 20 s and they are not in melee (a line in `thinkField`).
    - **Melee and the broken cast:** rule 18. Close with him and he cannot cast.
    - **Killing him:** rule 7.

### Auto-resolve and fights nobody watches

41. **Unwatched battles** (`ai.js` `unwatched`) run the same battle, so mages cast for both sides by rule 21. Nothing extra.
42. **Siege views and village fights** (`economy.js`, `siegeview.js`): a mage among a village's defenders or a storming host is the same regiment. Nothing special. The player should see him cast there too (Done means).

#### After V3-2

43. **Mages ride as riders.** V3-2 makes a mage a person who rides with a host in V2-5's `a.riders` (kind `'mage'`), not a unit in `a.units`. `seatRiders` gives each mage rider his own regiment, `addRegiment(side, 'mage', …)`, instead of a soldier in someone else's. The regiment carries his `pid`, level, mana and spells (`r.pid`, `r.level`, `r.manaMax`, `r.spells`, the keys he knows). A mage with no `spells` field (the sandbox's, a test battle's) knows the six spells of rule 10. `battle.ridersOf(side)` reports him like any rider (`down` when his one man fell, `hurt` under half his health), so V2-5's `fates` decides what became of him.
44. **Auto-resolve counts a mage by one stated rule.** Each free mage riding with the army (or waiting in the defended place's `p.riders`) adds `mageWorth(level)` to that side's `power()` sum, in `World.autoSides` and `autoOdds` (one helper, `mageWorth`, in `economy.js` beside `power`). A mage is worth `MAGE.worth × (1 + MAGE.perLevel × (level − 1))` men of a spearman's worth. That is **40 at level 1** (draft), about one regiment.
    - The sandbox's "Their worth instead" row (rule 14) is how the number is checked: three mages should beat their worth in spearmen about as often as they lose to it. If they win far more often, raise `MAGE.worth`; if far less, lower it. Say the runs.
    - What happens to a mage on the losing side of an auto-resolve is V3-2's (rule 14 there).

## Rules that stay

- `TUNING` and F: magic never changes the pace setting. A mage regiment is subject to F like any other.
- The combat sandbox as it is (Combat mode): its fights, settings, results and URL options.
- Archers, crossbows and javelins: magic adds `b.missiles` beside `b.arrows`, and no arrow behaves differently.
- A captain and a lord in battle (`setCaptain`, `setLord`): they are soldiers inside a regiment and stay so. A mage is a regiment; a mage raised to lord (V3-2) is the one person who is both, and V3-2 says how.
- `checkBreak`'s 40% and the 1.25 lead, `startRout`'s shock: unchanged. Terror works through morale, not by changing them.
- Every existing key. The spell keys are letters the battle does not use.
- No active ability for anyone but a mage.

## Numbers (one table, `src/spells.js`, every line a draft)

All the numbers below live in one new file, `src/spells.js`, exported as `MAGE`, `SPELLS`, `AUTO` and `MAGIC_SET`. Each line carries a comment saying what it does and that it is a draft. `battle.js` imports them; nothing else holds a spell number.

```js
// The mage in battle (draft, 2026-11-28; the sandbox tunes these).
export const MAGE = {
  hp: 40,          // health at level 1 (V3-2 adds a little a level); 40 as the sandbox tuned it
  mana: 100,       // the bar
  refill: 1.2,     // mana a second (empty to full in about 83 s); half while struck in the last 4 s
  mobbed: 6,       // most men on him at once (TUNING.crowd does not apply to a lone man)
  near: 25,        // m: an enemy melee regiment this close and coming makes him step back
  back: 30,        // m: how far he steps back
  backEvery: 6,    // s: at most this often
  worth: 40,       // auto-resolve: spearmen one level-1 mage is worth. Set when the bolt was 10 every 3 s; the sandbox's "their worth" runs decide it, and it will likely fall
  perLevel: 0.15,  // auto-resolve: worth added a level, as a share
};
// Each spell: mana, cooldown (s), wind-up (s), range (m), area (m radius), and its own effect numbers. ai: the battle AI's weight.
export const SPELLS = {
  bolt:     { name: 'Bolt', mana: 0, cd: 4.5, wind: 0, range: 80, dmg: 5, ai: 0 },   // an archer's shot (arrowDmg 5, reload 4.5), aimed; its bar is rule 19's
  firebolt: { name: 'Firebolt', mana: 25, cd: 8, wind: 0.8, range: 100, area: 3, dmg: 20, morale: 6, ai: 1 },   // 20: kills a heavy horseman (rule 5)
  fireball: { name: 'Fireball', mana: 55, cd: 30, wind: 1.5, range: 90, area: 7, dmg: 10, burn: 8, tick: 3, morale: 10, burnMorale: 1.5, ai: 1.4 },
  shield:   { name: 'Shield', mana: 30, cd: 20, wind: 0.6, range: 60, cut: 0.8, lasts: 30, morale: 5, ai: 0.9 },
  mend:     { name: 'Mend', mana: 35, cd: 15, wind: 1, range: 60, men: 25, heal: 8, morale: 4, ai: 0.8 },
  terror:   { name: 'Terror', mana: 60, cd: 45, wind: 2.5, range: 80, floor: 0.3, falter: 0.08, lasts: 10, ai: 1.6 },
  raise:    { name: 'Raise the fallen', mana: 100, cd: 60, wind: 4, range: 50, men: 6, morale: 6, dread: 4, ai: 1.2 },
};
// Casting by himself (plain), and the sandbox's hand.
export const AUTO = {
  full: 0.9,     // plain: he casts only with at least this share of manaMax
  close: 15,     // plain: an ally with a foe this near (m) is threatened
  hurt: 3,       // plain: an ally hit in the last this many s is threatened
  trouble: 0.4,  // plain, attack-first: an ally below this share of its top morale is in real trouble
  mendHurt: 0.25,// plain: Mend only when this share of a regiment's living men are hurt (and 60 health is missing)
  first: { plain: 'attack', wizard: 'attack', sorcerer: 'attack', cleric: 'protect' },   // what he reaches for first
  hand: 4,       // the sandbox's hand: seconds between its cast orders (a player's pace)
};
// Settings the sandbox swaps (Battle.magic); live is the game's.
export const MAGIC_SET = {
  live: { key: 'live', name: 'The game', power: 1, bolt: 1, refill: 1, cool: 1, auto: 'plain', form: 'plain', general: false },
  A: { key: 'A', name: 'As drafted', power: 1, bolt: 1, refill: 1, cool: 1, auto: 'plain', form: 'plain', general: false },
  B: { key: 'B', name: 'Stronger', power: 1.5, bolt: 1.5, refill: 1, cool: 1, auto: 'plain', form: 'plain', general: false },
  C: { key: 'C', name: 'Often', power: 1, bolt: 1, refill: 2, cool: 0.5, auto: 'plain', form: 'plain', general: false },
  D: { key: 'D', name: 'Weaker', power: 0.75, bolt: 0.5, refill: 1, cool: 1, auto: 'plain', form: 'plain', general: false },
};
```

The forms' multipliers (rule 20) sit in the same file as `FORMS`.

Why these numbers, so a tuner knows what to move:
- **The bolt:** an archer's shot (5 every 4.5 s), aimed, through armour as an arrow. About 2 to 3 unarmoured kills a minute a mage; thirty mages about 80 a minute (rule 19). Its bar is rule 19's, never the charge's.
- **Firebolt:** 20 in 3 m is two or three men a cast, heavy horsemen included.
- **Fireball:** 10 then 3 a second for 8 s is a hole in a packed block, and about half that in Loose.
- **Terror:** its 60 mana is more than half a bar. A mage casts it once or twice a battle, and ten mages are what it takes to unman a line.
- **Raise the fallen:** costs the whole bar, so each mage raises 6 men about every 85 s.

## Checks (`src/checks.js`, a new "Magic" group)

1. Every name the code gives for a spell sound or sprite exists (`assets/audio/spell/…`, `assets/fx/…`), as the sound and model checks already ask.
2. `SPELLS`, `MAGE`, `AUTO` and `MAGIC_SET` are the only places a spell number lives: a check that `battle.js` reads each spell's numbers through `spellOf` (search the source for `SPELLS.` outside `spells.js` and `spellOf`).
3. On a test battle with one mage a side, after 60 s unwatched:
   - every mage has `0 ≤ mana ≤ manaMax`;
   - no cooldown is more than its spell's `cd × magic.cool` away;
   - no mage has cast a spell he does not know;
   - every spell a mage cast by himself with `auto: 'plain'` began with his mana at least `AUTO.full × manaMax`;
   - no area spell cast by himself had a man of his side inside its circle when it landed;
   - with one mage a side in fight 6, each mage cast at least one great spell (Fireball or Terror) by himself;
   - an attack-first mage in a line that has met cast at least as many attack spells as Mends after contact, and a protect-first mage the reverse.
4. A broken cast spends nothing: in a scratch battle, a mage winding up Fireball with an enemy swordsman put next to him spends no mana and starts no cooldown.
5. The charge bar (rule 5): in a scratch battle of "Horse onto a mage", over three seeds, the mage dies within 5 s of the first rider reaching him and the riders lose between 1 and 5 men. (A check, not a balance test: it fails if the mage survives the charge.)
6. A side of only mages has lost: in a scratch battle where every non-mage regiment of a side is killed, `checkVictory` names the other side within 2 s, and the mages are routing.
7. No spell hits through a standing wall: a Fireball landed against the outside of a standing palisade hurts no man inside it.
8. The same for both sides: in a 120 s unwatched battle with the live setting, no cast order is given by any hand (every cast is by himself or the player's), and in the sandbox with both hands on, each side's hand gives at most `120 / AUTO.hand + 1`.
9. Raised men add up: after a Raise, `r.alive` equals the count of living soldiers in `r` (not counting captains), and `losses[side]` went down by the number raised.
10. A save of a world in which a host has a mage loads with its mage (after V3-2).
12. Fear does not rout by itself: five mages casting Terror on one regiment that has lost no men leave its morale at or above `SPELLS.terror.floor` of its top.
13. The bolt is an arrow: in a scratch battle, bolts at a plate-armoured regiment wound about 0.26 of the time and at an unarmoured one about 0.61 (±0.1 over 200 bolts).
11. The "Left alone" pane gets no cast: side by side in Magic mode, one hand cast on the left; the right pane's cast log has no cast by hand.

## Done means

- **Part A:** the sandbox in Magic mode, played by hand, in your own clone on your own port (`HOW_WE_BUILD.md` section 1):
  - each of the eight fights watched to the end once;
  - in "A mage behind a line", every spell cast by hand once and its effect seen: the sprite, the sound, the men and the morale on the cards;
  - one group cast with three mages (fight 6);
  - side by side, A against B, once;
  - side by side in fight 6, casting by hand on the left against "Left alone" on the right, once, with what each pane's results showed;
  - "Run all" for fights 0, 2 and 6, four ways, with the share left alone for each against the 60% bar;
  - screenshots of each spell landing, the aiming circle with "2 of ours", a mage card, and the results panel.
- **The charge bar** (rule 5) met in fight 2, and **the bolt bar** (rule 19), with the numbers in the report and what was tuned to meet each.
- **Part B's battle half:** the same on `battle.html` with `?mages=2` (a new test option: each side gets two mages behind its line). One siege (`?mode=siege` and `?mode=defend`) with a mage on each side.
- **Part B's campaign half (after V3-2):**
  - a battle in the campaign with a house's mage, seen casting;
  - an auto-resolve with mages on each side, its odds card read;
  - a save and reload with a mage in a host.
- `checks()` at 0 fails on `sandbox.html` in both modes, on `battle.html`, and on the Duke test world.
- No console errors on `sandbox.html`, `battle.html`, `world.html`.
- `DESIGN_NOTES.md`: a "Spells" section saying where spells live (`spells.js`), what the sandbox's Magic mode offers, what the creator picked and when, and the open numbers.
- The report says what was played by hand, what was scripted, and what was not seen. In particular, say whether the frame rate held in "Ten mages".

## Build order

Build the batch, then check the batch, then revise (`HOW_WE_BUILD.md` section 9). Commit and push as you go, at least once per step, so a stop loses nothing (`git pull --rebase origin main` first); a commit needs no browser. Do **not** load the game, run `checks()` or play anything between steps, except the one mid-way check named below.

**Part A, buildable now (four steps).** *Revised 2026-11-28 after Part A was first built and reviewed:* the bolt (rule 19, its bar and its numbers), the charge bar's knobs (rule 5), the school order and Mend's test in autocast (rule 21), the quick-spells rule and the fear floor (rule 33). A builder who already built Part A changes those, then runs step 4 again.

1. **The mage, his mana, the bolt and the spells.** `src/spells.js` with the four tables; `TYPES.mage` and rules 1 to 7; `addMages(side, n)`; `VALUE.mage` and `mageWorth` (not yet called by auto-resolve); rules 16 to 22 (mana, cooldowns, wind-up, the bolt through `b.missiles`/`updateMissiles` drawn in `view.js`, forms, casting by himself, `want`); rules 33 and 34 (effects, sounds, sprites, the `audio.js` extension rule, `fx.spell`).
   - **The one mid-way check:** from a console script, rule 5's charge bar on fight 2's set-up, rule 19's bolt bar, and one 60 s battle of one mage a side left alone (check 3). Everything after this stands on the unit and its numbers, so they must be right first.
2. **The sandbox's Magic mode.** Rules 8 to 15: the mode switch, the fights, the dials, `blueHand`, the "Left alone" pane, the results and "Run all" four ways with the share left alone.
3. **Where he stands, casting by hand and the battle AI.** Rule 6; rules 23 to 32 on `battle.html` and in the sandbox (the proxy copies `castSpell`, never into "Left alone"); rules 35 to 40 (the hand is the sandbox's), Loose against fire.
4. **The checking pass, once, over Part A, then revise.** Checks 1 to 9 and 11 to 13; the Done means for Part A and Part B's battle half (`battle.html?mages=2`, one siege); "Run all" four ways with the share for fights 0, 2 and 6; play by hand; the screenshots. Revise what it found and re-check only what changed. DESIGN_NOTES and the report.

**Stop here and send the report.** The creator picks a setting in the sandbox, and reads the share left alone, before Part B's campaign half and before V3-2's builder relies on the numbers.

**Part B's campaign half, after V3-2 is built:**

5. Rules 43 and 44 with real mages, then one pass: check 10 and the campaign play in Done means; revise.

## For the creator

1. **Should the great spells be cast only by hand? Decided, 2026-11-28: no.** The creator: "no they can cast big spells themselves but like not optimally so like if im controlling a mage i am min maxing mana usage and stuff, when not managed they should overfill their mana and use their spells as they see fit. basic logic on it though. threatened ally - close to enemy or taking damage, then heal or protect. on attacks on enemies, attack the nearest or whatever. like not complex logic on this one." Rule 21 is written on it: every spell, plain logic, mana let sit full, nearest target.
2. **Friendly fire? Decided, 2026-11-28: yes.** The creator: "ohhh, yes i like that". As written: the hand's Fireball and Firebolt hurt anyone in the circle; a mage casting by himself never does.
3. **Terror as the one to watch.** I think a few mages casting Terror down a line will rout armies before they meet. The sandbox will show it in fight 6 with "Run all". **Recommended:** try preset A against D in fight 6 and judge by eye. *No answer yet (2026-11-28): the recommendation stands.*
4. **Spell keys Y I O P J K**, by position on the bar. **Recommended:** try them; they are the letters the battle leaves free. *No answer yet (2026-11-28): the recommendation stands.*

## Where the spec is silent

Choose the simplest thing that keeps the goal, and list every such choice in the report. Choices already made here, for the reviewer:

- A mage is a regiment of one, not a soldier inside a regiment as a captain is. That way every selection, card, group and AI rule works without a second path.
- The placeholder model is the folk figure (`unit.folk`), already in the bake.
- Spells ignore armour; Shield (and later Spell ward) is the defence.
- A blow on him during a wind-up breaks the cast and costs nothing; an arrow does not.
- Autocast's order is protect first, then attack, and it never casts an area spell on its own men (creator questions 1 and 2).
- In the live game no side's mages get cast orders from the battle AI; the hand is a sandbox tool (rule 37).
- The sandbox is a mode of `sandbox.html`, not a new page.
- WAV files load as they are; the loader skips `.mp3` for a path with its own extension.
- The sandbox's hand is one cast order every 4 s, which may be a group cast.
- Healing never lifts a man above his type's `hp`.
- Raised men keep their armour; the shields and armour taken off `lostKit` go back on them.
- More than six spells on the bar: the seventh and eighth have no key yet.
