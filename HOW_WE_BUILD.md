# How we build

Adopted by the creator on 2026-11-20, after playing a build where features had been called done but didn't hold up: simulated cities without walls, forts that looked wrong, towns that didn't match their numbers, and units that slide instead of walk. Every session working on this game reads this file before starting and follows it.

**Read `HOW_WE_DECIDE.md` too** (2026-11-28): this file says how to build a thing so it holds up; that one says how to judge what to build and when it is good, in the creator's own words.

## 1. Done means done

Before you report anything as done:

- **Play it by hand in the browser.** Scripted runs are good for balance numbers, but they don't count as testing. Take screenshots of what you checked and send them with the report.
- **Check every place the feature shows up.** A place appears in the village, when stormed, when captured, in a look-round, on the world map, in a spy report, in saves and in auto-resolve. A unit appears in battle, in a village fight, on the map and on the Muster page. Rivals and vassals use the same rules. Check each one that applies, not just the one you built for.
- **No console errors** on `world.html`, `town.html` and `battle.html`.
- **Run the consistency checks** (section 4) and say that they pass.
- **Say plainly what isn't done or wasn't checked.** "Not checked in a siege" is useful; "done" when it wasn't checked is not.

**Your own port only** (Orchestrator, 2026-11-21). Many sessions serve their clones on nearby ports at once. Before serving, pick a port that `lsof -nP -iTCP:<port> -sTCP:LISTEN` shows free; after starting, check the listener serves your own clone. Never open another session's localhost: its page runs their code and writes to their test slot and settings (audio mute, `rts.campaign.test`). Never stop a server you didn't start. And never touch `rts.campaign.save`, the creator's real campaign.

## 2. One way of doing each thing

Build a feature once and share it with every view that needs it. When the storm, the capture, the look-round and the world map each made their own version of a place, they disagreed. Before adding a second code path for something that already exists, use or extend the first one.

## 3. No silent failures

If something can't be placed, played, loaded or found, the game says so in the console (`console.warn` with what and why) and, where a player would notice, on screen. Never quietly give up after N tries, cap a count without saying so, or fall back to nothing.

## 4. Consistency checks

`checks()` in the browser console (src/checks.js, built by the quality-check session) runs a set of invariant checks on whatever is loaded and prints what fails. Every session runs it before pushing, and adds a check whenever it fixes a bug that one could have caught. Starting set:

- World-map numbers for a place (people, buildings, walls, garrison) match its town when you open it.
- Every building in a place's tally is placed in its town.
- A place whose numbers say walled has walls in every view.
- No villager or soldier stuck in the same spot with a task for over a minute; nobody standing in water or inside a building.
- Every regiment's men, armour and kit add up; nothing negative in any store.
- Every sound, model and icon that the code names exists.
- A save and reload gives back the same numbers.

## 5. A quality-check session

One session never builds features. It plays each batch by hand against this file and [GENRE_BASICS.md](GENRE_BASICS.md) before the creator is told something is ready, and sends problems to the session that owns the file. The author doesn't mark their own work.

## 6. The genre basics

[GENRE_BASICS.md](GENRE_BASICS.md) lists what players of Stronghold, Age of Empires, Total War and Manor Lords expect without thinking about it: animation, feedback, readability, comfort. Check new work against it, and keep it current when something obvious turns up missing.

## 7. Finish before widening

A feature isn't finished until it has, where it applies:

- the rules
- its look and animation
- its sound
- its UI and help text
- rivals and vassals using it
- save and load
- the consistency checks

Fewer features at once, each one whole. A half-finished feature goes on the roadmap as unfinished, not under "Built so far".

## 8. Relaying to the creator

The question-thread session that talks to the creator pulls each reported change, opens it, looks, and runs `checks()` before telling the creator it's ready. A session's report is a claim until someone else has looked.

## 8. No help for the AI without the creator's yes

Rival houses, outlaws and the north play by the player's rules. The creator has allowed that small helps for the AI may come later ("cheaper bans and stuff", small, "not game breaking"), but **every one must be cleared by the creator first** (2026-11-28: "all AI buffs need to get cleared by me though"). No session adds one on its own judgment, however small or well meant: no free men, free gold, cheaper prices, hidden caps or anything sized to the player. If a build shows the AI falling short, report the numbers and what a help would do, and stop there. Cleared so far, and only these, both for the crown's trial of arms (2026-11-28, `src/world/trial.js`): (1) a house can always call its ban for that battle, whatever its purse, and tops up its host from its own garrisons; (2) a truce of honour for five minutes after it, in which nobody new attacks the house that fought, and the player gets the same. (3) **The north's king and mages have their upgrades** (2026-11-28: "north king and mages get upgrades thats fine"; `specs/V3_6_NORRHOLD_AND_THE_HOMELAND.md`, `specs/V3_7_UPGRADES.md` rule 4): King Askar's standing 5 and four Hall honours at the Winter Throne, the jarls' honours from their table levels, and the north's mages' levels and spells by `NORTH_SPELLS`. All fixed by the table, never sized to the player.

## 9. Build the batch, then check the batch, then revise

The creator, 2026-11-28: "you should build, then check, then revise, not build small feature, check small feature, build next small feature ad infinitum. like build the new menu then do all the checks on the new menu. we would be really slowing ourselves down if we aren't batching jobs appropriately."

- **Build the whole piece first** (a spec, a fix list, a screen). Commit and push after each step so a stop loses nothing; a commit needs no browser.
- **Then check it once, all together:** load the pages, run `checks()`, play what section 1 asks, take the screenshots. One pass over the whole batch.
- **Then revise** what the pass found, and re-check only what you changed.
- Do not open the browser, load a test world or run `checks()` between steps as a habit. Do it mid-batch only when you cannot go on without knowing (a step the rest stands on looks wrong, or you are debugging one thing).
- Section 1 still holds: nothing is reported done until that one pass has been made and you say plainly what it did not cover.

## 10. The gate, and text before pictures (2026-11-30)

- **Before every push: `python3 tools/headless/run.py gate`.** About a minute. It loads the rules with nothing drawn, fights three battles, runs a short campaign and loads every page, and fails on any error. Turn it on once in your clone with `git config core.hooksPath tools/hooks` and git runs it for you. The shared code was broken three times by pushes that had not been loaded; this stops that.
- **Ask the rules, not the screen.** "Who wins", "how long", "does it end", "what do the houses have at minute 20" are answered in seconds by `tools/headless` (battles and short campaigns) and `tools/housesim` (the houses' books), in text. Use them first and say the numbers in your report.
- **Screenshots are for looks.** Take one when the question is how a thing looks or where it sits on the screen, and mostly for the creator. Do not play through a browser to learn what a number is.
- **Feel is the creator's to judge.** Where the question is whether something is fun or reads well, give them a practice ground with read-outs or a picture, before the rules are written up at length.
