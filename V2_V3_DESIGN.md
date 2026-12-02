# V2 "Heroes" and V3 "Heroes and Magic": the design as decided

Decided by the creator with Fable on 2026-11-28, in a side conversation. It replaces the leans in `V2_V3_SEED.md` wherever they differ. **Nothing here is built until V1 ships.** Read `HOW_WE_DECIDE.md` first: every piece below must still pass its five tests, and each needs a spec in the shape that file describes before anyone builds it.

Where a line says **Open**, the creator has not decided; bring it to them with a recommendation.

## What the creator wants from V2

"Character can add depth to the game, especially later in the game as you manage vassals. It also adds a good role playing element, and as the game shifts I expect you to spend more time on that part of the game… like in Bannerlord / Warband where that matters more." The experience must stay one cohesive game: the realm is still the weight, and the character side grows as you rise.

**Where to spend:** relationships and succession first. Battle abilities are a small supporting part.

---

# V2: Heroes

## 1. One kind of person

Today a lord, a captain, a vassal and a house's lord are four different shapes in the code. V2's first step makes them one **character**: a name, a house, traits, skills, a memory of events, ties to other characters, and where they are. Everything else in V2 hangs off this. It is mostly mechanical and it changes the save.

## 2. Your lord

- **A light sheet, not an RPG.** Four skills that grow by doing: **command, stewardship, diplomacy and prowess.** No equipment, no inventory, no perk trees for lords.
- **Traits earned from what happens,** as captains already earn them: "Wounded at Rookdale", "Breaker of the league", "Oathbreaker". Other characters react to them.
- **The charters** from V1 sit beside the sheet.
- **Your lord is always in one place,** and being there helps: the town he is in runs better, the army he rides with fights better, the people there warm to him.
  - **A bonus, never a requirement.** The creator: "I should be able to manage relationships without feeling like I am doing a mini game of moving my lord around constantly." Every relationship can be managed in full from the Realm screen.

## 3. Death, capture and succession

- **Your lord can die, rarely.** He is the last man of his unit to fall, so it takes a disaster. Losing a battle does not kill him by itself.
- **The usual price of a lost battle is capture.** Then you pay the ransom, or you besiege the place that holds him and break him out.
- **An heir carries on** if he dies. The heir inherits the realm and the charters, and has his own skills and traits.
- Rival houses already work this way (a lord falls, an heir takes over, the house mourns). The player joins the same rule.

## 4. Families

- **Each great house is a small family of about six:** the lord, a spouse, an heir and a few kin. Some of it is rolled at the start so every campaign's houses differ.
- **Your own house is a family too.** You start with your lord and one close relative as heir.
- **You gain family by marriage, kin who join you, and children.**
  - **Children grow up fast:** from birth to adult in about 20 to 30 minutes of game time (a game year is 20 minutes), so a child of a marriage made in mid-campaign is a grown heir before the end.
- **Marriages are matches between named people,** not between houses.
- **Kin are who you'd most trust** with a town, a second army or a council seat: loyal, but few. That is a choice at every conquest: the loyal brother or the able captain who may one day turn.
- A house's kin can disagree with their lord, which gives openings: a brother who would back you.

## 5. Relationships

- **Opinion between any two characters who have met, with every reason shown,** reusing what the vassal screen does today.
- **Three named ties:** friend (from fighting side by side, or favours kept), rival (from slights, a lost duel, a town taken), and spouse or kin. No longer list.
- **Characters ride with armies easily.** The Muster sheet gets a short row at the top, "who rides with this host": your lord, kin, captains, vassals who answer in person. Each brings something and risks capture, wounds or death. This is how friendships from shared battles can form.

## 6. Abilities in battle

- **Passive only.** The creator: "I don't want to manage activating them." A character makes the men around him better by being there: a lord steadies wavering men nearby; a captain's trait gives its effect.
- Rival lords and captains have the same, by the same rules.
- (Mages in V3 are the one exception: they cast spells.)

## 7. Villagers with names

- **Anyone who has done something** gets a name and a true line of history: fought at Rookdale, survived the raid, came as a refugee.
- **Ordinary villagers** get a name and a trade when clicked, and nothing more. No simulation of every life.
- **A villager can climb:** villager, veteran, captain, knighted vassal. You can follow one man up it.

## 8. No magic in V2

V2 carries only rumours of it. All magic is V3.

## V2 build order

