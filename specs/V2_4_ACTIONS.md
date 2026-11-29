# Spec: what you do with people (V2-4)

Opus, 2026-11-28, for a Sonnet builder. Source: `V2_V3_DESIGN.md` ("What you do with characters": the table, "the creator likes every option below; build them all, the first six first", and "random events use the same people and ties"), `V2_V3_BUILD_PLAN.md` V2-4. Its questions decided by the creator on 2026-11-28 (last section); not yet reviewed by a second designer. **Needs V2-1, V2-2 and V2-3 built first.** It uses V2-3's `opinionOf`, `markOn`, bonds, slights, `w.ties`, `tieOf`, `illWill` and the People tab (`specs/V2_3_RELATIONSHIPS.md`), and V2-2's matches, `married`, `heirOf`, ages and `roll` (`specs/V2_2_FAMILIES.md`).

## Why

- The design's table, in the creator's grouping:

| Group | Action | What it does | What it costs |
|---|---|---|---|
| Bond | **Feast** | Lifts opinion with everyone invited, more if your lord hosts in person | Gold and food; those left out notice |
| Bond | **Ride together** | Shared battles build friendship | They risk wounds, capture or death |
| Bind | **Marriage** | Ties two named people and their families | A dowry; bound against warring on their kin |
| Bind | **Foster a child** | A rival's or vassal's child grows up at your court, fond of you; the parent is held to good behaviour | Harm to the child is a lasting grudge |
| Bind | **Take a hostage** | Kin as surety after a war; a peace term | They resent it while it lasts |
| Stand | **Back them in a feud** | Take a friend's side | His rival becomes yours |
| Bond | Gift, honour before the court | As today | As today |
| Bind | Grant land or a seat | As today | As today |
| Stand | Stand surety; ransom or release a captive; duel | Vouch for a word or debt; sell back or free; settle in person | Pay or lose face if they break it; gold or goodwill; a wound |
| Hard | Demand; arrest or banish; shame or accuse | By right; remove one who turned; call out a wrong | Opinion; everyone watches; it rebounds if not believed |

- **Today** (`main`, 2026-11-28):
  - To a house you can send a gift, propose an alliance or marriage, demand tribute, call a sworn house and declare war (`diplomacy.js` `actions`, `act`).
  - To a vassal you can gift, honour, grant, seat, demand, arrest, pardon, banish, match and judge or reconcile a feud (`vassals.js` `interact`, `world.js` `vassalAct`).
  - Ransom is a card (`captains.js` `tickRansoms`). A duel is a challenge in battle (`battle.js`, "champion duels").
  - Nothing at all can be done to a house's kin. Houses do none of it to one another.
- The creator's standing rules for this: "Every relationship can be managed in full from the Realm screen"; "I don't want … a mini game"; "maybe we don't want too many features to become bloat"; and from the build plan, "forty characters must not be busywork: design the default and the group action before the single case".

**The goal: a short set of actions on people, each one decision with a cost that bites, the group version first, which the houses use on one another by the same rules, so that the ties of V2-3 can be made, used and broken on purpose.**

## 1. Where every action lives

- **A person's page** in the People tab (V2-3 section 7.1) gets one row, "What you can do", under the reasons. It shows only the actions that apply to that person now. An action that applies but cannot be done now is greyed, with its reason as the tip, as the vassal page's buttons are today. A vassal's page keeps every button it has.
- **Hold a feast** is one button at the top of the People tab, beside V2-3's counts line.
- **Take a hostage** is a row in a war's terms (the Houses tab's Make terms, `peace.js` `termsFor`).
- **Stand surety** for a peace is on the page of a lord whose house is at war with another house.
- Nothing gets a new screen, a new tab or a new map button.

All new rules live in a new file, `src/world/court.js`. Every number is in `COURT_T` (section 9). Every roll by a house is `roll(w, lord.pid, k)` (V2-2), never `w.rand()`. The event cards of section 6 draw with `w.rand()` as every event does.

## 2. The six actions

### 2.1 Feast (one action for many people)

- **Who holds one:** any side's lord, at its seat (yours: `FACTIONS[0].seat`, else your home), while the seat is not under attack or besieged. At most once per `feastEvery` (15 min) for you; a house at most once per `feastEveryHouse` (30 min).
- **Who comes, by default:**
  - everyone at your court aged `kinAge` and over (your family, kin vassals included);
  - your vassals who are free and hold land;
  - and your captains who are not prisoners.
  - No house is asked unless you tick it. Each known great house at peace with you whose lord is not your rival can be ticked; its lord and every member of its family aged `kinAge` and over come.
  - A house whose lord's opinion of you is below `feastDecline` (−10) declines. Its people cost nothing, and the sheet says so.
- **Cost:** `feastBase` (50) gold plus `feastGold` (8) gold a guest, and `feastFood` (3) food a guest from the seat's stores (`t.free('food') + t.free('bread')`, food first). Short of either, the button is greyed with what is short.
- **What it gives:**
  - Each guest holds a mark about the host's lord: "Feasted at your table", `feastWarm` (10), fade `feastFade` (30 min), times `feastHosted` (1.5) if the host's lord is at the seat in person. For you, that means your lord rides with no army (`a.lord !== 0` for every army). For a house, that its lord rides with none.
  - A later feast replaces the earlier mark rather than adding to it: one feast's warmth at most.
  - A feast never makes a bond (V2-3: feasts warm, they do not make friends).
