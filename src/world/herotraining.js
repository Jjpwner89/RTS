import { personOf } from './people.js';
import { SKILLS, LORD_T, levelOf } from './lordt.js';
import { addSkill } from './lordsheet.js';
import { gainXp, xpFor } from './mages.js';
import { standing } from './honours.js';
import { captainLevel } from '../battle.js';

export const fullStanding = (w, p) => p.kind === 'vassal' && !p.magic && standing(w, p) >= 5;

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