1. The character record (lords, captains, vassals, house lords become one thing).
2. Families: houses' kin, your heir, marriage between people, children.
3. Relationships: opinion between characters, the three ties, the Realm screen's people view.
4. Characters in armies (the Muster row), passive presence in battle, capture and ransom for anyone, breaking a captive out by siege.
5. Death and succession for the player.
6. Your lord's sheet, traits, and where he is.
7. Villagers with names and the ladder.

Art needed: portraits for characters (2D, from Codex briefs), perhaps 40 to 60.

---

# V3: Heroes and Magic

## 1. The world

- **The north is more magical than the kingdom.** Norrhold has it first and has more of it.
- **Norrhold's shamans cannot be captured.** Norrhold brings **frost giants**, and its own wizards are very high-level frost mages.
- **Villagers are not afraid of magic.**
- **You can have magic before the north invades.** It becomes possible at the rank of **Duke**, and it is dear: "oh I can do it, but ohhh I need those resources from there or there."

## 2. What it takes

- **One scarce resource for all magic,** found in the north of the map, in lands you can reach before the wall falls.
- **The Academy:** one building that trains every mage, in a seat grown into a real city.
- **Three great works unlock the three classes** (below). Each is worth building for itself.

## 3. Mages

- **Every mage is a single named unit:** one powerful character on the field.
- **Scale:** the first mage is a big event. A large city supports about 10. A realm pushed to its limit reaches about 30 in the late game, which is when the player should feel powerful.
- **Every mage has the same standard attack: a basic bolt,** a ranged spell with its own projectile, cast by himself like an archer shooting.
- **Spells are active abilities,** the only ones in the game.
  - A mage **casts by himself** by default, but not as often as he could, so he is more effective in the player's hands.
  - Any mage you select can be told to cast; **a selected group of mages can all cast at once.**
  - **Mana** is each mage's own bar, refilling like stamina.
- **In a fight:** strong at range; somewhat weak to melee and to a charge. A full cavalry regiment that reaches a mage kills him, and loses a few men doing it.

## 4. Training, like soldiers

- **Anyone can become a mage, and becoming one is what names them** (a villager sent to the Academy gets a name and a history from that day).
- **Rival houses train mages by the same rules.**
- The Academy trains a **Mage**: the basic bolt, and **one basic spell from each of the three focuses** (a small heal or ward, a small elemental spell, a small curse).
- A Mage can then be trained up into one of three classes, each at its own great work, as a levy is trained up into a drilled or elite soldier.

| Class | Focus | Trained at | The great work's own benefit |
|---|---|---|---|
| **Cleric** | Healing and support: healing, wards, buffs to nearby regiments | The **Cathedral** (already in V1) | Mood; the houses think better of you |
| **Wizard** | Elemental damage: fire, frost, earth, lightning | The **Observatory** | Crafting workshops in the realm work 5 to 10% faster |
| **Sorcerer** | Disruption: damage over time, fear, control | The **Conclave** | Better spies and schemes |

These three are the only classes. Frost is one of the wizard's elements, and the player can learn it.

**The wizard's elements,** each with its own look and sound:
- **Fire:** burns formations; sets wooden walls and engines alight.
- **Frost:** slows and freezes.
- **Earth:** throws boulders; breaks walls and knocks formations apart.
- **Lightning:** a long-range strike at one target.

## 5. Spells and progression

- **A small perk tree for each class:** a mage gains experience by fighting, and each level unlocks one spell. Perhaps eight in a tree, of which one mage learns four or five, so two mages of a class can differ.
- The wizard's tree branches by element; the cleric's by healing, wards and blessings; the sorcerer's by curses, fear and control.
- **The player picks each mage's spells by hand.** A default path to save clicking may be offered, but it is **off by default**.

## 6. New assets

Mage models, a projectile for the bolt, effects and sounds for each spell and element, the Academy, the Conclave and the wizard's great work. Models come from free CC0 packs or our own code; 2D from Codex. This is a real cost: plan it before the code.

## V3 build order

1. The scarce resource and where it lies; the Academy; the basic Mage with his bolt and mana.
2. Spells as active abilities: casting by hand, by group, and by himself.
3. The three classes and their great works.
4. The perk trees.
5. Norrhold's magic: shamans and what the north brings (frost giants were the creator's example).
6. Tuning the scale from one mage to thirty.

## More decisions (same conversation)

### V2

