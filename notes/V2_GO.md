# V2 build tracks: who may start

The orchestrator edits this file. A track's builder waits until its line says `go`, then builds what the line names and looks here again.
The specs were changed on 2026-11-28 by an independent review (`v2-critique-2026-11-28.md` in the notes folder): re-read your specs from `main` before building; the spec on `main` is the one you build.

track-a: go   Build V2-3a only (the one opinion model, everyone's view, the People tab), then look here again. V2-2 (families) is still landing: begin with the new opinion module, the marks, the views and the People tab; leave every read of a marriage tie alone until V2-2's `married(w, h)` is on main, then rebase and finish. Its check is the day-one bar as the review rewrote it (totals within 15% over 10 seeds). After 3a: 3b.
track-b: go   Build V2-5a only (the battle's list of riders with the bench check, presence, the Muster row), then look here again. V2-2 is still landing: kin as riders come from it, so rebase when it does. Pull before touching `battle.js`; the spell sandbox and a V1 fixer have been in it today. V2-5b waits for track A's 3a; V2-6 for 3b.
track-c: go   Build V2-8 part A only (names from the slot, the card on click), then look here again. It stands on V2-1, and on V2-2 for family names: rebase when V2-2 lands. Part B (the captain rung) waits for track B's 5a. V2-7 is built last of all V2 and is not yours yet.

## Later lines (not yet go)

track-a-next: wait   (V2-4a and V2-4b are clean. V2-4c waits for V2's played QC and the creator. Stand by for bugs from the QC in your code: opinion, ties, the People tab, the court actions.)
track-b-next: wait   (V2-6 is clean at 7484618. Stand by for bugs from the QC in your code: riders, the battle's list, succession.)
track-c-next: go   Build V2-7 (your lord) now, the last of V2: V2-6 is on main (track B is finishing its checking pass and may push small fixes: pull before each step). It also stands on V2-3 and V2-5, both clean. No upgrades in V2 (an empty `upgrades` field only); no 'lord stays here' or travel; houses' lords give their own seat nothing (`LORD_T.housesSeat` false) until the creator clears it.

## Who builds 5b

build-1: go   V2-5b (one shape of capture, `fates` on every fight path, breaking a captive out) is built by rts-v2-build-1 on top of 3a and 5a, both on main.

## Save versions

V2-1 took versions 2, 3 and 4. V2-2 takes 5. After that, a track takes the next free number at the moment it pushes a save change; if a rebase shows another track took it first, renumber yours and its migration, and say so in your report.

## Fixtures

Each spec ends by exporting `tools/fixtures/save-v2-<n>.json` from the Duke test world with one of each new state it adds. Until an earlier spec's fixture exists, a check that loads it is skipped with a console note, not failed.

## V2's played QC

qc-v2: go   Built, on main and clean by their builders' passes: V2-1; V2-2 (6710813); V2-3a and V2-3b; V2-4a (33c6ddd) and V2-4b (cb9bbd3); V2-5a and V2-5b (64e2c74); V2-6 (7484618); V2-8 parts A and B (49601bc). V2-7 (your lord) is built to its third step and in its checking pass: test it LAST, and only if `v2-build-7-report-2026-11-29.md` says its pass is clean by then (you may pull once more for it, noting the second commit). Not built and not to test: V2-4c (surety, shame and accuse).
