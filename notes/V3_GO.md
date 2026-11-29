# V3 build tracks: who may start

The orchestrator edits this file. A track's builder waits until its line says `go`, then builds what the line names and looks here again.
The V3 specs were changed on 2026-11-28 by an independent review (`v3-critique-2026-11-28.md` in the notes folder) and by the creator's decisions (the end of `V2_V3_DESIGN.md`): re-read your spec from `main` before building; the spec on `main` is the one you build.

track-x: go   Build V3-1 (wyrdstone and the Academy): the stone on generated maps, the working, the Academy as a great work with its count of mages. It stands on V1 and on V2-1's list of people, both on main. The models exist (`building.academy`, `building.wyrd.outcrop`, `building.wyrd.working`). Making a mage is V3-2's, not yours: where V3-1 needs a mage to exist to be checked, make a plain person by a test helper. Then look here again.
track-z: go   Build the frost giant as a battle unit by V3-6's giant rules, shown in the sandbox. V2-5a's three steps are on main (the battle now holds its riders as one list); its checking pass is still running and may push small fixes to `battle.js`, so pull before each step and keep their changes. Then look here again.

## Later lines (not yet go)

track-x-next: go   Build V3-2 (the mage as a person) now: V2-5b (64e2c74) and V2-8 parts A and B (49601bc) are on main and clean. The mage models and the spell sandbox's battle unit are on main. Then V3-4 (the three schools); look here again first.
track-y: go        The spell sandbox's builder: V3-5's battle half (the spell trees' spells in the sandbox, each with its plain autocast line, and the four bars for the spells most likely to break battles). The campaign halves of V3-3 and V3-5 wait for V3-2.
track-z-next: go   Build the rest of V3-6 that does not need the mage as a person: the homeland's map beyond the Gate, the jarldoms and their holds as a run of visible walls, the giants in the north's hosts by the table, the Winter Throne (models `building.jarlhall`, `building.northhold`, `building.winterthrone` or the keys in v3-models-report). The north's mages and shamans in the waves wait for V3-2 (track X is building it now): leave a marked hook, and look here again when the rest is done. V3-7 is last, after V2-7.

## Save versions

Take the next free number at the moment you push a save change (see `notes/V2_GO.md` for what V2 has taken); if a rebase shows another track took it first, renumber yours and its migration, and say so in your report.

## V3's played QC

qc-v3: wait   (one played pass over what of V3 is built, when V3-2 and the homeland have reported)

