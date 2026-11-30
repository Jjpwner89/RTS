# Spec: the crown costs deeds

Fable, 2026-11-28. Approved by the creator. Second draft, after an independent read against the code (the findings are folded in; where this draft names a file or a field, the reader found it there). Source: IDEAS 2.6; the late-game scout (crowned from the Duke test world in five clicks and 300 gold by "gift, then ask them to back your claim"); the journey notes ("the crown is a count of places, not a moment").

## Why

The top of the climb should be the tallest wall in the game, seen from far off and climbed in the player's own order. Today it is a threshold (Kingsbridge and half the realm, or enough houses "backing" you, which gifts buy), and the last act has no shape.

The goal: **the crown is won house by house, each by a deed in that house's own character or by beating it, and it ends in one fight for Kingsbridge whose size is the measure of how you won.**

## The rules

### 1. Pressing the claim

- From the rank of Duke, the realm panel offers **Press your claim to the crown**. It is the player's choice of moment, offered once, and cannot be taken back. It stays pressed whatever your rank becomes.
- The card that confirms it shows each living great house and how it would answer now. It calls the same one function that fills the Claim box (`claimStand(w, h)`); there is no second copy of that reckoning.
- Until it is pressed nobody is crowned by any route. The league against a too-strong player forms by its existing rule, as now.
- A deed done before the claim is pressed counts. Pressing is a real choice: early means the whole realm at once; late means fewer enemies and a pretender drawn from the cold backers. Say so in DESIGN_NOTES.

### 2. The realm answers

Each living great house answers **at once**, all on one card ("The realm answers"), and its stand is kept on a new **Claim** box in the Realm screen's overview (`realmscreen.js`). Keep each house's state in one new record, `d.claim = { stand, deed, done, broken }`. (Do not reuse `d.broken`: it already counts your broken words.)

**After pressing there is no standing aside** (the creator, 2026-11-28: "a house should either be your vassal or your enemy at that point").

- **Backs you:** your vassal house, a house that has knelt, or a house whose deed was done before you pressed (and that you are not at war with at the press).
- **Stands against you:** every other living great house. It joins the league at once (rule 4).
- The confirm card says: "Every house that does not back you will take the field against you."
- **Before pressing**, a deed done is remembered and shown in the Claim box as "Will back you", but it protects nothing: that house behaves by its ordinary rules. Declare war on it or break your word to it and the deed is lost.
- **After pressing**, a house against you comes over in three ways only: the league's host broken (every member broken), the war term, or the knee. Peaceful deeds must be done before pressing.
- **Only after pressing** does a backing (or broken) house keep peace with you.

### 3. Deeds, never gifts

Each temper belongs to one house. Its price is a deed, said in its lord's voice and shown with progress in the Claim box. `canBack` (diplomacy.js) becomes true only by a deed done, the war term, or the knee. Remove the "Ask them to back your claim" action and every gift or opinion route to backing.

| House (temper) | The deed | In their words |
|---|---|---|
| Dunmore (hothead), Varn (raider) | A **trial of arms**: meet all their strength in one battle, by appointment (below) | "Beat me in the field and I'll follow a better soldier." |
| Stonemere (turtler) | Take one of their walled places by storm or siege. Hand it back at the peace and they back you warmly (opinion +30) | "Take one of my walls. Then I'll believe you can hold a kingdom." |
| Carrow (builder) | A marriage tie with their house, and a cathedral standing in your lands | "Kings build. Show me what you have built, and bind our houses." |
| Penhallow (merchant) | The great market at Kingsbridge open, and twenty minutes of unbroken peace with them since it opened | "Open the roads to trade, and keep them open." |
| Wyndham (schemer) | Two other houses backing you by their deeds or the war term (not by the knee) | "I back winners. Be one." |

- **Any house** can instead be brought to it by war: a new peace term, **Acknowledge my claim** (key `claim`; the key `back` already means returning a place), at a war score of 55, accepted on the same rule as a place. A house that kneels backs you.
- **If a house's deed cannot be done in this world** (no walled place left, the marriage barred for good, fewer than two other houses alive, no host it can field), the house names the war term as its deed. Every house therefore always has a deed that can be done.
- A deed done in a war counts when that war ends, in any peace, if that is before you press.

