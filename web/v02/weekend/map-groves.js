// Generate the actual seeded groves away from the menu's drawing thread.
import {registerWorld} from './world-settings.js';
import {createWeekend,PROJECTS} from './simulation.js';
import {layFarmTrack} from './farm-track.js';
import {ensureNaturalLand} from './natural-resources.js';
self.onmessage=({data:{seed,settings,version}})=>{
  registerWorld(seed,settings);
  const state=createWeekend(seed);
  state.worldSettings=settings;
  layFarmTrack(state);
  ensureNaturalLand(state,PROJECTS);
  const trees=state.projects.filter(p=>PROJECTS[p.key].kind==='wild-tree').map(p=>[p.x,p.z,PROJECTS[p.key].name]);
  self.postMessage({version,trees});
};
