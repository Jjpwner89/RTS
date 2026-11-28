# Spec: the crown costs deeds

Fable, 2026-11-28. Approved by the creator. Source: IDEAS 2.6; the late-game scout (crowned from the Duke test world in five clicks and 300 gold by "gift, then ask them to back your claim"); the journey notes ("the crown is a count of places, not a moment").

**Build this after `specs/WARS.md` and `specs/HOUSES.md` have landed:** it uses the war record and terms, and it needs houses that can afford to fight.

## Why

The top of the climb should be the tallest wall in the game, seen from far off and climbed in the player's own order. Today it is a threshold (Kingsbridge and half the realm, or enough houses "backing" you, which gifts buy), the league forms by itself on a count of places, and the last act has no shape.

## The shape

### 1. Pressing the claim

- From the rank of Duke, the realm panel offers **Press your claim to the crown**. It is the player's choice of moment and cannot be taken back. The card that confirms it shows each great house and how it is likely to answer, so the choice is informed.
- Until it is pressed nobody is crowned by any route, and the league against a too-strong player forms by its existing rule (size and fear), as now.

### 2. The realm answers

Within a minute each living great house answers, shown together on one card ("The realm answers") and kept on a new **Claim** box in the Realm screen's overview:

- **Backs you** if it is already bound to you: your vassal house, or its deed already done.
- **Stands aside** and names its **deed** (below): do it and the house backs you.
- **Stands against you** if it hates you (opinion, grudges), fears you by the league's reasons, or is itself contending for the crown. It joins the league.

A house that stands aside may turn against you if you wrong it, and one that stands against you can still be won by its deed or beaten.

### 3. Deeds, never gifts

Each house's price is a deed set by its temper, said in its lord's voice and shown with progress. Gold may be part of a deed; gold alone never is. `canBack` is true only when the deed is done.

| Temper | The deed | In their words |
|---|---|---|
| Hothead, raider | Beat their great host in the field in a war, or win the champion's duel they offer | "Beat me in the field and I'll follow a better soldier." |
| Turtler | Take one of their walled places by storm or siege (keeping it or handing it back; handing it back wins them warmly) | "Take one of my walls. Then I'll believe you can hold a kingdom." |
| Builder | A marriage tie with their house, and a great work standing in your realm (the cathedral or the palace) | "Kings build. Show me what you have built, and bind our houses." |
| Merchant | The great market at Kingsbridge reopened, and a payment sized to your purse | "Open the roads to trade and make it worth my while." |
| Schemer | Two other houses already backing you, or the house they hate brought to terms in a war of yours | "I back winners. Be one." |

- **Any house** can instead be brought to it by war: a new peace term in the war list (`specs/WARS.md`), **Acknowledge my claim**, at a score of 55; and a house that kneels backs you.
- If a deed cannot be done (no walled place left, no house they hate alive), the house names the next deed on its list; the table gives each temper a second.
- A deed done before the claim is pressed counts.

### 4. The league

The houses that stand against you league at once (the existing league code: one host gathered from all members, announced, marching on your best place; here its target is Kingsbridge if you hold it, else your seat). No free men and no free gold: each member pays for its levy as ever. Break the host and every member is counted **broken**: it makes peace and will not stand against the claim again.

### 5. The stand at Kingsbridge

- The crown needs **Kingsbridge held**, and **every living great house backing, kneeling or broken**.
- When both are true, the last act begins: **hold Kingsbridge for eight minutes.** Whoever still will not have you comes for it in that time:
  - any league host not yet broken, and
  - **the pretender's host**: the die-hards of the realm under a named pretender (the kin of the house that likes you least, or your sourest great vassal), raised from each house that backs you only coldly, a share of its men by how cold. A realm won wholly by deeds and warmth sends a small host; one won by the sword sends a large one. Its size is announced with the stand.
- Hold the city with the pretender beaten or the time run out and you are crowned: the coronation card (largesse, tournament, pardons) follows as now, then Part 2.
- Lose Kingsbridge during the stand and the stand ends; take it back to begin again.

So a diplomat's crown is possible, and it still ends in one great fight for the city.

### 6. What is removed

- The crown by "hold Kingsbridge and half the realm" and by gifted backing, and the "half" count as a win rule. (Houses contending for the crown themselves keep their own rule for now; say so in DESIGN_NOTES.)
- The automatic crowning the moment a number is passed.

## What the player sees

- Goals from Duke: "Press your claim to the crown", then "Win the houses or break them" (with the count), then "Hold Kingsbridge" (with the clock and the hosts coming).
- The Claim box: each house, its stand, its deed and progress, what it would do if you pressed now (before pressing).
- Heralds for the answers, each deed done, the league's host, the pretender, the stand's start and end. The chronicle writes each.

## Checks (a "The crown" group)

1. No gift, alone or repeated, makes a house back the claim; each deed done does; the war term does.
2. Nobody is crowned before the claim is pressed; pressing is offered only from Duke and only once.
3. Every living great house has exactly one stand and, if aside or against, one deed that can be done in this world.
4. The league forms from the houses against, at once, paying for its levy; its host broken marks every member broken.
5. The stand begins only with Kingsbridge held and every house resolved; it lasts eight minutes; the pretender's host is the size the rule gives and is announced; losing the city ends it.
6. The Duke test world cannot be crowned in fewer than the deeds (the scout's five clicks fail).

## Done means

Played on the Duke test world on a real screen, twice: a crown by the sword (press early, break the league's host, hold the city against the pretender) and a crown mostly by deeds (do three deeds, press late, hold the city against a small pretender's host). Report how long each took, the size of each great battle, and whether either felt flat. Screenshots of the confirm card, "The realm answers", the Claim box and the stand. `checks()` 0 fails on lord, count, duke and king (the King test world must still build). DESIGN_NOTES "The crown costs deeds". Say plainly what was not seen.
