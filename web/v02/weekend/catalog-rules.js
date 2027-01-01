import {PREPARE,PREPARE_WORK} from './guest-stays.js';
import {HOME_REFITS} from './house-comfort.js';
import {SITE_ACTIONS} from './site-actions.js';
import {industryStock,localProcesses,workshopHeat} from "../library/local-industry.js";
import {FISHING} from './marine.js';
import {CROPS,FARM_ACTIONS} from './cultivation.js';
import {DRYER_RECIPES} from './solar-drying.js';
import {SEED_SAVING} from './seed-house.js';
import {seedId} from './crops.js';
import { siteDescription } from './site-space.js';
import { craftingRule, HAND_RECIPES } from './crafting.js';
import { ITEMS } from "./items.js";
import { BRAZILIAN_FACILITIES } from "../library/brazilian-defs.js";
import { COMMUNITY } from "../library/community-defs.js";
import { BUILDING_MODELS } from "./building-models.js";
import { CAMP_BUILDINGS } from "./camp-buildings.js";
// v1 economy.rs construction recipes, expressed in v2 material IDs.
const recipes = {
  'fishing-pier':{wood:12,bamboo:6,hardware:4,roofing:2},
  'groundwater-well':{stone:18,wood:8,hardware:4,plumbing:2,tiles:4},
  'water-pump':{stone:4,pumps:1,plumbing:4,electrical:2,hardware:2},
  road: { stone: 1, earth: 1 },
  bridge: { wood: 32, hardware: 8, stone: 8 },
  home: {
    earth: 6,
    stone: 4,
    frames: 4,
    walls: 6,
    tiles: 6,
    hardware: 2,
  },
  adobe: {
    earth: 22,
    stone: 4,
    bamboo: 8,
    hardware: 4,
    tiles: 6,
  },
  shed: { wood: 8, hardware: 1, tiles: 6 },
  // Six footed posts and about 40 m² of roof at 2 m² per roofing pack.
  carport: { stone: 6, wood: 40, hardware: 6, roofing: 21 },
  garden: { earth: 4, wood: 4, seedlings: 2 },
  greenhouse: {
    stone: 4,
    earth: 2,
    frames: 4,
    hardware: 2,
    covering: 1,
    plumbing: 2,
    seedlings: 2,
  },
  well: { stone: 6, earth: 2, plumbing: 4, hardware: 2, pumps: 1, tank: 1 },
  kitchen: {
    earth: 4,
    stone: 4,
    frames: 4,
    walls: 4,
    tiles: 4,
    plumbing: 2,
    hardware: 2,
  },
  grove: { earth: 6, wood: 2, tree_starts: 2 },
  coffee: { earth: 8, compost: 4, wood: 4, coffee_starts: 40 },
  compost: { earth: 2, wood: 4, hardware: 1 },
  square: { stone: 10, earth: 4, frames: 4, wood: 4, hardware: 2 },
  workshop: {
    stone: 6,
    earth: 4,
    frames: 6,
    walls: 4,
    tiles: 4,
    wood: 6,
    hardware: 3,
  },
  orchard: { earth: 8, compost: 2, tree_starts: 4 },
  goat_pasture: { bamboo: 10, tiles: 3, hardware: 2, plumbing: 1, goats: 2 },
  apiary: { wood: 3, tiles: 1, hardware: 1, bees: 1 },
  coop: { stone: 2, frames: 2, tiles: 2, hardware: 1, hens: 3 },
  solar_farm: { stone: 6, hardware: 3, panels: 2, batteries: 1, electrical: 2 },
  streetlight: { stone: 1, wood: 2, electrical: 1, hardware: 1 },
  hydro: {
    stone: 6,
    bamboo: 4,
    hardware: 4,
    electrical: 2,
    pumps: 1,
    batteries: 1,
  },
  eco_toilet: {
    stone: 4,
    earth: 6,
    bamboo: 6,
    tiles: 3,
    plumbing: 2,
    hardware: 2,
  },
  wetland: { stone: 8, earth: 4, covering: 1, plumbing: 3, hardware: 2 },
  banana_treatment: {
    stone: 8,
    earth: 8,
    walls: 6,
    plumbing: 3,
    hardware: 2,
    tree_starts: 2,
  },
  biodigester: { stone: 4, walls: 6, plumbing: 5, hardware: 3, tiles: 2 },
  warehouse: {
    stone: 8,
    earth: 28,
    bamboo: 12,
    hardware: 5,
    tiles: 10,
    frames: 2,
  },
};
const extraMaterials = {
  ...industryStock,
  cooling:["Refrigeration kit",1,1,600],
  tool_heads:['Garden tool heads',1,1,65],
  repair_supplies:['Repair supplies',1,1,15],
  soap:['Soap refill',1,1,8],
  // A pharmacy kit of a dozen pieces. Price: docs/health.md.
  first_aid:['First aid dressings',1,6,74],
  wheel_kit:['Wheel and axle kit',1,1,65],
  logs:['Raw wood',4,12,96],
  planks:['Planks',4,12,240],
  bamboo: ["Bamboo poles", 4, 12, 48],
  earth: ["Building earth", 1, 12, 18],
  stone: ["Stone", 1, 12, 42],
  frames: ["Frames", 2, 4, 320],
  walls: ["Wall material", 1, 8, 80],
  tiles: ["Roof tiles", 2, 12, 108],
  electrical: ["Electrical supplies", 1, 4, 144],
  covering: ["Greenhouse covering", 1, 1, 80],
  panels: ["Solar panels", 1, 2, 1400],
  batteries: ["Battery equipment", 1, 1, 6000],
  pumps: ["Pumps", 1, 1, 160],
  tools: ["Tool supplies", 1, 4, 36],
  // Food pack sizes and Campinas price references are in docs/economy-food.md.
  food: ["Ingredients", 4, 12, 120],
  meals: ["Prepared meals", 4, 12, 192],
  eggs: ["Eggs", 4, 12, 12],
  compost: ["Mature compost", 4, 8, 24],
  scraps: ["Organic residues", 4, 0, 0],
  seedlings: ["Vegetable seedlings", 4, 8, 24],
  tree_starts: ["Tree seedlings", 2, 4, 40],
  saplings: ["Nursery saplings", 2, 4, 120],
  bamboo_starts: ["Bamboo starts", 2, 4, 80],
  coffee_starts: ["Coffee seedlings", 10, 10, 60],
  coffee: ["Dried coffee", 4, 10, 550],
  fodder: ["Dry fodder", 4, 12, 42],
  milk: ["Fresh milk", 4, 6, 72],
  honey: ["Honey", 4, 4, 232],
  goats: ["Goats", 1, 2, 1800],
  bees: ["Bee colonies", 1, 1, 400],
  hens: ["Hens", 1, 3, 180],
};
export function expandMaterials(materials) {
  for(const [id,crop] of Object.entries(CROPS)) {
    materials[id]={name:crop.name,batch:1,quantity:10,price:crop.price};
    materials[seedId(id)]={name:`${crop.name} ${crop.start[0]}`,batch:1,quantity:5,price:crop.start[2]};
  }
  for (const [id, item] of Object.entries(ITEMS)) materials[id] = {name:item.name,batch:1,quantity:1,price:item.price,item:true,description:item.description};
  for (const [id, [name, batch, quantity, price]] of Object.entries(
    extraMaterials,
  ))
    materials[id] = { name, batch, quantity, price };
}
export function expandProjects(projects) {
  for (const model of BUILDING_MODELS) {
    let kind = model.category === "Homes" ? "home" : model.id;
    if (kind === "goat-pasture-empty") kind = "goat_pasture";
    // A canopy is a quick roof like the old rain tent: open sides, cover beneath.
    if (kind === "table-canopy") kind = "rain-shelter";
    let materials = {
      ...(BRAZILIAN_FACILITIES[model.id]?.materials || COMMUNITY[model.id]?.materials ||
        recipes[model.id.startsWith("adobe") ? "adobe" : kind] || {
          wood: 4,
          hardware: 1,
        }),
    };
    if (model.id === 'home-shared') materials={...recipes.adobe};
    if (model.category === 'Homes' && model.size[0]>2) {
      const factor=model.size[0]/2;
      materials=Object.fromEntries(Object.entries(materials).map(([id,n])=>[id,Math.ceil(n*factor)]));
    }
    if (model.id === "goat-pasture-empty") delete materials.goats;
    const sources = {
      "supply-0": { tree_starts: 4 },
      "supply-1": { bamboo_starts: 4 },
      "supply-2": { tools: 1 },
      "supply-3": { tools: 1 },
      "supply-5": { wood: 4 },
      "supply-6": { batteries: 1, electrical: 1 },
    };
    if (sources[model.id]) materials = sources[model.id];
    if (model.id === "rain-barrel") materials = { tank: 1, plumbing: 1 };
    if (model.id === "wash-station") materials = { wood: 4, plumbing: 1 };
    if (model.id.startsWith("canvas-tent")) materials = { tarp: 1, wood: 2 };
    if (CAMP_BUILDINGS[model.id]) materials = { ...CAMP_BUILDINGS[model.id].materials };
    const category =
      model.category === "Homes"
        ? "Homes"
        : model.category === "Supplies" && model.id !== "supply-6"
          ? "Resources"
          : ["solar_farm", "hydro", "streetlight", "supply-6"].includes(
                model.id,
              )
            ? "Power"
            : [
                  "well", "groundwater-well", "water-pump",
                  "rain-barrel",
                  "wash-station",
                  "eco_toilet",
                  "wetland",
                  "biodigester",
                  "banana_treatment",
                ].includes(kind)
              ? "Water"
              : [
                    "fishing-pier", "garden",
                    "grove",
                    "coffee",
                    "greenhouse",
                    "orchard",
                    "coop",
                    "apiary",
                    "goat_pasture",
                    "compost",
                  ].includes(kind)
                ? "Food & land"
                : model.category === "Props"
                  ? "Camp"
                  : "Buildings";
    projects[model.id] = {
      name: model.id==='supply-5' ? 'Timber workbench' : model.name,
      asset: model.id,
      size: model.size,
      beds: model.beds,
      materials,
      work:
        kind === "road"
          ? 20
          : Math.max(
              90,
              Object.values(materials).reduce((a, b) => a + b, 0) * 22,
            ),
      kind,
      category: ["road", "bridge"].includes(kind)
        ? "Roads & bridges"
        : BRAZILIAN_FACILITIES[model.id]?.category || COMMUNITY[model.id]?.category || category,
      repeatable: true,
      description:
        ({'seedling-bench':'A shaded potting bench. Residents pot four tree seedlings here and grow them on for 180 days into nursery saplings. An orchard planned while four saplings are in the stores is planted with them instead of bought seedlings, and bears 180 days sooner.',coffee:'A cash crop, not food. About forty coffee shrubs under shade trees give their first crop after about three good growing years, later where the dry season is long, and roughly one a year after that: 24 kg of dried coffee, picked and sun-dried here by residents. Dried coffee keeps, and the town café buys it.',carport:'An open timber shelter with a lean-to roof, built over the two parking spaces. Cars left in the open weather in sun and rain and need a service about once a year even when they are not driven; under this roof they weather three times more slowly. It stands where the cars park and cannot be moved.',
          'eco_toilet':'A permanent dry toilet with a handbasin. Urine goes to a soakaway and a 400 L vault holds about half a year of use by five people. Near a biodigester or banana bed, everything is piped there instead.', 'supply-5':'A hand-saw workbench. Residents turn felled raw wood into timber, then saw timber into planks. They also weave baskets and panels, make hand tools, prepare repair packs and service shared equipment. Wheelbarrows need a workshop. No electricity required.', 'well':'A cistern storing 2,000 liters of water. Collects rainwater from nearby roofs and takes water piped from a pump. No power needed.', 'groundwater-well':'A covered groundwater well. Recharges up to 8 liters of water per hour (less in dry conditions), storing 40. Residents carry it to tanks by hand, or a nearby pump draws it; no electricity needed.',
          'fishing-pier':'A timber pier for line fishing and high-tide nets. The village shares one fish population. Each catch goes to storage as perishable cooking ingredients.',
          'water-pump':'An electric intake beside a river or within 6 cells of a completed water well. Draws up to 600 liters of water per hour and pipes it to cisterns, tanks and gardens. Requires power; well recharge can limit supply.'}[model.id]) ||
        CAMP_BUILDINGS[model.id]?.description ||
        BRAZILIAN_FACILITIES[model.id]?.description || COMMUNITY[model.id]?.description ||
        `${model.name}. ${model.size.join(" × ")} cells. Build with physical supplies and resident labor.${["warehouse", "supply-5"].includes(kind) ? " Nearby construction can stage bundled deliveries here to reduce hauling trips." : ""}`,
    };
  }
  // There is one parking clearing, so one shelter, on one site.
  Object.assign(projects.carport, { repeatable: false, fixedSite: true });
  for (const model of BUILDING_MODELS) projects[model.id].description += ` ${siteDescription(model.id, model.size)}`;
  for (const key of ["gathering", "water", "shelter", "toilet"]) {
    projects[key].category = "First camp";
    projects[key].kind = {
      water: "water-storage",
      shelter: "shed",
      toilet: "eco_toilet",
      gathering: "square",
    }[key];
  }
}
export const PROCESSES = {
  ...SEED_SAVING,
  ...DRYER_RECIPES,
  quintal_harvest: {
    name:'Grow fruit and cowpeas', input:{cowpea_seed:1},
    output:{food:8,cowpea:8,scraps:4}, kind:'quintal', work:75,
  },
  ...FISHING,
  desalination:{name:'Fit a seawater filter',kind:'water-pump',input:{pumps:1,plumbing:2,electrical:1},output:{},work:400,installation:true},
  ...HOME_REFITS,
  solar_upgrade:{name:'Install rooftop solar and battery',kind:'home',input:{panels:1,batteries:1,electrical:1},output:{},work:800},
  fell_tree:{name:'Fell selected tree',input:{},output:{logs:12},kind:'wild-tree',work:90},
  replant_tree:{name:'Replant with a native seedling',input:{tree_starts:1},output:{},kind:'wild-tree',work:45},
  replant_sapling:{name:'Replant with a nursery sapling',input:{saplings:1},output:{},kind:'wild-tree',work:60},
  saw_timber:{name:'Saw raw wood into timber',input:{logs:6},output:{wood:4},kind:'supply-5',work:240},
  saw_planks:{name:'Saw timber into planks',input:{wood:3},output:{planks:6},kind:'supply-5',work:160},
  frames: {
    name: "Prepare frames",
    input: { planks: 2, hardware: 1 },
    output: { frames: 1 },
    kind: "workshop",
    work: 60 / .45,
  },
  walls: {
    name: "Make earth walls",
    input: { earth: 2 },
    output: { walls: 2 },
    kind: "workshop",
    work: 48,
  },
  tiles: {
    name: "Fire roof tiles",
    input: { earth: 2, wood: workshopHeat.packs },
    heat: workshopHeat,
    output: { tiles: 2 },
    kind: "workshop",
    work: 3 * 60 / .45,
  },
  meals: {
    name: "Cook a meal batch",
    input: { food: 4 },
    output: { meals: 4, scraps: 1 },
    kind: "kitchen",
    work: 60,
    water: 2,
  },
  preserve_greens: {
    name: "Dry leafy greens for provisions",
    input: {greens:6},
    output: {meals:4,scraps:2},
    kind: "kitchen",
    work: 150,
    water: 2,
    preservedDays: {meals:90},
    biogas: .6,
  },
  preserve_meals: {
    name: "Prepare dried provisions",
    input: {food:6},
    output: {meals:4,scraps:2},
    kind: "kitchen",
    work: 150,
    water: 2,
    preservedDays: {meals:90},
    biogas: .6,
  },
  // Four eggs alone make one portion; cooked with other ingredients they go further.
  egg_meals: {
    name: "Cook eggs with vegetables",
    input: {eggs:4,food:2},
    output: {meals:4,scraps:1},
    kind: "kitchen",
    work: 60,
    water: 2,
  },
  // Forty minutes to set, then cutting, draining, moulding and salting.
  queijo: {
    name: "Make queijo fresco",
    input: {milk:4},
    output: {meals:2},
    kind: "kitchen",
    work: 200,
    water: 2,
    keepDays: {meals:3},
  },
  // Peeled, grated, pressed and toasted: the one way to keep a cassava harvest.
  farinha: {
    name: "Toast cassava into farinha provisions",
    input: {cassava:8},
    output: {meals:4,scraps:2},
    kind: "kitchen",
    work: 200,
    preservedDays: {meals:90},
  },
  cold_storage:{name:"Install kitchen cold storage",kind:"kitchen",input:{cooling:1,electrical:1,hardware:1},output:{},work:400,installation:true},
  compost: {
    name: "Turn compost",
    input: { scraps: 4 },
    output: { compost: 2 },
    kind: "compost",
    work: 40,
  },
  // Six months on the bench; an orchard planted with them skips those months.
  saplings: {
    name: "Raise tree seedlings into saplings",
    input: { tree_starts: 4 },
    output: { saplings: 4 },
    kind: "seedling-bench",
    work: 60,
  },
  wood: {
    name: "Grow and harvest timber",
    input: {},
    output: { logs: 48 },
    kind: "supply-0",
    work: 720,
    renew: 600,
  },
  bamboo: {
    name: "Cut mature bamboo",
    input: {},
    output: { bamboo: 8 },
    kind: "supply-1",
    work: 40,
    renew: 650,
  },
  earth: {
    name: "Extract building earth",
    input: {},
    output: { earth: 12 },
    kind: "supply-2",
    // 240 kg at 1,500 kg/m³ and 3.96 h/m³ (SINAPI 93358).
    work: 84,
    deposit: 240,
  },
  stone: {
    name: "Extract stone",
    input: {},
    output: { stone: 8 },
    kind: "supply-3",
    // 160 kg at 0.8 m³ of rock per worker-day with sledge and chisel.
    work: 82,
    deposit: 160,
  },
  baby_greens: {name:"Grow baby salad greens",input:{seedlings:1},output:{food:6,scraps:1},kind:"garden",work:35,water:3,renew:180},
  vegetables: {
    name: "Plant and harvest vegetables",
    input: { seedlings: 2 },
    output: { food: 32, scraps: 4 },
    kind: "garden",
    work: 60,
    water: 6,
    renew: 180,
  },
  greenhouse: {
    name: "Grow greenhouse vegetables",
    input: { seedlings: 2 },
    output: { food: 48, scraps: 6 },
    kind: "greenhouse",
    work: 70,
    water: 8,
    renew: 180,
  },
  fruit: {
    name: "Harvest orchard fruit",
    input: {},
    output: { food: 12, scraps: 2 },
    kind: "orchard",
    work: 35,
    water: 4,
    renew: 750,
  },
  bananas: {
    name: "Harvest bananas",
    input: {},
    output: { food: 12, scraps: 2 },
    kind: "grove",
    work: 35,
    water: 4,
    renew: 600,
  },
  // Picked by hand, pulped and sun-dried on the grove's own drying beds.
  coffee: {
    name: "Pick and dry coffee",
    input: {},
    output: { coffee: 24, scraps: 12 },
    kind: "coffee",
    work: 960,
    water: 8,
    renew: 600,
  },
  eggs: {
    name: "Collect eggs",
    input: {},
    output: { eggs: 6 },
    kind: "coop",
    work: 25,
    renew: 180,
  },
  milk: {
    name: "Milk goats",
    input: {},
    output: { milk: 4 },
    kind: "goat_pasture",
    work: 35,
    renew: 300,
  },
  clean_coop: {name:'Clean the coop', kind:'coop', muck:true, input:{}, output:{scraps:4}, work:30},
  clean_pasture: {name:'Clean the goat pen', kind:'goat_pasture', muck:true, input:{}, output:{scraps:4}, work:40},
  honey: {
    name: "Tend hives and collect honey",
    input: {},
    output: { honey: 3 },
    kind: "apiary",
    work: 35,
    renew: 480,
  },
};

