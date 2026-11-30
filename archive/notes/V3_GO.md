# V3 build tracks: who may start

The orchestrator edits this file. A track's builder waits until its line says `go`, then builds what the line names and looks here again.
The V3 specs were changed on 2026-11-28 by an independent review (`v3-critique-2026-11-28.md` in the notes folder) and by the creator's decisions (the end of `V2_V3_DESIGN.md`): re-read your spec from `main` before building; the spec on `main` is the one you build.

track-x: go   Build V3-1 (wyrdstone and the Academy): the stone on generated maps, the working, the Academy as a great work with its count of mages. It stands on V1 and on V2-1's list of people, both on main. The models exist (`building.academy`, `building.wyrd.outcrop`, `building.wyrd.working`). Making a mage is V3-2's, not yours: where V3-1 needs a mage to exist to be checked, make a plain person by a test helper. Then look here again.
track-z: go   Build the frost giant as a battle unit by V3-6's giant rules, shown in the sandbox. V2-5a's three steps are on main (the battle now holds its riders as one list); its checking pass is still running and may push small fixes to `battle.js`, so pull before each step and keep their changes. Then look here again.

## Later lines (not yet go)

track-x-next: go   V3-2 is clean at a8b41bf. Build V3-4 (the three schools and their great works) now: Cleric at the Cathedral, Wizard at the Observatory, Sorcerer at the Conclave (models `building.observatory`, `building.conclave`: the round lodge). A mage who takes a school keeps only the bolt and that school's basic; study needs nothing pressed; one choice applies to all who wait. Then look here again.
track-y: go        The spell sandbox's builder: the default autocast order is `turns`. Then the campaign halves of V3-3 and V3-5, now that V3-2 is on main: which spells a mage knows and picks at a level (the school's default path applied to all who wait, 'Teach all'), a spell's upgrade by use, mages counted in auto-resolve by the stated rule.
track-z-next: go   V3-2 is on main (a8b41bf): fill `northMages()` so the north's frost wizards and shamans appear in the holds, the Throne, the waves and the Gate by the tables (a schooled northern mage knows the bolt and his school's spells from the fixed list; they learn nothing; they cast by the same autocast as an unattended mage of the player's), with the shaman fate branch, herald lines and checks 4 and 17. Then finish the passive-player bar and one full `checks()` run on a fresh King world.
track-c-v3: go   V2's track C builds V3-7 (the upgrade tree for lords and captains): V2-7 is clean at ea60ebc. A passive tree, distinct from spells; each node writes into V2-5's `presence` list or a place's reckoning; nothing to press in battle; the default path by a person's bent applied without stopping the game; one screen at most. The north's king and jarls keep their upgrades by the fixed table (cleared by the creator).

## Save versions

Take the next free number at the moment you push a save change (see `notes/V2_GO.md` for what V2 has taken); if a rebase shows another track took it first, renumber yours and its migration, and say so in your report.

## V3's played QC

qc-v3: go   Built and on main: V3-1 wyrdstone and the Academy (clean, 0c89eab); V3-2 the mage as a person (clean, a8b41bf); the spell sandbox with the spell trees' battle half (f0d04c7; autocast order about to become `turns`); the frost giant in battle (bars met, 08376fd); V3-6 the homeland at 1b2aeed (its own checks pass; the north's mages are NOT in yet; its passive-player bar is unmeasured). Not built: V3-4 the schools, the campaign halves of spells, V3-7. Test what is built; say what is fit to show the creator today.

