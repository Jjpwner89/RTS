# Actual campaign walls

Run disposable, accelerated campaigns using the real AI, economy and terrain. The native runner also audits every building route, all completed districts, exact invoices, and each retired wall section:

```
python3 tools/headless/wall-campaign-audit.py --root /absolute/checkout --out /absolute/new/audit/directory
```

The slower Node runner remains available:

```
node --experimental-vm-modules tools/headless/wall-campaign.mjs --out /absolute/audit/directory
```

Defaults are seeds 11, 29 and 73, sampled at 0, 15, 30, 60, 90 and 120 campaign minutes. The player is passive; its encounters auto-resolve. A recorded campaign ending is followed by continued observation of the surviving realm. No resources, people, or AI discounts are injected by the runner. Presentation modules alone are stubbed in Node. The output records source hashes, exact paid projects, interruptions/completions, resources, and actual layouts.

Place the original three `study-seed-*.json` files under this directory's ignored `data/` folder and the revised run under `data-cleanup/` (symlinks to preserved study folders also work), serve the repository on a free private testing port, and open `/tools/wall-study/`. The viewer draws the saved layouts; it does not propose or add walls. The original/revised switch preserves the camera. `run=original|cleanup`, seed, settlement and campaign time are shareable URL parameters. The campaigns use the same seeds, but changed decisions can alter later wars and growth; they are whole-campaign comparisons, not identical town states with walls swapped. Cleanup events report the actual retired length. The old economic records are not rewritten. For historical files that omitted attained building tiers, the viewer folds cloned layouts chronologically per town through the shared development rule. Only matching buildings in that town’s immediately preceding observed snapshot inherit a tier; a building absent in between does not recover an older tier when rebuilt. Future observations never affect an earlier frame. Keep tier is displayed, and the viewer explains this compatibility treatment. Original and revised JSON files remain untouched. Save view exports a captioned image from the game renderer. Never open the creator's live save/port for verification.


For a preview server that also saves rendered JPEGs in a local archive:

```
python3 tools/wall-study/serve.py --port 8919 --archive /absolute/image/archive
```

Open `/tools/wall-study/?archive=1`; **Save view** writes the rendered picture and caption to that archive, and provides a Download view link. The server binds only to localhost. Without archive mode, image export uses a normal browser download.
