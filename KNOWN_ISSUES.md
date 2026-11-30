# Known issues and open work

One list, ranked. It replaces the builders' and testers' reports (archived 2026-11-30). Add a line when you find something; delete a line when it is fixed. **Feature freeze (creator, 2026-11-30): nothing new is built; the work is finishing what exists.** See `ONE_PAGE.md`.

## Not started, and the main work left

1. **The interface.** Flat, not clean, unclear where to look. Target: Crusader Kings 3 for the campaign screen, Total War (Rome, Shogun 2) for battles. Mock up each screen for the creator before building it.
2. **Ceremony.** A new capability the first time (first armed men, leather, veterans, men-at-arms, knights, a mage), a place lost, a place retaken, a rank gained: each passes in a line of text. Each needs to be seen, heard and marked.
3. **The houses keeping pace.** The core loop stalls if threats do not grow. Not measured. Lay the houses' strength, minute by minute, against the creator's own run log after their next playthrough, then set a curve to hit and check each build against it with `tools/headless` and `tools/housesim`.
4. **A goal for the first weapons.** The early goals should tell the player to arm ten spearmen before the second outlaw band (creator, 2026-11-30).

## Built today, not yet played by a person

5. The opening with nobody under arms (25 villagers, first band 6 or 7, second of about 13 at 16 to 18 minutes). The economy with 25 hands instead of 32 is not measured: the creator's next run log will show it.
6. The household guard: raised only at the seat, armed from the racks in the armour picked, refits like a levy. The keep's new buttons have not been clicked on screen.
7. Hired companies march from where they wait. One lost 12 of 37 men on a 12-minute road; cause not looked into. No check covers the march.

## Odd results, cause unknown

8. **A left/right quirk in battles.** With like facing like, the army whose archers stand on its own left wing wins 17 or 18 of 20 against the same army with them on the right (`tools/headless`).
9. Auto-resolve of a storm with ladders alone still reads optimistic (76% on the card, 0 of 3 fought).
10. Whether walled places change hands more often between houses since the storm sum was made one rule: not measured.

## Magic

11. Wall of flame kills 43 of 60 fresh spearmen who cross it; probably too much (`FLAME.sear`).
12. A Fireball takes 20 of a frost giant's 340; the spell Storm kills one in a single cast.
13. Left alone, mages cast Earthquake in about one long fight in three; a wizard who knows Firebolt never casts Fireball on his own.
14. A Boulder now wrecks a siege engine in one hit; the effect on sieges is not checked.
15. Five sorcerers rout 230 men in 12 seconds for one man lost. The creator is to judge with the strength dial.
16. Fourteen spells and six keys. A spell clicked out of reach walks the mage toward the enemy's bows before he stops.
17. Per-spell strengths in the practice ground are forgotten on reload.

## Small

18. The Magic test world's Academy reads "8 of 5" mages and trains nobody.
19. "held by the norrhold host" in lower case on the attack card.
20. The run log does not count men mid-fight (a fix was written and never pushed).
21. The stand-alone practice village (`town.html`) still starts with a retinue; campaigns do not.
22. Common-born people (captains, mages, sellswords) show initials, not pictures; lords and their families have portraits.

## Waiting on the creator

23. Confirm two earlier rulings: what a vassal holds of your house passes to the heir; every lock that holds a house off war has an open way out.
24. The Conclave: round lodge or hall. Whether shamans lose Dread. Whether a friendly mage's own cast may burn your men (recommended: no).
25. The name of the game (the creator does not like the working name).
