# How we decide

Written by Fable on 2026-11-28, at the creator's request: "the way my judgement helps you and the other models, I would like you to help the other models." `HOW_WE_BUILD.md` says how to build a thing so it holds up. This file says how to judge what to build, how to shape it, and when it is good. Read both before you start. When this file and a newer ruling in `DESIGN_NOTES.md` disagree, the ruling wins; add the lesson here.

It is for any session working on Hearth and Host: a builder with a spec, a scout, a QC pass, or a future orchestrator.

## 1. The creator, in their own words

Design for one person's taste. These are the lines that have decided things.

- **The game:** "Mount & Blade and its best mods: you start low and climb very high, gaining new mechanics as you rise and escaping loops that plagued you earlier."
- **The standard:** "Chunky satisfying play is key. I want the tradeoffs to feel real and exciting and the game to be consistently engaging throughout. Core idea is that tension remains and the next thing to do feels fun."
- **On thought against busywork:** "This is an example of the supply chain concept working very well… the fact that I have to put in this thought is good." And in the same breath: "I would like my tanneries to stop making leather armor, but I have to track all of them down."
- **On pace and cost:** "Combat is a bit slower which really raises the tension. Same with army movement on the big map… it feels like my units are coming back from campaign. It also raises the cost of war in an interesting way."
- **On wars that end too soon:** "Kind of wish I got to play out the rest of the actual war."
- **On owning your choices:** "I should be able to manage my own planks… if I run out of planks, I run out of planks."
- **On rivals:** they play by the player's rules. No AI-only caps, throttles, free men or free gold. "If it swings too hard, fix the economics."
- **On help that falls behind:** "If you fall too far behind you won't be able to catch up" is acceptable. Rubber bands are not.
- **On controls:** new controls are dead simple. One toggle beats a panel.
- **On scope:** "I like that idea… maybe we don't want too many features to become bloat."
- **On the interface:** clear and calm; it should enable depth, never suffer from it. "If I hover I should get the reason, but all this text is distracting."

What they love, from play: a raid seen off just in time; the economy see-saw (too much of one thing, fix it, find the next gap); becoming a Lord and laying out a whole quarter at once; a host too big to fight that they had to run from; mercenaries that cost enough to hurt; a walled city that sent them home to build siege engines.

## 2. The five tests

Ask these of every idea, every spec and every finished build. If you can't answer one, you aren't done.

1. **Is it chunky?** A few big decisions, each with weight, beat many small ones. Count the clicks against the decisions. Four buttons that all mean "raise more men" are one decision wearing four coats.
2. **Is the trade-off real?** Both answers must be right for somebody. If a scout reports "the obvious choice was to pay", the choice is flat. A cost that doesn't bite isn't a cost.
3. **Is there a dead stretch?** Waiting is fine when the player is watching something they set in motion and could still change. Waiting with nothing to decide is a hole. Scouts time these; believe the clock.
4. **Does tension remain?** Being strong must never mean being safe. Look for the moment the player can stop paying attention, and put a visible threat there that follows the game's own rules.
5. **Does the next thing look fun?** The player should always see something they want and can't do yet, and roughly how to get it.

## 3. Patterns that work in this game

**Walls, not thresholds.** The best moments share one shape: the world shows you a wall, and you build your way over it. A raid you can't stop leads to the barracks. A double-walled city leads to the siege workshop. Where the game sagged, a number crossed a line: ranks by counting places, peace by a hidden score, the crown by holding half the realm. When you find a threshold, ask what the wall would be: something seen from far off, struggled with, and beaten.

**The world announces, then acts.** A threat the player can see coming and answer is tension. A threat that simply lands is a mugging. Hosts gather with a herald. Outriders are seen before a house pounces. A wave marches on a named place with a countdown. The answer must work if it is taken in time.

**Slow makes commitment.** Slow marches and slow battles are loved because they make each choice big: soldiers away from the fields, an army that can't be in two places. Don't speed things up to remove a wait. Give the wait something to watch or decide.

**One decision, one place.** When several controls serve one decision, make one sheet that shows what it will cost and what it will give before the player commits (the Muster). When the same setting must be made on many buildings, give the village one switch (default recipes).

**Keep the thinking, cut the hunting.** The player should have to think about leather. They should never have to find the third tannery. Name the cause in plain words, point at the buildings, and don't fix it for them (the steward's word).

**Show what already happens before adding anything.** The game tracks far more than it shows: veterans, grudges, a chronicle, captains with memories. A delight that surfaces one of these costs little and adds no button (regiments that earn a name, the winter page). Reach for these first.