- **Those left out notice:**
  - A vassal of yours you untick holds "Left out of your feast", `leftOut` (−8), fade 30 min, as a **slight** (V2-3 3.2).
  - A known house at peace whose lord's opinion of you is 0 or more, left out while another house is asked, holds "Not asked to your table", −3, fade 15 min.
- **Rivals at one table:** two guests who are rivals (or a guest and the host) each hold "Feasted beside {name}", −5, about the other, and their feast warmth halves. The sheet says it before you commit.
- **The sheet.** It is a card in the People tab, the Muster's idea made small: one decision, the cost and the gain shown before you commit.

> **Hold a feast at Ashford**
> Your court 4 · your vassals 6 · your captains 3 · House Carrow 6 (19 guests)
> 202 gold · 57 food (Ashford has 240)
> Each guest +15 toward you for 30 minutes (you host in person)
> Sir Odo and Dame Maud are rivals: both will be the worse for it.
> Lord Varn would decline.
> [Hold the feast] [Choose guests] [Not now]

  "Choose guests" opens ticks on the same card: one per house that may be asked, and one per vassal, all of your own ticked. Your family and captains are not on it: they always come.
- **Houses feast by the same rule** (section 5): the lord of a house holds a feast at its seat and asks the houses at peace with it whose lords' opinions of him are at least 0. That includes you: your lord and family are guests, and the log says "Lady Carrow feasted the realm at Carrow. Your sister Aelis was among her guests." Their warmth for her is your people's, by the same mark.

### 2.2 Ride together (no button)

Riding together is choosing who goes with a host. The button for it is V2-5's Muster row ("who rides with this host") and, until V2-5, your lord's "Ride with this army". V2-4 adds two things to it:

