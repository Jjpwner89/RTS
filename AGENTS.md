# AGENTS.md: start here (for Codex or any new agent)

This file is the handover from the Claude sessions that built this game up to 2026-12-01. Read it first, then the files it points to.

## What this is
A medieval strategy game: Age of Empires in the villages, Total War in the battles, Crusader Kings at court, and Mount & Blade/Pendor for the climb from a small lord to a king. It is made of plain three.js static files with **no build step**. The creator plays it in a browser, and so do two of their siblings once it's published.
- `index.html` is the title page, with New campaign and Quests. `world.html` is the campaign map. `town.html` is a standalone village, `battle.html` is a standalone battle, and `sandbox.html?mode=magic` tests magic.
- Test worlds (they never touch a real save): `world.html?test=lord|count|duke|king|magic|wyrdstone|homeland|throne`, and quests with `world.html?quest=heroes|sorcerer|knights|north|vassals|heir`.
- To run it, serve the folder (for example `python3 -m http.server <free port>`) and open it.

## Read, in this order
1. `ONE_PAGE.md`: the game on one page.
2. `HOW_WE_BUILD.md`: how to build so things hold up. This is binding.
3. `HOW_WE_DECIDE.md`: how the creator judges what is good, in their words.
4. `KNOWN_ISSUES.md`: what is open now, newest playtest notes at the bottom.
5. `PARKED_FEATURES.md`: ideas set aside. **Never build one without the creator saying go.**
6. `DESIGN_NOTES.md` (long, so search it) and `V2_V3_DESIGN.md`: the rulings behind every system.

## Checking your work
- `python3 tools/headless/run.py gate` is the quick gate, about a minute; add `--full` for the whole thing, about 4 minutes. `run.py battle` and `run.py campaign --seed 7 --minutes N` run simulations.
- `checks()` in the browser console (`src/checks.js`) runs invariant checks on whatever is loaded. **Add a check for every rule you change or bug you fix.**
- Turn on the push hook once per clone with `git config core.hooksPath tools/hooks`. Pushes that touch code run the gate, and pushes of documents alone skip it.
- No console errors on `world.html`, `town.html` and `battle.html`.

## How to work
- Push small commits straight to `main` on `https://github.com/Jjpwner89/RTS`, and write plain-English commit messages that say what changed and why.
- **Saves:** never touch the creator's campaign save (`rts.campaign.save` in the browser where they play). Use `?test=` and `?quest=` worlds. Save formats may change freely until V1 is declared done.
- **The repo is public.** Never put keys, passwords, emails or personal details in it.
- **Talk to the creator in plain, warm English.** No jargon. Keep it short. Tell them what isn't done or wasn't checked. When a choice is theirs, ask it as a short multiple-choice question.

## The creator's standing rules (do not break these)
- **Feature freeze.** Build only what the creator has agreed. New ideas go in `PARKED_FEATURES.md` with their words.
- **No invented caps, cooldowns or timers.** If something happens too often, fix the rule that causes it. Ask before adding any limit.
- **Rivals play by the player's rules.** Any help for the AI must be cleared with the creator first.
- **Simple controls, real tension.** New controls are dead simple (one toggle, not a panel). The economy's balancing act is meant to be tense, so don't loosen it.
- **No active abilities except mages' spells.** The creator doesn't find buttons-to-press fun. Lords, captains and honours give passive help.
- **Prefer making things stronger** over making them weaker when balancing.
- **One code path per feature, no silent failures** (`HOW_WE_BUILD.md`).
- **Never argue a design choice from the game's name.** "Hearth and Host" is a working name the creator dislikes.
- **The opening is scripted:** two outlaw bands, the second around 15 to 20 minutes in. After that the country is a sandbox, with raids driven by nearby bandit camps and no caps.
- **Publishing to GitHub Pages waits for the creator to say "V1 done."**
- **Art:** 2D art briefs live in `assets/art/BRIEFS.md`, and 3D comes from CC0 packs or our own code. Never buy anything and never sign in anywhere.

