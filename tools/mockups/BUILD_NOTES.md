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

## Part two, built 2026-11-30: the battle screens and the front door

- Battle screen: `src/hud.js` with `src/ui/battle.css` (linked by the module). It serves `battle.html`, field fights, storms of a village and the sandbox. A fight says so with `hooks.fight()` returning `{ banners(), fallBack(), note() }`; without it, on a village page, hud.js lays the same order buttons, cards and formation shapes round the village screen. `body.battle-ui` marks the battle screen, `body.storming` hides the village's own standing parts.
- Result card: `src/ui/battleresult.js` (`resultCard`, `menOf`); what only the campaign knows (faces, taken, fallen, spoils) is `src/ui/battlecampaign.js`.
- Pause menu: `src/ui/menu.js` + `menu.css`; How to play is a page of it (`src/ui/howto.js`, `gameMenu.open('howto')`), the only help sheet. Sound, music and picture: `src/ui/settings.js`. The old sound panel and every `#help` sheet but the sandbox's are gone.
- Title: `index.html`, `src/ui/title.js`, `title.css`. Quests is left out until quests exist.
- **For whoever next owns `src/townhud.js`:** `buildStorm()` / `updateStorm()` still build the old storm panel in `#stock`. It is hidden by `body.storming` (ui/battle.css) because the battle screen replaces it (men are the top bar, "Pull back" is the Fall back order, buildings burned is in the balance's tooltip). Delete those two methods and the CSS line.
- Kept though the mock-up does not show them (all existing actions): Charge, Run, Fire at will, Burn bridge, mines and Counter-mine as further order buttons (only where they apply); Schiltron as a fifth shape; ½× and 4×; Realm in a field fight; World map in a storm; the Picture setting in the menu. Save to a file and the run log are under Load; the swipe switch and "Ask me about village matters" are on How to play's Keys tab. The Master slider and Mute button are folded into Sound and Music.
- Not matched: a captain with no portrait shows initials (portraits briefed); a storm's result shows no spoils (the world adds them as it settles, with other income).
- The gate's page check did not catch a module that fails to link (a wrong named import left `index.html` dead and `page: index.html` passed).
