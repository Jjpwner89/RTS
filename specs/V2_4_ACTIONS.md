# Spec: what you do with people (V2-4)

Opus, 2026-11-28, for a Sonnet builder. Source: `V2_V3_DESIGN.md` ("What you do with characters": the table, "the creator likes every option below; build them all, the first six first", and "random events use the same people and ties"), `V2_V3_BUILD_PLAN.md` V2-4. Not yet reviewed by the creator or a second designer. **Needs V2-1, V2-2 and V2-3 built first.** It uses V2-3's `opinionOf`, `markOn`, bonds, slights, `w.ties`, `tieOf`, `illWill` and the People tab (`specs/V2_3_RELATIONSHIPS.md`), and V2-2's matches, `married`, `heirOf`, ages and `roll` (`specs/V2_2_FAMILIES.md`).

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

### 2.3 Marriage (V2-2's matches, now between any two houses)

V2-2 built matches between named people of your house and a house, vassals' matches, and lesser matches. V2-4 lets **houses marry one another**, by your rules:

- `married(w, a, b)` (V2-2's `married(w, h)` widened): a living couple of whom one is of family `a` and the other `bornOf === b`, or the other way, and the tie not betrayed (`w.ties`-free: keep V2-2's `betrayed` per pair, as `w.betrayed[key(a, b)]`). `married(w, h)` stays as `married(w, 0, h)`.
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
- **Houses foster by the same rule** (section 5). When a house asks to foster **your** child, a card asks you. Accept: your child goes to their court, and **you** are held to good behaviour toward them by your own word. If you make war on them while your child is there, the child comes home and you have broken your word (`d.broken += 1`, and the realm's −10, as V1's `act 'war'` on a truce). The asking house's lord holds "Trusted us with your son", +10, while the child is there. Decline: "Turned away", −3.

### 2.5 Take a hostage (also a war term)

**A term of peace,** added the way `claim` was added. Change each of these places in `peace.js` and `warbook.js`:
- The comment list of terms at the top of `peace.js`: "`hostage` the other sends a grown kin to the proposer's court as surety, for a time".
- `WAR_SCORE.need` (`warbook.js`): `get hostage() { return COURT_T.hostageScore; }` (40: between tribute and a place), as `claim` reads `CROWN_T.warTerm`.
- `termCheck`: a new branch. `to` must have someone to give: `hostageOf(w, to)` in `court.js`:
  - the eldest grown, free kin at its court who is neither its lord nor its heir;
  - else its heir, if the heir is not its lord;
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
EOF
cd ~/rts-work/v2-specs-34 && git add -A specs && git commit -qm "Spec V2-4 draft: the six actions, surety and shame, and V2-3 section fix

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" && git pull -q --rebase origin main && git push -q origin main && git log --oneline -1