**The trial of arms** (the creator, 2026-11-28: "why would i do the beat in field instead of just taking all their land? like they should come with a big army if they are doing that"). Dunmore's and Varn's deed has a button in the Claim box, **Meet them in the field**, offered before pressing only. No war is declared and no place changes hands.

- The house names a field (open ground on the road between its seat and your nearest place) and a time (6 minutes). A herald, a Needs you line and a map marker say where, when and about how many.
- It brings everything as one host under its lord: its field armies, its ban in every place, and at least half of every garrison. Short of 0.8 of your total force (what a muster could call, and never less than all you have under arms; counted once, when you accept), it draws more from each garrison, never more than 80% of any. This floor is how hard it tries: it never creates a soldier. Within one army's size.
- You bring what you choose. An ordinary field battle, by hand or auto-resolve, when both are there at the time (or sooner, if you say so). Not there when the time runs out: you have refused.
- **Win** and it backs you (will back you, if not yet pressed): opinion +20, no grudge for the dead, its men go home. **Lose, or do not come**, and the deed is closed for 20 minutes (and if you did not come, it thinks less of you).
- The card says why to choose it: one battle against their whole strength at once; their lands and the rest of their people left whole, so fewer die-hards than a house beaten into it by war; no war grudges; no fear raised in the other houses.
- A house with under 100 men in all has no trial: its deed is the war term.
- **Two exceptions to the player's rules, cleared by the creator on 2026-11-28 and only these:** for this battle the house can always call its ban, whatever its purse (it pays what it can); and for 5 minutes after it **a truce of honour** keeps anyone new from attacking either side (no new war, pounce or hideout raid), while a war already on goes on. Pressing your claim ends your truce.

- **Backing won by a deed or the war term lasts** until you declare war on that house or break your word to it. Opinion alone never ends it. (Today `thinkDiplomacy` drops backing below opinion 15 or at war; that must not apply to a deed's backing, or every deed won by fighting is undone at the next think.)
- Record the deed where its event fires (`d.claim.done`); the war book keeps only eight entries and cannot be the record.
- The palace no longer counts toward the crown ("one house fewer need back" goes, with its text). The champion's duel is not a deed.

### 4. The league

- The houses that stand against you league at once, however many there are; **one house alone raises its own host by the same rule** (today a league needs two). Each member pays for its levy as ever: joining is forced, what it sends is not.
- The host's target is Kingsbridge if you hold it, else your seat. It gathers at the member place nearest that target, and its members share their food so it does not starve on the march (the creator, 2026-11-28): one pool of what their places can spare, keeping its carts full while it musters, loading them for the length of its road as it marches, and sending supply wagons after it by the ordinary rule if it runs short. With every member short, it goes hungry.
- **Members bring what they have.** Their men already in the field (hosts, raiders, bans out) march to the league's host and fall in with it. A house joining while the host gathers sends its share and calls its ban; a host still gathering at the press gathers afresh from it.
- **Before walls** its host follows the ordinary rule: engines if its houses have them; it storms, or gives up after six minutes with no way in.
- **While the claim is pressed the league does not wear out,** and buying it off or making a separate peace with one member buys the truce and nothing else: those houses still stand against you.
- **Break its host and every member is broken** (`d.claim.broken`): it makes peace, declares no war on you and joins no league until you are crowned.
- If the host cannot muster three times running, the league ends and each member fights its own war; each is then resolved by the war term, the knee, or the loss of every place.

### 5. The fight for Kingsbridge

- The crown needs **Kingsbridge held** and **every living great house backing or broken**. When every house is resolved and one of them holds Kingsbridge, it hands the city to you (ceded as by terms: no grudge).
- When both are true, **the pretender rises**: the die-hards of the houses that back you coldly march on Kingsbridge under a named pretender.
  - From each backing house whose opinion of you is under 30, a share of its garrisons leaves to join him: (30 − opinion) / 100 of them, at most 0.4. They are real men, taken from those garrisons, and they do not go back.
  - They gather and march as one host under the outlaws' side (`w.bandits`: it is already at war with everyone and needs no new faction), led by a named captain as the outlaw king is (`src/world/outlaws.js`); reuse that host, its banner, herald and road. They eat as any host does.
  - A realm won by deeds and warmth sends few; one won by beating houses in the field sends many, because a beaten house backs you coldly. The herald announces the real count.
- **Under 100 men, nobody comes:** the herald says the die-hards stayed home, and you are crowned at once.
- **The stand ends when the pretender's host is beaten or turned back,** wherever you meet it. You must hold Kingsbridge until then. If his host has not reached the city within twelve minutes of setting out, it breaks up.
- He takes the engines his houses have standing by. **If he camps before Kingsbridge for 8 minutes without storming, his host breaks up from hunger**, announced, and you are crowned.
- Then you are crowned: the coronation card follows as now (its "how" line says by deeds or by the sword), then Part 2.
- Lose Kingsbridge during the stand and the stand ends; take it back and the pretender must be beaten still.
- A sword crown with every house against you has no pretender: its last fight is the league's host at Kingsbridge, and beating it crowns you when the city is yours.

### 6. What is removed

- The crown by "hold Kingsbridge and half the realm" (`checkEnd`), by gifted backing, and by the palace.
- The automatic crowning the moment a number is passed.
- The goal text "hold Kingsbridge and half the realm, or win every house" (goals.js).

## What the player sees

- Goals from Duke: "Press your claim to the crown", then "Win the houses or break them" (with the count), then "Hold Kingsbridge" (naming the host that is coming and its size).
- The Claim box: each house, its stand, its deed in its own words with progress (after pressing, for a house against you, the war score toward the term). Before pressing, the same box shows who will back you and who would take the field.
- Heralds for the answers, each deed done, the league's host, the pretender's rising with his count, and the crowning. The chronicle writes each.

## Numbers

One exported table, `CROWN_T`: the war term's score (55), the merchant's peace (20 minutes), the warm hand-back (+30), the cold line (opinion 30), the share cap (0.4), the smallest pretender's host (100), his time to arrive (12 minutes), the failed musters that end a league (3), the trial of arms (`CROWN_T.trial`: 6 minutes to the field, 20 minutes' rest, +20 respect, -10 for not coming, no trial under 100 men, a floor of 0.8 of your total force, half and at most 80% of a garrison, 300 s of truce), the pretender's camp (8 minutes).

