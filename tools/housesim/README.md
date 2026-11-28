# housesim: what the rival houses do, in numbers

Runs a campaign headless with the player doing nothing and keeps the houses' books: gold by what it went on,
people by what moved them (drafted, stood down, newcomers, starved), soldiers, stance and wars, once a game
minute. It reads the game from outside: nothing in `src/` logs for it. Use it for any balance work on the
houses (stewards, wars, the crown, the north).

    python3 tools/housesim/run.py --seed 377328 7 21 --minutes 80
    python3 tools/housesim/run.py --save ~/campaign-from-the-menu.json --minutes 20

- Needs Python 3 and Google Chrome (`$CHROME` if it is not in /Applications). Nothing to install.
- It starts its own server and its own muted Chrome on ports the system picks, with throwaway profiles, so it
  never touches another session's page or a real save. A save file is only read.
- `--jobs 6` runs six campaigns at once (80 minutes of one takes a few minutes of real time).
- `--root <checkout>` runs another build with this same harness, to compare.
- `--options '{"lordSeat": true}'` sets world options; `--tag` names the runs so they do not overwrite.
- Runs are written to `--out` (default `housesim-out/`, not to be committed) as JSON.

    python3 tools/housesim/report.py housesim-out/*.json
    python3 tools/housesim/report.py --houses housesim-out/seed377328.json
    python3 tools/housesim/report.py --paths housesim-out/*.json     # which code drafted and stood down

## The summary's columns

All are the five rival houses together. People, soldiers, gold and "can pay ban" are averages over minutes 60
to 80 (a shorter run: its last ten minutes). The rest are over the whole run.

- **can pay ban**: houses of two places or more holding at least the price of one call of their whole ban.
- **house leagues**: leagues of houses against a house announced.
- **biggest field force**: the most men any one house had in its armies at a minute mark.
- **food bought**: gold paid for food at markets.
- **drafted / stood down / newcomers**: people moved. A man drafted, sent home and drafted again counts each time.
- **player fell**: the minute the passive player was conquered, if they were; the world is run on after it.

## Reading it honestly

- A run is repeatable: the same build and seed give the same numbers. Change one rule and the whole campaign
  diverges, so compare several seeds and treat a difference under about 20% as noise.
- The player is passive: no raids, sieges or conquests of yours press the houses, as a real game would.
- Gold is told apart by the name of the function that moved it (`GOLD` in sim.js), and people likewise
  (`arm`, `standDown`, `runEconomy`). Rename one of those and update sim.js: unknown names show up under
  their own function's name in the run's `ledger`.
