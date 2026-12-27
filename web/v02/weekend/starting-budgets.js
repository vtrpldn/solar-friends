// Daily shopping limits a new village starts with. They cover one ordinary
// pack with transport, and nothing is bought until a job is short of parts.
export const STARTING_BUDGETS=Object.freeze({
  // One sack of fodder, a tool pack or a box of fasteners, delivered to a remote plot.
  restock:120,
  // Parts for one hand tool. New equipment also leaves the cash reserve alone.
  craft:80,
});
