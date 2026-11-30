# Building the interface from the mock-ups

The spec is `screens.html` in this folder: serve the repo and open `tools/mockups/screens.html?screen=<key>` ("Show the 27 approved" lists every key). What the creator said about each screen is in `KNOWN_ISSUES.md`, section D.

## Part one, built 2026-11-30 (a92b1a8, e2430ca): shared parts, campaign screen, village screen

- Shared parts: `src/ui/kit.css` (the look) and `src/ui/kit.js` (`num`, `tab`, `also`, `change`, `put`, `edges`, `why`, `ico`). `.panel` is a framed, opened thing; `.hud` is standing text with no frame; add class `kit` to a container and its buttons are painted; `button.btn.sm` for small ones. Load after `style.css` and `skin.css` (the typefaces come from `skin.css`).
- Campaign standing parts: `src/ui/campaignhud.js`. The four doors call `realm.show('realm' | 'villages' | 'people' | 'houses')`; the sheet itself (`src/realmscreen.js`) still has the old look.
- What needs you: `src/world/alerts.js` gives every line a `cat` (war, court, realm), a `short` and a `when`. A new alert must call `say(...)` right after `add(...)` or `checks()` fails.
- The old `#stock`, `#build`, `#info`, `#wpanel`, `#goals`, `#alerts` styles are gone from `style.css` and `skin.css`.
- The push gate runs `checks()` only on the world map. Village checks run only when `checks()` is called from inside a village in a browser (629 pass there).

## Seen by the orchestrator on the built screens, still to put right

- News still pops up as cards at the bottom centre of the campaign screen. The mock-up keeps the middle clear: news belongs in the Log, and only what needs the player gets a line top left.
- Red "NEW" badges sit on the lord's portrait and the doors. Say it more quietly (the creator dislikes loud round marks).
- Place names on the map show through behind the tabs top left.
- The village's first card ("Your village") is the old wall of text; the approved How to play is four short tabs.
- Not looked at on screen by anyone: a storm's panel, the captain's "Take command" line, small windows.

## Who is building what

Sessions build different files at the same time. Stay in your own files; if you must add to `src/ui/kit.css`, add at the end, and always `pull --rebase` before pushing.