## Checks (a "The crown" group)

1. No gift, alone or repeated, makes a house back the claim; each deed done does; the war term does.
2. Nobody is crowned before the claim is pressed; pressing is offered only from Duke and only once.
3. Every living great house has exactly one stand, and one deed that can be done in this world (its own, or the war term). Once pressed none stands aside: each backs you or is in the league. No peaceful deed counts after the press, and a deed done before protects nothing.
4. A house whose deed was a battle still backs you two minutes after the peace, whatever its opinion.
5. The league forms at once from the houses against, paying for its levy; a single house against you raises a host; the host broken marks every member broken.
6. Buying off the league during a pressed claim leaves its members against you; the league does not wear out.
7. The pretender's host is exactly the men taken from the cold backers' garrisons, is announced with that count, and under 100 does not march.
8. The Duke test world cannot be crowned by gifts (the scout's five clicks fail).

## Build order (commit and push after each)

1. `CROWN_T`, `d.claim`, `claimStand`, pressing the claim, the answers card, the Claim box; the old routes to the crown removed; checks 1 to 3.
2. Deeds recorded where their events fire; backing that lasts; the war term; check 4.
3. The league under a pressed claim (one house, no wearing out, no buying out, broken); checks 5 and 6.
4. The pretender, the stand, the hand-over of Kingsbridge, the crowning; check 7.
5. Goals, heralds, chronicle, How to play, the coronation line; check 8.
6. DESIGN_NOTES "The crown costs deeds", with the table.

## Done means

Played on the Duke test world, twice: a crown by the sword (press early, break the league's host, take what is left by the war term) and a crown mostly by deeds (do three deeds, press late, meet the pretender). Report how long each took, **the size of the league's host and of the pretender's host against the men you could muster**, and whether either felt flat or cheap. Do not make any host bigger to fix that; report it. Screenshots of the confirm card, "The realm answers", the Claim box and the pretender's herald. `checks()` 0 fails on lord, count, duke and king (the King test world must still build). Say plainly what was played by hand, what was set up by script, and what was not seen.

Where this spec is silent, choose the simplest thing and list it.
