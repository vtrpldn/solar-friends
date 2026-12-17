// Control belongs to a live session. A save or a reloaded village only keeps
// the resident's real position and commitments, never a suspended scheduler.
const controlled = new WeakSet();
export const onFoot = resident => controlled.has(resident);
export function setOnFoot(resident, active) {
  if (active) controlled.add(resident);
  else controlled.delete(resident);
}
