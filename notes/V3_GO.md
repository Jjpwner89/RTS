# V3 build tracks: who may start

The orchestrator edits this file. A track's builder waits until its line says `go`, then builds what the line names and looks here again.
The V3 specs were changed on 2026-11-28 by an independent review (`v3-critique-2026-11-28.md` in the notes folder) and by the creator's decisions (the end of `V2_V3_DESIGN.md`): re-read your spec from `main` before building; the spec on `main` is the one you build.

track-x: go   Build V3-1 (wyrdstone and the Academy): the stone on generated maps, the working, the Academy as a great work with its count of mages. It stands on V1 and on V2-1's list of people, both on main. The models exist (`building.academy`, `building.wyrd.outcrop`, `building.wyrd.working`). Making a mage is V3-2's, not yours: where V3-1 needs a mage to exist to be checked, make a plain person by a test helper. Then look here again.
track-z: go   Build the frost giant as a battle unit by V3-6's giant rules, shown in the sandbox. V2-5a's three steps are on main (the battle now holds its riders as one list); its checking pass is still running and may push small fixes to `battle.js`, so pull before each step and keep their changes. Then look here again.

## Later lines (not yet go)

track-x-next: wait   (V3-2 the mage as a person, after V2-5b and V2-8 part B; then V3-4 the three schools)
track-y: wait        (V3-5 the spell trees' battle half in the sandbox once the sandbox's review fixes are on main; then V3-3 Part B's campaign half and V3-5's campaign half after V3-2)
track-z-next: wait   (V3-6 the homeland after the giant and V3-2; V3-7 the upgrade tree last, after V2-7)

## Save versions

Take the next free number at the moment you push a save change (see `notes/V2_GO.md` for what V2 has taken); if a rebase shows another track took it first, renumber yours and its migration, and say so in your report.
