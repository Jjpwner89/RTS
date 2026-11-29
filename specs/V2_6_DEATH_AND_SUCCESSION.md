# Spec: death and succession (V2-6)

Opus, 2026-11-28, for a Sonnet builder. Source: `V2_V3_DESIGN.md` (V2 section 3; "More decisions": succession is not a rebellion, a house changes when its lord does), `V2_V3_BUILD_PLAN.md` V2-6. Not yet reviewed by the creator or a second designer. **Needs V2-1 to V2-5 built first:** people (`specs/V2_1_CHARACTERS.md`), families, ageing and `heirOf` (`specs/V2_2_FAMILIES.md`), opinion between people (V2-3), and riders, the fate table and `hold` (`specs/V2_5_CHARACTERS_IN_ARMIES.md`).

## Why

- The design: "Your lord can die, rarely. He is the last man of his unit to fall, so it takes a disaster. Losing a battle does not kill him by itself. The usual price of a lost battle is capture." "An heir carries on if he dies. The heir inherits the realm and the charters, and has his own skills and traits." "Rival houses already work this way (a lord falls, an heir takes over, the house mourns). The player joins the same rule."
- "Succession is not a rebellion. When a lord dies, nobody rises automatically. Each character's relationship is now with the heir, at whatever it already was, with a small bonus or malice carried over from their opinion of the father."
- **Decided by the creator, 2026-11-28:** "eldest child inherits, gender doesn't matter", for your heir and every house (V2-2's `heirOf`, written so); lesser matches (V2-2, 150 gold into a family of no house) are approved, so an heir can always be had.
- "A house changes when its lord does. The heir's own temper and ties drive the house from then on, so the map changes over a campaign and removing a particular lord is a strategic act."
- What the code does today (`main`, 2026-11-28):
  - **Your lord cannot die.** `lordFell` (`src/world/captains.js` ~108) for side 0: "You were struck down … and carried from the field more dead than alive", `w.lordHurt = now + 1200`. V2-5 keeps that.
  - **A house's temper is the house's.** `H.trait` comes from `HOUSES` (`src/world/realm.js`) and is read in about 40 places: the rival AI (`rivals.js` `bent`, `PACE`, `ambitionOf`, `stanceScore`, `ODDS`), the battle general (`campaign.js` 555, `ai.js` 67), the crown's deed (`crown.js` `TEMPER_DEED`, `deedOf`, `wallTaken`), the opinion base and offers (`diplomacy.js` `BASE`, `VOICE`, 101, 638, 643, 812), the economy (`world.js` 115, 421, 436, 501, 2705; `rivals.js` 110; `companies.js` 282; `siege.js` 18; `walling.js` 27), charters (`charters.js` 122), peace (`peace.js` 62), pounces (`pounce.js` 127, 129), events (`events.js` 322), Dunmore's challenge (`campaign.js` 531), the house card ("the raider", `campaign.js` ~1438) and the seat's kind at the start (`realm.js` 137). Taunts are a list on each house (`H.taunts`, read by `tauntFor`, `diplomacy.js` 73) and so is the card's blurb (`H.blurb`, `campaign.js` 1439).
  - **Vassals and captains never age,** and a vassal's death has no rule: today a vassal only goes (`v.gone`, `vassals.js` 286, 328).

**The goal: your lord can die, though it takes a disaster, and the game goes on under an heir you have watched grow up; every house's lord is a person whose leaning drives his house, so a death anywhere changes the map, and nobody rises because of it.**

## The rules

All numbers are in `SUCCESSION_T` (below), in `src/world/people.js` beside `PEOPLE_T`.

### 1. Your lord in battle: the last man of his guard

1. **A lord is the last of his regiment to fall.** In `battle.js` `hurt(t, dmg)` (~2904): when `t` is a rider with `lord: true` (V2-5's list; houses' lords and yours alike) and his regiment has any other living man, his hp cannot go below 1. Once the regiment has nobody else alive, he can be struck down as any rider. If his regiment routs and leaves the field, he leaves with it, standing. **The guard rule does not hold in a duel.** A lord fighting as a champion (`s.duel` set, `champion()` 1688, `duelTick` ~1754) falls by his hit points like any champion, and his fall is "struck down" for `fates`; otherwise a duel with a lord in it could never end, and the enemy general waits on a duel (`ai.js` 26).
2. **The world announces it first.** When a lord's regiment falls under `guardWarn` of the men it began with, the battle says so once, to both sides: "Your guard is thinning: pull them back, or you may fall." / "Lord Edric Varn's guard is breaking: cut them down and he is yours." (`this.event`, as other battle lines.)
3. **His fate is V2-5's `fates`,** with a column of its own for lords (`SUCCESSION_T.lordFate`, below), replacing the blood column for anyone of kind `'lord'`. Kin keep V2-5's blood column. **Your lord can now be killed:** V2-5's "your lord is never killed" line in `fates` goes, and his death is `succeed(w, 0, …)` (rule 3).
4. **In a fight settled by numbers,** a lord is down only when his side lost at least half its men, with chance `lossShare × resolvedDownLord`, then the lord column. (V2-5's `resolvedDown` stays for everyone else.)
5. **The odds, the bar.** Set now, before measuring: in the field bench (`tools/fieldbench.html`, V2-5's rider option) over 40 battles where the side with a lord riding loses, the lord is killed in at most 2 and taken in 40% to 75%. Tune `lordFate` and `guardWarn` to meet it; nothing else.

### 2. How the player sees the risk before a fight

- **The Muster row** (V2-5) for your lord: "You · steadies the whole host (+4), more near you (+8) · beaten, you are likely taken; you fall only if your guard is cut down to the last man".
- **The fight card** (the card that offers to fight or let it settle, `campaign.js` ~943, which reads `autoOdds`): when your lord or a kin of yours rides, one more line: "You ride with this host. Beaten, you are likely taken (about 1 in 2); you fall only if your guard dies to the last man." For kin: "Aelis rides with this host: beaten, she may be taken." Settling it shows the same line with the settled-fight odds.
- **In battle:** the lord's regiment's card carries the crown icon (`ico('crown')`, as the army's map label does), and the guard line of rule 1.2.
- **Your family box** (V2-2) says who would follow: "Aelis of Ashford · your sister, your heir". With nobody: rule 5's warning.

### 3. One function for every lord's death: `succeed(w, h, how, where)`

In `people.js`. Called for your house and every great house, by every path a lord dies: V2-5's `fates` (in battle and settled fights), V2-2's death from age, and any other (search `alive = false` on a lord). It:

1. Takes `N = heirOf(w, h)` (V2-2: the eldest living child, son or daughter alike, then brothers and sisters eldest first, as decided) **before** marking the dead lord `D`; marks `D.alive = false`, `D.died = { at, how, where }`; V2-2's widowing.
2. **Makes `N` lord** by `setHouseLord(w, h, N)` (V2-1), which now also writes `H.trait = N.leaning` (rule 6) for every house but yours (rule 6.6). `N.kind = 'lord'`. If `N` was a kin vassal of yours, their places become yours directly (your demesne, as any place you hold yourself) and their vassal record ends, with the chronicle line "Aelis gave up Ashford's lordship to take up yours". If `N` rides with an army, `N` rides on as its lord (`seatRiders`). If `N` is a captive (V2-5 `hold.kind = 'captive'`), the house's lord is a captive: ransom as for any lord. If `N` is a hostage (`hold.kind = 'hostage'`) or a ward (V2-4 `ward`), they go home at once, free, and the hold ends: the surety was the old lord's word, and the holder holds no grievance. Herald for yours: "Aelis comes home from Varn's court to take up your house." If `N` is a child, rule 4.4.
3. **Carries every relationship** (rule 5).
4. **Says it** (What the player sees).
5. For a great house: `H.mourning = now + mournBattle` (today's 900) or V2-2's `mournAge`; the `'father'` grievance as V2-2 keeps it (by relation) when `D` was killed by you or by a house (`grudge(w, h, 'father', where, by)`, which V2-3 makes a mark on the new lord), and V2-3's rule that the heir and the killer's lord are rivals. For your house: no mourning timer (mourning is how the AI reels; you decide for yourself); if a house killed your lord, your heir holds the same `'father'` grievance and rivalry about that house's lord, by the same rule.
6. `lordFell` and V2-2's death-from-age path both call `succeed`; they keep their log lines and heralds, now built by `succeed`. Delete `H.lordAlive` (`captains.js` 48, 121): read `lordOf(w, h).alive` where it is needed.

### 4. What the heir inherits

1. **Everything of the realm,** which never was the lord's: places, gold, stores, armies, hosts and their riders, rank and titles, charters, the crown and the claim, wars, truces, leagues, treaties, debts, the chronicle, and **the house's quarrels**: V2-3's grievances (marks of a `GRUDGES` kind) pass to the new lord in full, both those the dead lord held and those held about him, as V2-3's day-one rule does.
2. **Not the lord's own:** his skills and traits are his and die with him. (There are no upgrades in V2; V3's upgrade spec must say what an heir inherits of them.) **Skills** (V2-7): the heir has their own, plus `taught` (a quarter) of what the dead lord had gained above his starting value in each, rounded down ("raised at his side"). **Traits** (V2-7's earned traits, such as "Oathbreaker"): none carry. What others felt about those traits carries only through rule 5. Where the house itself earned something (a broken word is a house's grudge today, `GRUDGES.broke`), it stays with the house, as now.
3. **Marriages:** the dead lord's marriage ends (V2-2: widowed); a tie between houses that rested on that couple ends with V2-2's herald, unless another couple still ties the two houses.
4. **A child lord never takes the field** (the creator, 2026-11-28: "child lords cannot appear on the field"). Yours or any house's, a child lord is never present at a battle in any form; V2-5 rule 1.7 lists every path and what happens there instead (his hosts are led by their captains; at his seat's storming he is in the keep and is taken with it if it falls). Every vassal of the house has a mark "A child holds the lordship" (`−childLord`) until the lord is grown. No regent. If `N` is a child when `succeed` runs while the dead lord's army is in the field, that army rides on under its commander.
5. **Your lord's name** is the heir's own; `FACTIONS[0].lord` stays `'You'` (V2-1). `lordName(w, 0)` is V2-7's (the person's name, "Aldric of Ashford"); V2-6 does not change it. The map's lord model (`worldview.js` 527, which reads `/^Lady /` of `FACTIONS[lord].lord`) reads the lord person's `sex` instead.

### 5. Relationships carry over

V2-3 gives every person an opinion of every person they have met (`opinionOf`, `met`), as a list of reasons and fading marks (`markOn`). **This replaces V2-3's day-one rule in `setHouseLord`** (its section 1.3), which copies every mark of the old lord to the heir. At a succession every mark anyone holds about the dead lord stays about him, and so leaves their opinion. Grievances alone pass to the new lord in full (rule 4.1), and so does what is held of the house (rule 5.7). For the carry below, `op(X→D)` is taken **without** those grievances (the total less every mark of a `GRUDGES` kind), so no wrong is counted twice. The warmth that stays with the dead is covered by the grace (rule 5.6), so nobody turns on the heir for it. At a succession, for the dead lord `D` and the new lord `N`:

1. **Everyone's view of the new lord.** For every living person `X` who had an opinion of `D` (vassals, captains, kin, every house's people): their opinion of `N` stays whatever it already was (V2-3's starting value for a stranger if they had never met), plus one mark, `markOn(w, X, N, clamp(round(op(X→D) × carry), −carryMax, +carryMax), text, carryFade, { kind: 'carry' })`, where `op` is `opinionOf(…).total` less its marks of a `GRUDGES` kind, taken before `D` is marked dead, and `text` is "Loved your father" or "Hated your mother" (the dead lord's relation to `N`, from V2-2).
2. **The new lord's view of everyone.** For every person `Y` the dead lord had an opinion of: `N`'s opinion of `Y` stays their own, plus one mark of `kind: 'carry'` worth `clamp(round(op(D→Y) × heirCarry), −carryMax, +carryMax)`: "My father trusted you", "My father's enemy".
3. **Houses' standing with you** is `houseOpinion(w, h)`, the house lord's opinion of your lord (V2-3 section 1.1), so rules 5.1 and 5.2 cover it: a house whose lord loved you starts again from what its heir thought of you, a quarter of the love on top, and the house's grievances in full. Its lord's nature line ("Raider by nature", `BASE[H.trait]`) follows the new leaning at once (rule 6.3).
4. **No automatic rebellion.** The carried mark is a reason like any other on the hover, but it never counts toward a faction or a rising: `tickFaction`, `defectToKin`, `claimant` and the faction warning (`vassals.js` 257–268, 390) read opinion without marks of `kind: 'carry'` or `'stranger'`, as `baseOpinion` already leaves out the war on a vassal's kin. A vassal already in a faction stays in it; one who was not does not join because of the death. No house declares war by any rule written here.
5. **A stranger.** When `N` is a cousin rolled from the cadet line (V2-2: the house had nobody of its blood), every person gets, in place of the love or malice of rule 5.1, a mark "A stranger to us" (`−stranger`, fading over `strangerFade`, `kind: 'stranger'`), for your house and every house alike.
6. **Grace.** For each vassal, at the moment of succession, note what their opinion fell by: their opinion of the dead lord less their opinion of the new, if it fell. The faction, refusal and rising rules (`tickFaction`, `tickVassals`' refusals, `defectToKin`, `claimant`) add it back in three steps, not a slope (the creator, 2026-11-28): **the whole fall** for the first `graceFull` (10 minutes) after the succession, **half of it** (`graceHalfShare`) for the next `graceHalf` (5 minutes), **a quarter of it** (`graceQuarterShare`) for the `graceQuarter` (5 minutes) after that, then nothing. Each step is rounded down. The vassal's hover shows what it is and how long the current step has left: "Loyal to your father's memory (+12, 6 min)", naming what the dead lord was to the new one (mother, brother, sister, uncle, cousin...), or "the old lord's memory" when no kinship is known. Opinion itself is not changed. So nobody rises while the grace holds; a vassal who was already near anger, and was held by personal warmth for the dead, may cool when it ends. Saved on the vassal as `grace = { n, at, of, word }`.
7. **What is held of the house is owed to the house, not to the man** (orchestrator's ruling, 2026-11-29, for the creator to confirm; found by V2's QC: without it a death alone brought a faction by minute 12). A mark that stands for a holding (a place granted, "Given Redgate"; a title raised; a knighting) goes to the new lord at its full weight and fade, reworded to the house ("Holds Redgate of your house", "Raised to baron by your house", "Knighted by your house", `kind: 'holds'`), and counts for as long as the thing is held. It takes no part in the carry of rules 5.1 and 5.2, and so none in the grace. A seat on the council is already a standing line. The same for a sworn house given a place: the line stays with you under your heir, and with its own heir when its lord dies. Personal marks (gifts, honours, "Ransomed me", bonds from fighting beside him) stay with the dead lord, softened by the carry and the grace.

### 6. A house's leaning is its lord's

1. **Every person of a great family but yours has a `leaning`:** one of `raider`, `builder`, `turtler`, `schemer`, `merchant`, `hothead`. A house keeps `H.founded`, its first lord's leaning (today's `trait`), for rolling kin only.
2. **Rolled once, by V2-2's `roll(w, pid, k)`** (`k = 61`), never `w.rand()`:
   - each first lord: his house's `trait` (nothing changes at the start);
   - each kin made at the start, and anyone born: with chance `sameLeaning`, a parent's (father or mother by the roll; at the start, the lord's family's `H.founded`); otherwise one of the other five by `leanWeights`;
   - a spouse who marries in: their birth house's `founded` with `sameLeaning`, else rolled; a lesser spouse: rolled.
3. **`H.trait` becomes a copy** of the lord's leaning, written only by `setHouseLord` (as V2-1 did for `H.lord`). Every one of the forty readers keeps reading `H.trait` and so follows the lord from the moment he succeeds, with these exceptions and notes:
   - **The seat's kind** (`realm.js` 137) is decided once at the start; a castle stays a castle.
   - **Taunts and blurb:** move each house's three `taunts` and its `blurb` from `HOUSES` into `TAUNTS[leaning]` and `BLURB[leaning]` (each from the house that has that leaning today, so nothing reads differently until a lord changes). `tauntFor` and the house card read them by `H.trait`. Remove `taunts` from house records and the `'taunts'` exception in `save.js` 321. Norrhold keeps its own taunts (its king does not change in V2).
   - **The crown's deed:** `deedOf` reads `TEMPER_DEED[H.trait]` live, so a house whose lord changes asks the new lord's deed. A deed already **done** stays done (`claimOf(w, h).done` is the house's word). A deed not yet done: if pressed, a herald says so once: "Lord Robert Varn asks something else for your claim: 'Kings build. Show me what you have built…'". `wallTaken` keeps reading `H.trait === 'turtler'`.
   - **The AI** (`rivals.js`, `pounce.js`, `peace.js`, `ai.js`): follows at its next decision; plans already made run on (a host already gathering still marches). Mourning holds new hosts back as today.
   - **The economy readers** (pace, taxes, armour, recruits, siege kit, walling, companies): follow. What was built and raised stays.
   - **Charters:** a house's next charter follows the new leaning; charters it holds stay (they are the realm's).
   - **The opinion base** (`BASE[H.trait]`): the nature line follows the new leaning at the moment of succession (V2-3 has no drift).
4. **The player can see a house's next lord coming.** V2-2's family line on the house card and the Houses row marks the heir; add the heir's leaning in one word: "heir Robert, a builder". Hover any face for their leaning. This is what makes removing a lord a choice you can make on purpose.
5. **When a house's leaning changes,** its herald adds one sentence from `LEANING_NEWS[leaning]`: raider "Expect raids on your fields and your carts"; builder "Expect fewer raids and more walls"; turtler "Expect walls, and sieges that last"; schemer "Expect marriages, bribes and turned coats"; merchant "Expect hired swords and gold"; hothead "Expect knights in the open field, and challenges".
6. **Your own house has no leaning.** `setHouseLord` writes `H.trait` from the new lord's leaning for every house except yours; `FACTIONS[0].trait` stays `'player'`. Members of your family get no `leaning`. An heir of yours who succeeds takes the dead lord's `bent` (V2-7) as their own.

### 7. Vassals and captains who die

1. **They age.** Widen V2-2's rule 2 ("only family members age"): every captain and vassal also has a `born` and a `span`, set when made (`makeCaptain`, `makeVassal`, and V2-8's raising of a captain from the ranks, which turns an existing record into a captain and gives it `born` and `span` there if it has none) by `roll`: a captain's age at making a roll in `captainAge`, a vassal's in `vassalAge`; `span` from `PEOPLE_T.span`, with the same first-death floor (`firstAgeDeath`). A knighted captain keeps his. Sellswords, the outlaw king, jarls and the pretender do not age.
2. **A vassal who dies** (V2-5's `fates`, or age) leaves `died = { at, how, where }` and is no longer a vassal: off the council, out of any faction or feud (the other party's `feud` cleared), their favours gone.
   - **Their heir:** their eldest living grown child, son or daughter alike, else their living spouse, if they have either at their court. The heir becomes a vassal of yours on their own record (`makeVassal(w, p, person)`, as knighting does in V2-1), holding the same places, with the same title, dues and levy settings, temper rolled as a new vassal's is. Their opinion of you: their own (V2-3) plus rule 5.1's carry from the dead vassal's opinion of you ("My mother served you well" / "My father died hating you").
   - **No heir:** the places become yours to give again through `World.offerRule` (V2-2's path for kin vassals), with the card's line "Sir Odo has died with no heir. Ashford is yours to give again."
   - **A kin vassal:** V2-2's rule stands (the place is yours to give again).
   - Herald for a vassal's death: one card. Log line for their heir taking up the place.
3. **A captain who dies** has no heir. His army takes its next commander (`assignCaptain`); his memory stays on his record. His friends (V2-3 ties) feel it by V2-3's rule for a friend's death; nothing else is written here.
4. **Old age's warning:** when your lord, your heir, or a vassal of yours turns old (V2-2's band, 55), the Your family box (or the vassal's line) says "old"; one log line, never a herald.

### 8. Your lord dies of age

V2-2 kept your lord from dying of age "until V2-6". Remove that skip: he dies at his `span` like anyone, through `succeed`. He starts at 30 and ages a year every 10 minutes, so this comes only in very long campaigns (V2-2's spans of 64 to 82 put it 5½ to 9 hours in).

### 9. Saves

One more save version than V2-5's. Its migration, on the raw save:
- every person of a great family but yours: `leaning` by rule 6.2 (the lord: his house's `trait`); every house but yours: `founded = trait`; every vassal: `grace = null`.
- **A V1 save whose house lord had already fallen** (the house record still has `lordAlive: false`, and nobody of its family has `died` as its lord): V2-2's migration rolled the family round the young lord as if he were the first. Turn it round once, before deleting `lordAlive`: the rolled lord becomes the dead father (`died = { at: 0, how: 'battle' }`), his eldest grown child becomes lord by `setHouseLord` and takes the saved lord's name (`H.lord`, "Young Edwin Varn" becomes "Edwin Varn"), with no carry, no grace and no herald. With no grown child, leave the house as it is. (V2-2's migration can do this instead; then this line finds nothing.)
- delete `taunts`, `blurb` and `lordAlive` from saved houses.
- every captain and vassal without them: `born` and `span` by rule 7.1, from their `pid` (aged as of the save's `time`; nobody may come out of the migration already past their span: raise it as V2-2's floor does).

## What the player sees

- **When your lord dies,** in this order:
  1. In battle, the existing line: "The Lord of Ashford has fallen!"
  2. **A herald card** (the big one): "The Lord of Ashford is dead", his portrait, "Struck down at Rookdale. Your sister Aelis of Ashford is lord of your house now." Then at most three lines: first your vassals who cool most ("Your vassal Sir Odo cools toward you (−13)"), then the biggest carried reasons, at most one a house: "Sir Hugh loved your brother: warmer to you (+6)" · "Lord Edric Varn hated him: cold to you still (−8)"; and last, when you have vassals: "Your vassals hold their lands of your house and will wait to see what you are." (orchestrator's ruling, 2026-11-29, for the creator to confirm: no promise that nobody ever rises.) One button, "Go on".
  3. The Your family box: the new lord on the first line, "Aelis of Ashford · lord of your house", and the next heir under her (or the stranger warning). Every name the game gives your lord ("The Lady of Ashford") follows.
  4. The People tab (V2-3): each person's reasons show the carried mark.
  5. The chronicle: "The Lord of Ashford fell at Rookdale, and Aelis of Ashford took up the lordship."
- **No heir of your blood,** shown before it matters, on the Your family box: "No heir of your blood: if you fall, a cousin from the cadet line will come, a stranger to all (−8)." And when it happens, the herald says "A cousin from the cadet line, Edmund, comes to take up your house. Nobody here knows him." **It is never a game over.** The campaign is lost only as V1 loses it.
- **When a house's lord dies:** V1's herald ("Lord Edric Varn is dead") gains the heir's leaning line when it changes: "Lord Robert Varn is lord of House Varn now, and he is no raider: expect fewer raids and more walls." The house card's "the raider" reads "the builder".
- **The heir's leaning on the family line** of every house card (rule 6.4).
- **A vassal's death and heir:** one herald; the vassal's line on the People tab with the new name.

## The bloat test

| New thing | Could it be a line on something that exists? |
|---|---|
| The succession herald | It is the herald card V1 uses for a house's lord; three lines and a button. |
| The heir's leaning | One word on V2-2's family line. |
| The risk lines | One line on the Muster row and one on the fight card. |
| "A stranger" | A reason on the hover, and a warning on the family box. |
| Carried love and malice | Reasons on the existing hovers. |

No new screen, button or number on a line.

## Rules that stay

- A lost battle is not death: the guard must fall first (rule 1).
- Houses' heralds, grudges and mourning on a lord's death; the 'father' grudge's weight.
- Nobody rises because of a death (rules 5.4, 5.6 and 5.7).
- The realm is the house's, not the lord's: nothing of the realm is lost by a death.
- `H.lord` and `FACTIONS[0].lord === 'You'` as V2-1 keeps them.
- What every temper does today, read through `H.trait`: no reader's numbers change, only which temper it reads.

## Numbers (`SUCCESSION_T` in `people.js`; every value a draft)

| Key | Draft | What it does |
|---|---|---|
| `guardWarn` | 0.25 | A lord's regiment under this share of its starting men: the battle warns once |
| `lordFate` | see below | What becomes of a lord after a fight |
| `resolvedDownLord` | 0.1 | In a settled fight his side lost half or more of: the chance he is down is the loss share times this |
| `carry` | 0.25 | Share of an opinion of the dead lord carried to the heir |
| `heirCarry` | 0.25 | Share of the dead lord's opinions the heir takes up |
| `carryMax`, `carryFade` | 10, 1800 s | Most a carried reason is worth; how long it takes to fade |
| `stranger`, `strangerFade` | 8, 2400 s | A cousin from the cadet line, a stranger to all |
| `graceFull`, `graceHalf`, `graceQuarter` | 600 s, 300 s, 300 s | The three steps of a vassal's grace after a succession, one after another (rule 5.6; decided by the creator) |
| `graceHalfShare`, `graceQuarterShare` | 0.5, 0.25 | The share of the fall added back in the second and third steps; the first adds it all (decided by the creator) |
| `childLord` | 5 | Vassals' mark while a child holds the lordship |
| `taught` | 0.25 | Share of the dead lord's skill gains the heir takes (V2-7) |
| `sameLeaning`, `leanWeights` | 0.5; raider 1, builder 1, turtler 1, schemer 1, merchant 1, hothead 1 | An heir takes after a parent; else one of the others |
| `mournBattle` | 900 s | A house's mourning after a death in battle (today's) |
| `captainAge`, `vassalAge` | [20, 38], [24, 50] years | Age when made |

**`SUCCESSION_T.lordFate`** (anyone of kind `'lord'`; the rest of each cell is "unharmed" where none is given):

| What happened | His side | Lord |
|---|---|---|
| Struck down (his guard dead to the last man) | held the field | killed 0.3, else hurt |
| Struck down | beaten | killed 0.5, else taken |
| Hurt (under half his hp) | beaten | taken 0.9, else hurt |
| Standing | beaten | taken 0.5 |
| Hurt | held the field | hurt |

## Checks (a new "Succession" group in `src/checks.js`)

1. While a lord rider's regiment has another living man, the lord's hp is at least 1 (in the bench, every step; soldiers in a duel are skipped). A duel between a lord and a captain on the bench ends within 60 seconds of battle time.
2. Every great house's `H.trait` equals its lord's `leaning`, and `FACTIONS[0].trait` is `'player'`; every person of a great family but yours has a leaning and nobody of yours has one; no house record has `taunts`, `blurb` or `lordAlive`.
3. After `succeed` on a throwaway world, for your house and for a house: the new lord was `heirOf` just before; `H.lordPid`, `H.lord` (and `'You'` for yours) agree; the dead lord is not alive and has `died`; every place, gold and charter of the realm is the same as before.
4. After `succeed`, every person who had an opinion of the dead lord has one of the new lord, and the carried reason is within `carryMax`.
5. **No automatic rebellion:** a throwaway world with three vassals at opinion `FACTION_ANGER + 2`, whose opinion of the dead lord was −40: after `succeed`, none has joined a faction and no faction ultimatum is set within ten minutes of ticking. Second case: a vassal at `FACTION_ANGER + 2` whose marks about the dead lord were +20 (gifts, "Ransomed me"), so that their fall is 20: the amount the faction rules add back reads 20 at 9 minutes after `succeed`, 10 at 12 minutes, 5 at 17 minutes and 0 at 21 minutes, the hover's minutes left agree with each step, and the vassal has not joined a faction in the first ten minutes. Third case (orchestrator's ruling, 2026-11-29, for the creator to confirm): a vassal's "Given" and "Knighted" marks read "Holds ... of your house" and "Knighted by your house" at the same weight under the heir and the heir's heir, a gift of the dead lord's no longer counts, a sworn house's holding stands under its own next lord, and a place no longer held drops its line.
6. A house whose lord's leaning changes: `deedOf` follows unless its deed is done; `tauntFor` reads the new leaning's lines.
7. Every captain and vassal has `born` and `span`; nobody has died of age before `firstAgeDeath`; your lord may die of age.
8. A vassal killed with a grown child at court: the child holds the same places as a vassal, same title; with nobody, the places are yours to give (`offerRule` called).
9. No succession code calls `w.rand()` (V2-1's check 10 numbers unchanged on a fresh seed until the first death).
10. An old save loads: every `tools/fixtures/save-v2-*.json` there is migrates with leanings, `founded` and ages, and a V1 fixture with a fallen house lord comes out with the dead father and the young lord as his child; a save and reload gives every person's leaning, age, `grace` and `died` back.
11. **Replaces V2-5's check 8** (a settled fight with a house's lord on the beaten side): over 50 fights on a throwaway world, he is never down when his side lost under half; when it lost half or more, he is down in roughly `lossShare × resolvedDownLord` of them and then killed or taken by `lordFate`'s "struck down, beaten" row; when not down, taken by its "standing, beaten" row; and never by `w.rand()`.

## Done means

- `checks()` 0 fails on a fresh campaign and the Lord, Count, Duke and King test worlds; the Succession group passes; V2-1 to V2-5's groups still pass.
- **The bench bar** (rule 1.5) met, with the table of 40 lost battles in the report.
- **Played by hand,** in your own clone on your own port: a field battle lost with your lord riding, his guard thinning (the line seen), and his capture; then, with the fate set by console to kill him for one fight (say so), the death: the herald with its three lines, the family box, the People tab's reasons, the chronicle; going on to play five minutes under the heir with no console error. A house's lord killed in a battle you fight, with an heir of a different leaning: the herald's leaning line, the house card's "the builder", the crown deed's herald if pressed. A cousin succession (heirs removed by console, said so): the stranger herald and the warning on the family box before it. A vassal's death with an heir and without (by console). Screenshots of each.
- A measured run, 10 passive seeds to 180 minutes: how many house lords died (battle, age), how many leanings changed, and that no seed lost a house to a succession alone.
- `DESIGN_NOTES.md`: "Succession": the guard rule and the lord's fate table, `succeed`, what the heir inherits, the carry, no rebellion, leanings and `H.trait` as a copy, vassals' heirs and old age.
- After the checking pass, export `tools/fixtures/save-v2-6.json` from the Duke test world with at least: a house whose lord succeeded with a changed leaning, a carried mark, a stranger cousin, a vassal under grace, a dead vassal's heir, captains and vassals with ages (list them in the report). Every later spec's "an old save loads" check loads it.
- The report says what was played by hand, what was set up by script, and what was not seen.

## Build order (`HOW_WE_BUILD.md` section 9: build the batch, then check the batch, then revise)

**Built after V2-3b and V2-5b have landed** (it changes `succeed`'s marks, V2-3b's ties and V2-5b's `fates`, `lordFell` and `hold`). One builder's batch. Commit and push after every step (`git pull --rebase origin main` first), so a stop loses nothing. **Do not load the game, run `checks()` or play between steps;** nothing here needs a mid-way check (V2-5a's bench already proved the rider list).

1. **The guard, the lord's fate and leanings.** Rule 1 in `battle.js` (`hurt`, the warning) and `fates`' lord column; `leaning`, `founded`, the rolls, `H.trait` as a copy, `TAUNTS` and `BLURB`, the deed rule, the heir's word on the family line; the save migration's leaning part. Commit.
2. **`succeed` and inheritance.** One function for every lord's death, yours included; rule 4; the carry, no rebellion and the grace (rule 5); the stranger; what the player sees. Commit.
3. **Vassals and captains.** Ages and spans, the migration's age part, a vassal's death and heir, a captain's death, your lord's death of age; the checks of the Succession group written. Commit.
4. **Check the batch, then revise.** One pass over the whole spec: the bench bar (rule 1.5), every check in the Succession group and `checks()` on a fresh campaign and the Lord, Count, Duke and King test worlds, the measured run, everything "Done means" asks to play by hand, with screenshots. Then fix what the pass found (tune `lordFate` and `guardWarn` to the bar here) and re-check only what changed. `DESIGN_NOTES.md`; the report. Commit.

## Art

None new. The herald uses the dead lord's portrait (V2-2's faces).

## Assumed of the other specs

- **V2-2:** `heirOf` for any family including yours, always naming someone (a cousin if needed); `setHouseLord`; widowing; `mournAge`; `roll`; your lord's span kept but not acted on. V2-6 widens ageing to captains and vassals.
- **V2-3** (pushed while this was written, `specs/V2_3_RELATIONSHIPS.md`): `opinionOf`, `met`, `markOn` with `kind`, grievances as marks, `houseOpinion` as the lord's opinion of your lord, the People tab, rivals from a killed father, and its day-one copying of marks in `setHouseLord`, which rule 5 replaces.
- **V2-4:** writes a hostage as V2-5's `hold` with `kind: 'hostage'`, and a ward as `ward`; a hostage or ward who becomes lord goes home free (rule 3.2), so V2-4's check 3 stands.
- **V2-5 (5a and 5b):** riders, `fates` and its table, `hold`, `free`, `seatRiders`, the field bench's rider option. This spec replaces V2-5's check 8 (check 11 here).
- **V2-7:** skills that grow, earned traits, your lord's `bent` and `lordName`. Rule 4.2 says what an heir takes of skills (a quarter); rule 6.6 that your heir takes the dead lord's bent. V2-8: raising a captain from the ranks gives `born` and `span` (rule 7.1).

## Decided by the creator (2026-11-28)

1. **The eldest child inherits, son or daughter alike:** "eldest child inherits, gender doesn't matter" (rule 3.1, rule 7.2).
2. **With no heir, a stranger cousin comes; never a game over:** "yes" (rule 5.5).
3. **A child lord:** "child lords cannot appear on the field" (rule 4.4, V2-5 rule 1.7); the vassals' small unease (−5) until he is grown stays.
4. **The grace after a succession steps down:** "vassal loyalty should only last 10 minutes at full loyalty buff because father then half that for 5 minutes, then half that for another 5" (rule 5.6: the whole fall for 10 minutes, half for 5, a quarter for 5, then nothing).

Also decided elsewhere, which this spec keeps to: lesser matches are approved, so an heir can always be had (V2-2); houses marry one another (V2-4: a tie that rested on the dead lord's marriage ends by V2-2's rule, rule 4.3); a friendship holds a house off war unless it first breaks the friendship by an open insult (V2-3; a succession does not break one, rule 5); the lord creator lets you be a woman (rule 4.5: the map's lord model reads `sex`; V2-7's `lordName`).

## Not answered, written on the recommendation

1. **How often an heir takes after a parent's leaning:** half the time; otherwise one of the other five, evenly. Lower makes the map change more; higher keeps each house more itself.
2. **Your lord dying of old age,** five and a half hours or more into a campaign: yes, since everyone else does; it will seldom happen.

## Where the spec is silent

Choose the simplest thing that keeps the goal, and list every such choice in the report. Choices already made here, for the reviewer:

- Only lords have the guard rule; kin, captains and vassals fall by their hp as V2-5 has it.
- Your house has no mourning timer and no leaning; your heir takes the dead lord's bent.
- Only vassals have the grace (rule 5.6); houses' standing with you follows the heir's own view at once, since a house's war is its lord's choice, not a rising.
- A house's grievances pass whole to its next lord; every other mark stays with its holder, and only a quarter of the dead lord's standing is carried.
- A crown deed already done is the house's word and outlives the lord who gave it.
- A vassal's title passes to their heir with the land.
- Norrhold's king, jarls, the outlaw king, the pretender and sellswords have no succession and do not age.