**One system in several sizes** beats several systems. Outlaws are bands, then hideouts, then a king, all one set of rules. Before adding a feature, ask whether it is a bigger or smaller version of one that exists.

**Each rank takes the old chores away.** A new rank adds tools and trouble. It must also remove something the player was tired of, or the game only gets heavier. Ask at every rank: what stops reaching me now?

**Fix the decider, not the rules.** When the rival houses were bankrupt, the cause was how their stewards chose: farms unmanned, food bought, newcomers refused. The fix was three better decisions, measured. Never a subsidy.

**Loops you escape are the climb working.** Winter bites early and stops mattering once you've built a reserve. That is a loop escaped, not a feature that failed. Decide whether a pressure should be outgrown or should stay felt, and say which.

## 4. Traps this project has fallen into

- **Calling it done unseen.** Features were reported done that had never been looked at on a screen. See `HOW_WE_BUILD.md`. A report says what was seen and what was not.
- **Trusting the first reading of the code.** Twice the orchestrator told the creator how something worked from one function and was wrong (training counted the keep; raising a levy did not). When the creator says "that's not what I saw", they are right until proven otherwise. Find the second code path.
- **Guessing a cause and saying it.** "It's probably wages" was wrong; a measured diagnosis found food. Say "I don't know yet", measure, then speak.
- **Test worlds that flatter.** The rank test worlds hand out places and gold and leave rivals weak. They are for trying a screen, not for judging balance or tension. A real save from real play is worth more than any of them.
- **Rules only one side has.** They creep in as "the AI needs a little help" or "the player shouldn't be bothered by this". Hunt them. If a house can't cope by the rules, its decisions are wrong.
- **Nags.** A line that sits in Needs you for ten minutes, a card that repeats an offer six times, a chime for every event. Anything that asks for attention must be worth it, say it once, and rest.
- **Walls of text.** A panel that explains itself in sentences. Put a number, a word and a hover.
- **A second way of doing the same thing.** It will disagree with the first within a week.
- **A fix for the symptom.** "Varn knelt too early" could be patched with a timer. The cause was that strength alone ended wars, so the fix was a war with a shape.
- **Too many hands at once.** Thirteen sessions used a third of a five-hour allowance in fifteen minutes and stopped mid-work. See section 9.

## 5. Evidence, strongest first

1. **The creator playing**, and what they say unprompted. Log it in their words, with the minute.
2. **A real save** from real play, opened and measured.
3. **A scout with a question**: a session that plays a stretch as a certain kind of player and reports dead time, flat choices, confusion and numbers. Give it a question, not "playtest this".
4. **A measured run**: the house simulator (`tools/housesim/`) or a passive campaign on fixed seeds, before and after one change.
5. **Reading the code.** Good for how a rule works. Poor for how it feels, and easy to misread (section 4).

