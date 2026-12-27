import { brl } from "./money.js";
// Opening goals are outcomes, not a prescribed construction sequence.
export const OPENING_PROJECTS = {
  "rain-tent": {
    name: "Shared rain tent",
    asset: "canvas-tent-ochre",
    size: [2, 2],
    materials: { wood: 4, tarp: 1, hardware: 1 },
    work: 110,
    kind: "rain-shelter",
    category: "First camp",
    description:
      "A quick dry place to take turns resting. Uses our only spare tarp; leaves the roof sheets for storage. Temporary: it provides cover, not extra beds.",
  },
  "covered-stores": {
    name: "Covered supply rack",
    asset: "covered-supply-rack",
    size: [2, 1],
    materials: { wood: 12, roofing: 6, hardware: 2 },
    work: 230,
    kind: "covered-storage",
    category: "First camp",
    description:
      "A raised, roofed rack keeps our supplies dry and adds storage. Nearby building projects can stage bundled deliveries here to reduce hauling trips. Uses the same six roof sheets as the permanent shelter.",
  },
  "tarp-stores": {
    name: "Tarp-covered supplies",
    asset: "tarp-covered-supplies",
    size: [1, 1],
    materials: { wood: 4, tarp: 1 },
    work: 85,
    kind: "camp-storage",
    category: "First camp",
    description:
      "Raise the crates and tie down our spare tarp. Keeps the camp supplies dry without adding storage capacity.",
  },
};
// `sites` may leave out wild trees, which are most of a new plot and never count here.
export function openingProgress(s, projects, sites = s.projects) {
  const complete = (predicate) =>
    sites.some(
      (p) => p.work >= projects[p.key].work && predicate(projects[p.key], p),
    );
  const gathering = complete(
    (d, p) =>
      p.key === "gathering" ||
      d.kind === "square" ||
      ["community-hall", "music-gazebo", "dance-courtyard"].includes(d.kind),
  );
  const shelter = complete(
    (d) =>
      ["shed", "rain-shelter"].includes(d.kind) ||
      d.kind === "home" ||
      ["reading-room", "community-hall", "outdoor-classroom", "music-gazebo", "domino-pavilion"].includes(d.kind),
  );
  const supplies = complete(
    (d, p) =>
      ["warehouse", "covered-storage"].includes(d.kind) ||
      p.key === "tarp-stores",
  );
  return {
    gathering,
    shelter,
    supplies,
    count: Number(gathering) + Number(shelter) + Number(supplies),
    ready:
      gathering &&
      shelter &&
      supplies &&
      !s.trip &&
      (!s.rainSeen || s.rainResolved),
  };
}
export function openingRecap(s, projects) {
  const complete = (id) =>
    s.projects.some((p) => p.key === id && p.work >= projects[id].work);
  const protection = complete("rain-tent")
    ? "You kept the first shelter light and temporary."
    : "You invested in a lasting roof.";
  const storage = complete("tarp-stores")
    ? "The spare tarp kept the supplies safe."
    : "Your raised storage will serve future projects.";
  return `${protection} ${storage} ${s.opening?.townTrips || 0} town trips, ${brl(s.money)} still shared. There is more to build, but tonight everyone has a place here.`;
}