- **Succession is not a rebellion.** When a lord dies, nobody rises automatically. Each character's relationship is now with the heir, at whatever it already was, with a small bonus or malice carried over from their opinion of the father.
- **A house changes when its lord does.** The heir's own temper and ties drive the house from then on, so the map changes over a campaign and removing a particular lord is a strategic act.
- **You make your lord at the start, very lightly:** a name, a look, one starting leaning. One small screen.
- **Adults age, slowly.** Children grow up fast (20 to 30 minutes); adults then age slowly, with the first death from old age about two hours into a campaign.
- **No smaller first slice:** the creator does not want V2 cut down. Build all of it, in the order given.

**What you do with characters.** The creator likes every option below; build them all, the first six first.

| Group | Action | What it does | What it costs |
|---|---|---|---|
| Bond | **Feast** | Lifts opinion with everyone invited, more if your lord hosts in person | Gold and food; those left out notice |
| Bond | **Ride together** | Shared battles build friendship | They risk wounds, capture or death |
| Bind | **Marriage** | Ties two named people and their families | A dowry; bound against warring on their kin |
| Bind | **Foster a child** | A rival's or vassal's child grows up at your court, fond of you; the parent is held to good behaviour | Harm to the child is a lasting grudge |
| Bind | **Take a hostage** | Kin as surety after a war; a peace term | They resent it while it lasts |
| Stand | **Back them in a feud** | Take a friend's side | His rival becomes yours |
| Bond | Gift, honour before the court | As today | As today |
| Bind | Grant land or a seat | As today | As today |
| Stand | Stand surety; ransom or release a captive; duel | Vouch for a word or debt; sell back or free; settle in person | Pay or lose face if they break it; gold or goodwill; a wound |
| Hard | Demand; arrest or banish; shame or accuse | By right; remove one who turned; call out a wrong | Opinion; everyone watches; it rebounds if not believed |

- **Random events use the same people and ties** (a feud flaring, a suitor arriving, a child fallen ill, a friend asking for help), so events are about characters you know.

### V3

- **Magic and what V1 balanced:**
  - Earth magic does break walls, and that is acceptable because a wizard with that spell is hard to get. Sieges and engines stay the normal way.
  - Healing restores the wounded, and can bring back a limited few of the dead.
- **Mages are treated like captains:** they can be captured, ransomed, befriended and ride with hosts, but cannot hold a town or marry unless raised to a lord. A mage raised to a lord rides a horse (a mounted mage model) and keeps his spells.
- **One small peacetime benefit for each class** (for example a cleric easing a fever), and no more.
- **The war goes all the way to Norrhold's homeland, in V3** (decided). V1 ends with the invasion thrown back at the Gate and its war camps, as built. V3 opens with the march into Norrhold's own land: frost giants, high frost wizards, and the fight the player's mages are for. That homeland is V3's end.

## The resource, the spells and the homeland (decided)

### Wyrdstone

- The scarce magic resource is **wyrdstone**, found in a few places, most of them in the north of the map.
- It is used to **build the Academy and to make each mage**, and for nothing else. There is no upkeep in wyrdstone. How many mages a realm holds is set by its cities (a large city supports about 10; about 30 at the limit).

### Spells (final)

Every Mage starts with the bolt and three basic spells, one from each focus.

- **New spells come from levels.** A mage gains experience by fighting (and slowly at his building); each level lets him learn one new spell, the next in any branch of his class.
- **A spell's upgrade comes from using it,** not from a point to spend. Cast a spell enough and it is ready to be upgraded; the player then picks **one of three forms, each with a price**, and that is this mage's version of the spell for good:
  - **Potent:** hits much harder, costs more mana.
  - **Wide:** a bigger area or more targets, each taking less.
  - **Swift:** cheaper and sooner cast again, a little weaker.
- A later spell in a branch adds an effect or is more intense; it is not simply a bigger area.
- No spell is only for one kind of target, such as walls or engines.

