# Spec: outlaws in three sizes (bands, hideouts, the outlaw king)

Fable, 2026-11-28. Approved by the creator, who asked: "should we add bandit hideouts like in Bannerlord?" Source: IDEAS 2.5; the creator's save, in which the houses had taken all three outlaw camps and no outlaw was left by minute 77 ("those kind of died off later").

## Why

The early raids are among the creator's favourite moments, and then outlaws vanish. One system, in three sizes, keeps a threat alive that doesn't depend on any house's mood, gives small forces and cavalry a job all game, makes watchtowers, patrols and escorts matter, and grows into the midgame's great host only if the realm neglects its roads.

## Rules

1. **Bands** stay as they are (the opening waves, deserters from unpaid companies).
2. **Hideouts spring up in country nobody watches.**
   - From about minute 20, every few minutes, a hideout may appear at a wild spot (woods or hills, off the roads) that no place with a real garrison and no watchtower can see, more likely near roads that carry wagons and caravans. At most a few stand at once (by realm size, in one exported table `OUTLAWS_T`).
   - It is a small camp of 15 to 25 men, hidden by the fog of war until something of yours sees it. Routed soldiers with nowhere to go and deserters join the nearest one.
   - It lives by plunder: it sends bands against wagons, caravans and supply runs on nearby roads, and against the weakest village in reach, of any owner. What it takes feeds and grows it (men come with plunder, up to about 80). It eats; a hideout that takes nothing shrinks and breaks up.
   - **Clearing one** is a job for a small force: march on it and storm it as a camp is stormed. A cleared hideout is razed, not held: it vanishes, its plunder goes to the victor, nearby villages cheer (a short lift in mood), and the roads near it are safe for a while.
   - The houses clear hideouts near their own lands by the same weighing they use for an outlaw camp. The existing outlaw camps on the map stay as they are.
3. **The outlaw king.**
   - If three hideouts stand at once for long enough, or outlaws in hideouts pass a number set in the table, they gather under one named king (a captain's record, a name, a banner): the hideouts' men march to the largest, announced by a herald to everyone who can hear of it.
   - His host is as big as the hideouts that made it (never sized to the player), and grows only by what it plunders. It follows the game's rules: it eats, it is slowed by winter, it can be starved and caught.
   - It roams: every few minutes it marches on the richest weak place in reach, of any owner, plunders it (it does not hold places) and goes back to its lair. Before it strikes a place it **demands tribute** of its lord: pay and be spared for a time, or refuse.
   - It is too strong for a Lord when it appears and beatable later. It can be shadowed, paid, avoided, baited onto a rival (it goes for the weakest), or beaten.
   - **Beaten:** its hoard (everything it plundered) goes to the victor, every house thinks better of whoever did it, the chronicle and the land remember (a cairn and an epithet, as battles leave now), and no king rises again for a long while.
4. **What holds outlaws down:** garrisons and watchtowers (no hideout in their sight), armies passing by, escorts on wagons (the existing escort), clearing hideouts early. The charter "Warden of the roads" (specs/CHARTERS.md) reads the same spawn rule.
5. **Same for everyone:** outlaws rob and raid the houses by the same rules as the player; a house may pay the king or fight him.

## What the player sees

- A found hideout is a marker on the map with its rough strength ("an outlaw hideout, about 30 men"), a Needs you line when one preys on your roads ("Outlaws from the Brackwood are taking your wagons"), and the scout report's usual words.
- The king: a herald at his rising, a large banner on the map, his demand as an offer card, and a goal-style line while he lives ("The outlaw king Wat Tanner, about 380 men, holds the Brackwood").

## Checks (an "Outlaws" group)

1. No hideout appears within sight of a garrisoned place or a watchtower; none before its first minute; never more than the table allows.
2. A hideout that plunders grows and one that doesn't shrinks and breaks up; a cleared one is gone and pays out its plunder.
3. The king rises only by the table's rule, is exactly as big as the men who gathered, and his size does not change with the player's strength.
4. The king plunders and leaves (owns no place); tribute paid spares the place for the stated time.
5. A house is robbed, raided and offered the same demand as the player.

## Done means

Played on a real screen: a hideout found and cleared with a small force; one left alone until it preys on wagons; three left alone until a king rises (set the clock forward as needed and say so), his demand answered both ways, his host shadowed, and beaten with a mustered host. Screenshots of a hideout marker, the king's herald and his host on the map. `checks()` 0 fails on lord, count, duke and king. DESIGN_NOTES "Outlaws in three sizes" with the table. Say plainly what was not seen.
