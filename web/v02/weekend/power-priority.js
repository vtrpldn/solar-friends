// Who gets electricity first, and how much battery is held back for a power cut.
export const PRIORITIES = Object.freeze({
  essential: 'Essential · may use the backup reserve',
  normal: 'Normal · keeps out of the backup reserve',
  spare: 'Spare power only · never drains batteries',
});
export const RESERVES = Object.freeze([0, .25, .5, .75]);
const RANK = {essential: 0, normal: 1, spare: 2};
export const priorityOf = node => node.priority ?? 'normal';
export const priorityRank = node => RANK[priorityOf(node)];
export function setPriority(sys, id, priority) {
  const node = sys.nodes[id];
  if (!node || !Object.hasOwn(PRIORITIES, priority)) return false;
  if (priority === 'normal') delete node.priority;
  else node.priority = priority;
  return true;
}
export function setReserve(sys, share) {
  if (!RESERVES.includes(share)) return false;
  if (share) sys.batteryReserve = share;
  else delete sys.batteryReserve;
  return true;
}
// Stored energy (kWh) this load must leave alone. Spare loads run on fresh surplus or the grid.
export function untouchable(node, stored, reserve) {
  return priorityOf(node) === 'spare' ? stored : Math.min(stored, reserve);
}
export const validPriorities = sys => (sys.batteryReserve === undefined || RESERVES.includes(sys.batteryReserve)) &&
  Object.values(sys.nodes).every(n => n.priority === undefined || Object.hasOwn(PRIORITIES, n.priority));
