# Family portraits delivered — 2026-11-29

All 54 portraits in brief revision 5, section 9, are finished: six for each of the six great houses and the player, four shared elders, and eight lesser-family faces. The prerequisite bandit and Norrhold portraits and heraldry were delivered first. Other art sections are outside this delivery.

[Review gallery](review.html) · [All 54 portraits](all-54-portraits.jpg) · [In-game families](in-game-families.png) · [In-game player](in-game-player.png)

Generated with built-in image_gen, using the supplied lord references (both player portraits for the player's kin, and selected adult portraits for children). The manifest retains every exact prompt, reference path, take and selection note. All 110 original takes remain: two per portrait, with a third for Stonemere's grown man and Varn's girl. Final files are opaque RGB PNGs, 768×960, and all 54 are registered in FAMILY_PORTRAITS.

Each set was reviewed beside its lord, at 32×40, and mirrored. The actual People screen was opened in a fresh game and in the repository's save-v2-2 test fixture; screenshots show the portraits, repeated faces mirrored, elders and lesser-family spouses. All 54 images decode in the browser at the expected dimensions.

Fresh-world checks: **447 passed, 0 failed, 2 warnings, 20 skipped**. The warnings concern the short observation period for stuck units and existing hall/picket model fallbacks. The missing-portrait check now uses an explicitly unpainted house, because Norrhold's portrait is delivered. Full results: [browser-checks.json](browser-checks.json); image checks: [browser-image-checks.json](browser-image-checks.json).

The older save-v2-2 fixture returned 507 passed, 1 failed, 9 warnings, 30 skipped. Its unrelated failure is “Vassals / titles are real and named: Elswyth of Ashford: title 0.” That fixture/title-data issue is recorded, not changed as part of the art delivery. See [fixture checks](browser-checks-fixture.json).

The world, town and battle pages loaded without captured console errors in an isolated browser profile. No real campaign save was used. This is the art author's verification; independent quality review remains with the project's review session.

The browser results above were captured for art delivery commit `5692576c7172003e7f1b322ebe44ec25d624b140`, before merging concurrent changes from main. The merge was clean; portrait registration and syntax were rechecked afterward.
