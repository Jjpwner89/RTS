# Actual campaign walls

Run disposable, accelerated campaigns using the real AI, economy and terrain:

```
node --experimental-vm-modules tools/headless/wall-campaign.mjs --out /absolute/audit/directory
```

Defaults are seeds 11, 29 and 73, sampled at 0, 15, 30, 60, 90 and 120 campaign minutes. The player is passive; its encounters auto-resolve. A recorded campaign ending is followed by continued observation of the surviving realm. No resources, people, or AI discounts are injected by the runner. Presentation modules alone are stubbed in Node. The output records source hashes, exact paid projects, interruptions/completions, resources, and actual layouts.

Place the three `study-seed-*.json` files under this directory's ignored `data/` folder, serve the repository on a free private testing port, and open `/tools/wall-study/`. The viewer draws the saved layouts; it does not propose or add walls. Seed, settlement and campaign time are shareable URL parameters. Save view exports a captioned image from the game renderer. Never open the creator's live save/port for verification.


For a preview server that also saves rendered JPEGs in a local archive:

```
python3 tools/wall-study/serve.py --port 8919 --archive /absolute/image/archive
```

Open `/tools/wall-study/?archive=1`; **Save view** writes the rendered picture and caption to that archive, and provides a Download view link. The server binds only to localhost. Without archive mode, image export uses a normal browser download.
