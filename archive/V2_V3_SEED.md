# V2 "Heroes" and V3 "Heroes and Magic": a seed for the design conversation

Written by Fable on 2026-11-28 for a separate design thread with the creator. Nothing here is decided and nothing is to be built until V1 ships. It records what V1 already gives V2 to build on, the few decisions that shape everything, my lean on each, and a rough cost. Read `HOW_WE_DECIDE.md` first.

## The creator's plan (2026-11-22)

- **V2, "Heroes":** the same game, but your character is a real unit on the map, in the manner of Crusader Kings and Bannerlord. More personal and relationship-heavy: the house relationships grow into you and other characters. Personal units are stronger, with keybound abilities (rally, inspire, strike fear), which suits the slower, more tactical combat. First magic: wizards as a character type with mana abilities.
- **V3, "Heroes and Magic":** a tier beyond knights. A late-game university or mage academy that needs a real city and a great deal of gold, perhaps a new resource. It trains mages as hard-won super-troops, the answer to Norrhold's huge armies, which may bring frost giants. The setting grows more magical as you grow stronger.
- Also for V2 (creator, 2026-11-28): villagers with names and a few details on a small card.

## What V1 already has to build on

- **Your lord in person:** "Ride with this army" puts you on the field and the map (`setLord`); a wound sends you home; your presence lifts a village's mood. Rival lords ride with their great hosts, and an heir takes over when one falls.
- **Captains:** every army of 20 or more has a named captain with levels, traits earned in battle, a memory of events and the chance to die; a captain at level 3 can be knighted into a vassal.
- **Vassals:** a name, a temper, a knack, an opinion with every reason shown, wants, favours, titles, marriages, claims and factions; a council of three seats.
- **House lords:** a temper, taunts, grudges that name real events, duels, ransoms.
- **Records the game keeps:** veterans' experience and battles, regiments that earn names (V1 delight), a chronicle, cairns and place epithets.
- **Charters:** a table of permanent choices by rank, built so a lord's own skills can sit beside them.
- **Deeds for the crown:** each house names what it wants of you, which is a relationship in embryo.

So V2 is less "add characters" than "make the characters that exist one kind of thing, and put you among them".

## The decisions that shape V2, with a lean

1. **One character record for everyone.** Today a lord, a captain, a vassal and a house's lord are four shapes. Lean: V2's first step is one `Character` (name, house, traits, skills, memory, ties to other characters, where they are) that all four become. Everything else in V2 hangs off it, and it is mostly a refactor with a save change, which is cheap for what it buys.
2. **How much of an RPG is the lord?** A light sheet (three or four skills that grow by doing, a handful of traits, the charters) or a full one (attributes, perks, equipment). Lean: light. The game's weight is the realm; the lord should colour it, not replace it. Equipment is where this would bloat.
3. **Abilities in battle.** A few keybound abilities with cooldowns (rally, inspire, strike fear) for you and for captains. Lean: three for the lord, one signature each for captains by trait; rival lords use the same ones by the same rules. This is the dearest part of V2: the battle AI must use them well, and they must read clearly on screen.
4. **Death and succession.** Can you die? Lean: yes, with an heir, as rival houses already do: it is the strongest source of story and of tension that never goes slack. The creator should decide this one early; it changes how every risk feels.
5. **Relationships: how personal?** Opinion between any two characters with reasons shown (the vassal screen's model, extended), friendships and feuds that form from shared battles and slights, marriage as a tie between people. Lean: reuse the vassal opinion model for everyone; add only friend, rival and spouse as named ties.
6. **Villagers with names.** Lean: names and a line of history for veterans and for anyone who has done something (fought, been knighted, survived a raid), drawn from records the game keeps; ordinary villagers get a name and a trade only when clicked. No simulation of every villager's life.
7. **Wizards in V2, or all magic in V3?** Lean: hold magic for V3 entirely. V2 already carries characters, abilities and relationships; magic needs its own art, effects and balance, and V3's premise ("the setting grows more magical as you grow stronger") is stronger if V2 stays grounded with only rumours of it.

## The decisions that shape V3, with a lean

1. **Where magic comes from.** Lean: the north. Norrhold brings it (shamans, frost giants), and the realm's answer is the academy. That makes the university a wall the world shows you, not a tech-tree branch.
2. **Mages as units.** A handful of individuals, each a character, each worth a regiment, slow and costly to train, able to die. Lean: no mass magic troops.
3. **The cost.** A real city, a great deal of gold, and a scarce resource found in few places (so it is fought over). Lean: yes to a new resource, as long as it is one.
4. **How far the fantasy goes.** Lean: keep the human, grounded tone; magic is rare, feared and expensive. Decide with the creator: this is taste.

## Rough cost

Honest ranges, not promises. For scale, the whole V1 push of 2026-11-28 is about fourteen specs.

- **V2 as leaned above** (one character record, a light lord's sheet, three abilities with AI, death and heirs, personal ties, named villagers, the screens for all of it): about 12 to 16 specs. Something like 25 to 40 Sonnet build sessions with QC, and a strong model for the design, the ability feel and the reviews. At a steady pace of two or three sessions at a time, several five-hour windows; the abilities and their AI are a third of it.
- **Art is the other cost:** portraits for characters (2D, from Codex briefs, perhaps 30 to 60), ability effects in code, and no new 3D beyond what CC0 packs give.
- **V3:** similar in code, heavier in art and tuning: giants and mages need models or clever use of existing ones, spell effects, and a balance pass for a new tier of power. It also needs V2's characters to hang mages on.
- **Cheapest order:** the character record first (it unlocks everything and is mostly mechanical), then the lord's sheet and ties (screens over data that exists), then abilities (the hard part, with a sandbox to compare settings side by side), then death and heirs, then named villagers.

## Questions for the creator

1. Can your lord die, with an heir carrying on?
2. A light lord's sheet, or a full RPG character with equipment?
3. Magic: a first taste in V2 (wizards), or held whole for V3?
4. How personal should rivals be: do you want to know Lord Edric Varn's brother, or is the house enough?
5. For V3, does magic come from the north?
6. What is the one moment you most want V2 to give you that V1 can't?