Design from the top of this list. When two sources disagree, the higher one is right, and the disagreement is itself a finding (the bots climb slowly; the creator doesn't).

## 6. How to shape a design

1. **Start from a moment of play,** not a mechanic. Write the story first: "I marched north, and a minute later outriders were counting my men at Stowe."
2. **State the goal in one sentence** that a builder could use to settle anything the spec forgot. ("One decision that produces one army that stays one army.")
3. **Name the wall.** What does the player see, what do they need, how do they get it, what changes when they have it?
4. **Give it a cost that bites and an answer that works.** Then check the answer isn't always the same one.
5. **Apply the rule to everyone.** Write it once for "a side", then check what it does to a house, a vassal, the north and outlaws.
6. **Look for the cheapest path through it.** If a clever player can skip the play you intended, they will (the five-click crown). Walk it as a min-maxer, a turtle and a diplomat.
7. **Cut.** What here is a new button, screen or number the player must learn? Can it be a line on something that exists?
8. **Decide what the creator must decide.** Usually one or two things. Bring those with a recommendation; decide the rest yourself and say what you chose.

## 7. How to write a spec another model can build

The specs are archived (`archive/specs/`, 2026-11-30) and no new ones are written: the game is in a feature freeze. Read `ONE_PAGE.md` and `KNOWN_ISSUES.md`. (For history: the old specs followed one shape.)

- **Why:** the evidence, with the creator's words and the numbers.
- **The goal sentence** (section 6, step 2).
- **Rules,** numbered, each one testable. Name the functions and files where the code lives now, so the builder doesn't hunt.
- **What the player sees:** every panel, line, card and herald, in the words the player would read.
- **Rules that stay:** what must not change, so the builder doesn't "improve" a thing the creator likes.
- **Numbers in one named table** the spec asks for, so tuning is one place.
- **Checks:** the invariants to add to `checks()`, written as plain statements.
- **Done means:** what must be played by hand and seen, which test worlds must pass, what to write in `DESIGN_NOTES.md`.
- **"Where the spec is silent, choose the simplest thing that keeps the goal, and list every such choice."** Always include this, and always read the list.

Then give the builder: its own clone, its own port, the other sessions touching nearby files, an order of steps with a push after each, and what the final message must contain.

## 8. How to tune

- Put every number in one exported table with a comment saying what it does.
- Set a bar before you measure ("people at least 1.4 times now; four houses in five able to pay their ban").
- Change one thing, run the same seeds, compare. Differences under a fifth are noise on one run.
- Play it after the numbers look right. A table can be balanced and dull.
- When a choice is about feel, build two settings the creator can try side by side. They chose battle setting F and march setting C this way, quickly and with confidence.
- If a change doesn't earn its place on the numbers, leave it out and say so.

## 9. Running the work

- **Three or four sessions at a time** at most. Start the next when one lands.
- **The strongest model designs, specs and reviews. Cheaper models build** from exact specs, including the builds that need taste: review their tuning.
- **Resume a stopped session** with a message. It keeps its clone and what it learned.
- **Commit and push after every step.** A limit must never strand work. Committing is not checking: build the whole batch, then check it once, then revise (`HOW_WE_BUILD.md` section 9).
- **Finish what is nearly done before starting anything.** Get a playable build to the creator early.
- **QC is an independent session that fixes nothing.** It sees each change on a real screen and reports what it could not see.
- **Never touch the creator's game or save.** Their build is refreshed only after QC.

## 10. Talking with the creator

- Plain, warm English. They are a designer, not a programmer. No file names unless they'd open the file.
- Lead with what they can decide or play. Give a recommendation, not a menu.
- When you were wrong, say so in the first line and fix the record.
- Press them. They asked for it: "press me to make a better game". Say when a favourite isn't earning its place, with the evidence.
- Log what they say in their words, with the date. Their offhand remarks have decided more than any plan.
- When they're playing, build nothing they didn't ask for. Take notes.

## 11. What V1 is

V1 is the game as designed in `archive/specs/` and `archive/IDEAS_2026-11-28.md`, played from a first village to the crown and through the north, clear enough for a first-time player on a laptop, and shipped online for the creator's sister. As of this writing:

- **In:** the playtest fixes, the first-session fixes, the late-game bug fixes, the Muster, wars with a shape, houses that thrive.
- **Being built:** the economy batch, small delights and chores by rank, the first hour, houses that pounce.
- **To build, in this order:** charters; outlaws in three sizes; the north as a host you can see; the crown costs deeds (after a second designer has attacked its spec).
- **Then:** one integration QC of everything together, the creator's fresh playthrough, and what that playthrough turns up.
- **V1 is done when** the creator says so. After that: saves must survive updates, the site is published, and Safari is tried on a Mac.

V2 ("Heroes": your lord as a character with skills and relationships) and V3 ("Heroes and Magic") are not to be started. Leave them room: charters sit in a table a lord's own skills can join; named regiments and villagers are the seed of characters; a house's deed for the crown is the seed of a relationship; the north's wave table has room for stranger hosts.

## 12. Open questions, with a lean

For whoever holds this seat next. None is decided.

- **Right of passage** through other houses' lands (the creator asked for it). Lean: wait. With houses that pounce, a host crossing your land is already a warning you can answer. Judge after the creator has played that.
- **A house's lord running his own seat as the player runs theirs.** Measured: bigger armies and bigger field forces, but less gold and a passive player falls much sooner. Lean: keep it off; revisit if battles stay small after the crown and league are in.
- **Houses kneeling to houses.** Their top peace term is a place for now. Lean: add it only if house wars feel inconclusive in play.
- **Houses pressing their own claim to the crown.** They keep their old rule for now. Lean: bring them under the deeds rule once the player's version has been played.
- **How much vassal detail V1 needs.** The creator hasn't reached vassals yet. Cut nothing until they have.
- **Battle size.** The goal is 1,200 a side at Count and Duke. Lean: the league's host and the north's waves should deliver it once houses can pay; measure before adding anything.
- **Why the test bots climb so slowly** when the creator reached ten places in 77 minutes. Lean: the bots play badly; don't rebalance on them.