| Class | Branch | First | Second | Third |
|---|---|---|---|---|
| Cleric | Healing | **Mend:** heals the wounded | **Renew:** a regiment keeps healing while it fights | **Raise the fallen:** brings back some of the dead; a great deal of mana, no once-a-battle limit |
| Cleric | Wards | **Shield:** less damage of every kind, about one level of armour | **Spell ward:** the regiment shrugs off much of the enemy's magic (a draft, replacing a dropped spell: confirm) | **Sanctuary:** men inside the circle won't rout |
| Cleric | Blessings | **Vigour:** speed and recovery | **Zeal:** they strike harder | **Hallowed ground:** your men fight better there; enemy spells weaken |
| Wizard | Fire | **Firebolt** | **Fireball:** an area that keeps burning | **Wall of flame:** a line men won't cross |
| Wizard | Frost | **Chill:** slows and damages | **Ice wall:** blocks a gap | **Blizzard:** slows and hurts everything in an area |
| Wizard | Earth | **Boulder:** breaks a formation | **Tremor:** knocks men down, breaks a charge | **Earthquake:** a wide tremor that also damages what is built there |
| Wizard | Lightning | **Strike:** one target, long range | **Chain:** leaps between men | **Storm:** strikes across an area for a time |
| Sorcerer | Curses | **Wither:** damage over time | **Rot:** spreads to regiments touching the first | **Doom:** the marked regiment takes more damage from everything |
| Sorcerer | Fear | **Dread:** drains nerve | **Terror:** drives any regiment's morale down hard, to about flagging, without breaking it; its Wide form spreads to those nearby | (none) |
| Sorcerer | Control | **Snare:** can't move | **Blind:** the regiment's attacks, of every kind, are much weaker | **Madness:** an enemy regiment attacks its nearest ally for a short time |

