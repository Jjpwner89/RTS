import { personOf } from './people.js';
import { SKILLS, LORD_T, levelOf } from './lordt.js';
import { addSkill } from './lordsheet.js';
import { gainXp, xpFor } from './mages.js';
import { standing } from './honours.js';
import { captainLevel } from '../battle.js';

export const fullStanding = (w, p) => p.kind === 'vassal' && !p.magic && standing(w, p) >= 5;

// Old Ashford saves used training alone. Seed the same opening choices once on a new
// or resumed quest, retaining any skills, honours, spells and land already acquired.
export function prepareAshfordOpening(w) {
  const q = w.options.q;
  if (w.options.quest !== 'heroes' || !q?.party || q.openingPerks) return;
  const lord = personOf(w, q.party.lord), wizard = personOf(w, q.party.wizard);
  if (lord?.skills) for (const [skill, level] of Object.entries({ command: 3, prowess: 4, stewardship: 1 })) {
    const points = LORD_T.levels[level];
    lord.skills[skill] = Math.max(lord.skills[skill] || 0, points);
    if (lord.tally?.start) lord.tally.start[skill] = Math.max(lord.tally.start[skill] || 0, points);
  }
  if (wizard?.magic) wizard.magic.openingPicks = 2;
  q.openingPerks = { captain: 3 };
}

function trainees(w) {
  return w.options.quest === 'heroes' ? w.options.q.party : null;
}
export function canPrepare(w, role) {
  const q = w.options.q, p = personOf(w, trainees(w)?.[role]), home = w.home;
  return !!(p?.alive && !p.hold && !p.gone && !p.walking && !q.closed && !q.lost && home.owner === 0 &&
    home.riders?.includes(p.pid) && home.town && !home.town.underAttack && !home.town.revolt && !w.encounter);
}

// Each reserve point buys exactly one normal skill rank or experience level.
export function trainHero(w, role, skill) {
  if (!canPrepare(w, role)) return false;
  const q = w.options.q, p = personOf(w, q.party[role]);
  if (!(q.training[role] > 0) || fullStanding(w, p)) return false;
  if (role === 'lord') {
    if (!SKILLS.includes(skill)) return false;
    const target = LORD_T.levels[levelOf(p.skills[skill]) + 1];
    if (target == null) return false;
    addSkill(w, p, skill, target - p.skills[skill], 'training at Ashford');
  } else if (p.magic) {
    gainXp(w, p, xpFor(p.magic.level + 1) - p.magic.xp, { quiet: true });
  } else {
    p.xp = xpFor((p.level || 1) + 1);
    p.level = captainLevel(p.xp);
  }
  q.training[role]--;
  return true;
}

export function grantHero(w, role) {
  if (!canPrepare(w, role) || !['captain', 'wizard'].includes(role)) return false;
  const q = w.options.q, land = w.byId[q.lands[role]], p = personOf(w, q.party[role]);
  return !!(land && w.knight(land, p));
}
