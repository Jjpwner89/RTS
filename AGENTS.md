# AGENTS.md: start here (for Codex or any new agent)

This file is the handover from the Claude sessions that built this game up to 2026-12-01. Read it first, then the files it points to.

## What this is
A medieval strategy game: Age of Empires in the villages, Total War in the battles, Crusader Kings at court, and Mount & Blade/Pendor for the climb from a small lord to a king. It is made of plain three.js static files with **no build step**. The creator plays it in a browser, and so do two of their siblings once it's published.
- `index.html` is the title page, with New campaign and Quests. `world.html` is the campaign map. `town.html` is a standalone village, `battle.html` is a standalone battle, and `sandbox.html?mode=magic` tests magic.
- Test worlds (they never touch a real save): `world.html?test=lord|count|duke|king|magic|wyrdstone|homeland|throne`, and quests with `world.html?quest=sorcerer|knights|north|vassals|heir`.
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

## Where things stand (2026-12-01)
V1, V2 ("Heroes": lords, families, succession, ties, captains) and V3 (magic: wyrdstone, the academy, three schools, spells, the north's homeland, the honours tree) are **all built**. What's left is finishing and releasing it.

Done this week, from the creator's playtest of the quests:
- Mage prices: 500 gold to train, 1,000 to raise a school step. The mage limit by rank is gone. A spell's first form now comes after 15 casts. The label reads "mages waiting". Fireball is about 25% wider. Granting a castle wins far more favour than a gift.
- The March out button now works on the first click. Its text had been rewritten every frame, so clicks were lost.
- Mages are trained on demand, schooled by choice, shown on the town and campaign maps, and march out with the host.
- Wyrdstone: a pit beside the outcrop (Gather tab) digs it slowly; it's carried to the store and shown in the resource bar.
- Screens: a place's card opens beside the Realm screen; the Realm, Holdings, People and Houses buttons stay in the bottom right of a campaign town; vassals have one "Grant land" action that lists the places.

**Check `git log` first.** These may or may not have landed when the Claude usage ran out:
- The quest host coming out of Cranholm, a castle the player holds (low priority).
- **Mustering by regiment:** a tick list per place to choose which regiments come, which can also see men in other holdings.
- **Combining regiments:** merge two of the same kind in one army or place, with gear and experience averaged by the number of men. Lowest priority.

Next, roughly in the creator's order:
1. Finish whatever of the three above didn't land.
2. **Heroes as their own units** that can join and leave regiments (`PARKED_FEATURES.md`). The creator wants this high.
3. The creator's campaign playthrough: compare their growth with the rival houses' growth and tune it.
4. Battle balance. Mage armies now win almost every fight; ask the creator. The battle estimate is too hopeful when ladders are involved.
5. Screens never looked at by hand: sieges, battle result, How to play, small windows, the storming panel.
6. The Academy screen: one "Train a mage" button and a list of mages with portrait and level, with schooling at each school's own building (`KNOWN_ISSUES.md`, low priority).
7. The creator says "V1 done", then publish (`tools/build-site.sh`, `tools/pages-workflow.yml`).

The Claude sessions come back after their usage resets on 2026-12-04. Keep `KNOWN_ISSUES.md` current, marking each item when you build it and saying how it was checked, so whoever picks up next knows where things stand.