- **The bond is the reward** (V2-3 3.1): everyone who fights on one side in a battle and lives holds a bond of every other. Two bonds and opinion at least 30 each way make friends.
- **Say it where the choice is made.** Wherever a person is chosen to ride (the Muster row in V2-5; the army panel's "Ride with this army" now), the line forecasts the tie:
  - "Rides beside Captain Hale: one more battle and he is your friend" when this would be their second bond and their opinions are past `friendAt`;
  - "Captain Hale and Sir Odo are rivals: Sir Odo will not march with him" (V2-3 R1).
  - Write it in `rideNote(w, person, host)` in `court.js`, for V2-5 to call.
- **The risk is the existing one:** wounds and capture for your lord, death and capture for captains (V1), widened to anyone by V2-5. Nothing here adds a risk.

Houses ride together by the same rule already: their lords ride their hosts (`captains.js`, `a.lord = a.side`), and league victories bond their lords (V2-3).

Two rulings of the creator (2026-11-28) bound it. **Your lord rides with a host only when you tick it** ("Ride with this army", later the Muster row); nothing here sends him. **A lord who is a child never appears on a field of battle**: a house whose lord is under `ADULT` sends its hosts under their captains (`a.lord` stays unset), so a child lord makes no battle bonds and is never challenged to a duel (event 6). Riding together is for grown people only.

### 2.3 Marriage (V2-2's matches, now between any two houses)

V2-2 built matches between named people of your house and a house, vassals' matches, and lesser matches. V2-4 lets **houses marry one another**, by your rules:

- `married(w, a, b)` (V2-2's `married(w, h)` widened): a living couple of whom one is of family `a` and the other `bornOf === b`, or the other way, and the tie not betrayed (V2-2's `betrayed` flag, now kept per pair of houses as `w.betrayed[key(a, b)]`; yours stays `w.dip[h].betrayed`). `married(w, h)` stays as `married(w, 0, h)`.
- **What a tie between two houses does is what yours does** (V2-2 rule 6): the +40 standing line each way (V2-3 1.2's "Your houses are joined by marriage", now "any side"); the house never chooses war on the other (`mayWarOn` false), unless its lord is the other's lord's rival (2.6, and V2-3 R2); and no league between them against each other (`leagueReason` gives none).
- **A house proposes** to another when its lord's opinion of the other's lord is at least 45 (V1's line for proposing to you), at most once per `courtEvery` think, with V1's chance: always for a schemer, else `roll < 0.5`.
- **The other accepts** when its lord's opinion of the proposer's lord is at least 25 (V1's line for taking yours) and the proposer can pay `dowryFor(w, other)` beyond its reserve (section 5).
- **Who marries whom** is V2-2's default match from each side, and **who moves** is V2-2's rule.
- **The wedding ends any rivalry** between the two lords (V2-3 3.3).
- Heralds: a match between two houses you know is a log line and a chronicle entry: "House Varn and House Carrow are joined: Robert Varn weds Edith Carrow."
- **Bound against warring on their kin.** Your war on a house married to you is a betrayal, as V2-2 says. Every married-in spouse at your court who was born of that house also holds "You made war on my family", −20, as a slight.

### 2.4 Foster a child

- **Whose child:** any child aged 4 to 15 (V2-2's child band) of a house's family, or of a vassal of yours if V2-2 gives vassals children, who is not yours, not fostered and not held.
- **Asked from** the child's page: "Offer to foster Hugh at your court". The child's house lord (or, for a vassal's child, the vassal) agrees when his opinion of you is at least `fosterAsk` (25), or `fosterHeir` (40) if the child is his heir. If not, the button is greyed: "Lord Varn would not trust you with his son."
- **Cost:** no gold (the design's cost is the harm below; see "For the creator").
- **While the child is with you** (`child.ward = { by: side, since }`; the child lives at your seat; `side` and `family` stay its own):
  - The child holds "Raised at your court" about your lord. It is one mark whose `n` grows by `fosterGrow` (2) a minute, up to `fosterMax` (30), and does not fade while the child is there.
  - Its house's lord (and the parent, if another) holds the standing line "{name} is at your court", +`fosterParent` (10).
  - **The parent is held to good behaviour:** the child's house will not declare war on you, pounce on you or league against you while the child is with you (`mayWarOn` and `leagueReason`, beside V2-3's F1). A league forced on it by your pressed claim (`claimLeague`) is not its choice: the child goes home first, and nobody holds a grievance.
- **Grown** (age ≥ `ADULT`): the child goes home. The mark becomes lasting: `fosterLasting` (20), fade `Infinity`. If the child's opinion of your lord is at least `friendAt`, they are friends at once ("raised at your table"); no bonds are needed. Herald: "**Hugh Varn is grown,** and rides home to his father. He will remember your hall."
- **Harm is a lasting grudge.** A ward who dies at your court, of illness (section 6) or of anything, gives:
  - its house's lord a grievance of the new kind `harm`, `harmN` (30), fade `Infinity`: "{name} died in your keeping";
  - the rest of its family the same at `kinShare`;
  - and the lord a slight (V2-3), so rivals.
  If **you** make war on the ward's house while the ward is with you, the ward goes home at once and its lord holds `harm` "You made war while my son was at your table", `harmWar` (20), fade 3600: a betrayal for friends (V2-3 3.3).
- **Ending it:** "Send Hugh home" on the ward's page: no cost; his father holds "Sent home in good health", +5, fade 900. A house whose lord's opinion of you falls below 0 asks for the child back; the child goes home, said in the log, with no grievance.
- **Houses foster by the same rule** (section 5). When a house asks to foster **your** child, a card asks you. Accept: your child goes to their court, and **you** are held to good behaviour toward them by your own word. If you make war on them while your child is there, the child comes home and you have broken your word (`d.broken += 1`, and the realm's −10, as V1's `act 'war'` on a truce). The asking house's lord holds "Trusted us with your child", +10, while the child is there. Decline: "Turned away", −3.

### 2.5 Take a hostage (also a war term)

**A term of peace,** added the way `claim` was added. Change each of these places in `peace.js` and `warbook.js`:
- The comment list of terms at the top of `peace.js`: "`hostage` the other sends a grown kin to the proposer's court as surety, for a time".
- `WAR_SCORE.need` (`warbook.js`): `get hostage() { return COURT_T.hostageScore; }` (40: between tribute and a place), as `claim` reads `CROWN_T.warTerm`.
- `termCheck`: a new branch. `to` must have someone to give: `hostageOf(w, to)` in `court.js`:
  - the eldest grown, free kin at its court who is neither its lord nor its heir;
  - else its heir, if the heir is not its lord, at any age (the eldest child, son or daughter alike, V2-2). A child heir held as a hostage lives at the holder's court like a ward and, as a child, is never on a field;
  - else nobody: "They have nobody to send".
  - For you as the giver, your kin by the same rule (never your lord).
- `VALUE`: `hostage: T.need.hostage`; `worth()` takes it as it takes `tribute` (a hostage is worth less than a place, more than gold).
- `wouldAccept`: add `'hostage'` to the list a side behind takes when the score buys it (`['white', 'tribute', 'back', 'place', 'knee', 'claim']`).
- `words`:
  - you, taking one: "they send Odo Varn to your court as surety for 30 minutes";
  - giving one: "you send your sister Aelis to their court as surety for 30 minutes";
  - two houses: "{B} sends Odo Varn to {A}'s court as surety".
- `makeTerms`: `else if (term.kind === 'hostage') giveHostage(w, to, from)` (`court.js`).
- `demands`: after the `back` terms and before `tribute`, `{ kind: 'hostage' }` when `hostageOf` names someone. So houses ask it of houses, and of you, by the one rule.
- `termsFor` (your list): a row "They send a hostage: Odo Varn (30 min)", with `T.need.hostage`.
- `proposal`: unchanged. A house ahead of you may now set a hostage as its terms through `demands`, and the quote is "Send me your sister, and we are done." (a new line in its `quote` choice).

**What a hostage is:**
- `person.held = { by: side, until: w.time + COURT_T.hostageTime, since }`. They live at the holder's seat. `side` stays their own.
- They hold "Held as surety", `hostageResent` (−15), about the holder's lord, fading over the hold: they resent it while it lasts. It is not a slight.
- Their lord holds the standing line "Holds my brother", −5, while it lasts.
- **The giver is held to good behaviour** for the whole hold: the giver's house will not declare war on the holder (`mayWarOn` false).
- If the giver breaks it anyway (you can, a house never chooses to), the hostage stays at the holder's court until a peace frees them (until V2-5 makes them a captive to ransom), and the giver has broken its word: for you, `d.broken += 1` and the realm's −10 marks; for a house, a `broke` grievance on the holder's lord and "Broke his word to {house}", −10, on every other lord.
- If the **holder** attacks the giver while holding, the hostage goes home at once and the holder has broken its word, the same way.
- **Home:**
  - When `until` passes, the hostage goes home, said in the log, or by herald if they are yours.
  - **Send home early** on the hostage's page is a favour: a bond between the hostage and your lord ("Sent home before his time"), and their lord holds +10, fade 1800.

### 2.6 Back them in a feud

- **A feud** here is any rivalry (V2-3) between two people you know. V1's vassal feud (`v.feud`) is one kind, and its "Judge for …" buttons stay as they are: judging is backing.
- **On the page** of a person who has a rival you know, and who is not your rival and not at war with you: "Back Lady Carrow against Lord Varn".
  - Lady Carrow and your lord: a bond both ways (a favour kept), and she holds "Took my side against Varn", `backWarm` (15), fade 40 min.
  - **His rival becomes yours:** you and Lord Varn are rivals at once (V2-3: R1 and R2 now bind him toward you), and he holds "Took Carrow's side", −15, as a slight.
  - Backing is not a war. If Carrow is at war with Varn, nothing else follows.
  - Once a pair; greyed after: "You have taken her side already."
- **Houses back by the same rule:** when a rivalry forms (V2-3 3.2) between two people, every lord who is a friend of one of them, and whose opinion of the other is at most `backAt` (10), backs his friend: the same marks, bonds and rivalry. This runs once, at the moment the rivalry forms. V2-3's cap of three rivals stops it spreading further.
- **You can be backed against:** when you gain a rival, a lord who is his friend and thinks little of you takes his side. The herald says so once: "**Lady Wyndham takes Dunmore's side.** She is your rival now."

## 3. Then: stand surety; shame or accuse

### 3.1 Stand surety for a peace

The design: "vouch for a word or debt … pay or lose face if they break it".
- **Where and when:** on the page of a lord whose house is at war with another house, when neither lord is your rival, and each lord's opinion of you is at least `suretyTrust` (25): "Stand surety for peace between Varn and Carrow".
- **What it does:** the two make a white peace at once if the side ahead would take one with your word behind it. `wouldAccept` counts your surety as `suretyWorth` (20) war score in the white peace's favour, for this offer only. Too far ahead: greyed, "Varn is too far ahead to settle on your word."
  - The truce is `suretyTruce` (20 minutes), twice the usual.
  - Each lord holds a bond of you ("Made peace between us", a favour kept) and +10, fade 1800.
- **Your word rides on it.** If either side declares war on the other inside that truce (only a rival breaks a truce: below), a card comes to you: "**Varn has broken the peace you stood surety for.** Pay Carrow 200 gold, as you swore, or lose face." Choices:
  - "Pay Carrow (`suretyGold`, 200 gold)": Carrow's lord holds +10.
  - "Lose face": every lord who knows you holds "Their surety came to nothing", −8, fade 30 min.
  - The breaker is open to shame or accusation (3.2).
- **The one way a house breaks a truce** (V2-3's R2, widened here): a house lord declares war on **his rival's** side inside a truce when his odds are at least `ODDS.win` (`thinkWars` ignores `truceBetween` for that one side then). The breaker pays as you pay for breaking your word: a `broke` grievance on the wronged lord and −10 on every other lord. This is what makes a surety a risk: before you stand it, the card says "Varn and Carrow are rivals: this peace may not hold."
- **Houses stand surety by the same rule:** a lord who is friends with both lords of a war, and whose house is at peace with both, stands surety for their white peace, once per war. He pays from his purse if he can, beyond his reserve (section 5); otherwise he loses face.
  - A lord who is your friend and the friend of a house at war with you may offer it to you, on a card: "Lady Carrow offers to stand surety for peace between you and Varn." If you accept and later break that truce, she loses face and holds "Made a fool of me", −20, as a slight: the betrayal of a friend (V2-3).

### 3.2 Shame or accuse

- **Whom:** any person you have met against whom a wrong is **on record**:
  - someone holds a grievance about them of kind `broke` (broke his word), `harm` (a ward or hostage harmed), or `burned`;
  - or they are a vassal who fled arrest or rose against you (`v.rebel`).
  The button names the wrong: "Accuse Lord Varn of breaking his word to Carrow". If there is none: no button.
- **Cost:** one accusation each `accuseEvery` (20 min), and the risk that it rebounds.
- **Who hears:** every house lord and every vassal of yours who has met both of you (V2-3 3.4), the listeners.
- **Who believes:** a listener believes unless their opinion of the accused is more than `believeGap` (20) above their opinion of you.
  - A believer holds about the accused "Shamed before the realm", `shameN` (−10), fade 30 min, of the new grievance kind `shamed`. Being a grievance, it is in `grudgeWeight` and `illWill`: it gives believers a reason to league against the accused, weighs his places as prey, and puts him on bad terms (V2-3 section 2).
  - A doubter holds about **you** "Slandered {name}", −8, fade 30 min, also kind `shamed`: it rebounds.
- **The accused** becomes your rival at once (it is always a slight).
- **The herald** says which way it went: "**The realm believes you.** Lord Varn's word is worth less tonight: four houses think the worse of him." Or: "**It has rebounded.** The realm takes Lord Varn's part, and it is you they talk of now."
- **Houses accuse by the same rule:** a lord who holds a `broke` or `harm` grievance about someone accuses him, once for each wrong, at his next court think. You can be accused: break a truce and the wronged house may raise the realm against you.

## 4. The actions that stay

As today, with what V2-3 and this spec add:
- **Gift.**
  - To a house's lord: V1 (100 gold; V2-3's "Your gifts" mark).
  - To a vassal: V1 (100 gold, +15, 900 s).
  - **New: to any person you have met who is not at war with you** (a house's kin, a captain), from their page, at the vassal's price and mark. It is how you court a brother without his lord.
- **Honour before the court.** Vassals as today. **New:** also your kin and captains, with the same mark and the same envy among proud vassals.
- **Grant land or a seat.** As today, with V2-2's kin and V2-3's kin councillors.
- **Ransom or release.** As today (`tickRansoms`). Releasing a captive without ransom writes a bond ("Freed without ransom"): a favour. V2-5 widens capture to anyone.
- **Duel.** In battle, as today. V2-3 made a lost duel a slight and has rivals take any duel.
- **Demand, arrest, banish.** As today. Arresting or banishing a friend is a betrayal (V2-3).
- **Apologise** (new, one button; V2-3's F1a). Only while a lord who insulted you is waiting out `insultWait`, on his page: "Apologise to Lord Carrow". It costs no gold. His insult mark on you is gone, and he holds "Apologised", +`COURT_T.apology` (10), fade 1800 s. The price is face: every other lord who knows you holds "Bowed to Lord Carrow", `COURT_T.bowed` (−5), fade 900 s. Once for each insult. It does not bring the friendship back (V2-3 section 3.1 can make it again); it is meant to lift his opinion over the line that holds a house off you (30), or to stop him at the herald. Houses apologise by the same rule (section 5).

## 5. The houses use all of it, among themselves and on you

One decider, `thinkCourt(w, h)` in `court.js`, called from `houseMind` (`rivals.js`) every `courtEvery` (60 s) for each living great house, staggered by `h.index * 7` seconds.
- It does **at most one** of the following each think, the first that applies.
- It spends only gold beyond its **reserve**: `banCost(w, H)`, the price of one call of its ban, which `leagueReady` already treats as the money a house must keep.
- Every roll is `roll(w, lordOf(w, h).pid, H.ai.courtN++)`.

1. **Apologise**, if a lord who insulted its lord is waiting out `insultWait` (V2-3 F1a) and its odds against his side are below its own temper's line: it cannot meet him, so it bows (section 4).
2. **Accuse**, if its lord holds a `broke` or `harm` grievance it has not accused (3.2).
3. **Stand surety**, if its lord is friends with both lords of a war between two houses at peace with it, once per war (3.1).
4. **Ask a child back** it has fostered out, if its lord's opinion of the fosterer is below 0 (2.4).
5. **Propose a marriage** to the house whose lord it thinks best of, if that opinion is at least 45 and the chance passes (2.3). If that house is yours, it is V2-2's proposal card.
6. **Offer to foster a child**: the youngest child aged 4 to 15 of the strongest house bordering it that it is at peace with, whose lord's opinion of it is at least `fosterAsk`. If that house is yours, it is a card (2.4).
7. **Hold a feast**, if its stance is `build`, it has a house at peace to ask, and it can pay (2.1).

Backing a friend (2.6) happens when a rivalry forms, not on this clock. Hostages come through the peace terms (2.5) by the one rule of `demands` and `wouldAccept`, which `housePeace` already uses.

**What a house does not do:** gifts, honours and feasts for your vassals, and anything inside your realm. It deals with lords and their families, as you deal with it.

## 6. Random events about people you know

The event system (`events.js`: one card every 7 to 12 minutes, `when`, `choices`, the steward's answer when he takes it) gains people events.
- They come to your seat, like the wandering knight and the whisper of treason.
- Each `when` reads V2-3's ties, V2-2's families and this spec's wards and hostages, so it fires only about people who exist and whom you know.
- `fire` gives each its people through `extra`, chosen as the event's other parts are chosen (with `w.rand()`, as every event draws).
- Each choice uses an action above, or a mark, and nothing new.
- No event fires about someone who is a prisoner, held or in the field.

The examples, to be written as below:

1. **A brawl at your table** (`feudFlares`, when two people at your court, or two of your vassals, are rivals)
   *"Sir Odo struck Dame Maud's steward in the hall at Ashford, and drew steel before your guards could part them. Both are waiting on your word."*
   - "Judge for Dame Maud": as `vassalAct 'judge'` (V1), or for non-vassals the same marks.
   - "Judge for Sir Odo".
   - "Make them shake hands (80 gold)": as `reconcile`; ends the rivalry.
   - "Let them settle it themselves": each holds "Left us to brawl", −5, about you, and the rivalry stays.
2. **A suitor at the gate** (`suitor`, when a house at peace has an unwed grown member, you have one, and V2-2's match rule allows them)
   *"Robert Varn, Lord Edric's second son, has ridden to Ashford with a hawk on his wrist and asks leave to court your sister Aelis."*
   - "Make the match": V2-2's marriage, no dowry, as when they ask.
   - "Let him court her, and feast him (30 gold)": Robert +10, his lord +5, both fade 30 min; no match.
   - "Send him home": his lord −5; Robert holds "Sent away from Ashford", −10.
3. **Fever in the nursery** (`childIll`, when a child of your family or a ward is at your court)
   *"Hugh Varn, whom you foster, has lain hot and senseless for two days. The midwife shakes her head."*
   - "Send to Kingsbridge for a physician (60 gold)": lives `illLive[0]` (0.9).
   - "Have the monks pray for him": lives `illLive[1]` (0.6).
   - "Send word to his father at once": lives 0.6, and if he dies, his father holds no grievance ("You told me in time").
   - A ward who dies leaves V2-4's `harm` (2.4). A child of yours who dies is V2-2's death.
4. **A letter from a friend** (`friendAsks`, when a friend of yours leads a house at war with another house and is behind on the war score)
   *"Lady Carrow writes: 'Varn's host is at Tollby and my levies have gone home. You have stood with me before. Stand with me now.'"*
   - "Send her 200 gold": a bond, and +10, fade 30 min.
   - "Stand surety for a peace": as 3.1, when allowed; greyed with its reason when not.
   - "Write that you cannot": she holds "Left me to Varn", −15, fade 30 min (it may end the friendship by V2-3's rule).
5. **A word by night** (`brotherWord`, when a grown member of a known house, not its lord, holds you at least 15 above his lord's opinion of you and is not yet your friend)
   *"A man of Odo Varn's came to Ashford after dark. Odo is no friend of his brother's wars, he says, and would be glad to count you a friend. He asks for nothing, yet."*
   - "Send Odo 100 gold": a gift (section 4) and a bond: a favour.
   - "Ask him to your next feast": he comes to your next feast without his house being asked.
   - "Have nothing to do with it": nothing.
6. **A challenge** (`challenge`, when a house lord is your rival and you are at war)
   *"A herald in Dunmore's colours stands at your gate: 'My lord will meet you, or your best man, between the lines at the next field. Unless you would rather hide behind your walls.'"*
   - "Accept": at the next battle with Dunmore's lord on the field, the duel is offered at once (`battle.js` challenge).
   - "Refuse": every lord who knows you holds "Refused Dunmore's challenge", −3, fade 15 min.

Each new event id goes in `EVENTS` and, until painted, shows no picture (as `PAINTED` handles it). The steward does not answer people events (`chores.js` `stewardTakes`): they are always yours.

## 7. If the player never touches any of this

- **The game still works.**
  - Opinions and ties still form from play: battles fought beside your captains, favours your vassals owe, places taken.
  - Your vassals behave as V1.
  - Nothing here is needed to climb, win the crown or beat the north.
- **The houses use it among themselves:** they feast, marry each other, foster each other's children, take hostages in their peaces, back their friends, stand surety and accuse breakers of their word. The map shifts on its own: blocs form by marriage, rivals divide leagues, and a fostered heir changes a house when the heir inherits (the eldest child, son or daughter alike, V2-2).
- **The houses use it on you:**
  - They propose marriages and offer to foster your children (cards you may decline).
  - They ask for a hostage when they beat you.
  - They back your rivals.
  - They accuse you when you break your word.
  - Each says so once.
- **The People tab is optional reading:** heralds come only for ties that touch you, and the event cards come at the pace events already come.

## 8. What the player sees

- **The person's page:** the "What you can do" row (section 1). For a house's kin: Send a gift · Offer to foster (a child) · Back him against … (if he has a rival) · Accuse … (if a wrong is on record). For a lord at war with a house: Stand surety for peace. For a ward or hostage of yours: Send home.
- **Hold a feast:** the button and its card (2.1).
- **The terms of a war:** the hostage row (2.5).
- **The house card and Houses row:** a ward, a hostage or a fostered child of theirs at your court is a line under the house's family: "Hugh, your ward · Odo, held as surety (12 min)".
- **Your family box** (V2-2): a child of yours fostered out or a kin sent as a hostage: "Odo · your son · fostered at Carrow".
- **Heralds**, each once:
  - a ward grown;
  - a ward dead in your keeping;
  - a hostage of yours sent or come home;
  - a surety broken (the card in 3.1);
  - an accusation's verdict;
  - a lord taking your rival's side;
  - a house's proposal to foster your child (a card).
  Feasts, house marriages, house fosterings and house accusations are log lines and chronicle entries.

## The bloat test

| New thing the player must learn | Could it be a line on something that exists? |
|---|---|
| The actions row | A row on V2-3's person page, the place the vassal buttons already are. Each button shows only when it applies. |
| Hold a feast | One button and one card, which replaces gifting forty people one by one. Its "Choose guests" is a tick list on the same card. |
| The hostage term | A row in a terms list that exists. |
| Stand surety | A button on one lord's page, only during a war between houses. |
| Accuse | A button only where a wrong is on record. |
| Wards and hostages | Lines on a family line that exists. |
| People events | Cards in the event system that exists, at its pace. |

No new screen, no new tab, no map button, and no new number on any list line.

## 9. Numbers (`COURT_T`, one exported table in `src/world/court.js`; every value a draft)

The design's table names costs, not numbers. Every number here is new; **"design"** marks a cost the design names, **"added"** a cost the design does not, for the reviewer.

| Key | Draft | What it does | |
|---|---|---|---|
| `feastBase`, `feastGold`, `feastFood` | 50, 8 a guest, 3 a guest | A feast's price | design: gold and food |
| `feastWarm`, `feastHosted`, `feastFade` | 10, ×1.5, 1800 s | A guest's warmth, more when your lord is there in person, and how long | design |
| `feastEvery`, `feastEveryHouse` | 900 s, 1800 s | How often you, and a house, may feast | added |
| `feastDecline` | −10 | A house's lord this cold to you declines | added |
| `leftOut`, `notAsked` | −8 (a slight), −3 | Those left out | design: those left out notice |
| `rivalsAtTable` | −5, warmth halved | Rivals at one feast | added |
| `fosterAsk`, `fosterHeir` | 25, 40 | The parent's opinion of you needed, for a child and for an heir | added |
| `fosterGrow`, `fosterMax`, `fosterLasting` | 2 a minute, 30, 20 | The ward's fondness while with you, and kept when grown | design: fond of you |
| `fosterParent` | +10 | The parent's line while the child is with you | added |
| `harmN`, `harmWar` | 30 (never fades), 20 (60 min) | A ward dead in your keeping; war made while a ward is with you | design: harm is a lasting grudge |
| `hostageScore`, `hostageTime` | 40, 1800 s | The war score a hostage term needs; how long it lasts | design: a peace term |
| `hostageResent`, `hostageLord` | −15 over the hold, −5 | The hostage's resentment; their lord's line | design: they resent it while it lasts |
| `backWarm`, `backAt` | +15 (40 min), 10 | Backing a friend; a house backs its friend if it thinks this little of the other | design: his rival becomes yours |
| `suretyTrust`, `suretyWorth`, `suretyTruce` | 25, 20, 1200 s | Who takes your word, what it is worth to the side ahead, the truce it buys | added |
| `suretyGold`, `suretyFace` | 200, −8 (30 min) | What a broken surety costs: pay, or lose face | design: pay or lose face |
| `accuseEvery`, `believeGap`, `shameN`, `slander` | 1200 s, 20, −10 (30 min), −8 (30 min) | Accusations: how often, who believes, what it costs the accused, what it costs you | design: rebounds if not believed |
| `courtEvery` | 60 s | How often a house's court thinks | added |
| `apology`, `bowed` | +10 (1800 s), −5 (900 s) | An apology's mark on the lord who insulted you, and the face it costs with every other lord (V2-3 F1a) | added |
| `illLive` | 0.9, 0.6 | A sick child's chances by the choice made | added |

**The bar** (set before measuring): over 10 seeds run passive to 120 minutes with `tools/housesim/` against the V2-3 build, averaged:
- every house holds at least one feast an hour;
- at least two marriages between houses by minute 120 in 7 seeds;
- at least one hostage term between houses in 5 seeds;
- wars between houses at least 0.7 times V2-3's, leagues against you 0.7 to 1.3 times, and the passive player's fall within 20%.

Tune `feastEveryHouse`, the marriage lines (45 and 25 stay unless the bar fails, and then say so) and `hostageScore` to meet it; change nothing else for it. If house marriages bind too many houses for wars to reach the bar, report it and stop: it is the first question for the creator below.

## 10. Rules that stay

- Every V1 action, price and mark (section 4), V2-2's matches and dowries, and V2-3's thresholds and ties.
- The war score and its other terms (`WAR_SCORE.need` values); the knee only to you; the claim only to you.
- Houses never kneel to houses (a hostage is not a knee).
- Truces bind everyone, except the one way in 3.1: a rival breaks a truce with his rival when the odds are a clear win. That applies to houses only because you may break any truce already.
- No help for the AI (`HOW_WE_BUILD.md` section 8). Houses spend their own gold beyond their own reserve, pay the same prices and take the same risks. Nothing here gives a house anything you could not have.
- No `w.rand()` in a house's court decisions (V2-1 rule 10, V2-2 rule 1).
- Ride together adds no risk and no button of its own (V2-5 owns the row and capture).

## 11. Checks (a new "Court" group in `src/checks.js`)

1. No side has feasted twice within its `feastEvery`; each feast's gold and food came out of its host's purse and seat; every guest's "Feasted at your table" mark is of one feast at most.
2. Every ward is a child aged 4 to 15 when taken, of another side, lives at the holder's seat, and its house is not at war with the holder unless that war was declared by the holder (a betrayal) or forced by a pressed claim, on the tick it began.
3. Every hostage is grown or is its house's heir, of the giver's family, neither its lord, held by the side whose peace named them, with `until` no later than `hostageTime` after `since`; no giver is at war with the holder unless a broken word is recorded.
4. `married(w, a, b)` equals `married(w, b, a)`; every pair it is true for has a living couple; no house is at war with a house it is married to unless its lord is a rival of the other's or a betrayal is recorded.
5. The hostage term: `termCheck` refuses it when `hostageOf` names nobody; `termsFor` shows it with `T.need.hostage`; a peace on it leaves a `held` person.
6. Every `shamed` grievance names an accused against whom a wrong was on record at the time.
7. No house's court spent below its reserve (`banCost`); no court decision called `w.rand()` (run a fixed seed twice: the same court actions at the same minutes).
8. A save and reload gives back wards, hostages, feasts' clocks and betrayed pairs, field by field; an old save (V1 fixtures, V2-2's, V2-3's) loads.

## 12. Done means

- `checks()` 0 fails on a fresh campaign and the Lord, Count, Duke and King test worlds; the Court group passes, and V2-1's, V2-2's and V2-3's groups still pass.
- The bar of section 9 met, with its table in the report.
- **Played by hand**, in your own clone and on your own port:
  - On the Count test world: a feast with your court and vassals, the card first, then every guest's mark; a vassal left out and his slight; two rivals at one table.
  - On the Duke test world:
    - a feast with a house asked, and one declining;
    - a house kin gifted;
    - a child fostered and, by fast-forward (said so), grown and gone home, with the friendship;
    - a war won and a hostage taken by its term, then sent home early;
    - a war lost and a hostage demanded of you (by script if needed, said so);
    - a lord backed against his rival, and that rival's R2 toward you;
    - a surety stood for two houses at war, then broken by a rival (by script, said so) and the card paid;
    - an accusation believed, and one that rebounds (by script, said so);
    - insulted by a friend's lord (by script, said so) → "Apologise" on his page, his mark, the other lords' "Bowed", and no war after the wait.
  - Each of the six events fired by `fire(w, id, p)` from the console, read, and answered.
  - Screenshots of the actions row, the feast card, the terms row, a ward and a hostage on a house's family line, and each event card.
- The houses' court seen working in a passive run: the log lines of a house feast, a house marriage, a fostering and a hostage between houses (and an apology between houses, if one came), quoted in the report with their minutes.
- `DESIGN_NOTES.md`: "What you do with people": each action, who can do it to whom, its cost and effect, what houses do, the table.
- The report says what was played by hand, what was set up by script, and what was not seen.

## 13. Build order (`HOW_WE_BUILD.md` section 9: build the batch, then check it once, then revise)

Commit and push after every step (`git pull --rebase origin main` first) so a stop loses nothing; a commit needs no browser. **Do not load the game, open a test world or run `checks()` between steps.** Nothing in this spec is a foundation the rest stands on (V2-3 was), so there is no mid-way check: the whole of it is checked once, in step 5. Write each step's checks as you build it.

1. **Bond.** The actions row on a person's page; gift and honour widened and release's bond (section 4); the feast: its rules, its card, Choose guests, and houses' feasts (`thinkCourt` item 7). **One save version** (feast clocks). Check 1 written. Commit.
2. **Bind.** Marriage between houses: `married(w, a, b)` at every read, the standing line "any side", house proposals and answers (`thinkCourt` 5), the wedding ending rivalry, the slight to married-in spouses at your court. Fostering: the buttons, wards, fondness, the parent held, grown and home, harm, asked back, houses fostering (`thinkCourt` 4, 6) and the card to you. The hostage term at every place 2.5 lists, `hostageOf`, `giveHostage`, held, home, send home early, a broken word. **One save version** (`ward`, `held`, betrayed pairs). Checks 2 to 5 written. Commit.
3. **Stand and the hard actions.** Back them in a feud, and houses backing on a rivalry formed; `rideNote` on "Ride with this army"; surety's button, card and truce; a rival breaking a truce (`thinkWars`); the broken-surety card; houses standing surety; accuse, belief, rebound, houses accusing (`thinkCourt` 2, 3); Apologise, yours and the houses' (section 4, `thinkCourt` 1); `shamed` and `harm` added to V2-3's grievance kinds. Check 6 written. Commit.
4. **Events.** The six people events. Checks 7, 8 written. Commit.
5. **Check the batch, once, then revise.**
   - The bar of section 9 on 10 seeds, with its table. If house marriages bind too many houses for the war bar, report it and stop there (the first question for the creator).
   - `checks()` on a fresh campaign and every test world, and everything "Done means" asks to be played by hand, in one pass over the whole spec, with the screenshots.
   - Revise what the pass found, and re-check only what you changed.
   - `DESIGN_NOTES.md`; the report. Commit.

## Decided by the creator (2026-11-28)

1. **Houses marry one another, and the marriage binds them as yours binds you.** Yes. The spec measures house-house wars and stops if they drop below 0.7 times.
2. **A rival will break a truce with his rival when he is sure of winning.** The recommendation stands: it is the only way a house breaks its word, and it is what gives standing surety its risk.
3. **Fostering costs no gold.** The recommendation stands: the cost is the risk to the child and the war you can no longer make freely.
4. **A house that beats you may ask for a hostage, and if your heir is your only kin, it is your heir.** Yes, at any age (section 2.5).

Rulings made elsewhere the same day, and how this spec keeps them: a child lord never appears on a field of battle, and your lord rides with a host only when you tick it (section 2.2); the eldest child inherits, son or daughter alike (V2-2; sections 2.5 and 7); no upgrades for lords or captains in V2, so nothing here reads or grants one.

## Where the spec is silent

Choose the simplest thing that keeps the goal (few actions, each a real choice, the group version first, the houses by the same rules), and list every such choice in the report. Choices already made here, for the reviewer:

- Feasts warm, never bond; one feast's warmth at most is held at a time.
- Your family and captains always come to your feasts; only vassals and houses can be left out.
- A house's court does one thing a think, in a fixed order of what matters most.
- Houses do nothing inside your realm (no gifts or feasts for your vassals).
- A hostage is a grown kin who is neither the lord nor, where there is another, the heir.
- Until V2-5, a hostage kept after a broken word stays held until a peace; V2-5 turns them into a captive to ransom.
- Surety is for peaces only; vouching for a captive's ransom is left to V2-5's capture for anyone.
- The steward never answers a people event.
- The duel challenge works through the battle's existing challenge; no duel outside battle.