for (const [id, item] of Object.entries(ITEMS)) if (item.recipe) {
  PROCESSES[`craft_${id}`] = {name:`Craft ${item.name.toLowerCase()}`,kind:'supply-5',input:item.recipe.input,output:{[id]:1},work:item.recipe.work};
}

for (const [id, item] of Object.entries(ITEMS)) if (item.durable) {
  PROCESSES[`repair_${id}`] = {name:`Repair ${item.name.toLowerCase()}`,kind:'supply-5',input:{repair_supplies:1},output:{},work:45,equipmentRepair:id};
}

for (const [id, recipe] of Object.entries(PROCESSES)) {
  const rule=craftingRule(id,recipe);
  if(rule) {recipe.craft=rule;recipe.kind=rule.kind;recipe.work=rule.work;}
}

for(const action of FARM_ACTIONS)PROCESSES[`farm_${action}`]={name:{prepare:'Preparing a bed',plant:'Planting a bed',harvest:'Harvesting a bed',clear:'Clearing a bed',amend:'Working compost into a bed',collect:'Collecting crop residues',fit_ollas:'Burying irrigation pots',fit_pipes:'Laying drainpipes',fit_trellis:'Raising a trellis'}[action],bedAction:action,kind:'cultivation',input:{compost:100,ollas:100,pipes:100,trellis:100,...Object.fromEntries(Object.keys(CROPS).map(id=>[seedId(id),100]))},output:{...Object.fromEntries(Object.keys(CROPS).map(id=>[id,100])),scraps:1000000,stalks:1000000},work:1};
for(const id of Object.keys(CROPS))PROCESSES[`cook_${id}`]={name:`Cook ${CROPS[id].name.toLowerCase()}`,kind:'kitchen',input:{[id]:4},output:{meals:4},work:60,water:2};
// A camp stove cooks what the beds give, one pot at a time and on firewood.
// It dries nothing and keeps nothing cold: that is what the kitchen is for.
for(const id of Object.keys(CROPS))PROCESSES[`camp_cook_${id}`]={name:`Cook ${CROPS[id].name.toLowerCase()} on the camp stove`,kind:'camp-kitchen',input:{[id]:4,logs:1},output:{meals:4},work:70,loss:'Burnt firewood'};
PROCESSES.corn_feed={name:'Prepare corn feed supplement',kind:'supply-5',input:{corn:4},output:{fodder:1,scraps:1},work:30};
Object.assign(PROCESSES,localProcesses);
for(const [id,action] of Object.entries(SITE_ACTIONS))PROCESSES[id]={...action,requested:true};

Object.assign(PROCESSES,HAND_RECIPES);
// Cleaning and making beds where guests stay the night (guest-stays.js).
for(const type of ['home','tent'])PROCESSES[PREPARE[type]]={name:'Make up the beds for guests',kind:'guest-beds',guestBeds:true,input:{},output:{},work:PREPARE_WORK[type]};
