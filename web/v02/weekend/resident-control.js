// Control belongs to a live session. A save or a reloaded village only keeps
// the resident's real position and commitments, never a suspended scheduler.
const controlled = new WeakSet();
// The job the player picked for the resident they walk as: {kind, thing, label, acting, …}.
// `thing` is the live project, operation, service job, link or friend itself.
const chosen = new WeakMap();
export const onFoot = resident => controlled.has(resident);
export function setOnFoot(resident, active) {
  if (active) controlled.add(resident);
  else { controlled.delete(resident); chosen.delete(resident); }
}
export const chosenWork = resident => chosen.get(resident);
export function setChosenWork(resident, work) {
  if (work) chosen.set(resident, work);
  else chosen.delete(resident);
}
// Work steps rank the open jobs themselves. For the player they may only see the one they picked.
export function passesOver(resident, thing) {
  const work = chosen.get(resident);
  return !!work && work.thing !== thing;
}
