# V2 and V3: the build plan for whoever picks this up

Written by Fable on 2026-11-28 for the Opus and Sonnet sessions that will build V2 "Heroes" and V3 "Heroes and Magic". The decisions are in `V2_V3_DESIGN.md`; this file says how to turn them into specs and builds.

**What may start now** (the creator, 2026-11-28, after this plan was written): anything that can run beside V1's last checks, "specs especially": writing specs, hunting assets, art briefs. **A build waits only where it truly stands on an earlier pass:** V2-1 touches every person in the game, so it waits for V1's fix round to land; later specs wait for the ones they build on. V1's remaining work is in `specs/` and `IDEAS_2026-11-28.md`.

## Before anything

1. Read `HOW_WE_BUILD.md` (how to build so it holds up) and `HOW_WE_DECIDE.md` (the creator's taste, the five tests, how to write a spec, how to tune, how to run sessions cheaply).
2. Read `V2_V3_DESIGN.md` to the end. Later sections override earlier ones where they differ.
3. Read `DESIGN_NOTES.md` for the systems each spec touches. By then V1 will have changed them (wars with a record and terms, the Muster and its hosts, houses' stewardship, charters, outlaws, the crown's deeds, the north's waves).
4. From V1's completion, saves must survive updates. Every spec below that changes the save needs a migration and a check that an old save loads.

## How to work

- **One spec at a time, in the order below.** Each is written in the shape `HOW_WE_DECIDE.md` section 7 gives: why, the goal sentence, numbered rules naming the code, what the player sees, rules that stay, numbers in one table, checks, done means.
- **The strongest model writes the spec and reviews the result; cheaper models build.** Two or three sessions at a time, each in its own clone, pushing after every step.
- **Where the design is silent, the spec's author decides the small things and lists them; anything about feel or taste goes to the creator** with a recommendation and, where it helps, two versions to try.
- **A scout before and after each big piece:** a session that plays it with a question ("does a friendship ever change what I do?") and reports dead time, flat choices and confusion.
- Each spec ends with an independent QC pass that fixes nothing.

## V2 "Heroes": the specs to write

The creator's aim: relationships and succession first; the character side grows in weight as the player rises, as in Warband; the realm stays the weight of the game; nothing here is a required mini-game.

### V2-1. One kind of person
- **Goal:** a lord, a captain, a vassal and a house's lord are one thing, a character, with one record and one way to show it.
- **Builds on:** `src/world/captains.js` (names, levels, traits, memory, death), `vassals.js` (temper, knack, opinion with reasons, wants, favours), house lords in `world.js` `FACTIONS` (lord, trait, taunts, grudges, heirs), the player's lord (`setLord`, "Ride with this army").
- **Decide in the spec:** the record's fields; ids that survive saves; how existing saves' captains and vassals become characters.
- **Risk:** it touches everything and changes nothing the player sees. Do it behind checks that every old view still reads the same.
- **Done:** nothing looks different; every person in the game is a character; an old save loads.

### V2-2. Families
- **Goal:** each great house and the player's own is a family of about six named people, partly rolled at the start, that grows by marriage, kin who join and children.
- **Rules decided:** children are born of marriages and grow from birth to adult in 20 to 30 minutes of game time; adults age slowly, with the first death from old age about two hours in; marriage is between two named people.
- **Decide in the spec:** how a family is rolled; what kin do while idle; the ageing table; what a death from age leaves.
- **Art:** portraits (2D, Codex briefs), about 40 to 60, with enough variety for kin to look related.

### V2-3. Relationships
- **Goal:** any two characters who have met hold an opinion of each other with every reason shown, and may be friends, rivals, or spouse and kin.
- **Builds on:** the vassal screen's opinion model and the Realm screen.
- **Rules decided:** three named ties only; friend from fighting side by side or favours kept, rival from slights, a lost duel or a town taken; a house's kin can disagree with their lord.
- **Decide in the spec:** a "People" view that stays readable with forty characters; how ties form and fade.
- **Test hard:** does a tie ever change what the player does? If not, it is a number.

### V2-4. What you do with people
- **Goal:** a short set of actions, each a real choice with a cost.
- **Rules decided (build all, these six first):** feast, ride together, marriage, foster a child, take a hostage (also a peace term in the war list), back them in a feud. Then: stand surety, shame or accuse. Already in the game and kept: gift, honour before the court, grant land or a seat, ransom or release, duel, demand, arrest or banish. The table with costs is in the design file.
- **Random events use the same people and ties.**

### V2-5. Characters in armies; capture and ransom
- **Goal:** putting people in a host is one tick, and who rides matters.
- **Rules decided:** a "who rides with this host" row on the Muster sheet; passive presence only (no abilities to activate) for lords and captains; anyone can be captured and ransomed; a captive can be broken out by besieging the place that holds them.
- **Builds on:** `src/world/muster.js`, `src/mustersheet.js`, the ransom code, captains riding into fights.

### V2-6. Death and succession
- **Goal:** your lord can die, rarely, and the campaign goes on under an heir.
- **Rules decided:** the lord is the last man of his unit to fall; a lost battle usually means capture, not death; on a death nobody rebels automatically: every character's relationship is now with the heir at what it was, with a small bonus or malice from their opinion of the father; a rival house's behaviour follows its new lord's temper and ties.
- **Decide in the spec:** what the heir inherits of skills; what happens with no heir.

### V2-7. Your lord
- **Goal:** a light sheet that colours the realm game.
- **Rules decided:** four skills that grow by doing (command, stewardship, diplomacy, prowess); traits earned from events; no equipment or perk trees; a very small lord creator at the start (a name, a look, one leaning); the lord is always in one place, and being there is a bonus, never a requirement.
- **Builds on:** V1's charters table (leave room beside it).

### V2-8. Villagers with names
- **Goal:** people who have done something feel like people.
- **Rules decided:** a name and a true line of history for anyone who has done something; a name and a trade on click for the rest; the ladder villager, veteran, captain, knighted vassal.
- **Builds on:** veterans' records, V1's regiments that earn a name, the chronicle.

## V3 "Heroes and Magic": the specs to write

The creator's aim: the first mage is a big event; ten in a great city and about thirty at the limit make the late game feel powerful; magic is strong and has answers; the north has more of it; the campaign ends in Norrhold's homeland.

### V3-1. Wyrdstone and the Academy
- **Rules decided:** wyrdstone lies in a few places, mostly in the north of the map, reachable before the wall falls; it is used only to build the Academy and to make each mage (no upkeep); the Academy is possible from Duke, in a seat grown into a real city, and is dear ("oh I can do it, but ohhh I need those resources from there or there"); cities set how many mages a realm holds (about 10 in a large city, about 30 at the limit).
- **Decide in the spec:** where wyrdstone sits on generated maps; the Academy's cost; the city rule for the mage count.

### V3-2. The Mage
- **Rules decided:** anyone can become a mage, and becoming one names them; a single named unit; a basic bolt as the standard attack (its own projectile); mana as his own bar, refilling like stamina; three basic spells, one from each focus; weak-ish to melee and a charge (a full cavalry regiment kills him and loses a few men); treated like a captain (captured, ransomed, befriended, rides with hosts; cannot hold a town or marry unless raised to a lord, and then rides a horse and keeps his spells); rival houses train mages by the same rules.
- **Art:** a mage model, a mounted mage, the bolt, sounds. Plan the art before the code (`HOW_WE_DECIDE.md`; 3D from CC0 packs or our own code, never Codex).

### V3-3. Spells as abilities
- **Rules decided:** the only active abilities in the game; a mage casts by himself, but not as often as he could; a selected mage can be told to cast; a selected group can all cast at once.
- **Decide in the spec:** targeting on screen; how the battle AI casts for rivals and for Norrhold; how mana and cooldowns read on a regiment card.
- **Sounds and effect pictures already exist** in the creator's other game, Breachline (its `sfx/` folder with a `CREDITS.md`, and `art/fx/`): spell sounds in stages (charge, launch, flight, impact) for fire, ice, lightning and holy, plus heal, ward and curse, and 17 painted effect sprites (impact fire, frost, holy, storm, blight; heal, summon, death). Use these before looking elsewhere. Most sounds are CC0; a few are CC-BY, so carry each one's credit line into this game's credits. The creator will also pay for an asset where nothing free fits: list it with price and licence, never buy.
- **Build a sandbox first** (as the combat and march sandboxes were) so the creator can try spell strength and autocast settings side by side.

### V3-4. The three classes and their great works
- **Rules decided:** Cleric at the Cathedral (exists), Wizard at the Observatory (crafting workshops in the realm 5 to 10% faster), Sorcerer at the Conclave (better spies and schemes); a Mage is trained up into a class as a levy is trained up into a better soldier; no special peacetime effects: a mage slowly gains experience while he stays at his class's building.

### V3-5. The spell trees
- **Rules decided:** the table in the design file ("Spells (final)"); new spells from levels; a spell's upgrade from using it, one of Potent, Wide or Swift, each with a price; spells picked by hand, with an optional default path that is off by default.
- **Confirm with the creator:** Spell ward (a draft replacing a dropped spell); whether the Fear branch wants a third spell.
- **Tune in the sandbox:** Raise the fallen, Terror, Madness and Earthquake are the ones most likely to break battles.

### V3-6. Norrhold's magic and the homeland
- **Rules decided:** the north is more magical; its shamans cannot be captured; frost giants as living siege engines; its wizards are very high-level frost mages; after the war camps come three or four jarldoms (fortified holds under named jarls who cannot be turned, can be ransomed and hate you for it), then the Winter Throne; winning is a plain victory. No stage of holding a supply line through frozen marches.
- **Decide in the spec:** the homeland's map; a giant's rules; how the Winter Throne needs mages, engines, men and supply together.
- **Art:** giants are the hardest asset in either version. Find or make the model before promising the feature.

### V3-7. Upgrades for those who lead
- **Rules decided (creator, 2026-11-28):** not before V3; a tree, "like in tw warhammer" in shape but passive, as in the earlier Total Wars: buffs to units and governance, no active abilities ("those are not actually that fun to me"); distinct from spells, "because wizard-lords should be possible"; for lords and captains, the houses' included, by the same rules.
- **Builds on:** V2-7's lord sheet (skills by doing, traits; it leaves an empty field for chosen upgrades), captains' levels, V2-5's list of passive effects a person adds to a host.
- **Decide in the spec:** the trees (one per kind of person, or by leaning), how many picks a long campaign gives, the default path for a player who never opens it and for thirty characters at once, what an heir inherits.
- **Watch:** bloat. One screen at most, and the game must play well if it is never opened.

## What the creator has not decided

- Spell ward, and a third Fear spell (V3-5).
- Every number. All tables are drafts.

## Things to watch, from this project's history

- **Bloat.** The creator fears it. For each spec ask what new screen, button or number the player must learn, and whether it could be a line on something that exists.
- **Busywork at scale.** Thirty mages with spells, forty characters with opinions: design the default and the group action first, the single case second.
- **Rules only one side has.** Houses and Norrhold use characters, families and mages by the player's rules.
- **Trusting one reading of the code.** Find the second code path before telling the creator how something works.
