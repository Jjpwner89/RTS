# New character artwork: integration handoff

Brief dated 2026-11-30, sections 10.1, 11 and 11.1. This delivery is artwork for the interface workstream. It does not introduce game rules during the feature freeze.

- Title: `assets/art/title.png`, opaque 1920×1080. Keep the menu in the left quarter. `title-in-layout.png` previews the selected painting in the current title mock-up.
- Common-born people: `assets/art/portraits/common/<id>.png`, opaque 768×960. The exact role pools are captain-m-1 through 4, captain-f-1 through 3; mage-m-1/2 and mage-f-1/2; cleric-m-1/f-1; wizard-m-1/f-1; sorcerer-m-1/f-1; sellsword-m-1 through 3 and sellsword-f-1; shaman-1; jarl-m-1/2 and jarl-f-1.
- New noble births: `assets/art/portraits/family/born-<m|f>-<1|2|3>-<child|grown>.png`, opaque 768×960. Each child/adult pair is one identity, at about eight and twenty-five. Select a pair once and keep it through the age transition. These use neutral clothes, with no house tint required.

Only files actually listed as selected in `prompts-and-manifest.json` have been delivered so far; this note also describes the remaining planned files while the batch is in progress. The gallery retains original takes, chosen alternatives, small-size and mirrored checks.

At intake, `src/world/people.js` `portraitOf` and `src/world/realm.js` `faceOf` still only selected and admitted existing lord/family pools. The interface/people workstream needs to connect the new common pools and paired birth identities, keep the selected identity stable in saves, and preserve initial/infant fallback behavior. No arbitrary random-on-render selection should be used. The art-only change leaves those rules to their owner.

`captain-in-layout.png` is a visual preview with the new faces applied temporarily to the existing People mock-up; it is not a claim that live-game portrait assignment has been implemented. The reference look-2 screenshot was recovered from commit 2d735a5 because the current mock-up has already moved to the creator's later all-parchment direction.
