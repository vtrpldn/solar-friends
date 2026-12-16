import {HOME_DESIGNS} from '../library/home-designs.js';
import { BRAZILIAN_FACILITIES } from "../library/brazilian-defs.js";
import { COMMUNITY } from "../library/community-defs.js";
import {FUNCTIONAL_PROGRAM} from '../library/functional-program.js';
import {FUNCTIONAL_LAYOUTS} from '../library/functional-layouts.js';
// Data-only snapshot of the shared art catalog; verified against it by the economy checks.
export const BUILDING_MODELS = [
  ...HOME_DESIGNS.map(d=>({id:d.id,name:d.name,category:'Homes',size:d.site,beds:d.beds})),
  {id:"home-cottage",name:"Small cottage",category:"Homes",size:[4,4],beds:1},
  {id:"home-longhouse",name:"Long veranda house",category:"Homes",size:[7,4],beds:3},
  {id:'groundwater-well',name:'Water well',category:'Buildings',size:[2,2]},
  {id:'water-pump',name:'Water pump',category:'Buildings',size:[1,1]},
  {id:'fishing-pier',name:'Fishing pier',category:'Buildings',size:[3,6]},
  {id:'home-family',name:'Family house',category:'Homes',size:[3,2],beds:3},
  {id:'home-shared',name:'Shared adobe house',category:'Homes',size:[4,2],beds:4},
  { id: "road", name: "Village road", category: "Terrain", size: [1, 1] },
  { id: "carport", name: "Car shelter", category: "Buildings", size: [4, 3] },
  {
    id: "bridge",
    name: "Timber footbridge",
    category: "Buildings",
    size: [8, 1],
  },
  {
    id: "house",
    name: "Limewashed house",
    category: "Homes",
    size: [2, 2],
  },
  {
    id: "shed",
    name: "Open timber shed",
    category: "Buildings",
    size: [2, 1],
  },
  {
    id: "orchard",
    name: "Fruit orchard",
    category: "Buildings",
    size: [2, 2],
  },
  {
    id: "goat_pasture",
    name: "Goat pen",
    category: "Buildings",
    size: [3, 2],
  },
  {
    id: "apiary",
    name: "Stingless bee apiary",
    category: "Buildings",
    size: [1, 1],
  },
  {
    id: "hydro",
    name: "River generator",
    category: "Buildings",
    size: [2, 2],
  },
  {
    id: "eco_toilet",
    name: "Ecological toilet",
    category: "Buildings",
    size: [1, 1],
  },
  {
    id: "banana_treatment",
    name: "Banana treatment bed",
    category: "Buildings",
    size: [2, 2],
  },
  {
    id: "wetland",
    name: "Reed bed",
    category: "Buildings",
    size: [2, 2],
  },
  {
    id: "biodigester",
    name: "Biodigester",
    category: "Buildings",
    size: [3, 3],
  },
  {
    id: "warehouse",
    name: "Storage house",
    category: "Buildings",
    size: [2, 2],
  },
  {
    id: "solar_farm",
    name: "Solar farm",
    category: "Buildings",
    size: [3, 2],
  },
  {
    id: "streetlight",
    name: "Street light",
    category: "Buildings",
    size: [1, 1],
  },
  {
    id: "kitchen",
    name: "Community kitchen",
    category: "Buildings",
    size: [4, 2],
  },
  {
    id: "grove",
    name: "Banana grove",
    category: "Buildings",
    size: [2, 2],
  },
  {
    id: "coffee",
    name: "Coffee grove",
    category: "Buildings",
    size: [6, 6],
  },
  {
    id: "garden",
    name: "Vegetable garden",
    category: "Buildings",
    size: [2, 2],
  },
  {
    id: "greenhouse",
    name: "Greenhouse",
    category: "Buildings",
    size: [2, 2],
  },
  {
    id: "well",
    name: "Cistern",
    category: "Buildings",
    size: [2, 2],
  },
  {
    id: "compost",
    name: "Compost station",
    category: "Buildings",
    size: [3, 1],
  },
  {
    id: "square",
    name: "Community square",
    category: "Buildings",
    size: [2, 2],
  },
  {
    id: "workshop",
    name: "Workshop",
    category: "Buildings",
    size: [2, 2],
  },
  {
    id: "coop",
    name: "Chicken coop",
    category: "Buildings",
    size: [2, 2],
  },
  {
    id: "home-veranda",
    name: "Veranda house",
    category: "Homes",
    size: [2, 2],
  },
  {
    id: "home-gable",
    name: "Gabled house",
    category: "Homes",
    size: [2, 2],
  },
  {
    id: "home-courtyard",
    name: "Terrace house",
    category: "Homes",
    size: [2, 2],
  },
  {
    id: "adobe-gable",
    name: "Adobe gabled house",
    category: "Homes",
    size: [2, 2],
  },
  {
    id: "adobe-veranda",
    name: "Adobe veranda house",
    category: "Homes",
    size: [2, 2],
  },
  {
    id: "goat-pasture-empty",
    name: "Empty goat pen",
    category: "Buildings",
    size: [3, 2],
  },
  {
    id: "supply-0",
    name: "Managed timber",
    category: "Supplies",
    size: [3, 3],
  },
  {
    id: "supply-1",
    name: "Bamboo stand",
    category: "Supplies",
    size: [1, 1],
  },
  {
    id: "supply-2",
    name: "Building earth",
    category: "Supplies",
    size: [1, 1],
  },
  {
    id: "supply-3",
    name: "Stone deposit",
    category: "Supplies",
    size: [1, 1],
  },
  {
    id: "supply-5",
    name: "Camp receiving bench",
    category: "Supplies",
    size: [1, 1],
  },
  {
    id: "supply-6",
    name: "Battery station",
    category: "Supplies",
    size: [1, 1],
  },
  {
    id: "rain-barrel",
    name: "Rainwater barrel",
    category: "Props",
    size: [1, 1],
  },
  {
    id: "tool-rack",
    name: "Garden tool rack",
    category: "Props",
    size: [1, 1],
  },
  {
    id: "seedling-bench",
    name: "Seedling bench",
    category: "Props",
    size: [1, 1],
  },
  {
    id: "woodpile",
    name: "Seasoned firewood",
    category: "Props",
    size: [1, 1],
  },
  {
    id: "picnic-table",
    name: "Picnic table",
    category: "Props",
    size: [2, 1],
  },
  {
    id: "garden-bench",
    name: "Garden bench",
    category: "Props",
    size: [1, 1],
  },
  {
    id: "clothesline",
    name: "Clothesline",
    category: "Props",
    size: [2, 1],
  },
  {
    id: "hammock",
    name: "Hammock",
    category: "Props",
    size: [2, 1],
  },
  {
    id: "wayfinding-sign",
    name: "Wayfinding sign",
    category: "Props",
    size: [1, 1],
  },
  {
    id: "wash-station",
    name: "Outdoor wash station",
    category: "Props",
    size: [1, 1],
  },
  {
    id: "farm-gate",
    name: "Farm gate",
    category: "Props",
    size: [1, 1],
  },
  {
    id: "fire-circle",
    name: "Fire circle",
    category: "Props",
    size: [1, 1],
  },
  {
    id: "canvas-tent-teal",
    name: "Sage canvas tent",
    category: "Props",
    size: [2, 2],
  },
  {
    id: "canvas-tent-ochre",
    name: "Ochre canvas tent",
    category: "Props",
    size: [2, 2],
  },
  { id: "table-canopy", name: "Table canopy", category: "Props", size: [2, 2] },
  { id: "camp-kitchen", name: "Camp kitchen", category: "Props", size: [2, 1] },
  { id: "food-safe", name: "Food safe", category: "Props", size: [1, 1] },
];

for (const [id, def] of Object.entries({...COMMUNITY, ...BRAZILIAN_FACILITIES}))
  BUILDING_MODELS.push({
    id,
    name: def.name,
    category: "Buildings",
    size: def.size,
  });
for(const model of BUILDING_MODELS){
  const program=FUNCTIONAL_PROGRAM[model.id];
  if(program)model.size=FUNCTIONAL_LAYOUTS[model.id]?.site||program.site;
}
