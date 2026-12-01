# Milestone art handoff

Fourteen paintings, in the order of section 10.6 rewritten on 2026-11-30, with the creator's subsequent direction applied.

The paintings should reward the player for a clear achievement while retaining the game's serious tone. The detailed staging was simplified wherever it obscured the achievement or produced contradictory behaviour. See [the visual-story and logic review](STORY-AND-LOGIC.md). All armed figures, combatants and mages are adult men.

Final files are opaque 640×360 PNGs in `assets/art/moments/`: first-arms, rank-lord, rank-count, rank-duke, first-mage, first-knights, first-plate, first-guard, first-company, rank-king, house-sworn, first-storm, house-broken, gate-held.

There is no first-leather, first-veterans or first-men-at-arms delivery. Those scenes were cancelled, and their retained takes from the superseded work were discarded. First plate armour is the armour milestone.

At intake, the approved first-time notice was a mock-up in `tools/mockups/screens.html`. The pictures are artwork for the ceremony/notice workstream. This delivery does not add milestone triggers or alter campaign/save rules. Use the matching file for each milestone and preserve its 16:9 composition; avoid cutting off the action to fit a shallow image slot.

The gallery includes selected paintings and retained alternatives with exact prompts, source references, selection notes and half-size comparisons. Notice previews use temporary placement in the approved mock-up and do not establish that live campaign triggers are implemented.


## Current game-card review

The later main revision `eff160cdaf968f0631a00242ab22263db2709e7b` includes `src/ui/moments.js` and the first-time card. The selected siege painting was loaded through the real card queue in a disposable `world.html?test=lord` session; no campaign save was used. This verifies rendering, not the individual milestone triggers.

The current card draws the 640×360 image at 486×200 with `object-fit: cover`, cropping the top and bottom. Preserve the full 16:9 image (`height: auto`, `aspect-ratio: 16 / 9`) in `src/ui/kit.css` for both first-time and rank cards. [Current rendering](live-notice-current.png) and [full-frame preview](live-notice-full-frame.png) show the difference. The preview changes were temporary browser styles; game files were not edited.

Two captions should also remain consistent with the selected paintings. `first-arms` currently says the weapons are on racks; the revised painting shows the men already equipped. Suggested line: “Your village has made its first weapons.” `house-broken` currently says the lord fled the realm, while the requested picture shows him captured. Suggested line: “The house can no longer resist you.” These are handoff notes for the interface owner, not changes to campaign rules.