- Dropped: Courage, Bulwark, Panic (its spreading is Terror's Wide form), Confusion (replaced by Madness), freezing a river.
- Raise the fallen needs balancing, but the player still has to win the battle.

### Mages between battles

- **No special peacetime effects.** Instead a mage slowly gains experience while he stays at his class's great work (the Academy for a plain Mage, the Cathedral, the Observatory, the Conclave).
- The trade-off: keep him where he is useful in the field, or leave him at his building to grow.

### Norrhold's homeland (V3's campaign)

After the Gate: no stage of holding a supply line through frozen marches (cut as tedious in an already long end game).

1. **The war camps,** as V1 has them.
2. **The jarldoms:** three or four fortified holds, each under a named jarl with his own temper and family. **Jarls cannot be turned.** They can be captured and ransomed, and they hate you for it. Frost giants serve them as living siege engines; their wizards are very high-level frost mages.
3. **The Winter Throne:** the final stronghold. No single answer takes it: mages, engines, men and supply together.

**Winning** is a plain victory: the north is beaten and the realm is safe. No choice of endings.

## Decided on 2026-11-28, after the specs began (these override anything above)

- **Who inherits:** the eldest child, son or daughter alike ("eldest child inherits, gender doesn't matter").
- **Lesser matches:** allowed ("i like lesser match"): a marriage into a family with no house, so an heir can always be had.
- **Several lords and captains in one battle:** yes.
- **Upgrades for those who lead: not in V2.** The creator first allowed passive upgrades for lords and captains ("more like earlier total wars where it is buffs to units and governance, not like active abilities bc those are not actually that fun to me"), then the same evening moved them: "no upgrades for lords until v3 and yeah i guess it should be distinct from spells because wizard-lords should be possible. i think probably as a tree." So V2-7 has skills that grow by doing and traits only. **V3 gains a spec, V3-7: a tree of passive upgrades for lords and captains** (buffs to the men they lead and to what they govern, nothing to press in battle), separate from spells so a lord who is also a mage has both. This replaces the earlier "perk trees parked to the end of V3": it is the same wish, now placed in V3's plan.
- **Friendship and war:** a friendship holds a house off war, "but if they want to attack you bad enough, they insult you to end the friendship" (V2-3).
- **Houses marry one another; a victor may demand a hostage** (your heir if he is your only kin): yes to both (V2-4).
- **Your lord rides only when ticked; captains struck down die half the time; with no heir a stranger cousin comes, never a game over:** yes (V2-5, V2-6).
- **"Child lords cannot appear on the field."** Never present at a battle in any form (V2-6).
- **The lord creator lets you be a woman; a new captain is raised from a remembered man in the ranks:** yes (V2-7, V2-8).
- **Mages left alone cast every spell, the great ones too, but not optimally:** "they can cast big spells themselves but like not optimally so like if im controlling a mage i am min maxing mana usage and stuff, when not managed they should overfill their mana and use their spells as they see fit. basic logic on it though. threatened ally - close to enemy or taking damage, then heal or protect. on attacks on enemies, attack the nearest or whatever. like not complex logic on this one." (V3-3; this overturns the spec's first recommendation.)
- **Friendly fire for area spells cast by hand:** "ohhh, yes i like that."
- **Mages draw no pay, "because they can't be disbanded, they can never return back to work, like mercenaries, household guards and knights (if not already in, we should add this, can't unknight a knight ya know)".** So in V1 too: no path turns a knight, a household guardsman or a hired man into a villager.
- **A league shares its food:** "lords in a league should be able to share food to avoid starvation when they march against me."
- **Help for the AI:** every one cleared by the creator first (`HOW_WE_BUILD.md` section 8). Cleared: in the crown's trial of arms the house always calls its ban, draws half to 80% of each garrison toward 0.8 of the player's force, and the realm honours a five-minute truce after the battle.

## Still open, for the creator

Nothing is blocking. The numbers in every table above are drafts to tune in play.

---

# Hero lines, 2026-12-01

A rework of how heroes (captains, lords, mages) grow, from the creator via the orchestrator. Built in the steps listed at the end. Heroes stand on their own in battle or are seated in a regiment (`AGENTS.md`, "Heroes stand on their own"). Every passive help has one reach (`src/world/ridet.js` `REACH_WORDS`): **himself**, **his regiment**, **nearby**, **the whole army**; the wider, the gentler. All passive: no buttons.

## Who gets what

- **Captains** earn honours as their level rises, up to **10** (it was 4). The later ones are relatively hard to earn: space them out by level. They pick from three lines: **Captain, Champion, General**.
- **Lords** get no honours. Each time a lord's **command** rises he gets a **General** point, and each time his **stewardship** rises a **Steward** point; he spends them in that line. Diplomacy and prowess give no points (prowess still makes him hit harder himself). Lords never take the Captain or Champion lines.
- **Traits** (killer, reckless, stubborn, steady, skittish) can now be picked up by **lords and mages** too, in battle or in general, as well as by captains. A trait helps whatever the hero leads: his regiment if he is joined to one, or himself when he stands alone (a mage is a regiment of one).

## The lines

Each line runs in order: take the one above before the one below.

- **Captain** (his own regiment; reach = his regiment). New.
  1. Drilled: +5% to hit.
  2. Close ranks: 15% less damage from the front.
  3. Steel in them: half the morale lost as men fall.
  4. Follow me: charges 30% harder.
  5. Seasoned: his men gain experience 50% faster.
  6. Bring them home: a quarter of the fallen come home wounded.
- **Champion** (himself; reach = himself). New.
  1. Hardy: +30% hit points.
  2. Heavy blows: +30% damage. Against ordinary foot soldiers his personal strike deals a further 2.5 times the damage. Their armour still applies.
  3. Mail beneath: 20% less damage taken.
  4. Fearsome: enemies near him lose heart. A regiment that wounds him in melee recovers 2 morale per hit point it actually takes.
  5. Duelist: double damage on enemy heroes.
  6. Hard to kill: when he falls he is taken, rarely killed.
  7. **Mountain of a man: +50% hit points and +50% damage.** His Heavy blows against foot take a third longer to repeat. The creator wants him "mad strong" at the end.
- Against a mounted target, levy spearmen and Serjeants multiply their normal chance of landing that blow by 1.30 (1.40 with Set for horse). Facing, kit and charge determine the normal chance first. The final chance is at most 95%.
- Ashford playtest ruling, 2026-12-02. With the opening three Champion perks, “he should kill maybe 15 of them before dying, less if they had plate armor.” A timely withdrawal should usually work. With all seven, he should beat 36 unarmoured levy spears and barely survive. Drilled Serjeants should be able to bring him down.
- **General** (the whole army, gentle): the existing Foot, Bows, Horse and March honours, each branch in its order.
- **Steward** (his home place; lords only): the existing Stores, Walls and Muster honours.

## Notes

- Use only mechanics battles already track: hit chance, front-facing damage, morale lost, charges, hit points, experience, the wounded, fate on falling. Every number in one table (`honourst.js`, or one place beside it) with its reach from `ridet.js`. Rivals follow the same rules.
- Saves may break until V1, but give existing captains and lords a sensible carry-over (keep the honours they have in the matching line).
- Update the honours sheet and the hovers so each shows its line and reach in plain words, and add `checks()` lines.

## Steps

1. This spec (doc commit).
2. The table and the rules: lines, 10 honours for captains spaced by level, points for lords, traits for lords and mages, carry-over.
3. The battle effects of the Captain and Champion lines.
4. The honours sheet and hovers.

**Cleared by the creator (2026-12-01): rival lords keep their honors.** Vassals, jarls and King Askar follow the lord rule (General and Steward points by standing, Askar 4 and 4), including the army-wide General honors that make the north hit harder: "keep their honors!"
