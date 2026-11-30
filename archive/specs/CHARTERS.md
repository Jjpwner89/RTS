# Spec: a charter at each rank

Fable, 2026-11-28. Approved by the creator. Source: IDEAS 2.4. The creator: "I really liked becoming a lord"; and on delight: "I like that idea… maybe we don't want too many features to become bloat."

## Why

A rank is a count of places and a herald card. The coronation, the one rank-up with a choice, is the best one. A charter makes each rank a moment: one chunky, permanent choice that gives the campaign an identity, and the next rank's choice is something to look forward to.

## Rules

1. **At Lord, Count and Duke** the rank-up herald offers three charters. The player picks one; it lasts the campaign. Time is stopped while choosing, as with every prompt. There is no way to change it later.
2. **A charter is a way of ruling:** one strong lean the player feels within minutes. The trade-off is the two you pass over. No charter is a flat "+5% everything".
3. **The nine charters** (a first setting; tune the numbers so all three at a rank are tempting, and say what you changed and why):

   | Rank | Charter | What it does |
   |---|---|---|
   | Lord | **Marcher lord** | The countryside sends 10 more men a place and serves 3 minutes longer |
   | Lord | **Steward of the roads** | A second wagon out of every village; haulers and wagons a fifth faster |
   | Lord | **Castellan** | Walls, towers and keep levels cost 30% less; masons come free |
   | Count | **Lord of the tourney** | Drill and hall fees a third less; drilled and elite men draw a quarter less pay |
   | Count | **Merchant prince** | Markets earn 30% more; a company's hire price a quarter less |
   | Count | **Warden of the roads** | No outlaw hideout springs up within sight of your places; villages are 5 happier and draw newcomers a fifth faster |
   | Duke | **Kingmaker** | Every house's opinion of you drifts 10 higher; vassals send a quarter more men |
   | Duke | **Iron duke** | Your army cap is 200 higher; siege engines cost 40% less |
   | Duke | **Builder of cities** | Every building in your seat works as one level higher, and its homes hold a quarter more |

4. **The houses take charters by the same rule,** at the same ranks by places held (`rankOf`), choosing by temper (a raider or hothead the martial one, a merchant the trading one, a builder or turtler the building one, a schemer the diplomatic one). A house's charters show on its panel and in the scout's report, so a rival's lean can be read.
5. **One table, one lookup.** `src/world/charters.js` holds `CHARTERS` (key, rank, name, one-line text, the numbers) and one function the formulas ask (`charterOf(w, side)` / `chartered(w, side, key)`). Each effect is applied where its formula lives, reading the table's number, never a number written twice.
6. **Shown ahead.** The realm panel carries one line: the charters you hold, and the next rank's three in grey with their texts, so the next choice is always in sight. The Realm screen's overview shows the same.
7. **Kept in the save,** written in the chronicle ("You took the charter of a marcher lord"), named on the rank-up herald of the rank after.
8. A campaign loaded above a rank without a charter (an old save, or a test world) is offered the missing choices once, lowest rank first.

## What it must not be

- Not a tech tree, not a currency, not a screen. Three cards, three times.
- Not a trap: every charter must help in any campaign; none is useless to a peaceful or a warlike player.
- V2 "Heroes" will add the lord's own skills beside these; keep the table shape easy to extend.

## Checks (a "Charters" group)

1. Each rank-up offers exactly its three; one is taken; none can be taken twice or changed.
2. Each charter's number reaches its formula (a test per charter: the ban's size, a second wagon slot, a wall's cost, a fee, a market sale, hideout spawn, opinion drift, the army cap, the seat's building level).
3. A house at a rank holds a charter that fits its temper, and its effect applies to the house by the same formula.
4. The next rank's charters show greyed; a test world above a rank is offered the missing ones.

## Done means

Played on a new campaign to Lord and on the Count and Duke test worlds on a real screen: each charter card seen, each charter's effect seen in play at least once (list them), a house's charter read off its panel. Screenshots of the three cards at each rank and the realm panel line. `checks()` 0 fails on lord, count, duke and king. DESIGN_NOTES "A charter at each rank" with the table and your tuning notes. Say plainly what was not seen.