## Working with the creator
- **How they work:** they play the game, then send long, spoken-style notes full of problems and ideas. Sort the notes into a short list (broken, numbers, screens, new ideas), say back what you understood, then build in the order they choose. Write their words into `KNOWN_ISSUES.md` first, so nothing is lost.
- **Questions:** when a choice is truly theirs, ask it as a short multiple-choice question with your recommendation first. Don't park questions on a list; ask the moment they're there. Record each ruling in `V2_V3_DESIGN.md` or `DESIGN_NOTES.md` with their words and the date.
- **Approved means start:** once they approve something, build it straight away. Ideas that are new and beyond what they asked for go in `PARKED_FEATURES.md`.
- **Reports:** keep them short and plain. Say what changed, what was checked and how, and what nobody has looked at on screen. Don't call something done that wasn't played by hand; say "checked by tests only".
- **Folders on the creator's computer (2026-12-12):** everything for this game lives in `~/Documents/Claude/Games/Hearth/`, and its `README.md` maps it. Work in `Hearth/game` (this repo, on `main`). `Hearth/play/site` is what they play. `Hearth/labs` holds the economy labs. `Hearth/archive` holds the old Nov 20 checkout, Codex's old branch folders and old studies. Don't make new folders for this game outside `Hearth/`.
- **Their build:** they play the served copy at `http://localhost:8792`, served from `~/.rts-serve/site` (`Hearth/play` is a link to `~/.rts-serve`; keep the real files there, because macOS blocks the app's server from reading Documents). To give them a new build: `git archive HEAD | tar -x -C ~/.rts-serve/site && git rev-parse --short HEAD > ~/.rts-serve/site/.served-commit`. Never open that page yourself, since it holds their real save. Test on your own port.
- **They play on a laptop** with a mouse or trackpad; phones are out of scope for V1.

## Where things stand (2026-12-01, end of the Claude week)
V1, V2 ("Heroes") and V3 (magic) are **all built**. What's left is checking by hand, balance, and release. Everything below is pushed to `main` and served, and the full gate passes (687 checks). **None of it has been played by hand yet.**

**Built this week** (from the creator's playtest of the quests):
- **Mages:**
  - 500 gold to train, 1,000 to school.
  - No limit by rank; cost holds numbers down.
  - First spell form after 15 casts; the label reads "mages waiting".
  - Training is a button (nothing automatic).
  - Mages stand in the town and march out with the host.
- **The Academy:** one "Train a mage" button and a list of every mage (portrait, school, level). Schooling happens only at the Cathedral, Observatory and Conclave.
- **Fireball** is 25% wider. A mage left to cast on their own now hits about 8 of their own men a fight.
- **Wyrdstone:** a pit beside the outcrop (Gather tab) digs one stone about every 3 minutes, carried to the store like iron, with its own icon.
- **March out** works on the first click.
- **Mustering:** a tick list per place (everything ticked; no 20-man guard held back), and it can see men in every holding. Like regiments can be combined.
- **Screens:**
  - A place's card opens beside the Realm screen.
  - The Realm, Holdings, People and Houses buttons stay in the bottom right of a campaign town.
  - Vassals have one "Grant land" action.
  - Granting a castle wins far more favor than a gift.
- **Quests:** a quest's host no longer starts from a place the player holds.
- **Heroes on their own:** lords, captains, vassals and kin are each a mounted unit of one in battle (alone, no bodyguard, no active abilities), on the same base as mages. Join and Alone orders seat a hero in a regiment or step him out.
- **Hero lines** (spec in `V2_V3_DESIGN.md`, "Hero lines, 2026-12-01"):
  - **Captains** earn up to 10 honors (levels 2 to 8, then 10, 12 and 14) from three lines: Captain (his regiment), Champion (himself, ending in "Mountain of a man", +50% hit points and damage) and General (the whole army).
  - **Lords** get a General point per level of command and a Steward point per level of stewardship. Vassals, jarls and King Askar follow the lord rule; the creator cleared their army honors ("keep their honors!").
  - **Traits:** lords and mages can earn the five traits too.
  - **Reach:** every help has one reach (himself, his regiment, nearby, the whole army), and the wider it reaches, the gentler it is.

The first Codex follow-up corrected Champion damage and health in melee and in formal duels when a captain joins or leaves a regiment. The individual-hit checks and eight complete test duels are recorded in `KNOWN_ISSUES.md`. The whole-battle checks listed below are still open.

The implementation details are in `git log` and in comments in `src/world/ridet.js`, `src/world/honourst.js`, `src/world/honours.js` and `src/battle.js`.

**Next, in the creator's order:**
1. **The creator plays it all by hand.** Fix what they find first.
2. **Check on screen what nobody has looked at:**
   - the honors sheet and hovers
   - a lord spending points
   - Join and Alone in a campaign battle and a village fight
   - the muster tick list and combining
   - the Academy
   - the wyrdstone pit
   - narrow windows
   - sieges, the battle result screen, How to play, and the storming panel
3. **Measure** a full Captain-line and Champion-line hero in whole fights (Hard to kill, Drilled, Close ranks and Follow me are only checked for reaching the right regiment). Then do battle balance: mage armies win almost every fight, and the estimate is too hopeful when ladders are involved. **Ask the creator** before changing strengths.
4. **The creator's campaign playthrough:** compare their growth with the rival houses' and tune it (`tools/housesim`, `tools/runlog`).
5. **Small items** in `KNOWN_ISSUES.md` (magic details, the left/right battle quirk, and others). The creator is checking the magic details by playing the sorcerer quest.
6. **The creator says "V1 done"**, then publish (`tools/build-site.sh`, `tools/pages-workflow.yml`).

**Open questions for the creator:** none right now. Parked ideas wait in `PARKED_FEATURES.md` (carrying the lodestone back to the capital, choosing the household guard's weapons, calling up more regiments while mustering). Don't build them without their go.

Keep this section and `KNOWN_ISSUES.md` current as you work. Mark each item when you build it, and say how it was checked.
