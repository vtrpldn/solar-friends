import {needsBed} from './family.js';
import {buildingFront, campLocation, PROJECTS, route} from './simulation.js';
import {campDoor, campEdges} from './camp.js';
import {tentAt} from './portable-camp.js';
import {tendedProjects} from './wild-land.js';

// Estimate one simultaneous rest in resident order, using chooseRestingPlace's
// priorities. A home assignment still holds its bed while the owner rests
// elsewhere. Only the temporary roster claims beds, never the live residents.
export function housingCoverage(s) {
  const people = s.people.map(r => ({...r}));
  const roster = {people, gear:s.gear, unpack:s.unpack};
  const camp = !s.gear && campLocation(s);
  const sites = tendedProjects(s, PROJECTS).filter(p => {
    const def = PROJECTS[p.key];
    return !p.removal && !p.lodging && p.work >= def.work && (def.kind === 'home' || p.key.startsWith('canvas-tent'));
  });
  const home = p => PROJECTS[p.key].kind === 'home';
  let homes = 0, tents = 0;
  const uncovered = [];
  for (const [i,r] of people.entries()) {
    const reachable = door => door && route(s,r,door,true);
    const distance = p => Math.hypot(p.x-r.x,p.z-r.z);
    const site = r.restTent == null && sites.filter(p => !needsBed(r) && p.id === r.home || people.filter(other => other !== r && needsBed(other) &&
      (other.restSite === p.id || other.home === p.id)).length < (PROJECTS[p.key].beds || 2))
      .sort((a,b) => (b.id === r.restSite) - (a.id === r.restSite) ||
        (b.id === r.home) - (a.id === r.home) || home(b) - home(a) || distance(a) - distance(b))
      .find(p => reachable(buildingFront(p)));
    if (site) {
      r.restSite = site.id;
      if (home(site)) homes++;
      else tents++;
      continue;
    }
    if (s.gear) {
      const door = tentAt(roster,i);
      if (reachable(door)) {
        // tentAt falls back to the first tent with space. Count each such
        // claim immediately, even before anybody actually goes to bed.
        r.restTent = s.gear.findIndex(g => g.site === door);
        r.tentPhase = 'inside';
        tents++;
        continue;
      }
    } else if (camp && (reachable(campDoor(camp,i)) || campEdges(camp).some(reachable))) {
      tents++;
      continue;
    }
    uncovered.push(r.id);
  }
  return {covered:homes+tents,total:people.length,homes,tents,uncovered};
}
