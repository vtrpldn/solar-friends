import {freeVenues} from './free-time.js';
import { FUNCTIONAL_PROGRAM } from "./functional-program.js";
// Shared footprint, construction and activity definitions; safe in the pure simulation.
export const COMMUNITY = {
  ...freeVenues,
  "reading-room": {
    name: "Village reading room",
    size: [2, 2],
    category: "Learning",
    materials: { wood: 12, walls: 16, tiles: 18, hardware: 3, tools: 2 },
    activity: "Reading and sharing stories",
    sheltered: true,
    recovery: 0.045,
    description:
      "A quiet book room with shaded reading benches. Residents visit to unwind and share stories.",
  },
  "outdoor-classroom": {
    name: "Outdoor classroom",
    size: [3, 2],
    category: "Learning",
    materials: { wood: 20, frames: 6, tiles: 24, hardware: 4 },
    activity: "Sharing practical knowledge",
    sheltered: true,
    recovery: 0.035,
    description:
      "A roofed learning space with a chalkboard and work tables. Friends exchange practical knowledge during free time.",
  },
  "community-hall": {
    name: "Community hall",
    size: [3, 2],
    category: "Community",
    materials: { wood: 20, walls: 24, frames: 8, tiles: 30, hardware: 6 },
    activity: "Gathering with neighbors",
    sheltered: true,
    recovery: 0.04,
    description:
      "An open-front hall for conversation and village gatherings, with a long table and noticeboard.",
  },
  "music-gazebo": {
    name: "Music gazebo", category: "Recreation",
    materials: { wood: 14, frames: 4, tiles: 16, hardware: 3 },
    benefit: "Friends practise hand drum and violão, or play a duet.",
    activity: "Playing hand drums", sheltered: true,
    leisure: { animation: "drum", duration: 44, together: "Playing a duet", memory: "played a baião together." },
    description: "Two friends can play baião on hand drum and violão under this roof, even in the rain. Host a festa here from Neighbours.",
  },
  "painting-garden": {
    name: "Painting garden", category: "Recreation",
    materials: { wood: 7, earth: 4, tarp: 2, tools: 1 },
    benefit: "Painting restores fun. Friends at the easels grow closer as they paint.",
    activity: "Painting a landscape", sheltered: false,
    leisure: { animation: "paint", duration: 52, together: "Painting side by side", memory: "painted the same view in completely different colours." },
    description: "Two easels among the flowers for a quiet painting break. Residents put away their brushes when it rains.",
  },
  "domino-pavilion": {
    name: "Domino pavilion", category: "Recreation",
    materials: { wood: 10, frames: 4, tiles: 16, hardware: 2, stone: 4 },
    benefit: "A second player turns a quiet practice round into a game between friends.",
    activity: "Practising dominoes", sheltered: true,
    leisure: { animation: "dominoes", duration: 50, together: "Playing dominoes", memory: "played a round of dominoes." },
    description: "A shaded table for two. The first arrival lays out tiles until a friend takes the opposite stool.",
  },
  "dance-courtyard": {
    name: "Forró courtyard", category: "Recreation",
    materials: { wood: 16, earth: 8, stone: 6, hardware: 2 },
    benefit: "Friends practise steps on their own or pair up to dance forró.",
    activity: "Practising forró steps", sheltered: false,
    leisure: { animation: "dance", duration: 38, together: "Dancing forró", memory: "danced forró under the flags." },
    description: "Two pairs can dance on the open floor under strings of flags. Host a festa here from Neighbours.",
  },
  "exercise-garden": {
    name: "Exercise garden",
    size: [2, 2],
    category: "Recreation",
    materials: { wood: 12, hardware: 4, stone: 6 },
    activity: "Stretching in the exercise garden",
    sheltered: false,
    recovery: 0.035,
    description:
      "Timber parallel bars, stepping logs and a stretching deck. A gentle outdoor break between projects.",
  },
  "volleyball-court": {
    name: "Volleyball court",
    size: [4, 3],
    category: "Recreation",
    materials: { earth: 24, wood: 4, tarp: 2, hardware: 4 },
    activity: "Taking a break at the court",
    sheltered: false,
    recovery: 0.03,
    description:
      "A sand court with a net and spectator benches. A recreation destination; organized matches are not simulated yet.",
  },
};

// Art and simulation consumers share the same reserved grid site.
for (const [id, def] of Object.entries(COMMUNITY)) def.size = [...FUNCTIONAL_PROGRAM[id].site];
export const LEISURE_KINDS = ['square', 'picnic-table', 'garden-bench', 'hammock', 'fire-circle', ...Object.keys(COMMUNITY)];
