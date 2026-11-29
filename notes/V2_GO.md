# V2 build tracks: who may start

The orchestrator edits this file. A track's builder waits until its line says `go`, then builds what the line names and looks here again.
The specs were changed on 2026-11-28 by an independent review (`v2-critique-2026-11-28.md` in the notes folder): re-read your specs from `main` before building; the spec on `main` is the one you build.

track-a: go   Build V2-3a only (the one opinion model, everyone's view, the People tab), then look here again. V2-2 (families) is still landing: begin with the new opinion module, the marks, the views and the People tab; leave every read of a marriage tie alone until V2-2's `married(w, h)` is on main, then rebase and finish. Its check is the day-one bar as the review rewrote it (totals within 15% over 10 seeds). After 3a: 3b.
track-b: go   Build V2-5a only (the battle's list of riders with the bench check, presence, the Muster row), then look here again. V2-2 is still landing: kin as riders come from it, so rebase when it does. Pull before touching `battle.js`; the spell sandbox and a V1 fixer have been in it today. V2-5b waits for track A's 3a; V2-6 for 3b.
track-c: go   Build V2-8 part A only (names from the slot, the card on click), then look here again. It stands on V2-1, and on V2-2 for family names: rebase when V2-2 lands. Part B (the captain rung) waits for track B's 5a. V2-7 is built last of all V2 and is not yours yet.

## Later lines (not yet go)

track-a-next: go   Build V2-3b (the ties, insults, heralds) as soon as your own 3a checking pass is clean and reported; V2-2 is clean at 6710813. After 3b: 4a waits for 5b (being built by rts-v2-build-1); then 4b; 4c only after V2's played QC.
track-b-next: wait   (V2-5b is being built by rts-v2-build-1, not by you. When your 5a pass is clean and reported, you take V2-6, which waits for 3b and 5b to be on main; then V2-7, last of all.)
track-c-next: go   Build V2-8 part B (the captain rung) now: V2-5a's three steps are on main. Its checking pass is still running, so pull before each step and keep its changes. Then look here again; V2-7 is last of all V2 and is not yet go.

## Who builds 5b

build-1: go   V2-5b (one shape of capture, `fates` on every fight path, breaking a captive out) is built by rts-v2-build-1 on top of 3a and 5a, both on main.

## Save versions

V2-1 took versions 2, 3 and 4. V2-2 takes 5. After that, a track takes the next free number at the moment it pushes a save change; if a rebase shows another track took it first, renumber yours and its migration, and say so in your report.

## Fixtures

Each spec ends by exporting `tools/fixtures/save-v2-<n>.json` from the Duke test world with one of each new state it adds. Until an earlier spec's fixture exists, a check that loads it is skipped with a console note, not failed.

## V2's played QC

qc-v2: wait   (one played pass over all of V2 when tracks A, B and C have finished everything but 4c)
