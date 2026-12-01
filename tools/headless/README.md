# headless: the rules run with nothing drawn, and the gate

The game's battles and campaign are plain rules with no drawing in them. This runs them as they are, fast, and
answers in text. Use it before a browser, and instead of screenshots, whenever the question is "what happens",
"who wins", "does it still work". Keep screenshots for how a thing looks.

    python3 tools/headless/run.py gate

**Run the gate before every push.** About a minute. It fails (exit code 1) if the rules do not load, a battle does
not end, the same seed gives two different fights, a short campaign sticks or produces broken numbers, or any page
throws an error while loading. `gate --full` also runs the in-game `checks()` on the Lord test world.

To have git run it for you on every push, once in each clone:

    git config core.hooksPath tools/hooks

## Battles

    python3 tools/headless/run.py battle "spear:80 sword:72 wizard:2" "spear:80 knight:24" --seeds 1-20

Blue, then red: unit and how many, in the order they stand from that side's own left. Both sides are led by the
game's own captains (`ai.js unwatched`), on flat ground, 140 m apart. Mages go behind their line (`mage`, `cleric`,
`wizard`, `sorcerer`), giants at its end. Twenty fights take about ten seconds.

- `--each` prints a line for every seed; `--json` gives everything, regiment by regiment.
- `--limit 600` is how many seconds of battle before a fight is called undecided.
- The same army on both sides should win about half the time each. If it does not, that is a finding.

## Campaigns

    python3 tools/headless/run.py campaign --seed 7 --minutes 20

A campaign with the player doing nothing: twenty game minutes take about five seconds. For the rival houses'
books over a long run (gold by what it went on, people by what moved them), use `tools/housesim`.

## Feature quests

    python3 tools/headless/run.py quest sorcerer knights north [--careless]

A script plays each quest (`src/world/quests.js`) through the game's own rules and says when each goal ticked. It
never dawdles, so a person takes longer. The northern quest's great storms take several minutes of real time.
`--careless` rides the knights out alone, or marches the king's host straight at the Winter Throne.

## How it works

`run.py` starts its own server and its own muted headless Chrome on ports the system picks, with a throwaway
profile, opens `sim.html` (which loads only the rules, no view), and calls into `sim.js`. Nothing in `src/` knows
it is being run this way, so it is the same code the player's game runs. It never touches another session's page
or a real save. Needs Python 3 and Google Chrome (`$CHROME` if it is not in /Applications).

## What it does not have yet

A scripted player for a whole campaign (the quests have theirs, quests.js), battles on real ground or at walls,
and saved fights to compare against after a change. Add them here when a question needs them.
