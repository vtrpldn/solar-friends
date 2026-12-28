import {INDUSTRY} from "./industry-defs.js";
import {EVERYDAY_PLACES} from "./everyday-defs.js";
// Shared game and model catalogue. Each site cell measures 2 × 2 metres.
export const BRAZILIAN_FACILITIES = {
  ...INDUSTRY,
  ...EVERYDAY_PLACES,
  calcadao: {
    name: 'Cisterna-calçadão', size: [9, 6], category: 'Water',
    materials: {stone: 36, earth: 16, walls: 12, plumbing: 6, hardware: 4, covering: 2},
    description: 'A paved rain catchment feeding a 52,000 L farm cistern. Plots within 12 cells use this water first. Set aside a reserve for the dry season. Separate from drinking water.',
  },
  'seed-house': {
    name: 'Casa de sementes', size: [3, 3], category: 'Food',
    materials: {earth: 18, stone: 4, bamboo: 8, tiles: 12, planks: 4, hardware: 2},
    description: 'A community seed house. Save seeds from harvested crops, store packets on the shelves, or borrow from neighbours and return seeds after harvest.',
  },
  'solar-dryer': {
    name: 'Solar food dryer', size: [2, 2], category: 'Food',
    materials: {wood: 4, planks: 3, covering: 1, hardware: 2},
    description: 'A secador solar. Residents load produce onto trays and collect dried provisions after enough sun. Drying pauses overnight and in rain. No electricity required.',
  },
  quintal: {
    name: 'Quintal agroflorestal', size: [5, 5], category: 'Food',
    materials: {earth: 6, compost: 3, tree_starts: 4, bamboo: 2},
    description: 'A mixed backyard garden. Grow cowpeas beneath fruit trees. Leave prunings as mulch to conserve moisture or collect them for compost.',
  },
};
