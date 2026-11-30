# Spec: small delights (regiments that earn a name, the homecoming, the winter page) and old chores that fall away

Fable, 2026-11-28. Approved by the creator, with their warning: "maybe we don't want too many features to become bloat." The rule for everything here: **show what already happens; add no new button.**

## 1. Regiments that earn a name

- A regiment of yours that survives its third battle earns a name from where it was raised and what it is: "the Rookdale Spears", "the Ashford Bows", "the Thornholm Horse" (one small table of nouns per kind; never two regiments with one name).
- The name replaces "Levy spearmen" on its card, in the log, on the battle report and in the chronicle ("The Rookdale Spears earned their name at Stowe"). A small mark beside its banner.
- The name stays with the men: through armies, garrisons, the Muster's hosts and saves, carried like the other marks (`marks()` / `carry()` in economy.js). If the regiment is stood down, its village remembers the name for that kind; the next levy of that kind raised there takes it up again while at least half its veterans are among them. The armed ban's roster keeps a name the same way.
- Houses' regiments earn names by the same rule, so a rival's named veterans can be recognised across battles.

## 2. The homecoming

- When an army or host of yours that has won a field battle or taken a place since it marched out comes home into one of your villages, the village turns out: for about 15 seconds the villagers who aren't fighting fires or carrying food walk to the road and line it, the bells ring once (the existing `bells` sound, within the chime limits), and the village has a short lift in mood ("the men are home", +6 for five minutes).
- Once per army per march; never for a beaten army; nothing to click. A line in the log.
- It must cost the economy nothing worth noticing (they go back to work at once) and must never block a fight, a fire or a harvest.

## 3. The winter page

- As each winter begins, the chronicle writes the year as one page and offers it as a card (the herald's size, in the chronicle's book style): places won and lost, battles and their captains, people and gold then and now, the dead, any regiment named, and one line of the steward's on the stores ("Food for 9 of winter's 5 minutes").
- One button, Close; it stops time while open like any herald; a tick box on the card, "Don't show the year each winter", for those who'd rather not (the page is still in the chronicle).
- Written from what the chronicle and the world already keep. No new records beyond a yearly snapshot of people and gold.

## 4. Each rank takes the old chores away

The late-game scout: at Duke, Needs you was still "N without work" and "quarry worked out" for governed villages, and event cards about a mine fall or a 60-gold request came every few minutes "at the same size as when you were a reeve", each with an obvious answer.

- **From Count, your steward answers small village matters** away from your seat: an event whose dearest choice costs little against your purse and whose choices change nothing beyond the village is answered by the sensible choice (the one the council's steward line would advise), paid from the purse, and written in the log and chronicle ("Your steward had the miners at Oakley dug out: 40 wood"). Events at your seat, anything with a house, a vassal, a captain or a choice of war, and anything dear, still come to you. One switch at the keep and in the menu's Controls: "Ask me about village matters".
- **Needs you is ranked by rank.** From Count, lines about idle hands, worked-out quarries and idle lodges in villages a governor runs are not shown (the governor's job); from Duke, the list keeps to hosts, sieges, raids, risings, vassals about to turn, the treasury and hunger. The village's own panel still says everything.
- One table says which events and which lines are small at which rank, so it can be tuned.

## Checks (a "Delight and chores" group)

1. A regiment gets its name after its third battle and keeps it through an army, a garrison, a save and a stand-down and re-raise with half its veterans; no two share a name.
2. A homecoming happens once for a victorious army and never for a beaten one; nobody fighting a fire or a foe joins it.
3. The winter page's numbers match the chronicle and the world; the tick box stops the card and not the page.
4. A small event at an outlying village of a Count is answered by the steward and logged; the same event at the seat, or with the switch on, comes to the player; a dear one always comes.
5. A Duke's Needs you never shows an idle-hands line for a governed village.

## Done means

Seen on a real screen: a regiment earning its name and carrying it home and back out; a homecoming with the road lined (a short screen recording or three stills); a winter page; the steward answering a mine fall at Count while the same event at the seat asks. Screenshots of each. `checks()` 0 fails on lord, count, duke and king. DESIGN_NOTES updated for each. Say plainly what was not seen.
