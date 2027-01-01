import {journal,note as fieldNote,observeDay,validJournal} from './village-progress.js';
import {validStops} from './advance-watch.js';
import {pathRoutes, pathId, coveredRoadCells} from './path-work.js';
import {onFoot,setOnFoot,chosenWork,setChosenWork,passesOver} from './resident-control.js';
import {reach,playerTurn,workInHand,workNearby,workBlocked,talkRefusal,nextStep} from './player-work.js';
import {assemblyHours} from '../library/physical-calibration.js';
import {designBill,plannedBill,validIndustry} from './production-plan.js';
import {localProgress,reserveLocalParts,runWorkshops,splitSupply,validLocalSupply} from './workshop-planner.js';
import {restFactor,wakeRested,validRested,refitBlocker,finishRefit,HOME_REFITS} from './house-comfort.js';
import {clock,planEvent,eventDays,ensureCommunity} from './village-life.js';
import {canoeTurn,netTripPossible,launchCanoe,validCanoes,voyageLabel} from './canoe.js';
import {fishBlocker,fishSummary,isFishing,isTidalGenerator,landCatch,netOpen,onPier,pierSiteError,settleFishery,validFishery} from './marine.js';
import {STARTING_BUDGETS} from './starting-budgets.js';
import {pickCatch,fitForTrip,napForTide} from './fishing-plan.js';
import {coastAt,BEACH,seaIntake,tideAt,tideText} from './coast-layout.js';
import { projectName, projectLabel, numberProject, numberProjects } from "./project-names.js";
import { brl } from "./money.js";
import {herdStep,growHerd,shrinkHerd,ANIMAL_STOCK} from './herds.js';
import {shelterGoats,rehouseGoats,ensureAnimalCare,animalAvailable,collectable,collectAnimal,validAnimalCare,animalWaitText} from './animal-care.js';
import {drinkWater,packDrinkingWater,hydrationWorkFactor} from './hydration.js';
import {riverPowerPreview} from './river-power.js';
import {survey,validNature} from './ecology.js';
import {isReplant,plantSeedling,regrowTrees,replantError,timberFrom} from './replanting.js';
import {prepareForStorm,retireDrySpells,stormStep,validStorms} from './storms.js';
import {fishRecovery} from './nature-benefits.js';
import {validStudy} from './field-study.js';
import {slopeFactor,roadSlopeFactor,STEEPEST} from './slope.js';
import {byHand,digLabour,gradingQuote,needsLevelling,payGrading,refundGrading,validGrading} from './earthworks.js';
import {ensureHydrology,extractWater,validHydrology} from './hydrology.js';
import {weatherStep,validWeather,HOUR,rainfallRate} from './weather.js';
import {fieldPlanting,validFieldPlan} from './field-plan.js';
import {restingBed,sandboxPickAt,harvestWindowStart,harvestExpired,harvestYield,CROPS,fieldSizeValid,bedLayout,bedWorld,ensureCultivation,farmAutoBuy,farmRecipe,farmJobError,farmJobSpec,finishFarmJob,cultivationStep,validCultivation} from './cultivation.js';
import {validTarget,targetPlan,runTargets,targetReserves} from './building-policy.js';
import {foodPolicy,validFoodPolicy,manageKitchens,KITCHEN_KINDS} from './food-policy.js';
import {startAutonomousWork,autonomousWorkPlan,MAX_WALK} from './autonomous-work.js';
import {inboundFood,pantryForecast} from './food-planning.js';
import {homeMeals,kitchens,stockFuel} from './home-cooking.js';
import {workForFood,plannedPaidDays,validDeclinedShifts} from './work-for-food.js';
import {chipIn,settleArrival,sharesStep,signLoan,validShares} from './resident-money.js';
import {setSharing} from './money-decisions.js';
import {installedProjectMaterials} from './project-materials.js';
import {groceryPrice} from './money-ahead.js';
import {villageDiet,eatingBetter,validDiet} from './diet.js';
import {chapterFinished,look,noteGoals,validGoals} from './village-goals.js';
import {goalPrices} from './goal-prices.js';
import {firstBuildsWaiting,yieldsToBuilding} from './first-builds.js';
import {farmSurplus} from './farm-surplus.js';
import {marketOpen,packSurplus,planSurplusTrip,saleCancelledToday} from './surplus-trade.js';
import {registerGathering,gatheringStatus,gatheringState,validGathering,groveGone} from './gathering.js';
import {validSeedLoans,seedVisit} from './seed-house.js';
import {biologyLabel} from './biological-production.js';
import {foodReserve,foodPortions,countPortions,shelfMeal,FOOD_SERVINGS} from './food-storage.js';
import {physicalUnit,quantityText} from './material-measures.js';
import {supplierAvailable,supplierError,reserveSupplier,validSuppliers,purchaseCategory} from './supplier-stock.js';
import {validMaterialLedger} from './material-ledger.js';
import {roomFor,storeDestinations,receivingStock,stockJob,transferable,carriedStock,validStores} from './stores.js';
import {sitesWhere,anyUnfinished} from './wild-land.js';
import {keepsAnimals,upkeep} from './asset-upkeep.js';
import {hasBeds} from './cultivation.js';
import {hasRoom} from './stores.js';
import {hasSoil} from './biological-production.js';
import {pickUpLoad, unloadSpace, putDownLoad, validUnload, releaseBarrow} from './car-unloading.js';
import {productionLoad,validProductionHauling} from './production-hauling.js';
import {projectMaterials,captureProjectMaterials} from './project-materials.js';
import {dispatchReady,validLogisticsPolicy} from './logistics-policy.js';
import {undoRemoval,removalLabor,removalYield,removalError,requestRemoval,removalStep,validRemovals} from './building-lifecycle.js';
import {orderDelivery,deliveryKg,deliveryStep,validDelivery} from "./deliveries.js";
import {activeTrips,uncollectedProjects,purchaseQuantity,boughtItems,nextItem,validAlso,returnedFoodQuantity} from "./trip-state.js";
import {upkeepStep,performUpkeep,recordVehicleDistance,validUpkeep,serviceFactor,serviceCost,serviceParts,careSupplies,ANIMAL_CARE} from "./asset-upkeep.js";
import {tripEstimate,STARTING_CAPITAL} from "./economy-reference.js";
import {GAME_DAY,CROP_CARE,BIOLOGY,beginBiology,biologicalStep,harvestOutput,validBiology,nurseryBill} from "./biological-production.js";
import {requestDayShift, atTownJob, dayShiftDue, startOutsideWork, outsideWorkStep, validOutsideWork} from "./outside-work.js";
import {communityStep, validCommunity, eventSiteError, weeklyLetters} from "./village-life.js";
import {forGuests, guestLetters, guestStatus, guestStep, prepareRecipe, setGuestPlace as openToGuests, toPrepare, validGuestStays} from "./guest-stays.js";
import {awayTurn,babyTurn,careDuty,careTurn,childTurn,countMinding,familyStep,nightFeeds,schoolMorning,validFamily,waitsForHelp} from './care.js';
import {isAway} from './away.js';
import {bedtimeOf,canWork,childrenOf,companions,isBaby,isChild,lightWork,needsBed,needsHelp,onLeave,parentsOf,partyBeds,platesADay,sharesAtFirst,sleepHours,townWorker,walkPace,workers,workHours} from './family.js';
import {cameHome,frictionStep,shareTime,validTies} from './friction.js';
import {leisureHour,validInvitation,reserveLeisure} from './leisure.js';
import {coolStoredFood} from './cold-storage.js';
import {shadeStoredFood} from './camp-buildings.js';
import {refreshSandboxFood,foodChange,deliverToStore,takeFoodLots,freshLots,foodStorageStep,mealAllowance,validFoodStorage,returnUnsoldFood,FOOD_DAYS} from './food-storage.js';
import {recordProduction,validProductionAccounting} from './production-accounting.js';
import {applyConstructionTimes} from '../library/construction-times.js';
import {holdsSite,validStacks} from './curing-stacks.js';
import {applyConstructionSpecs,migrateConstructionLabor,CONSTRUCTION_LABOR_VERSION} from './construction-specs.js';
import {depositWaste,isToilet,serviceVolume,settlePits,emptyingWork,needsEmptying,toiletOpen,toiletSpace,toiletWaste} from './sanitation.js';
import {collectionBudget,spendableMoney} from './procurement-budget.js';
import {cargoSize,returnPickup,openTrip,pickupFare,errandFare,foodPurchaseLimit,reserveExport,pendingExports,loadExports,settleExports,validTrade,transportCost,fitsCargo,blueprintManifest,projectFreight} from './physical-trade.js';
import {recordEvent} from './event-history.js';
import {footfallBefore,recordFootfall,recordStride,repairFootfall,tracksNow,trodden} from './footfall.js';
import { unrotatedSiteSize, validSiteVersion } from './site-space.js';
import { standsOnRoad, accessGeometry, insideSolid, segmentHitsSolid, BODY_RADIUS } from './building-access.js';
import {shopForCrafts,validCraftBudget} from './craft-shopping.js';
import {CART,extraTrips,fillableLoad,loadSize,loadedRecipe,needsMoreWater,nextTrip,validLoads} from './batch-loads.js';
import {setFitting,FIT_ACTIONS,fittedItems,fittingsNeeded,madeHere,nextFitting} from './field-fittings.js';
import {dispatchCraftOrders,validCraftOrders,nextCraftBatch} from './craft-orders.js';
import { stalledForTools,restoresTools,craftingBlocker, craftStage, practiceCraft, validCraftSkills } from './crafting.js';
import { equipmentState, equipmentSummary, protectedEquipment, releaseEquipment, useEquipment, productionEquipment, repairEquipment, validEquipment } from './equipment.js';
import { migrateItemProjects } from "./items.js";
import {economyPolicies,workGroup,salePreview,validatePolicies} from './economy-policies.js';
import {ensureFinances,transact,validFinances} from './finances.js';
import {registerNaturalProjects,ensureNaturalLand} from './natural-resources.js';
import {landIndex,tendedProjects,wildShortcuts,WILD_KIND,savedNodes,restoreWildNodes,projectById,tickSerial,beginTick,endTick,nodesChanged} from './wild-land.js';
import { STORAGE_KINDS, crewLimit, carriedLoads, crewEfficiency, depotLoadCount } from "./construction-logistics.js";
import {DEFAULT_SETTINGS,registerWorld,validSettings,townDuration,waterFactor} from './world-settings.js';
import {depositCapacity} from './land-layout.js';
import {idleActivity,clearDowntime,downtimeInvalid} from './resident-downtime.js';
import {workMultiplier,profileFor,keeperOf} from './resident-personality.js';
import {workPace,tirePace,waterAhead} from './wellbeing.js';
import {farewellTurn,awayTooRecently,cameBack} from './departures.js';
import {visitRefusal} from './newcomer-visit.js';
import {buildOrder,takeStock,tidyQueue,putFirst,unqueue,shiftQueued,sortByOrder,startable,rankOf,explainOrder,validBuildOrder,waterRelief} from './build-order.js';
import {needsTimeOff,countWeariness,validTimeOff} from './time-off.js';
import {assignmentScore,discipline,level,practise,migratePractice,shiftForecast,validDecisions} from './resident-decisions.js';
import {noticeAspiration,validMind} from './resident-mind.js';
import { ensureNeeds, decayNeeds, chooseNeed, advanceNeed, validNeeds, cancelNeed, canWash, inviteConversation, mealToTry, SERVICES } from "./resident-needs.js";
import { validTerrainVertices } from "./terraform.js";
import { ROAD_SHIFT } from "./road-layout.js";
import { roadLine } from "./placement-helpers.js";
import {batteryReserve} from "./basic-needs.js";
import {amount,counted} from "./amounts.js";
import { autoConnectUtilities } from "./auto-utilities.js";
import {layLine as layUtilityLine, crewStep, linesToInstall, validLines, LINE_KINDS} from "./utility-lines.js";
import {outageStep, outageText} from "./grid-outages.js";
import {leakRest, leakStoredFood} from "./wear-effects.js";
import { TRUCK_DRIVE } from "./delivery-truck.js";
import { carDoor, TRIP_DURATION, DRIVE_DURATION } from "./town-trip.js";
import { CELL_MIN, CELL_MAX } from "./map-size.js";
const HALF_CELLS=(CELL_MAX-CELL_MIN)*2+1;
import { foundationPad, elevationAt } from "./elevation.js";
import { OPENING_PROJECTS, openingProgress } from "./opening.js";
import { COMMUNITY } from "../library/community-defs.js";
import {
  ensureInfrastructure,
  drinkingReserve, isTrough, troughSurplus, treatsSewage,
  nodeIndex,
  syncProjectNode,
  syncInfrastructure,
  infrastructureStep,
  machineState,
  connect,
  useWater,
  availableWater,
  LIQUIDS,
  liquidIndex,
  retireUntreatedWater,
  validInfrastructure,
} from "./infrastructure.js";
import { expandMaterials, expandProjects, PROCESSES } from "./catalog-rules.js";
import { trackAt, trackOrPlanAt, parkingSite, roadOf, roadExit } from "./road-layout.js";
import { newTrack, recordPass, trackStep, footingChanged, validTrack, SECTION } from "./farm-track.js";
import { trackWorks, trackWorksStep, trackWorkTurn, workPoint, carDelay, truckRefuses, dropAtGate, planTrack, startTrack, validWorks, TRACK_WORKS } from "./track-works.js";
import { ARRIVAL_DURATION, ARRIVAL_SPOTS } from "./arrival.js";
import {campKit,campLoads,gearCells,gearRect,pitched,tentAt,openLatrine,gearBusy,serviceAt,validKit} from './portable-camp.js';
import { campPoint, campRect, campCells, campSiteCells, campDoor, campApproach, campDropSpot, campEdges } from "./camp.js";
import { riverBankAt, riverAccess, riverCenter, riverWidth } from "./river-layout.js";
// A self-contained v2 prototype. Time is measured in active simulation seconds.
export const CAMPS = [
  {
    id: "shade",
    name: "Under the trees",
    x: 28,
    z: 31,
    shade: true,
    wet: false,
    description: "Cool afternoons, but a longer walk from the unloading point.",
  },
  {
    id: "entrance",
    name: "Beside the entrance",
    x: 33,
    z: 27 - ROAD_SHIFT / 2,
    shade: false,
    wet: false,
    description: "Quick unloading beside the entrance clearing.",
  },
  {
    id: "clearing",
    name: "The open clearing",
    x: 36,
    z: 36,
    shade: false,
    wet: false,
    description: "Dry, roomy ground. You’ll need to make your own shade.",
  },
];
export const MATERIALS = {
  wood: { name: "timber pieces", batch: 4, quantity: 12, price: 432 },
  hardware: { name: "fastener packs", batch: 1, quantity: 2, price: 30 },
  roofing: { name: "roof sheets", batch: 2, quantity: 6, price: 240 },
  tarp: { name: "tarp & rope kits", batch: 1, quantity: 1, price: 50 },
  tank: { name: "water tanks", batch: 1, quantity: 1, price: 320 },
  plumbing: { name: "pipe & tap kits", batch: 1, quantity: 1, price: 40 },
  sanitation: { name: "toilet kits", batch: 1, quantity: 1, price: 80 },
};
export const PROJECTS = {
  gathering: {
    name: "Gathering place",
    repeatable: true,
    asset: "gathering",
    size: [2, 2],
    materials: {
      wood: 8,
      hardware: 1,
    },
    work: 134,
    description:
      "Assemble a table and benches from pre-cut boards. About 1 person-hour of assembly, plus carrying.",
  },
  water: {
    name: "Water storage",
    asset: "well",
    size: [3, 3],
    materials: { wood: 8, hardware: 1, tank: 1, plumbing: 1 },
    work: 267,
    description:
      "An unpowered tank holding 500 liters of water. Residents carry water here from the river, a well or a rain barrel; a pump fills it through a pipe. No power needed. About 2 person-hours to assemble.",
  },
  shelter: {
    name: "Basic shelter",
    repeatable: true,
    asset: "shelter",
    size: [3, 3],
    materials: { wood: 24, hardware: 3, roofing: 6 },
    work: 1067,
    description:
      "Raise a small open timber shelter with a sheet roof. About 8 person-hours with pre-cut timber, plus carrying. The frame gives shade halfway through.",
  },
  toilet: {
    name: "Private toilet",
    repeatable: true,
    asset: "toilet",
    size: [2, 2],
    materials: { wood: 16, hardware: 2, roofing: 2, sanitation: 1 },
    work: 534,
    description:
      "Assemble a screened dry toilet around a purchased kit. Urine goes to a soakaway, so five people fill its 50 L container in about three weeks. The camp latrine needs emptying every two days. About 4 person-hours, plus carrying.",
  },
};
expandMaterials(MATERIALS);
expandProjects(PROJECTS);
registerNaturalProjects(PROJECTS);
PROJECTS.field={name:'Cultivated field',asset:'field',kind:'garden',size:[2,2],materials:{},work:1,repeatable:true,description:'Draw a field and choose crops. Residents prepare beds, plant, water, harvest and replant as supplies allow.'};
registerGathering(PROJECTS,PROCESSES);
Object.assign(PROJECTS, OPENING_PROJECTS);
PROJECTS.well.materials={...PROJECTS.well.materials,tank:4};
applyConstructionSpecs(PROJECTS);
applyConstructionTimes(PROJECTS);
PROJECTS.well.legacyMaterials={...PROJECTS.well.materials,tank:1};
// Preserve the pre-calibration paid quantities for older unsnapshotted projects.
PROJECTS.solar_farm.legacyMaterials={...PROJECTS.solar_farm.materials};
PROJECTS.solar_farm.materials={...PROJECTS.solar_farm.materials,panels:6};
export { PROCESSES };
const DEFAULT_FIELD_SIZE = [2, 2], DEPOSIT_PREVIEW_SIZE = [1, 1];
function projectSiteSize(p) {
  if (p.key === 'field') return p.fieldSize || DEFAULT_FIELD_SIZE;
  if (!p.natural && (p.key === 'supply-2' || p.key === 'supply-3')) return DEPOSIT_PREVIEW_SIZE;
  return unrotatedSiteSize(p, PROJECTS[p.key].size);
}
export function footprint(p) {
  const [w, d] = projectSiteSize(p);
  return (p.rotation || 0) % 2 ? [d, w] : [w, d];
}
function shelteredFrontCell(p, x, z) {
  const [w, d] = footprint(p);
  return [z === p.z + d - 1, x === p.x + w - 1, z === p.z, x === p.x][
    p.rotation || 0
  ];
}
export function buildingFront(p) {
  return accessGeometry(p,PROJECTS[p.key],footprint(p)).delivery[0];
}
export function crossingAt(s, x, z) {
  return s.projects.find(
    (p) =>
      p.key === "bridge" && p.work >= PROJECTS[p.key].work && covers(p, x, z),
  );
}
function covers(p, x, z) {
  const [w, d] = footprint(p);
  return (
    x >= p.x - 0.5 && x <= p.x + w - 0.5 && z >= p.z - 0.5 && z <= p.z + d - 0.5
  );
}
function roadAt(s,x,z){
  if(activeNavigation?.state!==s)return roadAtUncached(s,x,z);
  const cache=activeNavigation.roads,at=halfCell(x,z);
  if(at>=0){
    const known=cache.flat[at];
    if(known)return known===2;
    const answer=roadAtUncached(s,x,z);
    cache.flat[at]=answer?2:1;
    return answer;
  }
  const key=`${x},${z}`;
  if(!cache.other.has(key))cache.other.set(key,roadAtUncached(s,x,z));
  return cache.other.get(key);
}
// trodden() for a point of the half-cell grid, remembered for the rest of the tick: feet only
// wear the ground at the end of one.
let troddenState=null,troddenTick=0,troddenStamp=0;
const troddenSeen=new Uint32Array(HALF_CELLS*HALF_CELLS),troddenAnswer=new Uint8Array(HALF_CELLS*HALF_CELLS);
function troddenAt(s,x,z){
  const tick=tickSerial(),at=tick?halfCell(x,z):-1;
  if(at<0)return trodden(s,x,z);
  if(troddenState!==s||troddenTick!==tick){troddenState=s;troddenTick=tick;troddenStamp++;}
  if(troddenSeen[at]!==troddenStamp){troddenSeen[at]=troddenStamp;troddenAnswer[at]=trodden(s,x,z)?1:0;}
  return troddenAnswer[at]===1;
}
// Discount a short detour onto village paving when planning, without
// changing the speed of anyone walking or carrying supplies.
const ROAD_SPEED_COST=.65, PAVING_COST=.54;
function surfaceCost(s,x,z,planning=false){
  if(roadAt(s,x,z))return (planning&&!trackAt(s,x,z)?PAVING_COST:ROAD_SPEED_COST)*roadSlopeFactor(s,x,z);
  return (troddenAt(s,x,z) ? .8 : 1)*slopeFactor(s,x,z);
}
function roadAtUncached(s, x, z) {
  if (!s.mainRoad?.muddy && trackAt(s,x, z)) return true;
  if (activeNavigation?.state !== s || !wildShortcuts()) return s.projects.some((p) => finishedWay(p) && covers(p, x, z));
  // A search asks about thousands of points, so look only at what is laid nearby. Finishing,
  // moving or removing a road starts a new navigation cache, and this index goes with the old one.
  activeNavigation.ways ??= waysByCell(s);
  return !!activeNavigation.ways.get(`${Math.floor(x)},${Math.floor(z)}`)?.some((p) => covers(p, x, z));
}
const finishedWay = (p) => ["road", "bridge"].includes(p.key) && p.work >= PROJECTS[p.key].work;
// Finished roads and bridges under every whole cell that a point they cover can round down to.
function waysByCell(s) {
  const ways = new Map();
  for (const p of s.projects) {
    if (!finishedWay(p)) continue;
    const [w, d] = footprint(p);
    for (let x = Math.floor(p.x - 0.5); x <= p.x + w - 0.5; x++)
      for (let z = Math.floor(p.z - 0.5); z <= p.z + d - 0.5; z++) {
        const key = `${x},${z}`;
        if (!ways.has(key)) ways.set(key, []);
        ways.get(key).push(p);
      }
  }
  return ways;
}
export function bridgeDeckHeight(p, x, z) {
  const [w, d] = footprint(p),
    along =
      (p.rotation || 0) % 2 ? z - (p.z + (d - 1) / 2) : x - (p.x + (w - 1) / 2);
  return 0.08 + 0.42 * Math.min(1, Math.max(0, (8 - Math.abs(along * 2)) / 2));
}
function bridgeEnds(p) {
  const [w, d] = footprint(p);
  return (p.rotation || 0) % 2
    ? [
        { x: p.x + (w - 1) / 2, z: p.z - 1 },
        { x: p.x + (w - 1) / 2, z: p.z + d },
      ]
    : [
        { x: p.x - 1, z: p.z + (d - 1) / 2 },
        { x: p.x + w, z: p.z + (d - 1) / 2 },
      ];
}
// Allow headroom for returning batches above the 9,999 of every stock item.
const sandboxCapacity = Object.keys(MATERIALS).length * 10000 + 100000;
export function storageCapacity(s) {
  if (s.mode === "sandbox") return sandboxCapacity;
  return 600 + sitesWhere(s,PROJECTS,hasRoom).reduce((n,p)=>{
    const room=roomFor(p,PROJECTS);
    // A tarp shelters the existing receiving crates.
    return room&&!room.shared?n+room.capacity:n;
  },0);
}
// Organic residues lie in a heap outdoors and take no room in the stores.
// Counted against capacity, they grew without limit (spoilage, kitchen and
// harvest leavings) until nothing else could be brought in: no harvest, no
// fodder, no food from town.
export function storedMaterials(s) {
  return s.people.reduce((n,r)=>n+(r.stockRun?.picked?r.stockRun.n:0),0) + s.wood + Object.values(s.materials).reduce((a, b) => a + b, 0) - (s.materials.scraps || 0) + pendingExports(s).reduce((n,o)=>n+o.quantity,0);
}
function changeMaterial(s,id,n,lots,reason='transfer',request){return foodChange(s,id,n,lots,reason,request);}
export function sellMaterial(s, id, holdForPickup=false, allowance) {
  const item = MATERIALS[id];
  if (
    !item ||
    !item.quantity ||
    s.stage !== "playing" ||
    materialCount(s, id) - protectedEquipment(s,id) < 1
  )
    return false;
  const take=allowance?(state,key,n)=>changeMaterial(state,key,n,undefined,'transfer',{mealAllowance:allowance}):changeMaterial;
  const reserved=reserveExport(s,id,MATERIALS,materialCount,take,protectedEquipment(s,id));
  if(reserved && holdForPickup) s.trade.orders.at(-1).holdForPickup=true;
  return reserved;
}
// What sales must leave in store: building targets, plus the pieces already
// gathered for a local building. The trade preview reads the same figures.
export function saleReserves(s,pools){
  const levels=targetReserves(s,tendedProjects(s,PROJECTS),PROCESSES,pools);
  for(const [id,n] of Object.entries(plannedBill(s,PROJECTS)))levels[id]=(levels[id]||0)+n;
  return levels;
}
export function automaticSales(s) {
  if(s.stage!=='playing'||s.mode==='sandbox')return;
  const policies=economyPolicies(s);
  let reserves;
  const pools={};
  for(const [id,p]of Object.entries(policies.sales)) {
    if(!p.enabled||saleCancelledToday(s,id))continue;
    reserves??=saleReserves(s,pools);
    const allowance=id==="meals"?mealAllowance(s,pools):null;
    const offer=salePreview(s,id,MATERIALS,PROCESSES,materialCount,reserves);
    if(p.day!==offer.day){p.day=offer.day;p.sold=0;}
    for(let n=0;n<offer.quantity;n+=MATERIALS[id].quantity){if(!sellMaterial(s,id,false,allowance))break;p.sold+=MATERIALS[id].quantity;}
  }
}
// Reserve excess food only after accounting for village meals, cooking and
// seed saving. The same physical orders can ride with supplies or a commuter.
export function sellFoodSurplus(s) {
  if(s.stage!=='playing'||s.mode==='sandbox'||!foodPolicy(s).automatic)return;
  const excess=farmSurplus(s,PROJECTS,PROCESSES);
  holdForNeighbours(s,PROJECTS,excess,neighbourApi(s));
  const pools={};
  if(excess.meals){
    const levels=targetReserves(s,tendedProjects(s,PROJECTS),PROCESSES,pools);
    excess.meals=Math.max(0,Math.min(excess.meals,s.materials.meals-(levels.meals||0)));
    if(!excess.meals)delete excess.meals;
  }
  packSurplus(s,excess,MATERIALS,materialCount,changeMaterial,(id,n)=>{
    say(s,`Set aside ${materialText(id,n)} for market, more than the village can eat before it spoils.`);
  },pools);
  planSurplusTrip(s);
}
function wakeHelpers(s) {
  for (const r of s.people)
    if (
      !r.job &&
      !r.tentPhase &&
      [
        "idle",
        "look",
        "stretch",
        "chat",
        "stroll",
        "breathe",
        "relax",
      ].includes(r.action)
    ) {
      r.walk = [];
      r.target = null;
      clearDowntime(r);
    }
}
export function connectUtility(s, kind, from, to) {
  if (s.stage !== "playing") return "Choose a camp first.";
  const error = connect(s, PROJECTS, kind, Number(from), Number(to));
  if (!error) wakeHelpers(s);
  return error;
}
// Lay the cable or pipe that joins a distant building to the nearest network.
export function layLine(s, id, kind, crew = false) {
  const error = layUtilityLine(s, id, kind, MATERIALS, changeMaterial, crew);
  if (!error) wakeHelpers(s);
  return error;
}
export function committedMaterials(s) {
  const totals={};
  const add=items=>{for(const [id,n] of Object.entries(items||{}))totals[id]=(totals[id]||0)+n;};
  for(const p of s.projects)if(p.work<PROJECTS[p.key].work){
    add(projectMaterials(p,PROJECTS));
    for(const [id,n] of Object.entries(p.localSupply||{}))totals[id]-=n;
  }
  for(const o of s.operations||[])if(!o.done&&!o.water&&!o.waitingSeeds)add(o.input||PROCESSES[o.recipe]?.input);
  return totals;
}
export function pausePlanting(s,p,b){
  const job=s.operations?.find(o=>!o.done&&o.site===p.id&&o.farm?.bed===b.id);
  if(!p?.cultivation?.beds.includes(b)||b.stage!=='prepared')return;
  if(job&&(!job.waitingSeeds||job.work||job.farm.action!=='plant'))return;
  if(job){
    s.operations=s.operations.filter(o=>o!==job);
    releaseQuote(s.commons?.trials.find(t=>t.site===p.id),Object.keys(job.input)[0]);
  }
  b.plantingPaused=!b.plantingPaused;
}
export function configureBed(s,site,id,settings) {
  const p=projectById(s,PROJECTS,site),b=p&&ensureCultivation(s,p)?.beds[id];
  if(!b)return 'Choose a cultivation bed.';
  const irrigationOnly=Object.keys(settings).length===1&&typeof settings.irrigation==='boolean';
  if((s.operations||[]).some(o=>!o.done&&o.site===site&&o.farm?.bed===id&&
    !(irrigationOnly&&['prepare','plant'].includes(o.farm.action))))return 'Wait for this bed’s current job to finish.';
  if((settings.crop!==undefined||settings.density!==undefined)&&!['unprepared','prepared','harvested'].includes(b.stage))return 'Clear the standing crop before changing planting settings.';
  if(settings.crop!==undefined&&!CROPS[settings.crop]||settings.density!==undefined&&![.5,1,1.5].includes(settings.density)||settings.irrigation!==undefined&&typeof settings.irrigation!=='boolean'||settings.residues!==undefined&&!['leave','collect'].includes(settings.residues))return 'Invalid cultivation settings.';
  if((s.commons||s.foundingPending)&&(settings.irrigation&&!b.irrigation||settings.crop&&settings.crop!==b.crop||settings.density>b.density)){
    const pending=gate(s,'bed',[site,id,settings],['land','water'],'Change bed '+(id+1)+' in field '+site);
    if(pending)return pending;
  }
  for(const key of ['crop','density','irrigation','residues'])if(settings[key]!==undefined)b[key]=settings[key];
  if(settings.crop!==undefined)delete b.plantingPaused;
  if(settings.crop!==undefined && b.rotation===b.crop)delete b.rotation;
  return '';
}
// Queued planting owns no seed packets until they physically reach storage.
function incomingSeeds(s,id) {
 return [...activeTrips(s),s.delivery].reduce((n,t)=>n+(boughtItems(t,MATERIALS)[id]||0),0);
}
const inputText=id=>id==='compost'?'compost':MATERIALS[id].name.toLowerCase();
// Quote a whole field or a single job against the same available supplies.
// Orders already on the way can fill a request. Earlier jobs have first claim.
export function plantingPacks(s,id,n) {
 const waiting=(s.operations||[]).reduce((sum,o)=>sum+(!o.done&&o.waitingSeeds?o.input[id]||0:0),0);
 const shortage=Math.max(0,n+waiting-(materialCount(s,id)||0)-carriedStock(s,id)-incomingSeeds(s,id));
 return Math.ceil(shortage/MATERIALS[id].quantity);
}
export function plantingPurchase(s,b,p=null,action='plant') {
 const [id,n]=Object.entries(farmJobSpec(b,action).input)[0];
 const item=MATERIALS[id],batches=plantingPacks(s,id,n),cost=batches*item.price;
 if(!batches)return {cost:0,error:''};
 if(!farmAutoBuy(s,p))return {cost,error:`Auto-buy is off. Buy ${inputText(id)} in Resources first.`};
 const error=supplierError(s,{[id]:batches*item.quantity},MATERIALS);
 const total=cost+errandFare(s,{[id]:batches},MATERIALS)+(s.expansionReserve??0);
 return {cost,error:error||(!Number.isFinite(s.money)||total>spendableMoney(s)?`Not enough shared savings for ${id==='compost'?'compost':'seeds'} and collection while keeping the essentials reserve.`:'')};
}
function arrangePlantingSeeds(s) {
 const attempted=new Set();
 for(const op of s.operations||[]) {
  if(op.done||!op.waitingSeeds)continue;
  const [id,n]=Object.entries(op.input)[0];
  if(s.infrastructure?.nodes[op.site]?.enabled===false){op.status='Planting area switched off';continue;}
  if((materialCount(s,id)||0)>=n){
   const stops={};
   releaseQuote(s.commons?.trials.find(t=>t.site===op.site),id);
   changeMaterial(s,id,-n,undefined,'cultivation input',{stops});delete op.waitingSeeds;
   op.pickups=Object.keys(stops).map(Number);
   op.status=id==='compost'?'Compost collected; waiting for a resident to apply it':'Seeds collected; waiting for a resident to plant';continue;
  }
  const what=inputText(id),autoBuy=farmAutoBuy(s,projectById(s,PROJECTS,op.site));
  op.status=incomingSeeds(s,id)>0?`Waiting for ${what} to arrive`:!autoBuy?`Waiting for ${what} · Auto-buy is off`:`Waiting for a ${id==='compost'?'compost':'seed'} purchase and collection`;
  if((materialCount(s,id)||0)+carriedStock(s,id)>=n){op.status=`Waiting for ${what} to reach a shelf`;continue;}
  if(!autoBuy||incomingSeeds(s,id)>0||attempted.has(id))continue;
  attempted.add(id);
  const item=MATERIALS[id];
  if(spendableMoney(s)<item.price+pickupFare(s,id,MATERIALS)+(s.expansionReserve??0)) {op.status=`Waiting for savings to buy ${id==='compost'?'compost':'seeds'} and pay for collection`;continue;}
  if(farmPurchase(s,op.site,id))op.status=`${id==='compost'?'Compost':'Seed packets'} purchased; waiting for collection`;
 }
}
function prepareOperationQueue(s) {
  s.operations??=[];
  if(s.operations.length>128)s.operations=[...s.operations.filter(o=>!o.done),...s.operations.filter(o=>o.done).slice(-32)];
}
export function queueBedJob(s,site,id,action) {
  const p=projectById(s,PROJECTS,site);
  if(!p||p.removal||p.work<PROJECTS[p.key].work)return 'Choose a completed cultivation site.';
  const b=ensureCultivation(s,p)?.beds[id],error=farmJobError(s,p,b,action);if(error)return error;
  const spec=farmJobSpec(b,action);
  // Planting always quotes a purchase so the refusal explains Auto-buy; compost only orders when it is on.
  const stops={};
  const waitingSeeds=!FIT_ACTIONS[action]&&(action==='plant'||farmAutoBuy(s,p))&&Object.entries(spec.input).some(([item,n])=>(materialCount(s,item)||0)<n);
  if(waitingSeeds){const purchase=plantingPurchase(s,b,p,action);if(purchase.error)return purchase.error;}
  else {
   for(const [item,n]of Object.entries(spec.input))if(materialCount(s,item)<n)return `Missing ${quantityText(item,n)} ${MATERIALS[item].name}.`;
   for(const [item,n]of Object.entries(spec.input))changeMaterial(s,item,-n,undefined,'cultivation input',{stops,near:p});
  }
  prepareOperationQueue(s);
  s.operations.push({id:s.nextOperation=(s.nextOperation||0)+1,site,recipe:`farm_${action}`,farm:{bed:id,action,work:spec.work,crop:b.crop,density:b.density},input:spec.input,pickups:Object.keys(stops).map(Number),...(waitingSeeds?{waitingSeeds:true,status:`Waiting for ${action==='amend'?'compost':'seed'} purchase and collection`}:{}),work:0,phase:'pickup',done:false});
  wakeHelpers(s);return '';
}
export function fieldPlacementError(s,x,z,size,rotation=0,ignore=null){
  if(!fieldSizeValid(size))return 'Fields must be 2–32 cells on each side.';
  return placementError(s,'field',x,z,ignore,rotation,{fieldSize:size});
}
export function planField(s,x,z,size,rotation=0,plan=undefined){
  if(s.stage!=='playing')return 'Choose a campsite first.';
  if(!validFieldPlan(plan))return 'Choose a valid planting plan.';
  const error=fieldPlacementError(s,x,z,size,rotation);if(error)return error;
  if(s.commons||s.foundingPending){
    plan??={crops:['greens']};
    const cost=fieldCost(s,size,plan);
    const pending=gate(s,'field',[x,z,size,rotation,plan],['land','spending',...(plan.irrigation===false?[]:['water'])],
      size.map(n=>n*2).join(' × ')+' m · '+plan.crops.join(' + ')+' · '+brl(cost),cost);
    if(pending)return pending;
  }
  const p={id:s.nextId++,key:'field',x,z,rotation,fieldSize:[...size],work:1,delivered:0,billOfMaterials:{}};
  const farm=ensureCultivation(s,p);
  if(plan){
    p.plantingPlan={...plan,crops:[...plan.crops]};
    if(plan.autoBuy!==undefined)p.autoBuyInputs=plan.autoBuy;
    for(const b of farm.beds){
      Object.assign(b,fieldPlanting(b.id,plan,size));
      if(plan.irrigation!==undefined)b.irrigation=plan.irrigation;
    }
  }
  reclaimSoil(s,p,farm.beds);
  numberProject(s,p,PROJECTS);
  s.projects.push(p);
  syncInfrastructure(s,PROJECTS);
  invalidateNavigation(s);
  // Leave the beds editable while paused. On the next tick, run the supply
  // planners immediately so residents can take the first jobs.
  s.nextFoodCheck=0;
  return '';
}
export function resizeField(s,id,size){
  const p=s.projects.find(p=>p.id===id&&p.key==='field');if(!p)return 'Choose a field.';
  const error=fieldPlacementError(s,p.x,p.z,size,p.rotation||0,id);if(error)return error;
  if((s.operations||[]).some(o=>o.site===id&&!o.done))return 'Finish this field’s jobs before resizing.';
  const old=ensureCultivation(s,p).beds,layout=bedLayout({...p,fieldSize:size});
  // Anchor beds to their ground positions when the east/south boundaries change.
  const oldSize=footprint(p),newSize=(p.rotation||0)%2?[size[1],size[0]]:size;
  const a=(p.rotation||0)*Math.PI/2,wx=newSize[0]-oldSize[0],wz=newSize[1]-oldSize[1];
  const dx=Math.round(Math.cos(a)*wx-Math.sin(a)*wz),dz=Math.round(Math.sin(a)*wx+Math.cos(a)*wz);
  const at=(b,x=0,z=0)=>[b.x-x,b.z-z,b.w,b.d].join(',');
  const byPosition=new Map(old.map(b=>[at(b,dx,dz),b]));
  const retained=layout.map(g=>byPosition.get(at(g)));
  const kept=new Set(retained);
  const removedBeds=old.filter(b=>!kept.has(b));
  if(removedBeds.some(b=>(!['unprepared','prepared','harvested'].includes(b.stage)||b.residueKg>=1||b.amendmentKg>=1)))return 'Clear crops and collect residues before shrinking occupied beds.';
  const pending=gate(s,'resize',[id,size],['land','water'],'Resize field '+id+' to '+size.map(n=>n*2).join(' × ')+' m');
  if(pending)return pending;
  s.operations=(s.operations||[]).filter(o=>o.site!==id||!o.done);
  leaveSoil(s,p,removedBeds);
  p.fieldSize=[...size];delete p.cultivation;const farm=ensureCultivation(s,p);
  farm.beds=farm.beds.map((b,i)=>({...b,...(retained[i]||{
    ...fieldPlanting(i,p.plantingPlan,size),irrigation:p.plantingPlan?.irrigation??old[0].irrigation
  }),x:b.x,z:b.z,id:i}));
  reclaimSoil(s,p,farm.beds.filter((_,i)=>!retained[i]));
  // Pots, pipes and trellises from the lost beds go back to the stores.
  for(const [item,n] of Object.entries(fittedItems(removedBeds)))changeMaterial(s,item,n,undefined,'field fittings returned');
  for(const b of removedBeds){farm.beds[0].residueKg+=b.residueKg;farm.beds[0].amendmentKg+=b.amendmentKg;}
  invalidateNavigation(s);return '';
}
export function productionBlocker(s, site, recipe) {
  const p = s.projects.find((p) => p.id === Number(site) && (!p.felled || isReplant(recipe))),
    def = PROCESSES[recipe];
  if(def?.bedAction)return 'Choose a cultivation bed for this job.';
  if (
    !p || p.removal ||
    !def ||
    p.work < PROJECTS[p.key].work ||
    (def.guestBeds ? !toPrepare(s,PROJECTS).includes(p) || prepareRecipe(p) !== recipe : PROJECTS[p.key].kind !== def.kind)
  )
    return "Choose a completed compatible building.";
  if(def.muck){
    if(p.key==='goat-pasture-empty' && !p.stocked)return 'Stock the pen before cleaning it.';
    if(s.mode==='sandbox')return 'Sandbox pens are cleaned automatically.';
    if(!(p.animalCare?.manureKg>=1))return 'Wait for at least 1 kg of manure.';
  }
  if(def.craft && s.infrastructure.nodes[p.id]?.enabled === false)return 'Workspace is switched off. Switch it on to start work.';
  if(isReplant(recipe)){
    const reason=replantError(s,p,PROJECTS,footprint);
    if(reason)return reason;
  }
  if(isFishing(recipe)){
    const reason=fishBlocker(s,recipe);
    if(reason)return reason;
  }
  if(recipe==='desalination'){
    if(!seaIntake(p.x,p.z,s.landSeed))return 'Only pumps within reach of the sea can be fitted for desalination.';
    if(p.desalination)return 'Desalination is already installed.';
  }
  const refit=refitBlocker(recipe,p,PROJECTS[p.key]);
  if(refit)return refit;
  if(recipe==='cold_storage'&&p.coldStorage)return 'Cold storage is already installed.';
  if(p.cultivation&&['baby_greens','vegetables','greenhouse'].includes(recipe))return 'Use the cultivation beds to plant crops.';
  const craftError=craftingBlocker(s,def);
  if(craftError)return craftError;
  if(def.equipmentRepair && s.operations?.some(o=>!o.done && PROCESSES[o.recipe]?.equipmentRepair===def.equipmentRepair))return 'This equipment already has a repair queued.';
  if(def.equipmentRepair && equipmentSummary(s,def.equipmentRepair).borrowers.length>0)return 'Return borrowed equipment before repairing it.';
  if(def.equipmentRepair && equipmentSummary(s,def.equipmentRepair).wear<=0)return 'This equipment does not need repair.';
  if(recipe==='solar_upgrade' && p.solarUpgrade)return 'Rooftop solar is already installed.';
  if ((s.operations || []).some((o) => o.site === p.id && holdsSite(o) &&
    !(restoresTools(recipe) && stalledForTools(s,o,PROCESSES))))
    return "This site already has a job.";
  if ((p.noAccessUntil || 0) > s.time)
    return "Nobody can reach this site on foot. Residents will look again tomorrow.";
  if ((p.readyAt || 0) > s.time)
    return def.gathering ? gatheringStatus(s,p) : `Growing: ready in ${Math.ceil((p.readyAt-s.time)*.45)} game minutes.`;
  if(def.gatherLimit&&(p.extracted||0)>=def.gatherLimit)return 'This patch has been gathered out.';
  if(def.gathering&&groveGone(s,p))return gatheringStatus(s,p);
  if (def.deposit && (p.extracted || 0) >= depositCapacity(s.landSeed,p,def))
    return "This deposit is exhausted.";
  const input={...def.input,...(recipe==='wood'&&p.harvestCount?{tree_starts:4}:{})};
  const starterSeeds=['baby_greens','vegetables','greenhouse'].includes(recipe)&&!p.starterSeedlingsUsed&&!p.harvestCount?Math.min(input.seedlings||0,projectMaterials(p,PROJECTS).seedlings||0):0;
  for (const [id, n] of Object.entries(input))
    if (materialCount(s, id) < n-(id==='seedlings'?starterSeeds:0)) return `Missing ${n} ${id}.`;
  if (p.key === "goat-pasture-empty" && !p.stocked) {
    if (materialCount(s, "goats") < 2)
      return "Bring 2 goats to stock this pasture.";
  }
  return '';
}
// Walking distance from the village stores to a site's work position; Infinity when unreachable.
const walkCache=new WeakMap();
function walkFromStores(s,p){
  const cached=walkCache.get(p);
  if(cached&&cached.until>s.time&&cached.x===s.stock.x&&cached.z===s.stock.z)return cached.length;
  const resident=s.people.find(r=>r.action!=='town'&&!atTownJob(r))||s.people[0];
  const start=supplySpot(s,resident,0)||s.stock,from={...resident,x:start.x,z:start.z,needTask:null},node=ensureInfrastructure(s).nodes[p.id];
  let length=tooFarInSight(p,from);
  if(length){if(node)utilitySpot(s,node,from,spot=>routeLater(s,from,spot));}
  else{
    const spot=node&&utilitySpot(s,node,from),path=spot&&route(s,from,spot);
    length=Infinity;
    if(path){length=0;let a=from;for(const b of path){length+=Math.hypot(b.x-a.x,b.z-a.z);a=b;}}
  }
  walkCache.set(p,{until:s.time+600,x:s.stock.x,z:s.stock.z,length});
  return length;
}
// The straight line to a site when that alone is farther than residents walk to start work, or 0.
// It spares a search across half the map that could only say "too far" as well. Wild food still
// needs the search, because maintainFood asks whether anyone can get there at all, and so does a
// site with several work positions, where it also chooses between them.
function tooFarInSight(p,from){
  if(!wildShortcuts()||PROCESSES[foodRecipesByKind.get(PROJECTS[p.key].kind)]?.gathering)return 0;
  const spots=accessGeometry(p,PROJECTS[p.key],footprint(p)).work;
  const line=spots.length===1?Math.hypot(spots[0].x-from.x,spots[0].z-from.z):0;
  return line>MAX_WALK+.01?line:0;
}
const autonomyApi={blocker:productionBlocker,queue:(s,site,recipe,why,load=1)=>{
  const error=queueProduction(s,site,recipe,undefined,load);
  if(!error){
    const op=s.operations.at(-1);
    op.auto=true;
    if(why)op.craftReason=why;
  }
  return error;
},stored:committedStorage,capacity:storageCapacity,count:materialCount,walk:walkFromStores};
// A larger recurring allowance authorizes future work. Individual purchases
// still pass the normal checks for available money, supplies and freight.
const productionSettings={
  autoCraft:'Automatic crafting and repair',automatic:'Automatic upkeep',
  dailyBudget:'Upkeep materials',restockBudget:'Feed and repair purchases',
  craftBudget:'Craft purchases',expansionReserve:'Cash reserve'
};
export function setProductionSetting(s,key,value){
  if(!Object.hasOwn(productionSettings,key))return 'Unknown production setting.';
  const toggle=key==='autoCraft'||key==='automatic';
  if(toggle?typeof value!=='boolean':!Number.isFinite(value)||value<0||value>100000||Math.round(value*100)/100!==value)
    return 'Invalid production setting.';
  const model=['automatic','dailyBudget','restockBudget'].includes(key)?upkeep(s):s;
  const previous=model[key]??(toggle?true:0);
  if(value===previous)return '';
  const reserve=key==='expansionReserve';
  if(reserve?value<previous:value>previous){
    const label=productionSettings[key]+' · '+(toggle?'resume':brl(value)+(reserve?'':' per day'));
    const pending=gate(s,'productionSetting',[key,value],toggle?['work','spending']:['spending'],label,toggle||reserve?0:value);
    if(pending)return pending;
  }
  model[key]=value;
  return '';
}
export function setBuildingTarget(s,id,policy){
  const p=s.projects.find(p=>p.id===id);
  if(!p || p.removal || s.stage!=='playing')return 'This building is unavailable.';
  if(s.mode==='sandbox' && policy)return 'Supplies are unlimited in Sandbox.';
  if(policy===null)delete p.replenish;
  else {
    if(!validTarget(p,PROJECTS,PROCESSES,policy))return 'Choose a compatible batch and a whole stock target from 1 to 10,000.';
    const {recipe,target}=policy,batch=PROCESSES[recipe];
    if(p.replenish?.recipe!==recipe||target>p.replenish.target){
      const subjects=['work'];
      if(batch.water)subjects.push('water');
      if(batch.craft)subjects.push('spending');
      const label=projectLabel(p,PROJECTS)+' #'+id+' · '+batch.name+' · keep '+materialText(Object.keys(batch.output)[0],target)+
        (batch.water?' · '+batch.water+' L per batch':'');
      const pending=gate(s,'productionTarget',[id,recipe,target],subjects,label);
      if(pending)return pending;
    }
    p.replenish={recipe,target};
  }
  delete p.productionStatus;
  return '';
}
export function residentWorkPlan(s,p){
  if(p.replenish)return targetPlan(s,p,PROCESSES,autonomyApi);
  return autonomousWorkPlan(s,p,PROCESSES,PROJECTS,autonomyApi);}
const craftApi={
  blocker:productionBlocker,queue:queueProduction,count:materialCount,name:id=>MATERIALS[id].name,
  benches:s=>tendedProjects(s,PROJECTS).filter(p=>!p.removal && PROJECTS[p.key].kind==='supply-5' && p.work>=PROJECTS[p.key].work)
};
export const craftOrderStatus=(s,order)=>nextCraftBatch(s,order,PROCESSES,craftApi);
export function orderCraft(s,site,recipe,total,parts){
  const order={site,recipe,total,left:total,parts};
  const p=s.projects.find(p=>p.id===site);
  const craftOrders=[...(s.craftOrders||[]),order];
  if(s.stage!=='playing'||!validCraftOrders({craftOrders},PROCESSES)||!p||p.removal||
    PROJECTS[p.key].kind!==PROCESSES[recipe].kind||p.work<PROJECTS[p.key].work)return 'Choose a completed workspace and a valid order (up to 50 orders).';
  order.ref=s.lastOrder=(s.lastOrder||0)+1;
  s.craftOrders=craftOrders;
  dispatchCraftOrders(s,PROCESSES,craftApi);
  return '';
}
function validOrderRefs(s){
  const valid=n=>Number.isSafeInteger(n)&&n>0&&n<1e12;
  if(s.lastOrder!==undefined&&!valid(s.lastOrder))return false;
  const refs=new Set(), legacy=s.lastOrder===undefined;
  for(const order of s.craftOrders||[]){
    if(legacy&&order.ref===undefined)order.ref=s.lastOrder=(s.lastOrder||0)+1;
    if(!valid(s.lastOrder)||!valid(order.ref)||order.ref>s.lastOrder||refs.has(order.ref))return false;
    refs.add(order.ref);
  }
  const batches=new Set();
  for(const op of s.operations||[]){
    if(op.orderRef===undefined){
      if(op.batch!==undefined||op.part!==undefined)return false;
      continue;
    }
    if(legacy||!valid(op.orderRef)||op.orderRef>s.lastOrder||!valid(op.batch)||op.batch>20||
      typeof op.part!=='boolean'||!PROCESSES[op.recipe]?.craft)return false;
    if(op.done||op.part)continue;
    const key=op.orderRef+'-'+op.batch;
    if(batches.has(key))return false;
    batches.add(key);
  }
  return true;
}
// `limit` caps how many batches share the site. Left out, the load fills from the stores.
export function queueProduction(s, site, recipe, sourceOrder, limit) {
  const error=productionBlocker(s,site,recipe);
  if(error)return error;
  const p=projectById(s,PROJECTS,Number(site));
  if(recipe==='fell_tree'){
    const pending=gate(s,'fell',[p.id,recipe],['land','water'],'Fell tree at '+p.x+', '+p.z);
    if(pending)return pending;
  }
  const load=s.mode==='sandbox'||loadSize(recipe)===1?1:fillableLoad(recipe,PROCESSES[recipe],id=>materialCount(s,id),limit);
  const def=loadedRecipe(recipe,PROCESSES[recipe],load);
  const input={...def.input,...(recipe==='wood'&&p.harvestCount?{tree_starts:4}:{})};
  const starterSeeds=['baby_greens','vegetables','greenhouse'].includes(recipe)&&!p.starterSeedlingsUsed&&!p.harvestCount?Math.min(input.seedlings||0,projectMaterials(p,PROJECTS).seedlings||0):0;
  prepareOperationQueue(s);
  if(p.key==='goat-pasture-empty'&&!p.stocked) {
    changeMaterial(s, "goats", -2);
    rehouseGoats(s,p);
    p.stocked = true;
  }
  const foodInput={},stops={};
  for (const [id,n] of Object.entries(input)){const lots=changeMaterial(s,id,-(n-(id==='seedlings'?starterSeeds:0)),undefined,'production input',{stops,near:p,preferred:p.id});if(FOOD_DAYS[id])foodInput[id]=lots;}
  if(starterSeeds)p.starterSeedlingsUsed=true;
  s.operations.push({
    id: (s.nextOperation = (s.nextOperation || 0) + 1),
    site: p.id,
    recipe,
    ...(sourceOrder?.ref?{orderRef:sourceOrder.ref,batch:sourceOrder.total-sourceOrder.left+1,part:sourceOrder.recipe!==recipe}:{}),
    foodInput,
    pickups:Object.keys(stops).map(Number),
    input,
    work: 0,
    phase: "pickup",
    done: false,
    // The output is known from the start, so stock forecasts count the whole load.
    ...(load>1?{load,trips:extraTrips(input,load),shelf:Number(Object.keys(stops)[0]||0),harvestOutput:{...def.output}}:{}),
  });
  wakeHelpers(s);
  return "";
}
// Derived from live simulation state; never persisted as a second source of truth.
export function buildingOperatingStatus(s,p,selectedJob=null) {
  const def=PROJECTS[p.key],node=s.infrastructure?.nodes[p.id];
  const result=(state,reason)=>({state,reason});
  if(p.work<def.work)return result('Under construction',`${Math.floor(100*p.work/def.work)}% built. Residents must finish construction before use.`);
  // The bench can hold a paused workpiece alongside its emergency repair.
  const op=selectedJob || s.operations?.find(o=>o.site===p.id&&!o.done&&restoresTools(o.recipe)) ||
    s.operations?.find(o=>o.site===p.id&&!o.done);
  if(op && isFishing(op.recipe)){
    const crew=s.people.find(r=>r.canoe?.site===p.id);
    if(crew)return result(voyageLabel(crew.canoe),crew.name+' · '+PROCESSES[op.recipe].name);
  }
  if(op?.recipe==='tide_net' && op.phase!=='return' && !netOpen(s.time))
    return result('Queued for high tide','Residents will work the net when the water rises.');
  if(op?.recipe==='gather-wild-shellfish' && op.phase!=='return' && !tideAt(s.time).low)
    return result('Queued for low tide',tideText(s.time));
  if(op?.phase==='return')return result('Delivering',op.status||'Finished output is being carried to storage.');
  if(node?.enabled===false)return result('Switched off','Switch this building on to resume its service.');
  if(op?.phase==='growing')return result(biologyLabel(op.recipe),op.status||'Developing naturally; no resident needs to wait here.');
  if(op) {
    const recipe=PROCESSES[op.recipe];
    const assigned=s.people.find(r=>r.operation===op.id);
    const craft=recipe&&craftingBlocker(s,recipe,assigned);
    if(craft)return result('Waiting for requirements',craft);
    const worker=s.people.find(r=>r.operation===op.id&&!r.needTask&&!r.tentPhase&&r.energy>=25);
    if(!worker && ['Waiting for power','Waiting for usable water','Storage full','Greywater tank is full; waiting for it to be emptied'].includes(op.status))return result('Blocked',op.status);
    if(!worker)return result('Waiting for a resident','No resident is currently attending this job. Residents may be resting or doing other work.');
    if(worker.action==='blocked')return result('Blocked',op.status||'The resident cannot continue this job.');
    return result(worker.action==='produce'?'Working':'Preparing',op.status||'A resident is collecting supplies or walking to the workspace.');
  }
  if(def.kind==='fishing-pier')return result('Fishing grounds',fishSummary(s));
  if(def.kind==='hydro' && isTidalGenerator(s,p))
    return result('Tidal generator',`${(node?.generation||0).toFixed(2)} kW now. Output peaks between tides.`);
  if(def.kind==='hydro')return result('River generator',riverPowerPreview(s,p,p.id));
  if(def.kind==='water-pump' && seaIntake(p.x,p.z,s.landSeed)){
    if(!p.desalination)return result('Salt water','Fit a seawater filter before drawing from this intake.');
    if(node?.water[0]>=node?.capacity[0])return result('Tank full','Connect storage or carry water to make room.');
    if(node?.demand && !node.power)return result('Waiting for power','The filter needs electricity to run.');
    return result(node?.demand?'Desalinating':'Ready','The filter supplies clean water to the village.');
  }
  if(p.lodging){const {state,reason}=guestStatus(s,p);return result(state,reason);}
  if(gatheringStatus(s,p))return result(gatheringState(s,p),gatheringStatus(s,p));
  if(p.readyAt>s.time)return result('Growing',`Ready in about ${Math.ceil((p.readyAt-s.time)*.45)} game minutes.`);
  if(def.kind==='home'&&!p.replenish)return result('Ready','Ready for residents to rest in.');
  const next=residentWorkPlan(s,p).reason;
  return result('Ready',Object.values(PROCESSES).some(r=>r.kind===def.kind)?(next?`No batch in progress. ${next}`:'No batch is currently in progress.'):'Built and ready to use.');
}
// Only untouched reservations can be released without a physical return trip.
export function canReleaseCraft(s,op){
  return op && !op.done && PROCESSES[op.recipe]?.craft && op.phase==='pickup' &&
    op.work===0 && !op.inputsDelivered && !s.people.some(r=>r.operation===op.id);
}
export function releaseCraft(s,id){
  const op=s.operations?.find(o=>o.id===id);
  if(!canReleaseCraft(s,op))return 'This batch has already been collected or assigned.';
  op.done=true;
  for(const [key,n] of Object.entries(op.input||PROCESSES[op.recipe].input))
    changeMaterial(s,key,n,undefined,'cancelled craft reservation');
  fieldNote(s,'order',(op.orderRef?'Order '+op.orderRef+' · batch '+op.batch:'Workshop job '+op.id)+' · '+PROCESSES[op.recipe].name+' cancelled. Reserved materials released.');
  return '';
}
export function moveCraftJob(s,operation,site) {
  const op=s.operations?.find(o=>o.id===operation&&!o.done&&o.phase!=='return');
  const p=projectById(s,PROJECTS,site),recipe=PROCESSES[op?.recipe];
  if(!recipe?.craft || !p || PROJECTS[p.key].kind!==recipe.kind || p.work<PROJECTS[p.key].work)return 'Choose a completed compatible workspace.';
  if(s.operations.some(o=>o!==op&&!o.done&&!o.water&&o.site===site))return 'This workspace already has a job.';
  if(site===op.site)return '';
  // A batch already under way is at its old bench. Uncollected inputs
  // keep their shelf itinerary. A carrier can continue to the new site.
  const carrier=s.people.find(r=>r.operation===op.id&&r.cargo);
  if(!carrier && op.phase==='process')op.pickups=[op.site];
  for(const r of s.people)if(r.operation===op.id){
    r.walk=[];r.target=null;
    if(r!==carrier){r.operation=null;r.action='idle';}
  }
  op.site=site;op.inputsDelivered=false;
  if(!carrier)op.phase='pickup';
  op.status='Moving materials and unfinished work to the new workspace.';
  releaseEquipment(s);wakeHelpers(s);return '';
}
export function queueWater(s, from, to, kind = "fresh") {
  const sys = syncInfrastructure(s, PROJECTS);
  from = Number(from);
  to = Number(to);
  if (
    !LIQUIDS.includes(kind) || (from===-1 && kind!=='fresh') ||
    !sys.nodes[to] ||
    (from !== -1 && !sys.nodes[from]) ||
    from === to
  )
    return "Choose valid water endpoints.";
  const i = liquidIndex(kind),
    target = sys.nodes[to];
  if(i===0&&sys.nodes[from]?.kind==='wetland')return 'Reclaimed water is drawn directly by nearby crops.';
  if (!target.capacity[i])
    return "The destination cannot store that water class.";
  if (target.capacity[i] - target.water[i] < 0.1) return "Destination is full.";
  if (from !== -1 && sys.nodes[from].water[i] < 0.1) return "Source is empty.";
  if(kind==='fresh' && from!==-1 && ['goat_pasture','coop'].includes(target.kind) && troughSurplus(s,sys.nodes[from])<.1)
    return "This water is reserved for residents. Choose another source or turn off its drinking reserve.";
  s.operations ??= [];
  if (s.operations.some((o) => !o.done && o.water && o.water.to === to))
    return "A water delivery is already queued here.";
  s.operations.push({
    id: (s.nextOperation = (s.nextOperation || 0) + 1),
    site: to,
    water: { from, to, kind, amount: 0 },
    work: 0,
    phase: "pickup",
    done: false,
  });
  wakeHelpers(s);
  return "";
}
export function sanitationBlocker(s,site) {
  const n=ensureInfrastructure(s).nodes[site];
  if(!n || n.water[2]+n.water[3]<1)return 'No waste to service.';
  const pit=s.disposal?.[site];
  if(pit&&serviceVolume(n)>pit.capacity-pit.litres)
    return 'Covered pit full · connect treatment or wait for recovery.';
  // A sealed carrier set down beside a full fresh tank can wait indefinitely.
  // It needs neither the collector nor space in either waste compartment.
  // Nor does a refill nobody has gone for yet, which may wait out a rainy day.
  if(s.operations?.some(o=>!o.done && o.site===site && o.water &&
    !(o.water.kind==='fresh' && (o.water.stagedAt || o.phase==='pickup' && !s.people.some(r=>r.operation===o.id)))))return 'A water or sanitation job is already queued here.';
  return '';
}
export function queueSanitation(s,site) {
  const reason=sanitationBlocker(s,site);
  if(reason)return reason;
  s.operations??=[];
  s.operations.push({id:s.nextOperation=(s.nextOperation||0)+1,site,water:{from:site,to:site,kind:'sewage',amount:0,service:true},work:0,phase:'process',done:false});
  wakeHelpers(s);return '';
}
// Enough for a full night plus the next collection trip; bounded by the tank.
export {drinkingReserve};
export function nearestRiverAccess(s,origin) {
  const points=[];
  for(let z=CELL_MIN+2;z<CELL_MAX-2;z++) {
    const worldZ=(z-32)*2,center=32+riverCenter(worldZ,s.landSeed)/2;
    // Stop upstream of the brackish mouth, even when the tide is out.
    if(coastAt(center,z,18,s.landSeed))continue;
    const distance=(riverWidth(worldZ,s.landSeed)+4)/2;
    points.push({x:Math.floor(center-distance),z},{x:Math.ceil(center+distance),z});
  }
  points.sort((a,b)=>Math.hypot(a.x-origin.x,a.z-origin.z)-Math.hypot(b.x-origin.x,b.z-origin.z));
  return points.find(p=>p.x>CELL_MIN&&p.x<CELL_MAX&&!coastAt(p.x,p.z,18,s.landSeed)&&!occupied(s,p.x,p.z)&&route(s,origin,p))||null;
}
// A crop that keeps for weeks in the bed but days in the pantry is lifted as it
// is used: residents leave ripe beds alone while the stores hold a kitchen batch.
export const IN_GROUND_WINDOW = 30, IN_GROUND_STOCK = 8, IN_GROUND_MARGIN = 7;
// Crops that last a few days in the pantry are picked as they are eaten, not all on one morning.
// The bed waits while a day of meals is picked, and is cleared well before its yield starts to fall.
const PICK_AS_NEEDED_SHELF = 5, PICK_MARGIN = 1.5;
const pickedAsNeeded = crop => crop.shelf <= PICK_AS_NEEDED_SHELF && crop.window > PICK_MARGIN;
// Kilograms of those crops in the stores or on their way there.
export function pickedCrops(s) {
  let kg = 0;
  for (const [id,crop] of Object.entries(CROPS)) if (pickedAsNeeded(crop)) kg += materialCount(s,id);
  for (const op of s.operations || []) if (!op.done && op.farm?.action === 'harvest') {
    const load = op.haulRemaining || op.harvestOutput;
    if (load) {for (const [id,n] of Object.entries(load)) if (CROPS[id] && pickedAsNeeded(CROPS[id])) kg += n;}
    else {
      const bed = s.projects.find(p => p.id === op.site)?.cultivation?.beds[op.farm.bed];
      if (bed && pickedAsNeeded(CROPS[bed.crop])) kg += harvestYield(bed,s.time);
    }
  }
  return kg;
}
export function holdInGround(s,b,picked) {
  // Show the first harvest on day one. Repeat plantings follow the
  // new crop's calendar even though Sandbox gives instant growth.
  if (s.mode === 'sandbox') return s.time < sandboxPickAt(b);
  const crop = CROPS[b.crop];
  // Stagger a glut of greens while the kitchen still has a drying batch.
  // Leave at least three days to lift the crop before yield starts to fall.
  if(b.crop==='greens' && s.mode!=='sandbox' && s.foodPolicy?.automatic &&
     s.foodPolicy.provisionDays>0 && s.foodPolicy.freshDays>0 &&
     s.time-b.ripeAt<GAME_DAY && materialCount(s,'greens')>=PROCESSES.preserve_greens.input.greens &&
     foodPortions(s)>=platesADay(s)*s.foodPolicy.freshDays)return true;
  if (pickedAsNeeded(crop) && (s.time - b.ripeAt) / GAME_DAY < crop.window - Math.max(PICK_MARGIN, crop.window >= IN_GROUND_WINDOW ? IN_GROUND_MARGIN : 0) &&
      kitchens(s,PROJECTS).length && (picked ?? pickedCrops(s)) >= platesADay(s)) return true;
  return crop.window >= IN_GROUND_WINDOW && crop.shelf < crop.window && materialCount(s,b.crop) >= IN_GROUND_STOCK &&
    (s.time - b.ripeAt) / GAME_DAY < crop.window - IN_GROUND_MARGIN;
}
const farmProducts = {quintal:'quintal_harvest', orchard:'fruit', grove:'bananas', coffee:'coffee', apiary:'honey', coop:'eggs', goat_pasture:'milk'};

function scheduleFarmWork(s) {
  if (s.stage !== 'playing') return;
  const pending = (s.operations || []).filter(op => !op.done);
  // A forage patch nobody can reach must not stop gathering from the others.
  let needsForage = !pending.some(op => op.recipe === 'gather-wild-forage' && !op.accessRetryAt) &&
    s.upkeep?.jobs.some(job => !job.done && job.care && !job.partsPaid &&
      materialCount(s,'fodder') < serviceParts(job).fodder);
  const sites = tendedProjects(s,PROJECTS);
  const bedJobs = [], fittingsClaimed = {};
  const busyBeds = new Map(), pendingInputs = new Set();
  let picked;
  // Unlimited supplies make even ripe beds non-urgent. Leave hands free
  // for other work during the initial planting of a large Sandbox field.
  const hands = workers(s).length;
  let bedSlots = s.mode==='sandbox'?Math.max(1,Math.floor(hands/2)):hands;
  for (const op of pending) {
    // A switched-off field keeps its jobs, without tying up the other fields.
    if (!op.farm || s.infrastructure.nodes[op.site]?.enabled===false) continue;
    if (!busyBeds.has(op.site)) busyBeds.set(op.site,new Set());
    busyBeds.get(op.site).add(op.farm.bed);
    if (op.waitingSeeds) {
      if (farmAutoBuy(s,sites.find(p=>p.id===op.site))) pendingInputs.add(Object.keys(op.input)[0]);
    } else if (!op.accessRetryAt && op.phase !== 'return') bedSlots--;
  }
  // A pen is cleaned once a load can start a batch. Food collection takes precedence.
  const composting = sites.some(p=>p.key==='compost' && !p.removal && p.work>=PROJECTS.compost.work && s.infrastructure.nodes[p.id]?.enabled!==false);
  for (const p of sites) {
    const def = PROJECTS[p.key];
    if (p.removal || p.work < def.work || s.infrastructure.nodes[p.id]?.enabled === false) continue;
    if (needsForage && p.key === 'wild-forage' && !queueProduction(s,p.id,'gather-wild-forage')) needsForage = false;
    const product = farmProducts[def.kind];
    const due=!product||s.mode!=='sandbox'||p.lastSandboxHarvest==null||
      s.time>=p.lastSandboxHarvest+BIOLOGY[product].days*GAME_DAY;
    if (product && due && !pending.some(op => op.site === p.id && !op.water) &&
        (p.key !== 'goat-pasture-empty' || p.stocked) &&
        (!ANIMAL_CARE[def.kind] || s.mode === 'sandbox' || collectable(p))) {
      queueProduction(s, p.id, product);
    } else if (composting && p.animalCare?.manureKg >= PROCESSES.compost.input.scraps &&
               !pending.some(op => op.site === p.id && !op.water)) {
      queueProduction(s, p.id, def.kind === 'coop' ? 'clean_coop' : 'clean_pasture');
    }
    if (!p.cultivation || bedSlots <= 0) continue;
    if (p.fittings) buyFittings(s,p,sites);
    for (const b of p.cultivation.beds) {
      if (restingBed(b) || busyBeds.get(p.id)?.has(b.id)) continue;
      let action;
      if (b.stage === 'harvestable') action = harvestExpired(b,s.time) ? 'clear' : holdInGround(s,b,picked ??= pickedCrops(s)) ? null : 'harvest';
      if (action === 'harvest' && pickedAsNeeded(CROPS[b.crop])) picked += harvestYield(b,s.time);
      else if (b.stage === 'failed') action = 'clear';
      else if (b.stage === 'unprepared' || b.stage === 'harvested') action = 'prepare';
      else if (b.stage === 'prepared'&&!b.plantingPaused) action = 'plant';
      // Soil care normally happens during growth. Instant sandbox crops
      // skip growth, so dress their beds between harvest and preparation.
      if (b.fertility < .7 && (b.stage==='growing' || (s.mode==='sandbox' && b.stage==='harvested'))) {
        const dose=farmJobSpec(b,'amend').input.compost;
        if(b.amendmentKg<=dose*.25)action='amend';
      }
      // Fit out a bed as soon as its parts are on the shelf.
      action = p.fittings && nextFitting(p,b,id=>materialCount(s,id)-(fittingsClaimed[id]||0)) || action;
      if (FIT_ACTIONS[action]) for (const [id,n] of Object.entries(farmJobSpec(b,action).input)) fittingsClaimed[id]=(fittingsClaimed[id]||0)+n;
      if (action) bedJobs.push({site:p, bed:b, action});
    }
  }
  const priority = {harvest:0, plant:1, clear:2, prepare:3, amend:5};
  // On large plots reach every new row before reworking harvested ground.
  const rank = job => FIT_ACTIONS[job.action] ? 2.5 : job.action==='prepare' && job.bed.stage==='harvested' ? 4 : priority[job.action];
  const expires = b => harvestWindowStart(b) + 2 * CROPS[b.crop].window * GAME_DAY;
  bedJobs.sort((a,b) => rank(a)-rank(b) ||
    (a.action==='harvest' ? expires(a.bed)-expires(b.bed) : 0));
  for (const {site,bed,action} of bedJobs) {
    if (action==='plant' || action==='amend') {
      const [id,n] = Object.entries(farmJobSpec(bed,action).input)[0];
      if (materialCount(s,id)<n) {
        // One request per missing input. A delayed seed order must not
        // hold up the other crop in a mixed field.
        if (s.mode==='sandbox' || !farmAutoBuy(s,site) || pendingInputs.has(id)) continue;
        if (action==='amend') {
          if (site.key!=='field' || pendingInputs.size) continue; // Fund sowing before optional soil care.
          // Restock a pack without locking a growing bed in a waiting job.
          // Harvest can still go ahead if the compost arrives too late.
          pendingInputs.add(id);
          if (!incomingSeeds(s,id) && plantingPacks(s,id,n) && !plantingPurchase(s,bed,site,action).error) farmPurchase(s,site.id,id);
        } else {
          // Retry a declined quote next round, not for every bed in the row.
          pendingInputs.add(id);
          queueBedJob(s,site.id,bed.id,action);
        }
        continue;
      }
    }
    if (!queueBedJob(s,site.id,bed.id,action) && --bedSlots <= 0) break;
  }
  shareSeedTrip(s,sites);
}
// Someone is already driving to town: have them bring the seed for the beds still being
// prepared too, so the next bed does not cost a second drive an hour later.
function shareSeedTrip(s,sites) {
  if (s.mode==='sandbox' || s.deliveryOnly || !activeTrips(s).length) return;
  const wanted={};
  for (const p of sites) {
    if (!p.cultivation || p.removal || !farmAutoBuy(s,p) || s.infrastructure?.nodes[p.id]?.enabled===false) continue;
    const planned=new Set((s.operations||[]).filter(o=>!o.done&&o.site===p.id&&o.farm?.action==='plant').map(o=>o.farm.bed));
    for (const b of p.cultivation.beds) {
      if (!['unprepared','prepared'].includes(b.stage) || b.plantingPaused || restingBed(b) || planned.has(b.id)) continue;
      for (const [id,n] of Object.entries(farmJobSpec(b,'plant').input)){
        const need=wanted[id]??={n:0,site:p.id};
        need.n+=n;
        if(need.n>(materialCount(s,id)||0)+incomingSeeds(s,id))need.site=p.id;
      }
    }
  }
  for (const [id,{n,site}] of Object.entries(wanted))
    if (plantingPacks(s,id,n)>0 && openTrip(s,id,MATERIALS) && spendableMoney(s)>=MATERIALS[id].price+(s.expansionReserve??0)){
      if(s.commons)farmPurchase(s,site,id);
      else addToTrip(s,id);
    }
}

// Workshops make fittings when the village has them. Otherwise they come from
// town with the field's other supplies, one pack at a time.
function buyFittings(s,p,sites) {
  if (s.mode==='sandbox' || !farmAutoBuy(s,p)) return;
  for (const [id,n] of Object.entries(fittingsNeeded(p))) {
    if (materialCount(s,id)>=n || madeHere(id,sites,PROJECTS) || incomingSeeds(s,id)>0 || carriedStock(s,id)>0) continue;
    if (spendableMoney(s) < MATERIALS[id].price+pickupFare(s,id,MATERIALS)+(s.expansionReserve??0)) continue;
    if (farmPurchase(s,p.id,id)) return;
  }
}
const craftShoppingApi={
  count:materialCount,walk:walkFromStores,
  buy:(s,id,ride)=>ride ? authorizedSupplies(s,id,MATERIALS[id].price,
    ()=>addReturnPickup(s,ride,id,MATERIALS[id])||addToTrip(s,id)) : supplyRun(s,id),
};
function restockUpkeep(s) {
  const u = s.upkeep;
  if (s.stage !== 'playing' || s.mode === 'sandbox' || !u?.restockBudget) return;
  const remaining = u.restockBudget - (u.restockSpent || 0);
  const jobs = u.jobs.filter(j => !j.done && !j.partsPaid && (j.care || ((u.automatic||j.requested) && !j.soil && serviceCost(serviceParts(j),MATERIALS)<=u.dailyBudget)));
  jobs.sort((a,b) => Number(!!b.care) - Number(!!a.care));
  for (const job of jobs) {
    for (const [id,needed] of Object.entries(serviceParts(job))) {
      const item = MATERIALS[id];
      if (!item?.quantity || materialCount(s,id) + carriedStock(s,id) >= needed || incomingSeeds(s,id)>0) continue;
      const localBatch = s.operations?.some(op => !op.done && !op.water && !op.waitingSeeds &&
        !op.accessRetryAt && PROCESSES[op.recipe]?.output[id] > 0);
      if (localBatch) continue;
      const cost = Math.round((item.price + pickupFare(s,id,MATERIALS)) * 100) / 100;
      if (cost > remaining || !supplyRun(s,id)) continue;
      u.restockSpent = Math.round(((u.restockSpent || 0) + cost) * 100) / 100;
      return;
    }
  }
}

function isFarmWork(s,op) {
  if (op.water) {
    const site = projectById(s,PROJECTS,op.site);
    return site && (site.cultivation || farmProducts[PROJECTS[site.key].kind]);
  }
  return op.farm || PROCESSES[op.recipe]?.muck || Object.hasOwn(CROP_CARE,op.recipe) || ['eggs','milk','honey','gather-wild-forage'].includes(op.recipe);
}

// Bed work that loses nothing by waiting a day: everything except bringing in a ripe crop.
const isBedTending = op => !!op.farm && op.farm.action !== 'harvest';
// True when enough residents already tend beds and this one has building or clearing to do instead.
function bedHandsFull(s, r, {removalsPending, constructionPending}) {
  const tending = s.people.filter(other => other !== r && !['rest','town'].includes(other.action) &&
    s.operations.some(op => op.id === other.operation && !op.done && isBedTending(op))).length;
  if (tending < Math.max(1, Math.floor(workers(s).length / 2))) return false;
  return removalsPending || !!(constructionPending && availableProject(s, r));
}

// While fields wait for a well or pump, part of the people at home builds it instead of
// carrying one more can: a third of them, and at least one.
const relief = new WeakMap();
function buildsForWater(s, r, {removalsPending, constructionPending}) {
  if (!constructionPending || removalsPending || s.mode === 'sandbox' || r.energy < 25) return false;
  let next = relief.get(s);
  if (next?.time !== s.time) relief.set(s, next = {time: s.time, site: waterRelief(s,PROJECTS)});
  const p = next.site;
  if (!p) return false;
  const home = workers(s).filter(other => !other.outsideWork && !['rest','town'].includes(other.action));
  const others = home.filter(other => other !== r && other.job === p.id).length;
  if (others >= Math.max(1, Math.floor(home.length / 3))) return false;
  if (r.job === p.id) return true;
  const spot = roomOnCrew(s,r,p) && workSpot(s,r,p);
  if (!spot) return false;
  r.job = p.id; r.workSpot = spot;
  r.operation = null; r.supplyGoal = null; r.target = null; r.walk = []; r.lookAt = null;
  clearDowntime(r);
  return true;
}

// Job ranking asks about the same sites for each available worker. The
// navigation snapshot already tracks additions, removals and replacements.
function workSite(s,id){
  return projectById(s,PROJECTS,id);
}
// Work with a roof over it, which rain does not stop.
function isIndoorWork(s, op) {
  if (op.water) return false;
  const site = workSite(s,op.site);
  return !!site && (site.key === 'greenhouse' || !!PROCESSES[op.recipe]?.guestBeds || ['kitchen','camp-kitchen','workshop','seed-house','carpentry','weaving','drying-rack','earthworks','kiln'].includes(PROJECTS[site.key].kind) || !!PROCESSES[op.recipe]?.craft);
}
// Residents stop taking new work after dusk and while it rains. Arrival is the
// exception: until the camp has somewhere to sit, a roof and covered stores they keep going.
export const WORKDAY_START = 6, WORKDAY_END = 19;
// Eight hours of labour is a full day, wherever it was done. The camp's first
// days stretch to ten. docs/people-times.md
export const WORKDAY_HOURS = 8, ARRIVAL_HOURS = 10;
const LABOUR = ['build', 'produce', 'install', 'carry', 'collect', 'service', 'roadwork'];
const labouring = r => !r.needTask && !r.tentPhase && !r.sleepUntil && !r.downtime && (r.outsideWork || r.action === 'town' ||
  r.job != null || r.operation != null || r.linkJob != null || r.removalJob != null || r.stockRun || r.errand || LABOUR.includes(r.action));
function countWorkday(s, r, dt) {
  const day = clock(s.time).absoluteDay;
  if (r.workday?.day !== day) r.workday = {day, time: 0};
  const minding = r.offDuty === 'care' && !r.needTask && !r.sleepUntil && !r.tentPhase && !r.canoe && !atTownJob(r);
  const working = labouring(r);
  if (minding) countMinding(r, dt);
  if (minding && !working) { r.workday.time += dt; recordDuty(s, r, 'minding', dt); }
  // A neighbour's lift marks a departure too, but replaces the paid shift.
  if(s.commons&&r.outsideJobEnabled&&day%7<5&&r.reviewedShift!==day&&
    (r.lastOutsideDay!==day||r.outsideWork?.favour)&&clock(s.time).hour>=12){
    r.reviewedShift=day;
    const row=s.commons.work[r.id]??={};
    row.missed=(row.missed||0)+1;row.foregone=(row.foregone||0)+shiftNet(r,shiftHours(r));
  }
  if (working) {
    r.workday.time += dt;
    const op=r.operation!=null&&s.operations?.find(o=>o.id===r.operation);
    if(s.commons&&op?.water?.kind==='fresh'){
      const trial=s.commons.trials.find(t=>t.site===op.site);
      if(trial){
        trial.hauling=(trial.hauling||0)+dt;
        const fields=s.commons.waterByField??={};
        const item=fields[op.site]??={label:projectLabel(projectById(s,PROJECTS,op.site),PROJECTS,s),seconds:{}};
        item.seconds[r.id]=(item.seconds[r.id]||0)+dt;
      }
    }
    recordDuty(s,r,r.outsideWork?(r.outsideWork.favour?'reciprocal':'paid'):op?.water?.service?'sanitation':op?.water?'water':op?.care?'care':'other',dt);
  }
  countWeariness(s, r, dt, working || minding, arrivalOver(s));
}
const dayDone = (s, r) => r.workday?.day === clock(s.time).absoluteDay && r.workday.time >= workHours(s, r, arrivalOver(s) ? WORKDAY_HOURS : ARRIVAL_HOURS) * HOUR;
// Energy per second. A night's sleep covers a waking day with eight hours of building.
const TIRING = {awake: .02, build: .03, dig: .035, produce: .022, haul: .02, service: .012, walk: .008};
const RESTING = {sleep: .062, nap: .25, outdoors: .045};
const arrivalOver = ({opening: o}) => !o || o.complete || o.gathering && o.shelter && o.supplies;
export function offDuty(s) {
  if (s.stage !== 'playing' || !arrivalOver(s)) return null;
  const hour = (9 + s.time * .45 / 60) % 24;
  return hour >= WORKDAY_END || hour < WORKDAY_START ? 'evening' : s.rain ? 'rain' : null;
}

// Preservation and seed saving have their own orders and reserve rules.
// A food byproduct alone must never turn them into emergency food sources.
const foodRecipesByKind = new Map();
for (const [id, recipe] of Object.entries(PROCESSES)) {
  if (recipe.requested||['seed-house','solar-dryer'].includes(recipe.kind)) continue;
  if (!foodRecipesByKind.has(recipe.kind) && Object.keys(recipe.output).some(id => FOOD_SERVINGS[id])) {
    foodRecipesByKind.set(recipe.kind, id);
  }
}

// Wild food keeps for a day or two and takes months to grow back, so residents pick
// from the nearest patches and only as much as the plan is short of.
function gatherWildFood(s,shortfall){
  const wild=p=>{const id=foodRecipesByKind.get(PROJECTS[p.key].kind);return id&&PROCESSES[id].gathering?id:null;};
  const portions=id=>Object.entries(PROCESSES[id].output).reduce((n,[m,kg])=>n+(FOOD_SERVINGS[m]?kg/FOOD_SERVINGS[m]:0),0);
  // Loads on the way home are already part of the forecast.
  let missing=shortfall;
  for(const op of s.operations||[])if(!op.done&&op.phase!=='return'&&PROCESSES[op.recipe]?.gathering)missing-=portions(op.recipe);
  if(missing<=0)return;
  const patches=tendedProjects(s,PROJECTS)
    .filter(p=>wild(p)&&!s.operations?.some(o=>!o.done&&o.site===p.id)&&!productionBlocker(s,p.id,wild(p)))
    .map(p=>({p,walk:walkFromStores(s,p)})).filter(v=>v.walk<Infinity).sort((a,b)=>a.walk-b.walk||a.p.id-b.p.id);
  for(const {p} of patches){
    if(missing<=0)return;
    if(!queueProduction(s,p.id,wild(p)))missing-=portions(wild(p));
  }
}
function maintainFood(s) {
  if(s.time<(s.nextFoodCheck||0))return;
  s.nextFoodCheck=s.time+10;
  const incoming=[...inboundFood(s),...homeMeals(s,PROJECTS,PROCESSES,true)];
  const {served,shortfall}=pantryForecast(s,s.foodReserveDays,incoming);
  if(!shortfall){buyMissingFood(s,incoming,served);return;}
  // Harvest existing food plots before construction or nonessential production.
  for(const p of s.projects) {
    const recipe=p.key==='fishing-pier'?pickCatch(s):foodRecipesByKind.get(PROJECTS[p.key].kind);
    if(ANIMAL_CARE[PROJECTS[p.key].kind] && s.mode!=='sandbox' && !collectable(p))continue;
    if(recipe&&PROCESSES[recipe].gathering)continue;
    if(recipe&&!p.replenish&&!(KITCHEN_KINDS.includes(PROJECTS[p.key].kind)&&(p.repeat||foodPolicy(s).automatic))&&!s.operations?.some(o=>!o.done&&o.site===p.id&&!o.water))queueProduction(s,p.id,recipe);
  }
  gatherWildFood(s,shortfall);
  buyNeededFood(s,incoming,served,shortfall);
}

// Firewood for the camp stove counts as a food purchase: same switch, same daily limit.
const fuelApi={count:materialCount,carried:carriedStock,walk:walkFromStores,blocker:productionBlocker,
  queue:(s,site,recipe,why)=>autonomyApi.queue(s,site,recipe,why),
  incoming:(s,id)=>incomingSeeds(s,id),
  buy:(s,id)=>{
    if(s.emergencyFood===false)return false;
    const day=Math.floor((540+s.time*.45)/1440),spent=s.foodPurchases?.day===day?s.foodPurchases.spent:0;
    const cost=MATERIALS[id].price+pickupFare(s,id,MATERIALS);
    if(Math.round((spent+cost)*100)>Math.round(foodPurchaseLimit(s,MATERIALS.food)*100)||spendableMoney(s)<cost||!supplyRun(s,id))return false;
    s.foodPurchases={day,spent:Math.round((spent+cost)*100)/100};
    return true;
  }};
function maintainFuel(s) {
  if(s.unpack && (!s.gear||s.gear.some((g,i)=>g.site&&!s.unpack.delivered.includes(i))))return;
  if(stockFuel(s,PROJECTS,PROCESSES,fuelApi)==='buy')say(s,'The camp stove is out of wood and there is a harvest to cook. Raw wood is on the way from town.');
}

// The same pantry, shelf-life and daily spending checks apply when a sale
// in town has just made a previously unaffordable order possible.
export function foodOrderQuote(s,incoming,served,marketTrip=null,half=false){
  const day = Math.floor((540 + s.time * .45) / 1440);
  const spent = s.foodPurchases?.day === day ? s.foodPurchases.spent : 0;
  const fare=marketTrip?0:pickupFare(s),full=MATERIALS.food;
  const remaining=Math.round((foodPurchaseLimit(s,full)-spent)*100);
  const cash=Math.round(spendableMoney(s)*100);
  // Below two meals per person the grocer can split a sack. Prefer a full
  // order when possible, and let an inbound order arrive before splitting.
  const split=half||served*3<platesADay(s)*2 && !incoming.some(t=>!t.planned) && Math.min(cash,remaining)<Math.round((full.price+fare)*100);
  const pack=split?{...full,quantity:full.quantity/2,price:full.price/2}:full;
  const {quantity}=pack;
  return {day,spent,remaining,cash,pack,quantity,cost:Math.round((pack.price+fare)*100),fare,split};
}
export function usefulFoodOrder(s,incoming,served,shortfall,quantity){
  const order={material:'food',foodLots:freshLots(s,'food',quantity,null,{bought:1})};
  const gain=pantryForecast(s,s.foodReserveDays,[...incoming,order]).served-served;
  return gain>0&&(served<platesADay(s)||gain>=Math.min(quantity,shortfall));
}
// With enough portions in store, a village that eats too narrowly can still send for half an order
// of mixed groceries. Off unless the player or the roda asked for it: it costs savings.
function buyMissingFood(s,incoming,served){
  if(!s.mixedShopping||s.mode==='sandbox'||incoming.some(t=>!t.planned)||s.materials.food>=s.people.length)return;
  const diet=villageDiet(s);
  if(!diet.wrong&&s.people.every(r=>eatingBetter(r)))return;
  buyNeededFood(s,incoming,served,1,null,true);
}
function buyNeededFood(s,incoming,served,shortfall,marketTrip=null,missing=false) {
  if(!shortfall)return;
  if (s.emergencyFood === false || s.time < (s.nextFoodTrip || 0)) return;
  // A long reserve target cannot extend an ingredient's shelf life. Wait for
  // enough room in the meal plan to use the order instead of reselling it.
  const {day,spent,remaining,cash,pack,quantity,cost}=foodOrderQuote(s,incoming,served,marketTrip,missing);
  if(!missing&&!usefulFoodOrder(s,incoming,served,shortfall,quantity))return;
  if (cash < cost) {
    // A more varied table waits until savings can pay for it. Nobody borrows from a friend for that.
    if(marketTrip||missing)return;
    // Friends with money of their own come first. The order goes out at the next check.
    if(served<platesADay(s)&&chipIn(s,cost-cash,say))return;
    // Going hungry for want of money should not pass in silence.
    const broke='Food reserve is low, but savings cannot cover a food order.';
    if(!s.log.includes(broke))say(s,broke);
    const offered=served<platesADay(s)?workForFood(s,MATERIALS):[];
    if(offered.length)say(s,`${offered.map(r=>r.name).join(' and ')} will take a paid day in town at the next chance, to buy food.`);
    return;
  }
  if (cost <= remaining && authorizedSupplies(s,'food',cost/100,()=>marketTrip ? addReturnPickup(s,marketTrip,'food',pack) : orderSupplies(s,'food',null,false,pack))) {
    s.foodPurchases = {day, spent: (Math.round(spent*100)+cost)/100};
    // The trip itself is logged on departure and return. Every run is still
    // recorded for the day recap, but the policy hint is only repeated in the
    // log once it has scrolled out of the recent lines.
    const hint=missing?'Mixed groceries ordered, because the village eats too much of the same. Adjust this in Food.':'Automatic food order placed to maintain the reserve. Adjust purchases in Food.';
    if(s.log.includes(hint))recordEvent(s,hint,null);else say(s,hint);
  }
}
// The nearest built source holding water; otherwise the river.
function waterSource(sys,n){
  return Object.values(sys.nodes).filter(a=>a.id!==n.id&&['groundwater-well','rain-barrel','water-pump'].includes(a.kind)&&a.enabled&&a.water[0]>=1)
    .sort((a,b)=>Math.hypot(a.x-n.x,a.z-n.z)-Math.hypot(b.x-n.x,b.z-n.z))[0]?.id??-1;
}
export function maintainWater(s) {
  const sys=ensureInfrastructure(s);
  for(const op of [...(s.operations||[])]) {
    const recipe=PROCESSES[op.recipe],n=sys.nodes[op.site];
    // Pipes can finish the job before a worker does. A staged or carried
    // delivery still owns its water, so only cancel empty pickups or service.
    const drained=op.water?.service && n && n.water[2]+n.water[3]===0;
    const filled=op.phase==='pickup' && op.water?.kind==='fresh' &&
      n && ANIMAL_CARE[n.kind] && n.water[0]>=n.capacity[0];
    if(!op.done && (drained || filled)){
      op.done=true;op.status=drained?'Waste tanks already empty':'No transfer needed';
      for(const person of s.people)if(person.operation===op.id && !person.cargo){
        person.operation=null;
        if(person.action==='fetch-water' || (drained && person.action==='produce')){person.action='idle';person.walk=[];person.target=null;}
      }
    }
    if(op.done||op.droughtDamage>=1||(op.waterPaid&&op.phase!=="growing")||!recipe?.water||!n?.enabled||s.operations.some(o=>!o.done&&o.water&&o.site===n.id))continue;
    if(availableWater(sys,n)>=recipe.water)continue;
    if(n.capacity[0])queueWater(s,waterSource(sys,n),n.id);
  }
  for(const p of sitesWhere(s,PROJECTS,hasSoil)){
    const n=sys.nodes[p.id];if(!n||!n.enabled||!n.capacity[0]||availableWater(sys,n)>=Math.min(12,n.capacity[0]*.5)||s.operations?.some(o=>!o.done&&o.water&&o.site===p.id))continue;
    const growing=(s.mode!=='sandbox'&&p.cultivation?.beds.some(b=>b.irrigation&&['growing','harvestable'].includes(b.stage)&&!harvestExpired(b,s.time)))||s.operations?.some(o=>!o.done&&o.site===p.id&&CROP_CARE[o.recipe]&&!(o.droughtDamage>=1)&&['growing','process'].includes(o.phase)&&p.irrigationPolicy!=='rainfed');
    if(growing)queueWater(s,waterSource(sys,n),p.id);
  }
  for(const job of s.upkeep?.jobs||[]){const care=job.care&&careSupplies(job),n=sys.nodes[job.target];if(!care||job.done||!n||n.water[0]>=care.water||s.operations?.some(o=>!o.done&&o.water&&o.site===n.id))continue;
    // Never drain a neighbouring pen or a resident's reserve to fill a trough.
    const source=nodeIndex(sys).live.filter(a=>a.enabled && a.water[0]>=1 &&
      (['water-pump','rain-barrel','groundwater-well'].includes(a.kind) ||
       (['water-storage','well','camp'].includes(a.kind) && troughSurplus(s,a)>=Math.min(12,n.capacity[0]-n.water[0]))))
      .sort((a,b)=>Math.hypot(a.x-n.x,a.z-n.z)-Math.hypot(b.x-n.x,b.z-n.z))[0];
    queueWater(s,source?.id??-1,n.id,'fresh');
  }
  for(const n of nodeIndex(sys).live) {
    const reserve=Math.min(n.capacity[0],drinkingReserve(s,n)*(waterAhead(s)?1.5:1));
    if(n.maintainFresh && n.capacity[0] && n.water[0]<reserve-Math.min(12,reserve*.25) &&
      !s.operations?.some(o=>!o.done && o.water && o.site===n.id)) queueWater(s,waterSource(sys,n),n.id);
    // Existing saves can still carry the old automatic default on processors.
    if(n.maintainSanitation && !treatsSewage(n) && needsEmptying(n))queueSanitation(s,n.id);
  }
}
export function utilitySpot(s, node, r, reached=spot=>route(s,r,spot)) {
  if(node.id===0&&serviceAt(s,'water'))return serviceAt(s,'water');
  if (node.id === -1) return { x: node.x, z: node.z };
  const p = projectById(s,PROJECTS,node.id);
  if(!p){
    // Existing layouts may cover the original camp service corner after a
    // footprint update. Keep the sealed carrier moving to reachable stores.
    const spots=[{x:s.stock.x-1,z:s.stock.z+1},{...s.stock}];
    for(let radius=1;radius<=2;radius++)for(let dz=-radius;dz<=radius;dz++)for(let dx=-radius;dx<=radius;dx++)
      if(Math.max(Math.abs(dx),Math.abs(dz))===radius)spots.push({x:s.stock.x+dx,z:s.stock.z+dz});
    return spots.find(spot=>!occupied(s,spot.x,spot.z)&&route(s,r,spot));
  }
  const spots=accessGeometry(p,PROJECTS[p.key],footprint(p)).work;
  return spots.find(spot=>!occupied(s,spot.x,spot.z)&&!s.people.some(other=>other!==r&&!atTownJob(other)&&!other.needTask&&!other.tentPhase&&(
    Math.hypot(other.x-spot.x,other.z-spot.z)<.55 ||
    (other.target&&Math.hypot(other.target.x-spot.x,other.target.z-spot.z)<.55)
  ))&&reached(spot));
}
function nearestOpenGround(s, p, r) {
  const spots=[];
  for(let dz=-6;dz<=6;dz++)for(let dx=-6;dx<=6;dx++)if(dx||dz)spots.push({x:p.x+dx,z:p.z+dz});
  return spots.sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))
    .find(spot=>!occupied(s,spot.x,spot.z)&&route(s,r,spot));
}
// An empty pantry justifies bringing in ripe food or making a meal now.
// Planting, preserving, and launching another fishing trip can wait for morning.
function providesMeal(op){
  if(op.water)return false;
  const recipe=PROCESSES[op.recipe];
  const output=op.haulRemaining || op.returnItems || op.harvestOutput || recipe.output;
  if(!Object.keys(output).some(id=>output[id]>=FOOD_SERVINGS[id]))return false;
  return op.phase==='return' || op.ripeAt!=null || !!recipe.gathering ||
    ['eggs','milk'].includes(op.recipe) || (KITCHEN_KINDS.includes(recipe.kind) && !recipe.preservedDays);
}
function matchesWorkGroup(s,op,group){
  switch(group){
    case 'drink': {
      const node=s.infrastructure.nodes[op.site];
      return op.water?.kind==='fresh' && node?.enabled && ['camp','well','water-storage'].includes(node.kind);
    }
    case 'sanitation': return !!op.water?.service;
    case 'meal': return providesMeal(op);
    case 'farm': return isFarmWork(s,op);
    case 'farm-pressing': return isFarmWork(s,op) && !isBedTending(op);
    case 'indoor': return isIndoorWork(s,op);
    default: return !group || workGroup(op,PROCESSES)===group;
  }
}
const needsMachine = recipe => !recipe.installation && !recipe.craft && ['workshop','kitchen'].includes(recipe.kind);
const canUseBiogas = (sys,recipe) => recipe.kind==='kitchen' && sys.biogas >= (recipe.biogas || .2);
function outputAmount(s,op,recipe,site){
  // Scraps go directly to the outdoor heap, including at a full kitchen.
  const amount=Object.entries(recipe.output).reduce((n,[id,q])=>id==='scraps'?n:n+q,0);
  return s.mode!=='sandbox' && ['eggs','milk'].includes(op.recipe) ? Math.min(amount,animalAvailable(site)) : amount;
}

// One resident at a time digs in a cable or pipe, starting from the building that asked for it.
function lineFinished(s, who, line) {
  say(s, `${who} finished the ${LINE_KINDS[line.kind].name}. The buildings at both ends now share ${line.kind === 'power' ? 'electricity' : 'water and drains'}.`);
}
function installLine(s, r, dt) {
  if (r.cargo || r.energy < 25) return false;
  const line = linesToInstall(s).find(l => !passesOver(r, l) && !s.people.some(other => other !== r && other.linkJob === l.id && other.action === 'install'));
  if (!line) return false;
  const spot = utilitySpot(s, s.infrastructure.nodes[line.from], r);
  if (!spot) return false;
  r.linkJob = line.id;
  r.job = null; r.workSpot = null; r.supplyGoal = null; r.operation = null;
  r.action = 'install';
  if (go(s, r, spot)) {
    line.work = Math.min(line.required, line.work + dt * practise(s,r,'utilities',dt));
    r.work += dt;
    r.energy = Math.max(0, r.energy - dt * TIRING.build);
    if (line.work >= line.required) {
      r.linkJob = null;
      r.action = 'idle';
      lineFinished(s, r.name, line);
    }
  }
  return true;
}
function operationalWork(s, r, i, dt, penWaterOnly = false, group = null) {
  const sys = ensureInfrastructure(s);
  const reserved = (op) =>
    s.people.some(
      (other) =>
        other !== r &&
        other.operation === op.id &&
        !["rest", "town"].includes(other.action),
    );
  const eligible = (op) => {
    if (passesOver(r,op) || (op.accessRetryAt?.[r.id]||0)>s.time) return false;
    if (s.commons&&op.water?.kind==='fresh'&&op.phase==='pickup'&&cropTank(sys.nodes[op.site])&&!canHaul(s,r))return false;
    if (penWaterOnly && (op.water?.kind!=='fresh' || !ANIMAL_CARE[sys.nodes[op.site]?.kind])) return false;
    if (op.done || op.waitingSeeds || op.phase==='growing' || reserved(op) || !matchesWorkGroup(s,op,group)) return false;
    if(op.water?.stagedAt){
      const destination=sys.nodes[op.site],index=liquidIndex(op.water.kind);
      if(!destination||destination.capacity[index]-destination.water[index]<=.00001)return false;
    }
    if (op.water || op.phase === "return") return true;
    if (group && yieldsToBuilding(op,PROCESSES[op.recipe]) && firstBuildsWaiting(s,PROJECTS)) return false;
    // Leave the canoe to someone with the energy to finish the catch.
    if(isFishing(op.recipe) && r.operation!==op.id && !fitForTrip(r,op)){op.status='Waiting for a rested crew';return false;}
    if((op.recipe==='gather-wild-shellfish' && !tideAt(s.time).low) ||
       (op.recipe==='tide_net' && !netTripPossible(s,s.projects.find(p=>p.id===op.site),PROCESSES.tide_net.work-op.work))){
      if(op.recipe==='tide_net')op.status='Waiting for enough time to cast at high tide';
      // Keep partial work for the next tidal window and release the worker.
      if(r.operation===op.id){
        r.operation=null;r.walk=[];r.target=null;r.action='idle';
      }
      return false;
    }
    if(s.mode!=='sandbox'&&['eggs','milk'].includes(op.recipe)){const p=projectById(s,PROJECTS,op.site);if(p&&(p.strays||!animalAvailable(p))){op.status=animalWaitText(p,op.recipe);return false;}}
    const node = sys.nodes[op.site],
      recipe = farmRecipe(op,PROCESSES);
    if(recipe.craft && PROJECTS[projectById(s,PROJECTS,op.site)?.key]?.kind!==recipe.kind) {op.status='Needs a compatible crafting workspace.';return false;}
    const craftError=craftingBlocker(s,recipe,r);
    if(craftError) {op.status=craftingBlocker(s,recipe)||'Waiting for a qualified resident.';return false;}
    // Finish delivering the inputs already in hand, even during an outage.
    if(r.cargo && r.operation===op.id)return true;
    if (!node?.enabled) {
      op.status = "Building switched off";
      return false;
    }
    if(recipe.water && !op.waterPaid){
      const freshOnly=['kitchen','goat_pasture','coop'].includes(recipe.kind);
      if((freshOnly ? node.water[0] : availableWater(sys,node)) < recipe.water){
        op.status="Waiting for usable water";
        return false;
      }
      if(recipe.kind==='kitchen' && node.capacity[2]-node.water[2]<recipe.water*.8){
        op.status="Greywater tank is full; waiting for it to be emptied";
        return false;
      }
    }
    if(needsMachine(recipe) && !op.biogas && machineState(node)==='unpowered' && !canUseBiogas(sys,recipe)){
      op.status="Waiting for power";
      return false;
    }
    if(op.status==='Storage full' && storedMaterials(s)+inboundStock(s)+outputAmount(s,op,recipe,projectById(s,PROJECTS,op.site))>storageCapacity(s))return false;
    return true;
  };
  let op = (s.operations || []).find(
    (o) => o.id === r.operation && eligible(o),
  );
  if (!op) {
    let forecast;
    const score=o=>assignmentScore(s,r,workSite(s,o.site),o,farmRecipe(o,PROCESSES),forecast??=shiftForecast(s));
    op = (s.operations || []).filter(o=>!o.done && !o.waitingSeeds && o.phase!=='growing').sort((a,b)=>{
      const priority=o=>o.water?0:(s.infrastructure.hungry && Object.keys(PROCESSES[o.recipe]?.output||{}).some(id=>FOOD_SERVINGS[id])?1:2);
      // Orders from the player come before work residents started themselves.
      return priority(a)-priority(b) || Number(!!a.auto)-Number(!!b.auto) || score(b)-score(a);
    }).find(eligible);
  }
  if ((penWaterOnly || group) && !op) return false;
  // An unfinished utility line must not interrupt a care round or divert
  // a resident who already picked up water or harvested goods.
  const delivering = op && (op.phase==='return' || (op.water && op.phase==='deliver'));
  if (
    !group && !penWaterOnly && !delivering && sys.links.some(
      (l) =>
        l.work < l.required &&
        !s.people.some(
          (other) =>
            other !== r &&
            other.linkJob === l.id &&
            !["rest", "town"].includes(other.action),
        ),
    )
  ) {
    op = null;
    r.operation = null;
  }

  if (!op) {
    const link = sys.links.find(
      (l) =>
        l.work < l.required && !passesOver(r,l) &&
        !s.people.some(
          (other) =>
            other !== r &&
            other.linkJob === l.id &&
            !["rest", "town"].includes(other.action),
        ),
    );
    if (!link) {
      r.operation = null;
      r.linkJob = null;
      return false;
    }
    r.linkJob = link.id;
    const dest = utilitySpot(s, sys.nodes[link.from], r);
    if (!dest) return false;
    r.action = "install";
    if (go(s, r, dest)) {
      link.work = Math.min(link.required, link.work + dt*practise(s,r,'utilities',dt));
      r.work += dt;
      r.energy = Math.max(0, r.energy - dt * TIRING.haul);
    }
    return true;
  }
  r.linkJob = null;
  r.job=null;r.workSpot=null;r.supplyGoal=null;
  if(r.operation!==op.id){r.walk=[];r.target=null;}
  r.operation = op.id;
  const node = sys.nodes[op.site],
    p = projectById(s,PROJECTS,op.site);
  if (!node) {
    op.done = true;
    return false;
  }
  if (op.water) return waterOperation(s, r, dt, op, node, sys);
  const recipe = farmRecipe(op,PROCESSES);
  if (op.phase === "return") return returnOperation(s, r, i, op, node, p, recipe);

  if(recipe.craft && craftingBlocker(s,recipe,r)) {op.status=craftingBlocker(s,recipe,r);r.action='blocked';return false;}
  if (op.phase === "pickup") {
    if(recipe.craft)op.status="Collecting reserved crafting materials";
    r.action = "collect";
    // Reservations retain the actual shelves until the worker visits them.
    // Older saves have no itinerary and start at the original receiving area.
    if(!op.pickups)op.pickups=[0];
    if(op.pickups.length){
      const source=storageStop(s,r,i,op.pickups[0]);
      op.status='Collecting supplies · '+source.name;
      if(!go(s,r,source.point))return true;
      if(!r.cargo && source.site)r.handlingSite=source.site.id;
      op.pickups.shift();
      r.cargo=true;
      if(op.pickups.length)return true;
    }
    op.phase = "process";
    r.target = null;
  }
  // Walking to a no-input job carries nothing. A blocked gathering/bed job
  // must not suppress hunger, toilet or rest breaks through phantom cargo.
  r.cargo = !op.inputsDelivered && (op.work===0 || op.inputsDelivered===false) && Object.values(op.input||recipe.input).some(n=>n>0);
  r.action = r.cargo ? "carry" : "walk";
  const bed=op.farm&&p.cultivation.beds[op.farm.bed];
  const center=bed&&bedWorld(p,bed,footprint(p));
  const a=(p.rotation||0)*Math.PI/2;
  // Keep portable work clear of the receiving door at busy storage buildings.
  const sideBench=recipe.requested && ['warehouse','covered-storage'].includes(recipe.kind);
  const dest = bed ? [{x:center.x+Math.cos(a)*.5,z:center.z-Math.sin(a)*.5},{x:center.x-Math.cos(a)*.5,z:center.z+Math.sin(a)*.5}].find(point=>!occupied(s,point.x,point.z)&&route(s,r,point)) : (sideBench && workSpot(s,r,p)) || utilitySpot(s, node, r) || ((recipe.kind==="supply-5" || KITCHEN_KINDS.includes(recipe.kind)) && workSpot(s,r,p));
  if(recipe.craft)op.status="Taking materials to the crafting workspace";
  if (!dest) {
    op.status="Waiting for an accessible work position; residents can do other work";
    // Keep reserved materials with the operation, not a worker waiting forever.
    // Retry per resident because another resident may be on the accessible side.
    (op.accessRetryAt??={})[r.id]=s.time+30;
    r.operation=null;r.cargo=false;r.target=null;r.walk=[];r.action='idle';
    // Once everyone at home has tried and failed, a job with nothing reserved
    // is dropped instead of waiting forever. The site is left alone for a day
    // so the land can change (a bridge, a cleared path) before anyone retries.
    if(!op.farm&&op.work===0&&!Object.values(op.input||{}).some(n=>n>0)&&
       s.people.every(person=>person.outsideWork||atTownJob(person)||op.accessRetryAt[person.id]!==undefined)){
      op.done=true;
      if(p.noAccessUntil===undefined)say(s,`${projectLabel(p,PROJECTS)}: nobody can reach it on foot, so residents leave it be and look again each day.`);
      p.noAccessUntil=s.time+3200;
    }
    return false;
  }
  if(op.accessRetryAt)delete op.accessRetryAt[r.id];
  if (!go(s, r, dest)) return true;
  if(r.cargo){
    r.handlingSite=p.id;
    op.inputsDelivered=true;
    r.cargo=false;r.action="idle";
    nextTrip(op);
    return true;
  }
  if (!node.enabled) {
    op.status = "Building switched off";
    r.action = "blocked";
    return true;
  }
  const output=outputAmount(s,op,recipe,p);
  if(storedMaterials(s)+inboundStock(s)+output>storageCapacity(s)){
    op.status="Storage full";
    r.operation=null;r.action="idle";
    return true;
  }
  if (recipe.water && !op.waterPaid) {
    if (
      !useWater(
        s,
        p.id,
        recipe.water,
        !["kitchen", "goat_pasture", "coop"].includes(recipe.kind),
      )
    ) {
      // Water may be on hand while the used-water tank has no room left.
      op.status = node.capacity[2] - node.water[2] < recipe.water * .8 && availableWater(sys,node) >= recipe.water
        ? "Greywater tank is full; waiting for it to be emptied" : "Waiting for usable water";
      r.action = "blocked";
      return true;
    }
    op.waterPaid = true;
  }
  if(needsMachine(recipe) && !op.biogas && machineState(node)!=='running'){
    if(machineState(node)==='unpowered' && canUseBiogas(sys,recipe)){
      sys.biogas-=recipe.biogas || .2;
      op.biogas=true;
    }else{
      // Request dispatch. The next utility step decides whether the machine
      // runs or the resident can go elsewhere, including during Advance days.
      op.status="Waiting for power";
      r.action="blocked";
      return true;
    }
  }
  op.status = recipe.gathering ? "Gathering local resources" : recipe.craft ? craftStage(recipe,op.work) : "Working";
  if (r.energy < 25) { r.action = "idle"; r.operation = null; return true; }
  if(isFishing(op.recipe) && s.people.some(a=>a.canoe?.site===p.id)){op.status='Waiting for canoe';return true;}
  if(isFishing(op.recipe) && launchCanoe(s,r,p,op))return true;
  return workOnBatch(s,r,dt,op,p,recipe,node,output);
}

// Crews at sea use the same labour, food lots and inventory rules as land jobs.
function fishOffshore(s,r,dt,op,p){
  const recipe=PROCESSES[op.recipe];
  workOnBatch(s,r,dt,op,p,recipe,s.infrastructure.nodes[op.site],recipe.output.food);
}
function workOnBatch(s,r,dt,op,p,recipe,node,output){
  r.action = "produce";
  const toolBonus=useEquipment(s,r,recipe.craft ? recipe.craft.tool : productionEquipment(recipe),`op:${op.id}`,dt);
  if(recipe.craft) {
    op.crafter=r.id;
    op.work+=dt*practiceCraft(r,recipe,dt)*hydrationWorkFactor(r)*workPace(s,r);
  } else op.work += dt * practise(s,r,discipline(op,recipe),dt) * toolBonus * (['kitchen','workshop'].includes(recipe.kind)?.5+.5*serviceFactor(p):1) * workMultiplier(r,p.key) * workPace(s,r) * (node.power > 0.99 && recipe.kind === "workshop" ? 2 : 1);
  r.work += dt;
  r.energy = Math.max(0, r.energy - dt * TIRING.produce);
  if(needsMoreWater(op,recipe,BIOLOGY[op.recipe]?.plantingFraction??1))return true;
  if(op.work>=recipe.work*(BIOLOGY[op.recipe]?.plantingFraction??.5) && beginBiology(s,op,r))return true;
  if(op.farm?.action==='plant'&&op.work<recipe.work)p.cultivation.beds[op.farm.bed].stage='planted';
  if (op.work >= recipe.work) {
    if(recipe.guestBeds){
      // Made beds leave nothing to carry back.
      if(p.lodging)p.lodging.ready=true;
      op.work=recipe.work;op.done=true;r.operation=null;r.target=null;r.cargo=false;
      say(s,`${r.name} made up the beds in ${projectLabel(p,PROJECTS)} for guests.`);
      return true;
    }
    if(isFishing(op.recipe))landCatch(s,op.recipe);
    if(op.farm)finishFarmJob(s,p,op);
    if(s.mode==='sandbox'&&farmProducts[PROJECTS[p.key].kind]===op.recipe)p.lastSandboxHarvest=s.time;
    let animalCollection;
    if(s.mode!=='sandbox'&&['eggs','milk'].includes(op.recipe))animalCollection=collectAnimal(s,p,op.recipe,recipe.output[op.recipe]);
    if(recipe.muck){
      // Keep the uncollected fraction in the pen. The whole load belongs to
      // this resident until it actually reaches the compost heap.
      const kg=Math.min(recipe.output.scraps,Math.floor(p.animalCare.manureKg));
      p.animalCare.manureKg-=kg;
      op.harvestOutput={scraps:kg};
    }
    if(animalCollection)op.harvestOutput=animalCollection.output;
    else if(BIOLOGY[op.recipe]){op.harvestOutput=harvestOutput(s,op,recipe);p.harvestCount=(p.harvestCount||0)+1;}
    if(recipe.gasYield&&s.mode!=='sandbox')s.infrastructure.biogas+=recipe.gasYield;
    recordProduction(s,op.recipe,op.load?PROCESSES[op.recipe]:recipe,op.load);
    op.foodOutput=Object.fromEntries(Object.entries(op.harvestOutput||recipe.output).filter(([id,n])=>FOOD_DAYS[id]&&n>0).map(([id,n])=>[id,freshLots(s,id,n,recipe,batchOrigin(op),batchGroups(op,id))]));
    if(animalCollection)op.foodOutput[op.recipe]=animalCollection.lots.map(l=>({...l,origin:{animal:1}}));
    if(op.recipe==='fell_tree'&&p.young)op.harvestOutput={logs:timberFrom(s,p,recipe.output.logs)};
    if(recipe.kind==='wild-tree'){p.felled=true;delete p.young;p.felledAt=s.time;invalidateNavigation(s);}
    if(isReplant(op.recipe)){
      plantSeedling(s,p,op.recipe);
      op.work=recipe.work;op.done=true;r.operation=null;r.target=null;r.cargo=false;
      say(s,`${r.name} planted a native seedling where a tree was cleared.`,'replanted');
      return true;
    }
    if(op.recipe==='cold_storage'){p.coldStorage=true;p.coolingEnabled=true;}
    if(op.recipe==='solar_upgrade')p.solarUpgrade=true;
    if(HOME_REFITS[op.recipe]){finishRefit(op.recipe,p);p.delivered=requiredLoads(p);}
    if(op.recipe==='desalination'){
      // The fitted kit stays here. There is no output to haul back to stores.
      p.desalination=true;
      op.work=recipe.work;op.done=true;r.operation=null;r.target=null;r.cargo=false;
      say(s,`${r.name} fitted the seawater filter at ${projectLabel(p,PROJECTS)}.`);
      return true;
    }
    op.phase = "return";
    r.target = null;
    p.readyAt = s.time + (BIOLOGY[op.recipe] ? 0 : recipe.renew || 0);
    p.extracted = (p.extracted || 0) + output;
    op.work = recipe.work;
    // Preparing, planting or amending a bed leaves nothing to carry back, so
    // the job ends at the bed instead of with an empty-handed walk to storage.
    if(op.farm&&!Object.values(op.harvestOutput||{}).some(n=>n>0)){
      op.done=true;r.operation=null;r.cargo=false;
      const result={prepare:'prepared',plant:`planted with ${CROPS[op.farm.crop]?.name||'a crop'}`,amend:'amended with compost',collect:'had no residues worth collecting',clear:'cleared',harvest:'gave nothing worth carrying',fit_ollas:'fitted with irrigation pots',fit_pipes:'fitted with drainpipes',fit_trellis:'fitted with a trellis'}[op.farm.action];
      say(s,`${projectLabel(p,PROJECTS)}: bed ${op.farm.bed+1} ${result}.`);
    }
  }
  return true;
}

// A water job: service sealed tanks, or fetch water and pour it into a reservoir. Returns busy.
function disposalSite(s,node,start){
  const pits=Object.values(s.disposal||{});
  const wells=nodeIndex(s.infrastructure).live.filter(n=>n.kind==='well'||n.kind==='groundwater-well');
  // People walk over paths and between beds, so occupied() leaves them open.
  const used=new Set();
  for(const p of tendedProjects(s,PROJECTS)){
    const [w,d]=footprint(p);
    for(let a=0;a<w;a++)for(let b=0;b<d;b++)used.add((p.x+a)+','+(p.z+b));
  }
  for(let radius=2;radius<=32;radius++)for(let dx=-radius;dx<=radius;dx++)for(const dz of [-radius,radius]){
    for(const [a,b] of [[dx,dz],[dz,dx]]){
      const x=Math.round(start.x)+a,z=Math.round(start.z)+b;
      if(x<=CELL_MIN||x>=CELL_MAX||z<=CELL_MIN||z>=CELL_MAX||
        riverBankAt(x,z,10,s.landSeed)||coastAt(x,z,10,s.landSeed)||used.has(x+','+z)||trackAt(s,x,z)||occupied(s,x,z))continue;
      if(wells.some(w=>Math.hypot(w.x-x,w.z-z)<6)||pits.some(p=>p.x===x&&p.z===z))continue;
      if(route(s,start,{x,z},true))return {x,z};
    }
  }
}
function waterOperation(s, r, dt, op, node, sys) {
    const w = op.water,
      index = liquidIndex(w.kind);
    if(w.service) {
      let dest;
      r.action='produce';
      op.status='Servicing sealed waste tanks';
      if(node.id===0&&s.gear?.some(g=>openLatrine(s,g))){
        // The screened stalls share a tank. Keep one free for the collector.
        const current=s.gear[op.latrine];
        const stall=current&&openLatrine(s,current)&&!s.people.some(p=>p.needTask?.latrine===op.latrine)
          ? current : freeLatrine(s,r);
        if(!stall){op.status='Waiting for a free camp latrine';return true;}
        op.latrine=s.gear.indexOf(stall);
        dest=stall.site;
      }else dest=utilitySpot(s,node,r);
      if(!dest || !go(s,r,dest))return true;
      op.work+=dt*useEquipment(s,r,'cleaning-kit',`op:${op.id}`,dt);r.energy=Math.max(0,r.energy-dt*TIRING.service);
      if(op.work>=emptyingWork(node)){
        const pit=s.disposal?.[node.id]||disposalSite(s,node,dest);
        const amount=pit?depositWaste(s,node,pit):0;
        op.done=true;r.operation=null;
        if(!amount){
          op.status=pit?'Covered pit full · connect treatment or wait for recovery':'No accessible disposal ground away from water.';
          return true;
        }
        sys.account.wasteRemoved=(sys.account.wasteRemoved||0)+amount;
        say(s,r.name+' serviced the sealed waste tanks and moved '+amount.toFixed(1)+' L to the covered pit at '+pit.x+', '+pit.z+'.');
      }
      return true;
    }
    if (op.phase === "pickup") {
      // Nobody sets out for water that has nowhere to be poured.
      if (!r.target && !utilitySpot(s, node, r)) {
        op.status="Waiting for an accessible work position";
        (op.accessRetryAt??={})[r.id]=s.time+30;
        r.operation=null;r.walk=[];r.action='idle';
        return false;
      }
      // Pipes or rain may have filled the tank while somebody was walking.
      // An empty source must not start a fictional load or block another job.
      let available=w.from===-1 ? 12 : w.kind==='fresh' && ['goat_pasture','coop'].includes(node.kind)
        ? troughSurplus(s,sys.nodes[w.from]) : sys.nodes[w.from].water[index];
      if(w.kind==='fresh')available=irrigationOffer(s,sys.nodes[w.from],node,
        Math.min(available,12,Math.max(0,node.capacity[index]-node.water[index])));
      if(node.capacity[index]-node.water[index]<1e-8 || available<1e-8){
        op.done=true;r.operation=null;r.action='idle';r.target=null;
        op.status='No transfer needed';
        return true;
      }
      let start;
      if (w.from === -1) {
        start = w.sourcePoint || (w.sourcePoint=nearestRiverAccess(s,r));
      } else start = utilitySpot(s, sys.nodes[w.from], r);
      if (!start) return false;
      op.status = "Walking to collect water";
      r.action = "fetch-water";
      if (!go(s, r, start)) return true;
      const dest = sys.nodes[w.to];
      w.amount = Math.min(
        12,
        dest.capacity[index] - dest.water[index],
        available,
      );
      if (w.from === -1){
        const factor=treatmentFactor(s,start.z),a=sys.account;
        w.amount=extractWater(s,"river",w.amount*factor);
        a.waterReceived+=w.amount;
        if(w.amount<=1e-8){op.status="River reserve is low; waiting for flow";return true;}
        if(factor<1){
          a.handTreated=(a.handTreated||0)+w.amount;
          a.treatmentTrips=(a.treatmentTrips||0)+1;
        }
      }
      else sys.nodes[w.from].water[index] -= w.amount;
      op.phase = "deliver";
      r.target = null;
    }
    if(w.stagedAt){
      r.cargo=false;r.action='fetch-water';op.status='Collecting the sealed carrier beside the reservoir';
      if(!go(s,r,w.stagedAt))return true;
      delete w.stagedAt;
    }
    const irrigation=w.kind==='fresh' && Object.values(CROP_CARE).some(c=>c.kind===node.kind);
    const can=irrigation && useEquipment(s,r,'watering-can',`op:${op.id}`,0)>1;
    if(!can)useEquipment(s,r,"bucket",`op:${op.id}`,0);
    op.status=can?'Carrying irrigation water in the watering can':'Carrying water to the reservoir';
    r.action = "carry";
    r.cargo = true;
    const dest = utilitySpot(s, node, r);
    if (!dest) {
      // Set the water down. A carrier left holding it could not eat, drink or
      // rest for as long as the way to the tank stayed shut.
      op.status="Waiting for an accessible work position";
      w.stagedAt={x:r.x,z:r.z};(op.accessRetryAt??={})[r.id]=s.time+30;
      r.cargo=false;r.operation=null;r.target=null;r.walk=[];r.action='idle';
      return false;
    }
  if (!go(s, r, dest)) return true;
    const n = Math.min(w.amount, node.capacity[index] - node.water[index]);
    node.water[index] += n;
    w.amount -= n;
    // The last cupful goes on the soil. Waiting to pour it would leave the bed's job open,
    // and the building impossible to move, until the crop next drank.
    if (irrigation && w.amount <= 1) {
      s.infrastructure.account.waterUsed += w.amount;
      w.amount = 0;
    }
    if (w.amount > 0.00001) {
      // Keep the undelivered water physically at the destination without
      // forcing its carrier to wait through meals, sleep and bathroom breaks.
      w.stagedAt={x:r.x,z:r.z};
      r.cargo=false;r.operation=null;r.target=null;
      op.status = "Destination full; sealed water waits beside the reservoir.";
      return true;
    }
    r.cargo = false;
    op.done = true;
    r.operation = null;
    return true;
}

// Carry a finished job's output back to storage, in hand-carried loads. Returns busy.
function returnOperation(s, r, i, op, node, p, recipe) {
    r.action = "carry";
    r.cargo = true;
    op.status = op.returnItems ? "Returning usable remains after spoilage" : op.recipe === "solar_upgrade" ? "Returning after installing solar" : "Carrying output to storage";
    const output=op.returnItems||op.harvestOutput||recipe.output;
    if(output.wheelbarrow)op.status="Moving the assembled wheelbarrow to storage";
    op.haulRemaining??={...output};op.returningToSite??=false;
    if(op.returningToSite){
      r.cargo=false;r.action="walk";op.status="Returning for the next production load";
      // A building may now stand over a felled tree. The cut logs stay
      // reachable from the nearest open ground beside it.
      const source=utilitySpot(s,node,r)||(p?.felled&&nearestOpenGround(s,p,r));
      if(!source){
        op.status="Waiting for an accessible route to the remaining output";
        (op.accessRetryAt??={})[r.id]=s.time+30;
        r.operation=null;r.target=null;r.walk=[];r.action='idle';
        return false;
      }
      if(!go(s,r,source))return true;
      op.returningToSite=false;r.target=null;r.cargo=true;r.action="carry";
    }
    if(Object.keys(op.haulRemaining).some(id=>op.haulRemaining[id]>0 && (CROPS[id] || id==='food' || id==='coffee')))
      useEquipment(s,r,'produce-crates',`op:${op.id}`,0);
    const returned=productionLoad(op.haulRemaining,op.load>1?CART:undefined);
    const destination=storageDestination(s,r,i,returned);
    op.status=recipe.muck?'Carrying manure · '+destination.name:'Putting away supplies · '+destination.name;
    if(!go(s,r,destination.point))return true;
    if(!Object.keys(returned).length&&Object.values(op.haulRemaining).some(n=>n>0)){
      op.status="Output exceeds hand-carry capacity";return true;
    }
    const total = Object.entries(returned).reduce((a, [id, n]) => a + (id === 'scraps' ? 0 : n), 0);
    if (total>0 && storedMaterials(s) + inboundStock(s) + total > storageCapacity(s)) {
      // Set the load down beside the stores. A carrier who kept hold of it
      // could not eat, drink or rest for as long as the stores stayed full.
      op.status = "Storage full; the load waits beside the stores";
      (op.accessRetryAt??={})[r.id]=s.time+30;
      r.cargo=false;r.operation=null;r.target=null;r.walk=[];r.action='idle';
      return true;
    }
    if(destination.site)r.handlingSite=destination.site.id;
    for (const [id, n] of Object.entries(returned)){
      if(n>0&&FOOD_DAYS[id]&&(op.farm?.action==='harvest'||op.recipe==='fruit')){
        journal(s).harvest+=n;
        const trial=s.commons?.trials.find(t=>t.site===op.site);
        if(trial)trial.harvest=(trial.harvest||0)+n;
        if(op.recipe==='fruit'&&journal(s).orchard===undefined){
          journal(s).orchard=s.time;
          fieldNote(s,'orchard',r.name+' brought the first recorded orchard harvest into stores.',[r.id]);
        }
      }
      deliverToStore(s,destination.site,PROJECTS,id,n,op.foodOutput?.[id]?takeFoodLots(op.foodOutput[id],n):undefined,'production delivery');
    }
    for(const [id,n]of Object.entries(returned))op.haulRemaining[id]-=n;
    if(Object.values(op.haulRemaining).some(n=>n>0)){
      op.returningToSite=true;r.cargo=false;r.target=null;return true;
    }
    op.done = true;
    r.operation = null;
    r.cargo = false;
    if((isFishing(op.recipe) || op.recipe==='gather-wild-shellfish') && op.returnItems?.food===0){
      say(s,`${recipe.name}: the catch from ${projectLabel(p,PROJECTS)} spoiled before delivery.`);
      return true;
    }
    if(recipe.equipmentRepair)repairEquipment(s,recipe.equipmentRepair);
    if(recipe.muck){
      say(s,`${projectLabel(p,PROJECTS)} · ${output.scraps} kg of manure added to the compost heap.`);
      return true;
    }
    if(recipe.craft)fieldNote(s,'order',(op.orderRef?'Order '+op.orderRef+' · batch '+op.batch+(op.part?' · component':''):'Workshop job '+op.id)+' · '+recipe.name+' delivered by '+r.name+'.',[r.id]);
    say(s, op.recipe === "solar_upgrade"  ? `Solar upgrade installed at ${projectLabel(p,PROJECTS)}.` : op.farm ? `${projectLabel(p,PROJECTS)}: ${op.farm.action==='harvest'?'harvest':'residues'} from bed ${op.farm.bed+1} delivered to storage.` : `${recipe.name}: supplies delivered to storage${deliveredText(output)||` from ${projectLabel(p,PROJECTS)}`}.`);
    return true;
}
const deliveredText=output=>{
  const list=Object.entries(output||{}).filter(([,n])=>n>0).map(([id,n])=>materialText(id,n));
  return list.length?' · '+list.join(', '):'';
};
// One of something counted in pieces loses its plural: "1 Egg", but "1 kg Radishes" and "1 Garden tools".
function materialName(id,n){
  const name=MATERIALS[id].name.replace(/ pieces| packs| bundles/g, "");
  return n!==1||physicalUnit(id).unit!=='units'||/(tools|supplies|is)$/i.test(name) ? name : name.replace(/ies$/,'y').replace(/s$/,'');
}
export function materialText(id, n) {
  return `${quantityText(id,n)} ${materialName(id,n)}`;
}
// What a newly planned project will draw from the stores. An orchard is planted
// with nursery-raised saplings when the village has enough of them.
export function planMaterials(s, key) {
  const bill = s?.industry?.key===key ? designBill(PROJECTS[key],s.industry.design) : PROJECTS[key].materials;
  return s?.mode === "sandbox" ? bill : nurseryBill(bill, PROJECTS[key].kind, materialCount(s, "saplings"));
}
export function recipeText(key,s) {
  return Object.entries(s?planMaterials(s,key):PROJECTS[key].materials)
    .map(([id, n]) => materialText(id, n))
    .join(" · ");
}
export function materialCount(s, id) {
  return id === "wood" ? s.wood : s.materials[id];
}
export function missingMaterials(s, key) {
  if (s.mode === "sandbox") return [];
  return Object.entries(planMaterials(s, key))
    .filter(([id, n]) => materialCount(s, id) < n)
    .map(([id, n]) => materialText(id, n - materialCount(s, id)));
}
export function blueprintPurchase(s, key, count = 1) {
  const items = {};
  let cost = 0;
  const bill = planMaterials(s, key);
  // A local design collects what the workshops can make after it is placed.
  const make = s.mode !== "sandbox" && s.industry?.key===key
    ? splitSupply(s,s.industry,bill,PROJECTS,PROCESSES,materialCount,BIOLOGY).make : {};
  if (s.mode !== "sandbox") for (const [id, required] of Object.entries(bill)) {
    const missing = Math.max(0, required * count - materialCount(s, id)) - (make[id] || 0);
    if (!missing) continue;
    if(s.autoBuy===false)return {items:{},cost:0,error:'Auto-buy is off. Gather or purchase the missing materials first.'};
    const item = MATERIALS[id];
    if (!item.quantity || !Number.isFinite(item.price)) return {items, cost: 0, error: `Produce ${item.name} locally first.`};
    items[id] = missing;
    cost += missing * item.price / item.quantity;
  }
  const supplierIssue=supplierError(s,items,MATERIALS);
  if(supplierIssue)return {items,cost,transport:0,error:supplierIssue};
  cost = Math.ceil(cost * 100) / 100;
  const budget=collectionBudget(s,items), transport=budget.cost, reserve=s.expansionReserve??0;
  return {items, make, cost, transport, truck:!!budget.truck, error: cost > 0 && Math.round((cost + transport + reserve)*100) > Math.round(s.money*100) ? `Not enough savings: the missing materials cost ${brl(cost)}, plus ${brl(transport)} for ${budget.truck?'supplier truck delivery':`${budget.trips} ${budget.trips===1?'trip':'trips'} to collect them`}${reserve?`, and ${brl(reserve)} is kept in reserve`:''}.` : ""};
}
// collectionBudget includes earlier orders. Only the increase belongs to this plan.
// Compare against spendable savings so a fare is counted once whether paid or held.
export function blueprintQuote(s,key,count=1) {
  const purchase=blueprintPurchase(s,key,count);
  const prior=collectionBudget(s).cost;
  const freight=purchase.cost && purchase.transport ? Math.round((purchase.transport-prior)*100)/100 : 0;
  const total=Math.round((purchase.cost+freight)*100)/100;
  const method=purchase.truck ? (freight?'Supplier truck':'Shared truck') : (freight?'Resident pickup':'Shared pickup');
  // Negative when the plan would eat into the cash reserve.
  const remaining=Math.round((s.money-prior-total-(s.expansionReserve??0))*100)/100;
  return {...purchase,freight,total,method,remaining};
}
export function quoteText(quote,levelling=0) {
  if(quote.error)return quote.error;
  if(Object.keys(quote.make||{}).length)return `${quote.cost?brl(quote.total)+' to buy · ':''}${Object.keys(quote.make).length} ${Object.keys(quote.make).length===1?'material':'materials'} made here first`;
  if(!quote.cost)return 'Materials in stock';
  return `${brl(quote.total+levelling)} total · Materials ${brl(quote.cost)}${levelling?` · Levelling ${brl(levelling)}`:''} · ${quote.method} ${brl(quote.freight)} · ${brl(Math.max(0,quote.remaining-levelling))} left for building`;
}
function dispatchBlueprintPickup(s,sites) {
  let pending=uncollectedProjects(s,null,sites);
  if(!dispatchReady(s,false,pending))return;
  if(!s.deliveryOnly)for(const trip of activeTrips(s))if(trip.phase==='boarding'&&trip.shipments){
    trip.shipments=blueprintManifest(sortByOrder(s,PROJECTS,uncollectedProjects(s,trip,sites)));trip.projects=trip.shipments.map(p=>p.project);
    trip.project=trip.projects[0];
    pending=uncollectedProjects(s,null,sites);
  }
  // Whatever no boarding car will carry goes by truck when it exceeds one car load.
  if(pending.length&&projectFreight(s,pending).truck){
    if(orderDelivery(s,Object.keys(pending[0].pendingMaterials)[0],pending[0],MATERIALS,storedMaterials(s),storageCapacity(s))&&!s.deliveryOnly)
      say(s,`A supplier truck will deliver the materials for ${s.delivery.shipments.length===1?projectLabel(projectById(s,PROJECTS,s.delivery.shipments[0].project),PROJECTS):`${s.delivery.shipments.length} projects`}. The order is too large for one car load.`);
    return;
  }
  if(activeTrips(s).length>=2)return;
  const shipments=blueprintManifest(sortByOrder(s,PROJECTS,pending));if(!shipments.length)return;
  const first=projectById(s,PROJECTS,shipments[0].project);
  if(supplyRun(s,Object.keys(shipments[0].items)[0],first)){
    const trip=s.secondTrip||s.trip;trip.shipments=shipments;trip.projects=shipments.map(p=>p.project);
  }
}
export function requiredLoads(key) {
  return Object.entries(typeof key==='string'?PROJECTS[key].materials:projectMaterials(key,PROJECTS)).reduce(
    (sum, [id, n]) => sum + Math.ceil(n / MATERIALS[id].batch),
    0,
  );
}
import {CAST,connections,FOUNDERS,names,validRoster,validResidents,rhythm,recognize} from '../residents/roster.js';
export const NAMES = FOUNDERS.map(id=>names[id]);

export function createResidentState(id,x,z){
  if(!Object.hasOwn(names,id))throw Error('Unknown resident');
  const i=rhythm(id);
  return {name:names[id],id,x,z,energy:85+i*3,needs:ensureNeeds({},i),
    action:'idle',job:null,cargo:false,target:null,walk:[],work:0};
}
export function beginArrival(s) {
  s.arrivalAnimating=true;
  s.arrivalElapsed=0;
  return s;
}
// Skipping lands on exactly the state the animation ends in: the clock is the
// only thing the arrival advances.
export function skipArrival(s) {
  if (!s.arrivalAnimating) return false;
  s.arrivalElapsed = ARRIVAL_DURATION;
  s.arrivalAnimating = false;
  return true;
}
export function createWeekend(landSeed = 0, ids=FOUNDERS) {
  if(!validRoster(ids))throw Error('Select the five founders and up to fifteen different newcomers.');
  const people=ids.map((id,i)=>createResidentState(id,...ARRIVAL_SPOTS[i]));
  recognize(people);
  return {
    version: 2,
    autonomy: 1,
    expansionReserve:400,
    craftBudget:STARTING_BUDGETS.craft,
    materialBillVersion:2,
    constructionLaborVersion: CONSTRUCTION_LABOR_VERSION,
    practiceVersion: 2,
    biologyVersion:2,
    homeEnergyVersion: 1,
    landSeed,
    elevationSeed: landSeed,
    terrainPads: [],
    livestockUnits: 1,
    opening: { version: 1, townTrips: 0 },
    stage: "arrival",
    arrivalElapsed: ARRIVAL_DURATION,
    camp: null,
    time: 0,
    money: STARTING_CAPITAL.modest,
    wood: 36,
    materials: {
      ...Object.fromEntries(
        Object.keys(MATERIALS)
          .filter((k) => k !== "wood")
          .map((k) => [k, 0]),
      ),
      tools: 4,
      meals: people.length*4,
      food: Math.ceil(people.length*12/5),
      hardware: 7,
      roofing: 8,
      tarp: 1,
      tank: 1,
      plumbing: 1,
      sanitation: 1,
    },
    stock: { x: 32, z: 23 - ROAD_SHIFT / 2 },
    mainRoad: newTrack(),
    projects: [],
    people,
    foundingCount:people.length,
    trip: null,
    rain: false,
    rainSeen: false,
    rainResolved: false,
    meal: false,
    log: [
      (people.length===5?"Five":people.length)+" friends, one plot of land. Let’s make somewhere we can stay together.",
    ],
    nextId: 1,
  };
}
export function prepareCamp(s){
  if(s.stage==='arrival')s.gear=campKit(s.foundingCount);
  return s;
}
export function createSandbox(landSeed = 0, ids=FOUNDERS, placeCamp=false) {
  const s = createWeekend(landSeed,ids);
  delete s.opening;
  s.mode = "sandbox";
  s.instantBuild = true;
  s.arrivalElapsed = ARRIVAL_DURATION;
  if(placeCamp)prepareCamp(s);
  else chooseCamp(s, "entrance");
  sandboxSupplies(s);
  delete s.events;
  s.log = [
    "Your land, your pace. All buildings are available; construction is free. Toggle Instant build to let residents do the work.",
  ];
  return s;
}
function sandboxSupplies(s) {
  s.money = 999999;
  s.wood = 9999;
  for (const id of Object.keys(MATERIALS))
    if (id !== "wood") s.materials[id] = 9999;
  refreshSandboxFood(s);
}
// The line belongs to whoever here cares most about the subject.
const speaker=(s,subject)=>keeperOf(s.people,subject).name;
export function say(s, text, key = null) {
  recordEvent(s, text, key);
  if (key === "water-purified") return;
  s.log.unshift(text);
  s.log = s.log.slice(0, 12);
}
export function campLocation(s) {
  return s.camp === "custom" ? s.campSite : CAMPS.find((c) => c.id === s.camp);
}
const samePad = (a, b) => !!a && !!b && ["left", "right", "top", "bottom", "height"].every((k) => a[k] === b[k]);
// The land as it is with no camp on it. While the camp can still be moved its
// own tents and levelled pad must not count against the next site.
// Hovering asks about many sites in a row, so the camp-less view keeps one
// navigation cache for as long as the land itself is unchanged.
const camplessViews = new WeakMap();
function camplessState(s) {
  const pad = canRepitchCamp(s) ? s.unpack.pad : null;
  const key = JSON.stringify([s.camp, s.campSite, pad, s.stock, s.projects.length, s.terrainPads?.length]);
  const cached = camplessViews.get(s);
  if (cached?.key === key && cached.land.projects === s.projects) return cached.land;
  const land = { ...s, camp: null, campSite: undefined, terrainPads: pad ? s.terrainPads.filter((p) => !samePad(p, pad)) : s.terrainPads };
  enableFastNavigation(land);
  camplessViews.set(s, { key, land });
  return land;
}
export function gearError(s,index,site){
  const item=s.gear?.[index];
  if(!item||item.dismantle||(item.site&&!pitched(s,item))||!site||![0,1,2,3].includes(site.rotation)||![site.x,site.z].every(Number.isInteger))return 'Choose an unpacked item and a grid square.';
  const cells=gearCells(item,site);
  const doors=s.gear.flatMap(g=>[g.site,g.destination].filter(Boolean));
  for(const p of [site,...cells]){
    if(p.x<CELL_MIN+3||p.x>CELL_MAX-3||p.z<CELL_MIN+3||p.z>CELL_MAX-5||
      coastAt(p.x,p.z,BEACH,s.landSeed)||riverBankAt(p.x,p.z,2,s.landSeed))return 'Choose dry ground inside the plot.';
    if(trackOrPlanAt(s,p.x,p.z,1)||occupied(s,p.x,p.z)||doors.some(d=>d.x===p.x&&d.z===p.z)||
      Math.hypot(p.x-s.stock.x,p.z-s.stock.z)<1.5||s.people.some(r=>Math.hypot(p.x-r.x,p.z-r.z)<1))
      return 'Keep people, doors, roads and supplies clear.';
  }
  const {x,z,w,d}=gearRect(item,site);
  if(!foundationPad(x,z,w,d,s.elevationSeed,s.terrainPads))return 'Choose a flatter spot clear of other foundations.';
  const layout={...s,gear:s.gear.map((g,i)=>i===index?{...g,destination:site}:g)};
  enableFastNavigation(layout);
  if(!route(layout,s.stock,site,true)||doors.some(p=>!route(layout,s.stock,p,true)))
    return 'Keep a path from the cars to each camp door.';
  return '';
}
export function pitchGear(s,index,site){
  if(s.arrivalAnimating||!['playing','arrival'].includes(s.stage)||gearError(s,index,site))return false;
  const item=s.gear[index],{x,z,w,d}=gearRect(item,site);
  if(item.site){
    if(gearBusy(s,index)){
      say(s,'Wait until the camp facility is empty.');return false;
    }
    s.unpack??={delivered:s.gear.map((_,i)=>i),pad:null};
    s.unpack.delivered=s.unpack.delivered.filter(i=>i!==index);
    item.dismantle=true;
    item.destination={...site};
    item.nextPad=foundationPad(x,z,w,d,s.elevationSeed,s.terrainPads);
    s.terrainPads.push(item.nextPad);
    return true;
  }
  item.site={...site};
  item.pad=foundationPad(x,z,w,d,s.elevationSeed,s.terrainPads);
  s.terrainPads.push(item.pad);
  if(!s.camp){
    s.camp='custom';
    s.campSite={...site,id:'custom',name:'Your camp',shade:false,wet:false};
    s.stage='playing';
  }
  if(item.packed){delete item.packed;item.stored=true;}
  s.unpack??={delivered:s.gear.flatMap((g,i)=>((g.site&&g!==item)||g.packed)?[i]:[]),pad:null};
  s.unpack.delivered=s.unpack.delivered.filter(k=>k!==index);
  return true;
}
export function arrangeGear(s,anchor=campLocation(s)||s.stock){
  if(!s.gear||s.arrivalAnimating)return false;
  const offsets=[];
  for(let x=-18;x<=18;x+=3)for(let z=-18;z<=18;z+=3)offsets.push({x,z});
  offsets.sort((a,b)=>a.x*a.x+a.z*a.z-b.x*b.x-b.z*b.z);
  const used=new Set();
  for(const [index,item] of s.gear.entries()){
    if(item.site||item.packed)continue;
    const placed=offsets.some(({x,z},i)=>{
      if(used.has(i))return false;
      const site={x:anchor.x+x,z:anchor.z+z,rotation:z>0?2:0};
      if(!pitchGear(s,index,site))return false;
      used.add(i);return true;
    });
    if(!placed)return false;
  }
  return true;
}
export function packGear(s,index){
  const item=s.gear?.[index];
  if(!pitched(s,item)||item.dismantle)return 'Wait until this item is set up.';
  if(gearBusy(s,index))return item.beds?'Wait until this tent is empty.':'Wait until the latrine is free.';
  if(item.beds){
    const beds=s.gear.reduce((n,g)=>n+(g!==item&&!g.dismantle&&pitched(s,g)?g.beds||0:0),0);
    // The same shelter residents fall back on at bedtime. A home that is being
    // moved or taken down has no beds to offer tonight.
    const homes=new Set(availableHomes(s).map(p=>p.id));
    const canvas=tendedProjects(s,PROJECTS).filter(p=>p.key.startsWith('canvas-tent')&&!p.removal&&!forGuests(p)&&p.work>=PROJECTS[p.key].work)
      .reduce((n,p)=>n+(PROJECTS[p.key].beds||2),0);
    if(beds+canvas<s.people.filter(r=>!homes.has(r.home)).length)return 'Assign more residents to homes before packing this tent.';
  }
  if(['water','latrine'].includes(item.id)&&!s.gear.some(g=>g!==item&&g.id===item.id&&!g.dismantle&&pitched(s,g))&&
    !nodeIndex(s.infrastructure).live.some(n=>n.id>0&&n.enabled&&(item.id==='water'?n.water[0]>=.5:['home','eco_toilet'].includes(n.kind))))
    return 'Provide a replacement for this service first.';
  if(item.id==='water'){
    const camp=s.infrastructure.nodes[0];
    const tanks=nodeIndex(s.infrastructure).live.filter(n=>n.enabled&&['water-storage','well'].includes(n.kind));
    if(!tanks.length||tanks.reduce((sum,n)=>sum+n.capacity[0]-n.water[0],0)<camp.water[0])
      return 'Provide enough free tank space for the camp drinking water first.';
    if(s.operations?.some(o=>!o.done&&o.water?.kind==='fresh'&&(o.water.from===0||o.water.to===0)))
      return 'Wait for the camp water delivery to finish.';
    for(const tank of tanks){
      const n=Math.min(camp.water[0],tank.capacity[0]-tank.water[0]);
      tank.water[0]+=n;camp.water[0]-=n;
    }
    camp.capacity[0]=0;
  }
  s.unpack??={delivered:s.gear.map((_,k)=>k),pad:null};
  s.unpack.delivered=s.unpack.delivered.filter(k=>k!==index);
  item.dismantle=true;
  return '';
}

export function campPlacementError(s, x, z, rotation = 0) {
  if (!Number.isInteger(x) || !Number.isInteger(z) || ![0, 1, 2, 3].includes(rotation))
    return "Keep the tents inside the plot.";
  const site = { x, z, rotation }, rect = campRect(site);
  if (
    rect.x < CELL_MIN + 3 ||
    rect.z < CELL_MIN + 3 ||
    rect.x + rect.w - 1 > CELL_MAX - 3 ||
    rect.z + rect.d - 1 > CELL_MAX - 5
  )
    return "Keep the tents inside the plot.";
  const land = camplessState(s);
  if (
    !foundationPad(rect.x, rect.z, rect.w, rect.d, s.elevationSeed, land.terrainPads)
  )
    return "Leave space between foundations at different heights.";
  const taken = blockedCamp(land);
  for (const cell of campSiteCells(site)) {
      if (coastAt(cell.x,cell.z,BEACH,s.landSeed))return 'Keep the tents above the beach and high tide.';
      if (riverBankAt(cell.x, cell.z, 2, s.landSeed))
        return "Keep the tents back from the river.";
      if (
        trackOrPlanAt(s,cell.x, cell.z, 1) ||
        taken.some((p) => p.x === cell.x && p.z === cell.z)
      )
        return "Leave the road, trees and supplies clear.";
    }
  if (land.projects.some((p) => !p.felled && !["road", "bridge"].includes(p.key) && (() => {
    const [w, d] = footprint(p);
    return rect.x < p.x + w && rect.x + rect.w > p.x && rect.z < p.z + d && rect.z + rect.d > p.z;
  })()))
    return "A tree or outcrop stands on this ground.";
  if (!route(land, s.stock, campApproach(site)))
    return "Choose somewhere reachable from the supplies.";
  return null;
}
const pathMetres = (from, path) => {
  let metres = 0, at = from;
  for (const p of path) { metres += Math.hypot(p.x - at.x, p.z - at.z) * 2; at = p; }
  return Math.round(metres);
};
// Plain measurements of a possible camp site; nothing here rates the site.
export function campSiteFacts(s, x, z, rotation = 0, item = null) {
  const site = { x, z, rotation }, rect = item?gearRect(item,site):campRect(site);
  const land = item?s:camplessState(s);
  const approach = item?site:campApproach(site);
  const centre = { x: rect.x + (rect.w - 1) / 2, z: rect.z + (rect.d - 1) / 2 };
  let low = Infinity, high = -Infinity;
  for (let cx = rect.x - 0.5; cx <= rect.x + rect.w - 0.5; cx++)
    for (let cz = rect.z - 0.5; cz <= rect.z + rect.d - 0.5; cz++) {
      const h = elevationAt((cx - 32) * 2, (cz - 32) * 2, s.elevationSeed, land.terrainPads);
      low = Math.min(low, h); high = Math.max(high, h);
    }
  const toCars = route(land, s.stock, approach);
  const access = toCars && nearestRiverAccess(land, approach);
  const toRiver = access && route(land, approach, access);
  const trees = s.projects.filter((p) => !p.felled && PROJECTS[p.key]?.kind === "wild-tree" &&
    Math.hypot(p.x - centre.x, p.z - centre.z) <= 6 + Math.max(rect.w, rect.d) / 2).length;
  return {
    carsMetres: toCars ? pathMetres(s.stock, toCars) : null,
    carsPath: toCars ? [{ ...s.stock }, ...toCars] : null,
    riverMetres: toRiver ? pathMetres(approach, toRiver) : null,
    riverAccess: access || null,
    fallMetres: Math.round((high - low) * 10) / 10,
    // Height of the ground once the site has been levelled for the tents.
    height: foundationPad(rect.x, rect.z, rect.w, rect.d, s.elevationSeed, land.terrainPads)?.height ??
      elevationAt((centre.x - 32) * 2, (centre.z - 32) * 2, s.elevationSeed, land.terrainPads),
    trees,
  };
}
// The camp may move until the first load has been set down and nothing else
// depends on where it stands.
export function canRepitchCamp(s) {
  return !s.gear && s.stage === "playing" && s.camp === "custom" && !!s.unpack && !s.unpack.delivered.length &&
    !s.trip && !s.projects.some((p) => !p.natural) && !s.operations?.some((o) => !o.done);
}
export function repitchCamp(s, site) {
  const rotation = site.rotation || 0;
  if (!canRepitchCamp(s) || campPlacementError(s, site.x, site.z, rotation)) return false;
  s.terrainPads = camplessState(s).terrainPads;
  s.camp = null;
  delete s.campSite;
  s.stage = "arrival";
  return chooseCamp(s, { x: site.x, z: site.z, rotation }, { unpack: true, moved: true });
}
// `unpack` leaves the tents and gear in the cars for the residents to carry
// over. Without it the camp stands complete at once, as it always has.
export function chooseCamp(s, id, { unpack = false, moved = false } = {}) {
  if (s.stage !== "arrival" || s.arrivalElapsed < ARRIVAL_DURATION)
    return false;
  const custom = typeof id === "object" && id !== null;
  if (custom && campPlacementError(s, id.x, id.z, id.rotation || 0)) return false;
  const c = custom
    ? {
        id: "custom",
        name: "Your camp",
        x: id.x,
        z: id.z,
        ...(id.rotation ? { rotation: id.rotation } : {}),
        shade: false,
        wet: false,
      }
    : CAMPS.find((c) => c.id === id);
  if (!c) return false;
  if (custom) s.campSite = c;
  s.camp = c.id;
  const rect = campRect(c);
  const campPad = foundationPad(
    rect.x,
    rect.z,
    rect.w,
    rect.d,
    s.elevationSeed,
    s.terrainPads,
  );
  if (campPad) (s.terrainPads ??= []).push(campPad);
  if (unpack) s.unpack = { delivered: [], pad: campPad ? { ...campPad } : null };
  else delete s.unpack;
  for (const r of s.people) {
    if (!unpack || !moved) delete r.unpack;
    else { r.walk = []; r.target = null; }
  }
  // Unpacking tents is an instantaneous setup step; keep the group beside them.
  for (const r of s.people) {
    if (walkSegmentClear(s, r, r)) continue;
    const spots = [];
    for (let x = 20; x <= 45; x++)
      for (let z = 20; z <= 45; z++) {
        const p = { x, z };
        if (
          walkSegmentClear(s, p, p) &&
          s.people.every((o) => o === r || Math.hypot(o.x - x, o.z - z) > 0.7)
        )
          spots.push(p);
      }
    spots.sort(
      (a, b) =>
        Math.hypot(a.x - r.x, a.z - r.z) - Math.hypot(b.x - r.x, b.z - r.z),
    );
    if (spots[0]) Object.assign(r, spots[0]);
  }
  s.stage = "playing";
  if(!moved&&s.gear&&journal(s).camp===undefined){
    journal(s).camp=s.time;
    fieldNote(s,'arrival','Camp set up for '+s.people.length+' people.');
  }
  if (moved) {
    say(s, "The camp moves. Nothing has been set down yet, so everyone simply carries it to the new site.");
    return true;
  }
  if (s.opening)
    say(
      s,
      "We have tents, meals and drinking water. There’s a spare tarp in the supplies if the weather turns.",
    );
  say(s, unpack ? "The site is marked. The tents and camping gear are still in the cars; everyone starts carrying them over." : `${c.name}: unpack first, then choose what matters most.`);
  return true;
}
export function finished(s, key) {
  return s.projects.some((p) => p.key === key && p.work >= PROJECTS[key].work);
}
export function usesPaving(s,key,x,z,[w,d]) {
  return standsOnRoad(key) && s.projects.some(p=>p.key==='road' && p.work>=PROJECTS.road.work &&
    p.x>=x && p.x<x+w && p.z>=z && p.z<z+d);
}
function needsFoundation(s, key, x, z, size) {
  return !["road", "bridge", "field", "fishing-pier"].includes(key) && !usesPaving(s,key,x,z,size);
}
export function placementError(s, key, x, z, ignore = null, rotation = 0, details = null) {
  if(ignore===null && s.projects.length>=128*128)return 'This village has reached the project limit.';
  const def = PROJECTS[key];
  if (!def || !Number.isInteger(x) || !Number.isInteger(z))
    return "Choose a grid square.";
  if (!Number.isInteger(rotation) || rotation < 0 || rotation > 3)
    return "Choose a valid orientation.";
  const previous = ignore === null ? null : projectById(s,PROJECTS,ignore);
  const candidate = { ...previous, key, x, z, rotation, ...(key==='field'?{fieldSize:details?.fieldSize||previous?.fieldSize||[2,2]}:{}) };
  const [w, d] = footprint(candidate);
  for(const pit of Object.values(s.disposal||{})){
    if(pit.x>=x&&pit.x<x+w&&pit.z>=z&&pit.z<z+d)return 'Leave the covered waste pit accessible for service.';
    if(['well','groundwater-well'].includes(key)&&Math.hypot(x-pit.x,z-pit.z)<6)return 'Leave six cells between wells and covered waste pits.';
  }
  // The most seaward row of the rotated footprint must clear the whole
  // beach. A bridge cannot bypass this restriction or span the estuary.
  if(key==='deck-banho' && !riverBankAt(x+1,z+1,15,s.landSeed))return 'Place the bathing deck beside the river.';
  const pier=key==='fishing-pier';
  if(pier){
    const reason=pierSiteError(s,x,z,rotation);
    if(reason)return reason;
  }
  const tidal=key==='hydro' && isTidalGenerator(s,candidate);
  if(tidal && s.projects.some(p=>p.id!==ignore && p.key==='hydro' && isTidalGenerator(s,p) && Math.abs(p.x-x)<8))
    return 'Leave 16 m between tidal generators for their offshore buoys.';
  if((pier||tidal) && s.projects.some(p=>p.id!==ignore && Math.abs(p.x-x)<3 &&
    (pier?isTidalGenerator(s,p):p.key==='fishing-pier')))
    return 'Keep the fishing berth and the tidal buoy at least 6 m apart.';
  for(let dx=0;!pier && dx<w;dx++){
    if(coastAt(x+dx,z+d-1,BEACH,s.landSeed))return 'Keep the beach and the ocean clear. Build on dry land above the sand.';
    if(!tidal && ['hydro','groundwater-well'].includes(def.kind) && coastAt(x+dx,z+d-1,18,s.landSeed))
      return 'Saltwater reaches the river mouth. Move farther inland for fresh water.';
  }
  // The car shelter has one possible site: the cells the parked cars already fill.
  const overParking = def.fixedSite;
  const parking = overParking && parkingSite(s);
  if (parking && (x !== parking.x || z !== parking.z || rotation !== parking.rotation))
    return "The car shelter is built over the parking clearing, where the cars stand.";
  const graded = needsFoundation(s,key,x,z,[w,d]);
  const pad = graded && foundationPad(x,z,w,d,s.elevationSeed,s.terrainPads);
  if (graded && !pad)
    return "Leave a little space between foundations at different heights.";
  for (let dx = 0; dx < w; dx++)
    for (let dz = 0; dz < d; dz++)
      if (key !== "road" && !overParking && trackOrPlanAt(s,x + dx, z + dz, 1))
        return "Keep the access road and parking clearing open.";
  for (let dx = 0; dx < w; dx++)
    for (let dz = 0; dz < d; dz++)
      if (
        !["hydro", "bridge", "water-pump"].includes(def.kind) &&
        riverBankAt(x + dx, z + dz, 1, s.landSeed)
      )
        return "Keep projects back from the riverbank.";
  if (
    x < CELL_MIN + 2 ||
    z < CELL_MIN + 2 ||
    x + w > CELL_MAX - 2 ||
    z + d > CELL_MAX - 2
  )
    return "Keep buildings inside the plot boundary.";
  if(def.kind==='water-pump' && seaIntake(x,z,s.landSeed) && riverBankAt(x,z,-1,s.landSeed))
    return 'Place the sea intake on solid ground beside the river mouth.';
  if(def.kind==='water-pump' && !seaIntake(x,z,s.landSeed) && !riverBankAt(x+.5,z+.5,3,s.landSeed) &&
    !s.projects.some(p=>PROJECTS[p.key].kind==='groundwater-well'&&p.work>=PROJECTS[p.key].work&&Math.hypot(p.x-x,p.z-z)<=6))
    return s.worldSettings?.coast==='ocean'
      ? 'Place beside the river, near a well, or 10–18 m inland for a desalination pump.'
      : 'Place the pump beside the river or within 6 cells of a completed water well.';
  if (def.kind === "hydro" && !tidal && !riverBankAt(x + w / 2, z + d / 2, 3, s.landSeed))
    return s.worldSettings?.coast==='ocean'?'Place beside the river or in the coastal intake strip for tidal power.':"Place the river generator beside the river.";
  if (key === "bridge") {
    const ends = bridgeEnds(candidate);
    if (
      !riverBankAt(x + (w - 1) / 2, z + (d - 1) / 2, 0, s.landSeed) ||
      ends.some((e) => riverBankAt(e.x, e.z, 0.7, s.landSeed))
    )
      return "Span the river with both bridge ends on dry land.";
    if (!ends.some((e) => route(s, s.stock, e)))
      return "Keep one bridge end reachable from the village.";
  }
  if (
    x <= s.stock.x &&
    x + w > s.stock.x &&
    z <= s.stock.z &&
    z + d > s.stock.z
  )
    return "Leave the supplies accessible.";
  const inTheWay = s.projects.find(
      (p) =>
        !p.felled && p.id !== ignore &&
        // Finished paths are ground. Keep active worksites and duplicate
        // paving blocked, and still check every object on top of the road.
        !(p.key === "road" && key !== "road" && !p.removal && p.work >= PROJECTS.road.work) &&
        x < p.x + footprint(p)[0] &&
        x + w > p.x &&
        z < p.z + footprint(p)[1] &&
        z + d > p.z,
    );
  if (inTheWay)
    return PROJECTS[inTheWay.key].kind === "wild-tree"
      ? "A tree occupies that space. Cut it first or choose clear ground."
      : PROJECTS[inTheWay.key].natural
        ? `A natural feature occupies that space: ${PROJECTS[inTheWay.key].name.toLowerCase()}.`
        : "Another project occupies that space.";
  for (const p of s.projects) {
    const t = p.removal?.target;
    if (!t || p.id === ignore) continue;
    const [rw,rd] = footprint({...p,rotation:t.rotation});
    if (x<t.x+rw && x+w>t.x && z<t.z+rd && z+d>t.z)
      return "That space is reserved for a building relocation.";
    // A permanent pad can pin the edge of a reserved destination to a
    // conflicting height even when the buildings do not overlap.
    if (pad && needsFoundation(s,p.key,t.x,t.z,[rw,rd]) &&
        !foundationPad(t.x,t.z,rw,rd,s.elevationSeed,[...(s.terrainPads || []),pad]) &&
        foundationPad(t.x,t.z,rw,rd,s.elevationSeed,s.terrainPads))
      return "Leave room to level the foundation for a building relocation.";
  }
  if (
    !overParking &&
    blockedCamp(s).some(
      (c) => c.x >= x && c.x < x + w && c.z >= z && c.z < z + d,
    )
  )
    return "Leave the tents, trees and arrival area clear.";
  // Roads neither block walking nor grade terrain, so they cannot close an
  // existing entrance. Keep the site checks above, without rerouting the village
  // for every tile in a road stroke (or every hover preview).
  if (key === "road") return "";
  const proposed = {
    ...s,
    projects: [
      ...s.projects.filter((p) => p.id !== ignore),
      { ...candidate, id: ignore || -1 },
    ],
  };
  enableFastNavigation(proposed);
  if(s.gear?.some(g=>[g.site,g.destination].some(p=>p&&!route(proposed,s.stock,p,true))))return 'Keep a path to each camp item.';
  if(campLocation(s)&&[0,1].some(i=>route(s,s.stock,tentDoor(s,i))&&!route(proposed,s.stock,tentDoor(proposed,i))))return "Keep the camp tent entrances reachable from the supplies.";
  // Old saves may already contain inaccessible sites. Only reject a new
  // obstruction; require the new/moved project itself to be accessible.
  const alreadyBlocked = (p, spots, completed = false) => {
    if (p.id === (ignore || -1)) return false;
    const old = projectById(s,PROJECTS,p.id);
    if (!old) return false;
    const baseline = completed ? {...s,projects:s.projects.map(item=>item===old?{...old,work:PROJECTS[old.key].work}:item)} : s;
    enableFastNavigation(baseline);
    return !spots.some(spot=>route(baseline,s.stock,spot,true));
  };
  for (const p of proposed.projects.filter(p=>!p.natural&&!p.felled&&!['road','bridge'].includes(p.key))) {
    const [pw,pd]=footprint(p),edges=[];
    for(let dz=0;dz<pd;dz++)edges.push({x:p.x-1,z:p.z+dz},{x:p.x+pw,z:p.z+dz});
    for(let dx=0;dx<pw;dx++)edges.push({x:p.x+dx,z:p.z-1},{x:p.x+dx,z:p.z+pd});
    if(!edges.some(spot=>!occupied(proposed,spot.x,spot.z)&&route(proposed,s.stock,spot,true)) && !alreadyBlocked(p,edges))
      return `${PROJECTS[p.key].name} at (${p.x}, ${p.z}) would have no reachable side. Leave a one-cell walking gap.`;
  }
  for (const p of proposed.projects) {
    if(!p.natural&&!p.felled&&!['road','bridge'].includes(p.key)) {
      const complete={...p,work:PROJECTS[p.key].work};
      const spots=accessGeometry(complete,PROJECTS[p.key],footprint(p)).work;
      const accessible=p.work>=PROJECTS[p.key].work?proposed:{...proposed,projects:proposed.projects.map(item=>item===p?complete:item)};
      enableFastNavigation(accessible);
      if(!spots.some(spot=>route(accessible,s.stock,spot,true)) && !alreadyBlocked(p,spots,true)){
        const doorway=accessGeometry(complete,PROJECTS[p.key],footprint(p)).entrances[0];
        if(details)details.entrance=doorway||spots[0];
        return `${PROJECTS[p.key].name} ${doorway?'entrance':'work access'} is blocked. Leave its front clear or rotate it.`;
      }
    }
    if (
      (["home", "workshop", "kitchen", "wash-station", "eco_toilet"].includes(
        PROJECTS[p.key].kind,
      ) || p.key.startsWith("canvas-tent")) &&
      !route(proposed, s.stock, buildingFront(p),true) && !alreadyBlocked(p,[buildingFront(p)])
    ) {
      if (details) details.entrance = buildingFront(p);
      return `${PROJECTS[p.key].name} entrance at (${buildingFront(p).x}, ${buildingFront(p).z}) is blocked. Rotate it or leave a walking gap.`;
    }
  }
  const completedSite = {...proposed, projects:proposed.projects.map(p =>
    p.id === (ignore || -1) ? {...p, work:def.work} : p)};
  enableFastNavigation(completedSite);
  const waterSources = Object.values(s.infrastructure?.nodes || {}).filter(n =>
    n.enabled && n.water[0] >= .5 && !['coop','goat_pasture','wetland'].includes(n.kind));
  function canEat(layout, resident) {
    for (let ring=1; ring<=3; ring++) for (let j=0; j<12; j++) {
      const angle = j * Math.PI / 6;
      const spot = {x:Math.round(layout.stock.x + Math.cos(angle)*ring), z:Math.round(layout.stock.z + Math.sin(angle)*ring)};
      if (route(layout,resident,spot,true)) return true;
    }
    return false;
  }
  function canDrink(layout, resident) {
    return waterSources.some(node => {
      const spot = utilitySpot(layout,node,resident);
      return spot && route(layout,resident,spot,true);
    });
  }
  for (const resident of s.people) {
    if (atTownJob(resident) || resident.action === 'town') continue;
    for (const [available, destination] of [[canEat,'food stores'],[canDrink,'drinking water']]) {
      if ((!available(proposed,resident) || !available(completedSite,resident)) && available(s,resident))
        return `Leave a walking route for ${resident.name} to reach ${destination}.`;
    }
  }
  return "";
}
function gradeFoundation(s, key, x, z, rotation = 0) {
  const [w, d] = footprint({ key, rotation });
  if (!needsFoundation(s,key,x,z,[w,d])) return;
  const pad = foundationPad(x, z, w, d, s.elevationSeed, s.terrainPads);
  s.terrainPads ??= [];
  if (
    pad &&
    !s.terrainPads.some((p) => Object.keys(pad).every((k) => p[k] === pad[k]))
  )
    s.terrainPads.push(pad);
}
// What levelling this site would move and cost; nothing for sites that need no foundation.
export function siteGrading(s, key, x, z, rotation = 0) {
  const [w, d] = footprint({ key, rotation });
  return gradingQuote(s, needsLevelling(key,PROJECTS[key]) && needsFoundation(s,key,x,z,[w,d]) ? foundationPad(x, z, w, d, s.elevationSeed, s.terrainPads) : null);
}
export function plan(s, key, x, z, rotation = 0) {
  return planSite(s,key,x,z,rotation,false);
}
function planSite(s,key,x,z,rotation,inRoadStroke) {
  if(key==='field')return planField(s,x,z,[2,2],rotation);
  if(PROJECTS[key]?.natural)return 'Natural resources are found on the land, not built.';
  if (s.stage !== "playing") return "Choose your campsite first.";
  const def = PROJECTS[key];
  if (!def) return "Unknown project.";
  if (
    s.mode !== "sandbox" &&
    s.projects.some((p) => p.key === key) &&
    !def.repeatable
  )
    return "Already planned. Select it to change priority or move it.";
  const error = placementError(s, key, x, z, null, rotation);
  if (error) return error;
  const bill = planMaterials(s, key);
  const purchase = blueprintQuote(s, key);
  if (purchase.error) return purchase.error;
  let grading=siteGrading(s,key,x,z,rotation);
  if(grading.cost>Math.max(0,purchase.remaining))grading=byHand(grading);
  if((s.commons||s.foundingPending)&&!inRoadStroke){
    const fullPrice=purchase.total+(grading.cost||0);
    const large=fullPrice>=(s.commons?.rules.limit??500);
    if(large||!['gathering','table-canopy','camp-kitchen','tarp-stores','rain-barrel'].includes(key)||s.projects.some(p=>p.key===key)){
      const pending=gate(s,'build',[key,x,z,rotation],large?['land','spending']:['land'],'Build '+def.name+' at '+x+', '+z+' · '+brl(fullPrice),fullPrice);
      if(pending)return pending;
    }
  }
  if(!reserveSupplier(s,purchase.items,MATERIALS))return supplierError(s,purchase.items,MATERIALS);
  for (const r of s.people)
    if (
      [
        "relax",
        "idle",
        "look",
        "stretch",
        "chat",
        "stroll",
        "breathe",
      ].includes(r.action)
    ) {
      r.walk = [];
      r.target = null;
    }
  const loadOrigins=[];
  for (const [id, n] of Object.entries(
    s.mode === "sandbox" ? {} : bill,
  )) {
    const reserved = n - (purchase.items[id] || 0) - (purchase.make?.[id] || 0);
    const stops={};
    changeMaterial(s,id,-reserved,undefined,'construction reservation',{stops,near:{x,z}});
    // Match each batch to the shelf holding the first piece in that load.
    let offset=0;
    for(const [site,amount] of Object.entries(stops)){
      for(let j=0;j<amount;j++)if(offset++%MATERIALS[id].batch===0)loadOrigins.push(Number(site));
    }
    for(let j=offset;j<n;j++)if(j%MATERIALS[id].batch===0)loadOrigins.push(0);
  }
  const name=projectName({key,x,z},PROJECTS,s);
  transact(s,-purchase.cost,"construction",`Materials for ${name}${purchase.cost && !inRoadStroke ? ' · '+quoteText(purchase) : ''}`);
  payGrading(s,grading,name);
  gradeFoundation(s, key, x, z, rotation);
  const instant = key !== "road" && s.mode === "sandbox" && s.instantBuild !== false;
  s.projects.push({
    ...((grading.cost || grading.hours) && {grading:{cost:grading.cost,pad:grading.pad}}),
    ...(grading.hours && {digging:digLabour(grading)}),
    id: s.nextId++,
    number: numberProject(s, {key}, PROJECTS).number,
    key,
    x,
    z,
    rotation,
    ...(key === "bridge" ? {siteVersion: 1} : {}),
    ...(loadOrigins.some(Boolean)?{loadOrigins}:{}),
    billOfMaterials:{...bill},
    work: instant ? def.work : 0,
    delivered: s.mode === "sandbox" ? requiredLoads({billOfMaterials:bill}) : 0,
    ...(s.industry?.key===key?{localDesign:true}:{}),
    ...(Object.keys(purchase.make||{}).length?{localSupply:{...purchase.make}}:{}),
    ...(Object.keys(purchase.items).length ? {pendingMaterials: purchase.items,supplierDay:Math.floor((540+s.time*.45)/1440)} : {}),
  });
  if(bill.goats&&!purchase.items.goats&&s.mode!=='sandbox')rehouseGoats(s,s.projects.at(-1));
  for (const r of s.people) {
    r.walk = [];
    r.target = null;
  }
  if(s.industry?.key===key){
    s.industry.active=false;
    if(s.industry.mutirao&&!instant){
      const site=s.projects.at(-1).id;
      let error;
      for(const day of eventDays(s,'mutirao',12)){
        error=planEvent(s,'mutirao',{site,day,guests:2},PROJECTS);
        if(!error)break;
      }
      say(s,error||'Mutirão booked with two neighbours. Check Neighbours for the date and who is coming.');
    }
    s.industry.key=null;
  }
  if (inRoadStroke) return "";
  dispatchPlannedMaterials(s);
  say(
    s,
    s.mode === "sandbox"
      ? `${name} ${instant ? "built" : "queued for resident construction"}. No materials spent.`
      : purchase.cost ? `${name} planned · ${quoteText(purchase,grading.cost)}`
      : purchase.make&&Object.keys(purchase.make).length ? `${name} planned. Residents will make its materials here before building.`
      : `${name} planned. ${grading.cost?`Levelling the site cost ${brl(grading.cost)}. `:''}Materials reserved; friends will bring them over.`,
  );
  return "";
}
function dispatchPlannedMaterials(s,sites) {
  dispatchBlueprintPickup(s,sites);
  for(const trip of activeTrips(s))if(trip.phase==='boarding')loadExports(s,trip);
  if(!s.trade || (s.trip && s.secondTrip) || s.time<s.trade.dispatchAt)return;
  const order=s.trade.orders.find(o=>o.status==='queued'&&!o.holdForPickup);
  if(order && marketOpen(s) && dispatchReady(s,true))supplyRun(s,order.material,null,true);
}
export function planRoadLine(s, from, to) {
  const cells = roadLine(from, to);
  return planRoadStroke(s, cells, true);
}
function validPathStroke(cells) {
  return Array.isArray(cells) && cells.length>0 && cells.length<=128 &&
    cells.every((c,i)=>Number.isInteger(c?.x) && Number.isInteger(c?.z) &&
      (!i || Math.abs(c.x-cells[i-1].x)+Math.abs(c.z-cells[i-1].z)===1));
}
export function planRoadStroke(s, cells, extend = false) {
  if (!validPathStroke(cells)) return "Paint a connected path of up to 128 cells.";
  const anchor = extend && s.projects.find(p=>p.key==='road' && p.x===cells[0].x && p.z===cells[0].z);
  const previous = anchor && pathRoutes(s.projects, PROJECTS.road.work).get(pathId(anchor));
  const stroke = previous?.head && previous.tail===anchor ? pathId(anchor) : s.nextId;
  const draft = structuredClone(s);
  let added = 0;
  for (const c of cells) {
    if (
      draft.projects.some((p) => p.key === "road" && p.x === c.x && p.z === c.z)
    )
      continue;
    // A single stroke is one order. Dispatch once, after all tiles pass validation.
    const error = planSite(draft, "road", c.x, c.z, 0, true);
    if (error) return `Road not placed: ${error}`;
    draft.projects.at(-1).pathId = stroke;
    added++;
  }
  if (!added) return "These road tiles are already planned.";
  const quote = blueprintQuote(s,"road",added);
  const pending=gate(s,'roads',[cells,!!extend],['land','spending'],added*2+' m of path · '+brl(quote.total),quote.total);
  if(pending)return pending;
  dispatchPlannedMaterials(draft);
  // Applying a stroke must retain the live proposal identity through settlement.
  if(s.commons)draft.commons=s.commons;
  Object.assign(s, draft);
  say(
    s,
    `${added*2} m of path planned. ${quote.cost ? quoteText(quote) : 'Drag a new route or Shift-click to extend.'}`,
  );
  return "";
}
// Orders already in the queue count when a new one is placed, so two removals
// cannot each rely on the other building staying.
const leaving=q=>!!q.removal&&q.removal.mode!=='move';
function bridgeAccessError(s,p,queued=false){
  if(p.key!=='bridge'||p.work<PROJECTS.bridge.work)return '';
  const after={...s,projects:s.projects.filter(q=>q!==p&&!(queued&&q.key==='bridge'&&leaving(q)))};
  enableFastNavigation(after);
  const lost=point=>point&&!route(after,s.stock,point,true)&&route(s,s.stock,point,true);
  for(const home of availableHomes(s))if(lost(buildingFront(home)))
    return 'Build another crossing first. This bridge is the only route to a home.';
  for(const r of s.people)if(!r.canoe&&!atTownJob(r)&&r.action!=='town'&&lost(r))
    return 'Wait for '+r.name+' to return or build another crossing first.';
  return '';
}
export function removalPreview(s,p,mode){
  const reason=removalError(s,p.id,mode,PROJECTS)||bridgeAccessError(s,p,true);
  if(reason)return reason;
  const yields=(q,how)=>Object.values(removalYield(q,PROJECTS,PROCESSES,how).recovered).reduce((a,b)=>a+b,0);
  const room=gone=>storageCapacity({...s,projects:s.projects.filter(q=>!gone.includes(q))});
  const own=yields(p,mode);
  // A removal that neither returns goods nor takes shelves away needs no space.
  if(!own&&room([p])>=storageCapacity(s))return '';
  const queue=s.projects.filter(q=>q!==p&&leaving(q));
  const short=storedMaterials(s)+queue.reduce((n,q)=>n+yields(q,q.removal.mode),own)-room([p,...queue]);
  return short>0?'Free '+Math.ceil(short).toLocaleString('en-US')+' more storage spaces before removal.':'';
}
export function removeProject(s,id,mode){
  const p=s.projects.find(p=>p.id===id);
  return (p&&removalPreview(s,p,mode))||(p&&gate(s,'remove',[id,mode],['land'],'Remove '+p.key))||requestRemoval(s,id,mode,PROJECTS);
}
export function moveProject(s, id, x, z, rotation = undefined) {
  if(s.people.some(r=>r.canoe?.site===id))return 'Wait until the canoe has returned.';
  if(projectById(s,PROJECTS,id)?.key==='road')return 'Lift the surface and paint a new path.';
  if(projectById(s,PROJECTS,id)?.natural)return 'Natural resources cannot be moved.';
  const p = projectById(s,PROJECTS,id);
  if (!p || p.removal || s.stage !== "playing") return "Cannot move that now.";
  const booking=eventSiteError(s,id);
  if(booking)return booking;
  if(p.strays)return 'Wait until the goats are home.';
  if(p.cultivation)return 'Cultivated soil stays on its land. Designate a new field instead.';
  if(PROJECTS[p.key].fixedSite)return 'The car shelter stands where the cars park and cannot be moved.';
  if (
    s.people.some(
      (r) => r.restSite === id && r.tentPhase,
    )
  )
    return "Wait until residents have finished resting here.";
  if (
    s.infrastructure?.links.some(
      (l) => !l.automatic && (l.from === id || l.to === id),
    )
  )
    return "Disconnect utility lines before relocating this building.";
  rotation ??= p.rotation || 0;
  const error = placementError(s, p.key, x, z, id, rotation);
  if (error) return error;
  if(s.operations?.some(o=>!o.done&&o.site===id))return "Finish the active batch or water job before moving.";
  if(s.people.some(r=>r.job===id&&r.cargo))return "Wait for the current material delivery to finish.";
  const grading=siteGrading(s,p.key,x,z,rotation);
  const pending=gate(s,'move',[id,x,z,rotation],grading.cost?['land','spending']:['land'],
    'Move '+PROJECTS[p.key].name+' to '+x+', '+z+' · '+brl(grading.cost||0),grading.cost||0);
  if(pending)return pending;
  payGrading(s,grading,PROJECTS[p.key].name);
  p.removal={mode:'move',target:{x,z,rotation},work:0,required:removalLabor(PROJECTS[p.key],'move',p)+digLabour(grading),...(grading.hours&&{digging:digLabour(grading)}),status:'Waiting for residents to relocate the structure'};
  for(const r of s.people)if(r.job===id){r.job=null;r.workSpot=null;r.target=null;r.walk=[];}
  say(s,`${PROJECTS[p.key].name} relocation queued. Residents will do the work; the destination is reserved.`);
  return "";
}
export function cancelProjectError(s, id) {
  return cancellationError(s,[projectById(s,PROJECTS,id)]);
}

function cancellationBlocker(s,p) {
  if (!p || PROJECTS[p.key].natural || s.stage !== 'playing') return 'This project cannot be cancelled.';
  if (p.work > 0) return 'Construction has already started.';
  const id=p.id;
  const booking=eventSiteError(s,id);
  if(booking)return booking;
  const contains = trip => trip.shipments?.some(part => part.project === id) || (trip.projects || [trip.project]).includes(id);
  if (activeTrips(s).some(trip => contains(trip) && trip.phase !== 'boarding') || (s.delivery && contains(s.delivery))) return 'Materials are on their way. Cancel after delivery.';
  return '';
}

// Pending purchases return cash. All other reserved units need shelf space
// together before any part of a path edit can be committed.
function cancellationError(s,projects) {
  for(const p of projects){
    const error=cancellationBlocker(s,p);
    if(error)return error;
  }
  if(s.mode==='sandbox' || !projects.length)return '';
  let returned=0;
  for(const p of projects)for(const [key,n] of Object.entries(projectMaterials(p,PROJECTS)))
    returned+=n-(p.pendingMaterials?.[key]||0)-(p.localSupply?.[key]||0);
  const short=storedMaterials(s)+returned-storageCapacity(s);
  return short>0?'Free '+Math.ceil(short).toLocaleString('en-US')+' storage spaces for returned materials or finish construction.':'';
}

// Preview and commit share the same targets. Open ground between paths
// is harmless, and paving hidden beneath foundations stays in place.
export function pathErasePreview(s, cells) {
  const tiles = new Map();
  for (const p of s.projects) if (p.key==='road') tiles.set(p.x+','+p.z,p);
  const covered = coveredRoadCells(s.projects,footprint);
  const targets=[];
  let cancel=0, lift=0, issue='';
  for (const c of cells) {
    const key=c.x+','+c.z;
    const tile=tiles.get(key);
    if (!tile || covered.has(key) || tile.removal) continue;
    tiles.delete(key);
    targets.push(tile);
    if (tile.work>0) {
      lift++;
      issue ||= removalError(s,tile.id,'salvage',PROJECTS);
    } else {
      cancel++;
    }
  }
  if(cancel)issue ||= cancellationError(s,targets.filter(p=>!p.work));
  const label=[cancel && cancel*2+' m to cancel',lift && lift*2+' m to lift'].filter(Boolean).join(' · ');
  return {targets,label,issue,cancel,lift};
}

export function erasePathStroke(s,cells) {
  if (!validPathStroke(cells)) return 'Erase a connected route of up to 128 cells.';
  const {targets,cancel,lift,issue}=pathErasePreview(s,cells);
  if (issue) return issue;
  if (!targets.length) return 'Drag over a visible village path.';
  // Preflight the entire stroke before releasing any reserved supplies.
  for (const tile of targets) {
    if (tile.work>0) requestRemoval(s,tile.id,'salvage',PROJECTS);
    else cancelProject(s,tile.id,true);
  }
  say(s,[cancel && cancel*2+' m cancelled',lift && lift*2+' m marked for lifting'].filter(Boolean).join(' · '));
  return '';
}

export function cancelPath(s, tile) {
  const unused = s.projects.filter(p=>p.key==='road' && pathId(p)===pathId(tile) && !p.work && !p.removal);
  const error=cancellationError(s,unused);
  if(error)return error;
  for (const p of unused) cancelProject(s,p.id,true);
  say(s, `${unused.length*2} m of path cancelled. Reserved supplies returned.`);
  return '';
}
export function cancelProject(s, id, silent=false) {
  const error = cancelProjectError(s, id);
  if (error) return error;
  const p = projectById(s,PROJECTS,id);
  if (s.mode !== 'sandbox') {
    let refund = 0;
    for (const [material, count] of Object.entries(projectMaterials(p,PROJECTS))) {
      const pending = p.pendingMaterials?.[material] || 0;
      const unmade = p.localSupply?.[material] || 0;
      if(material==='goats'&&count-pending>=2)shelterGoats(s,p);
      changeMaterial(s, material, count - pending - unmade);
      if(pending && p.supplierDay===s.suppliers?.[material]?.day && p.supplierDay!==undefined)s.suppliers[material].units=Math.max(0,s.suppliers[material].units-pending);
      if (pending) refund += pending * MATERIALS[material].price / MATERIALS[material].quantity;
    }
    refundGrading(s,p,PROJECTS[p.key].name);
    refund = Math.ceil(refund * 100) / 100;
    if (refund) transact(s, refund, 'construction', `Cancelled materials for ${PROJECTS[p.key].name}`);
  }
  for (const key of ['trip', 'secondTrip']) {
    const trip = s[key];
    if (!trip || !(trip.shipments?.some(part => part.project === id) || (trip.projects || [trip.project]).includes(id))) continue;
    if (trip.shipments) trip.shipments = trip.shipments.filter(part => part.project !== id);
    const orders = trip.shipments ? trip.shipments.map(part => part.project) : (trip.projects || [trip.project]).filter(order => order !== id);
    if (orders.length) { trip.projects = orders; trip.project = orders[0]; }
    else if (trip.exports?.length) {
      delete trip.project; delete trip.projects; delete trip.shipments;
      trip.saleOnly = true;
    } else {
      const driver = s.people.find(r => r.id === trip.person);
      if(trip.boardingFare>0)transact(s,trip.boardingFare,'freight','Unused pickup fuel refunded');
      if (driver) { driver.action = 'idle'; driver.target = null; driver.walk = []; }
      s[key] = null;
    }
  }
  normalizeTrips(s);
  s.projects = s.projects.filter(project => project.id !== id);
  for (const r of s.people) {
    if(r.removalJob===id){delete r.removalJob;r.action="idle";}
    r.walk = []; r.target = null;
    if (r.job === id) {
      r.job = null; r.workSpot = null; r.supplyGoal = null;
      r.cargo = false; r.haulLoads = 0; r.haulStage = null;
      if (!r.needTask && !r.tentPhase) r.action = 'idle';
    }
  }
  invalidateNavigation(s);
  if(!silent) say(s, `${projectLabel(p,PROJECTS)} plan cancelled. Reserved supplies returned${p.pendingMaterials ? ' and pending purchases refunded' : ''}.`);
  return '';
}

// Stop waiting for the workshops and send for whatever is still missing.
// What the town could supply today towards parts still being made here.
export function localRemainderQuote(s,p) {
  const wanted=Object.entries(p?.localSupply||{}),items={};
  if(!wanted.length)return {error:'Nothing left to buy.'};
  let cost=0,sold=false;
  for(const [id,n] of wanted){
    const item=MATERIALS[id];
    if(!item.quantity||!Number.isFinite(item.price))continue;
    sold=true;
    const take=Math.min(n,supplierAvailable(s,id,MATERIALS));
    if(!take)continue;
    items[id]=take;
    cost+=take*item.price/item.quantity;
  }
  if(!sold)return {error:'The town does not sell these. Residents have to make them here.'};
  if(!Object.keys(items).length)return {error:'The town is sold out for today. Stock renews tomorrow.'};
  cost=Math.ceil(cost*100)/100;
  const complete=wanted.every(([id,n])=>items[id]===n);
  const total=Math.round((cost+collectionBudget(s,items).cost+(s.expansionReserve??0))*100)/100;
  return {items,cost,complete,error:total>s.money?`This needs ${brl(total)} including transport and the reserve.`:''};
}
export function buyLocalRemainder(s,id) {
  const p=projectById(s,PROJECTS,id),quote=localRemainderQuote(s,p);
  if(quote.error)return quote.error;
  const pending=gate(s,'remainder',[id],['spending'],'Order remaining materials for '+projectLabel(p,PROJECTS)+' · '+brl(quote.cost),quote.cost);
  if(pending)return pending;
  if(!reserveSupplier(s,quote.items,MATERIALS))return supplierError(s,quote.items,MATERIALS);
  transact(s,-quote.cost,'construction','Remaining materials for '+projectLabel(p,PROJECTS));
  p.pendingMaterials??={};
  for(const [item,n] of Object.entries(quote.items)){
    p.pendingMaterials[item]=(p.pendingMaterials[item]||0)+n;
    p.localSupply[item]-=n;
    if(!p.localSupply[item])delete p.localSupply[item];
  }
  if(!Object.keys(p.localSupply).length)delete p.localSupply;
  p.supplierDay=Math.floor((540+s.time*.45)/1440);
  dispatchPlannedMaterials(s);
  return '';
}
export const localProgressText=p=>localProgress(p,materialText);
// A painted path is one job: its place in the queue belongs to the section being laid now.
function queueTarget(s, id) {
  const p = s.projects.find(p=>p.id===id);
  if(p?.key!=='road')return p;
  return pathRoutes(s.projects,PROJECTS.road.work).get(pathId(p))?.head;
}
const storesNow=s=>({free:storageCapacity(s)-storedMaterials(s),capacity:storageCapacity(s),waiting:activeTrips(s).some(t=>t.spaceNeeded>0)});
export const buildQueue=s=>explainOrder(s,PROJECTS,storesNow(s),p=>projectLabel(p,PROJECTS,s));
// Let builders choose again. Anyone carrying a load delivers it first.
function reassignBuilders(s) {
  for (const r of s.people) if (r.job && !r.cargo && !r.needTask) {
    r.job = null; r.workSpot = null; r.supplyGoal = null; r.walk = []; r.target = null;
  }
}
export function prioritize(s, id) {
  const p = queueTarget(s, id);
  if (!p) return;
  const was = buildOrder(s,PROJECTS)[0]?.p;
  putFirst(s, p.id);
  reassignBuilders(s);
  const name = p.key==='road' ? 'Village path' : projectLabel(p,PROJECTS,s);
  say(s, name + ' is now first in the build queue.' +
    (was && was!==p ? ' ' + (was.key==='road' ? 'Village path' : projectLabel(was,PROJECTS,s)) + ' comes after it.' : '') +
    (startable(p) ? ' Current carrying trips finish first.' : ' Its materials are not here yet, so builders carry on with the next job until they are.'));
}
// Move a building up (-1) or down (1) the list the player sees.
export function moveInQueue(s, id, by) {
  if (!shiftQueued(s,PROJECTS,id,by)) return false;
  shiftBuilders(s);
  say(s, 'Build queue updated. Residents follow your order.');
  return true;
}
// Hand one building, or the whole queue, back to the residents.
export function releaseFromQueue(s, id) {
  unqueue(s, id);
  shiftBuilders(s);
  say(s, 'Residents decide ' + (id===undefined ? 'the build order' : 'where this building comes') + ' again.');
}
// When something urgent or placed by the player can start, builders on lesser jobs go over to it.
function shiftBuilders(s) {
  const order=buildOrder(s,PROJECTS);
  if(order.length<2)return;
  const at=new Map(order.map((row,i)=>[row.p.id,i]));
  for(const [i,row] of order.entries()){
    if(!startable(row.p) || !(row.place>=0 || row.band>=2))continue;
    const free=s.people.filter(r=>r.job!=null && !r.cargo && !r.needTask && !r.tentPhase && r.energy>=25 && at.get(r.job)>i)
      .filter(r=>{const own=order[at.get(r.job)];return row.place>=0 ? true : own.place<0 && rankOf(row)-(rankOf(own)??9)>=1;})
      .sort((a,b)=>at.get(b.job)-at.get(a.job));
    const moved=[];
    for(const r of free){
      if(!roomOnCrew(s,r,row.p))break;
      const spot=workSpot(s,r,row.p);
      if(!spot)continue;
      r.job=row.p.id;r.workSpot=spot;r.supplyGoal=null;r.walk=[];r.target=null;
      moved.push(r.name);
    }
    if(moved.length)say(s,moved.join(' and ')+(moved.length>1?' move':' moves')+' to '+projectLabel(row.p,PROJECTS,s)+'. '+buildQueue(s).find(q=>q.p===row.p).reason);
  }
}
export function inboundStock(s){
  const baskets=s.people.reduce((n,r)=>n+(r.outsideWork?.exports?returnedFoodQuantity(s,r.outsideWork):0),0);
  return activeTrips(s).reduce((n,t)=>n+purchaseQuantity(t,MATERIALS)+returnedFoodQuantity(s,t),baskets+purchaseQuantity(s.delivery,MATERIALS));
}
// Work stops with "Storage full" once arrivals need the space, so planners
// must count the same goods before they start a batch.
export function committedStorage(s){return storedMaterials(s)+inboundStock(s);}
function orderPrice(s,id){
 const item=MATERIALS[id];
 return item.price+(s.deliveryOnly?deliveryFare(s,[{items:{[id]:item.quantity}}]):pickupFare(s,id,MATERIALS));
}
// One order at or above the village's limit goes to the group, and so do
// groceries beyond a day's need in a village that works toward buying no food.
// `asked` marks an order the player placed. Anything else comes from a planner,
// which stays quiet for a while after a refusal.
function authorizedSupplies(s,material,price,order,asked=false){
 if(!s.commons)return order();
 const grocery=purchaseCategory(material)==='household';
 // Nobody waits for a meeting to eat.
 if(grocery&&foodReserve(s)<platesADay(s))return order();
 if(!asked&&declined(s,material)&&weighty(s,'purchase',[material],Math.round(price*100)))return false;
 const label=(grocery?'Stock up on ':'Buy ')+MATERIALS[material].name+' · '+brl(price);
 if(gate(s,'purchase',[material],['spending'],label,price,asked?'Player':'Automatic'))return false;
 return order();
}
export function supplyRun(s,material="wood",project=null,saleOnly=false,asked=false){
 const order=()=>orderSupplies(s,material,project,saleOnly,MATERIALS[material]);
 if(!s.commons||project||saleOnly||!MATERIALS[material]?.quantity)return order();
 return authorizedSupplies(s,material,orderPrice(s,material),order,asked);
}
function addReturnPickup(s,trip,material,item){
 if(!trip?.saleOnly||!item?.quantity||!fitsCargo({[material]:item.quantity})||
    storedMaterials(s)+inboundStock(s)+item.quantity>storageCapacity(s)||
    spendableMoney(s)<item.price||!reserveSupplier(s,{[material]:item.quantity},MATERIALS))return false;
 transact(s,-item.price,purchaseCategory(material),`Bought ${item.quantity} ${item.name} on the existing town trip`);
 trip.material=material;trip.saleOnly=false;
 if(item.quantity!==MATERIALS[material].quantity)trip.quantity=item.quantity;
 if(FOOD_DAYS[material])trip.foodLots=freshLots(s,material,item.quantity,null,{bought:1});
 say(s,trip.tradeSettled
   ? `Market earnings helped buy ${materialText(material,item.quantity)} for ${brl(item.price)} on the way home.`
   : `Added ${item.name} to the existing town trip. No extra fuel charge.`);
 return true;
}
// One drive, several errands: whoever is already on the way brings this back too.
function addToTrip(s,material){
 const item=MATERIALS[material],trip=openTrip(s,material,MATERIALS);
 if(!trip||storedMaterials(s)+inboundStock(s)+item.quantity>storageCapacity(s)||
    spendableMoney(s)<item.price||!reserveSupplier(s,{[material]:item.quantity},MATERIALS))return false;
 transact(s,-item.price,purchaseCategory(material),`Bought ${item.quantity} ${item.name} on the existing town trip`);
 (trip.also??=[]).push({id:material,n:item.quantity});
 const driver=s.people.find(r=>r.id===trip.person);
 say(s,`${driver?.name||'The driver'} will also bring back ${materialText(material,item.quantity)} for ${brl(item.price)}. No second trip needed.`);
 return true;
}
function orderSupplies(s,material,project,saleOnly,item){
 if(!marketOpen(s))return false;
 if(s.deliveryOnly&&!saleOnly)return orderDelivery(s,material,project,MATERIALS,storedMaterials(s)+inboundStock(s),storageCapacity(s),item);
 // A car already taking sales to town can bring supplies home for the same fare.
 if(!project&&!saleOnly&&(addReturnPickup(s,returnPickup(s),material,item)||item===MATERIALS[material]&&addToTrip(s,material)))return true;
 if(s.trip&&s.secondTrip)return false;
 if(!s.trip)return startSupplyRun(s,material,project,saleOnly,item);
 const first=s.trip;s.trip=null;s.secondTrip=first;let second=null,result=false;
 try{result=startSupplyRun(s,material,project,saleOnly,item);second=s.trip;}
 finally{s.trip=first;s.secondTrip=second;}
 return result;
}
function pickupCrew(s,material,busy){
  const vehicles=[s.nextTripVehicle||0,1-(s.nextTripVehicle||0)].filter(i=>busy?.vehicle!==i&&(s.upkeep?.vehicles[i]?.condition??100)>10);
  // The driver walks to the car and unloads before they can eat again.
  // Leave the normal meal threshold (30) plus a five-point walking margin.
  // If no serving is in reach, keep emergency grocery pickups available.
  const available = s.people
    .filter((r) => townWorker(s,r) && !careDuty(s,r) && !onFoot(r) && !r.canoe && r.energy > 35 && r.action!=='town' && !r.outsideWork && !dayShiftDue(s,r) && !carryingLoad(r) && !r.sleepUntil && !r.tentPhase && !r.needTask &&
      Object.entries(ensureNeeds(r)).every(([key,value])=>["food","meals"].includes(material)?(!['bladder','bowels','hygiene'].includes(key)||value>10):value>25));
  const drivers=available.filter(r=>r.needs.hunger>35 || !mealToTry(s,r))
    .sort((a,b)=>b.energy-a.energy+3*(level(b,'trading')-level(a,'trading')));
  let vehicle,r;
  for(const candidate of vehicles){const driver=drivers.find(person=>route(s,person,carDoor(candidate,roadOf(s))));if(driver){vehicle=candidate;r=driver;break;}}
  if (!vehicles.length)return {reason:'Both vehicles are out or need service.'};
  if (available.length&&!drivers.length)return {reason:'Drivers need a meal before leaving. Wait for them to eat or choose supplier delivery.'};
  if (!drivers.length)return {reason:'No free driver meets the rest and personal care requirements.'};
  if (!r)return {reason:'No eligible driver can reach a car.'};
  const drinkingAllowance=Math.max(.5,5*townDuration(s.worldSettings?.town)/3200);
  const tanks=ensureInfrastructure(s).nodes;
  const canFill=n=>n.enabled && n.water[0]+(r.drinkingWater||0)>=drinkingAllowance;
  const source=canFill(tanks[0])?tanks[0]:Object.values(tanks).find(n=>canFill(n)&&!['coop','goat_pasture','wetland'].includes(n.kind)&&utilitySpot(s,n,r));
  if(!source)return {reason:'The driver needs a reachable drinking supply for the trip.'};
  return {r,vehicle,drinkingAllowance,source};
}

// The shopping panel can be opened on a legacy village before its first tick.
// Probe a copy so initializing needs and route data cannot change the save.
export function groceryBlocker(s,pack,material='food'){
  if(!marketOpen(s))return 'Market closed. Open 07:00–18:00.';
  if(storedMaterials(s)+inboundStock(s)+pack.quantity>storageCapacity(s))return 'Make room in stores before ordering.';
  const missing=supplierError(s,{[material]:pack.quantity},MATERIALS);
  if(missing)return missing;
  if(s.deliveryOnly)return s.delivery?'A supplier truck is already on its way.':'';
  if(returnPickup(s)||pack===MATERIALS[material]&&openTrip(s,material,MATERIALS))return '';
  if(s.trip&&s.secondTrip)return 'Both vehicles are in use.';
  const copy={...s,people:structuredClone(s.people.filter(r=>!onFoot(r))),infrastructure:structuredClone(s.infrastructure)};
  return pickupCrew(copy,material,copy.trip||copy.secondTrip).reason||'';
}
function startSupplyRun(s,material,project,saleOnly,item) {
  const fare=transportCost({...s,deliveryOnly:false});
  if (
    !item ||
    !item.quantity ||
    (!project && !saleOnly && !fitsCargo({[material]:item.quantity})) ||
    (!project && !saleOnly && storedMaterials(s) + inboundStock(s) + item.quantity > storageCapacity(s)) ||
    s.stage !== "playing" ||
    s.trip ||
    (project ? s.money : spendableMoney(s)) < (project || saleOnly ? 0 : item.price) + fare
  )
    return false;
  const {r,vehicle,drinkingAllowance,source}=pickupCrew(s,material,s.secondTrip);
  if(!r)return false;
  if(!project&&!saleOnly&&!reserveSupplier(s,{[material]:item.quantity},MATERIALS))return false;
  if (!project && !saleOnly) transact(s,-item.price,purchaseCategory(material),`Bought ${item.quantity} ${item.name}`);
  transact(s,-fare,project?"freight":"transport","Town trip fuel");

  packDrinkingWater(s,r,drinkingAllowance,source);
  s.nextTripVehicle = 1 - vehicle;
  s.trip = {
    person: r.id,
    left: townDuration(s.worldSettings?.town),
    duration: townDuration(s.worldSettings?.town),
    material,
    saleOnly,
    ...(project ? {project: project.id} : {}),
    vehicle,
    phase: "boarding",
    boardingFare:fare,
  };
  if(item.quantity!==MATERIALS[material].quantity)s.trip.quantity=item.quantity;
  if(!project&&!saleOnly&&FOOD_DAYS[material])s.trip.foodLots=freshLots(s,material,item.quantity,null,{bought:1});
  loadExports(s,s.trip);
  r.job = null;
  r.target = null;
  r.walk = [];
  r.action = "town";
  r.toiletSite = null;
  r.toiletTime = 0;
  r.washSite = null;

  say(
    s,
    saleOnly ? `${r.name} is taking reserved surplus to town. Payment arrives after trading.` : project ? `${r.name} is heading to town to collect the prepaid materials for ${PROJECTS[project.key].name}.` : `${r.name} is heading to the car for town: ${item.quantity} ${item.name} for ${brl(item.price)}. Travel time depends on the distance to town.`,
  );
  return true;
}
export function resolveRain(s, choice) {
  if (!s.rainSeen || s.rainResolved) return false;
  if (choice === "boards") {
    if (s.wood < 2) return false;
    changeMaterial(s,'wood',-2,undefined,'storm repairs');
  } else if (choice !== "move") return false;
  s.rainResolved = true;
  s.rain = false;
  if (choice === "move") {
    s.stock = { x: 31, z: 24 };
    for (const r of s.people) {
      r.target = null;
      r.walk = [];
    }
  }
  say(
    s,
    choice === "boards"
      ? "Spare boards keep the supplies above the puddles."
      : "The group shifts supplies to higher ground. The carrying route is a little longer.",
  );
  return true;
}
function blockedCamp(s) {
  const c = campLocation(s);
  const [column, row] = roadOf(s).park, top = 20 - ROAD_SHIFT / 2 + row;
  const cells = [
    ...[31, 32, 33, 34].flatMap((x) => [0, 1, 2].map((z) => ({ x: x + column, z: top + z }))),
    { x: 30 + column, z: top + 4 },
  ];
  if(s.gear){for(const g of s.gear){
    cells.push(...gearCells(g));
    if(g.destination)cells.push(...gearCells(g,g.destination));
  }}
  else if (c) cells.push(...campCells(c));
  return cells;
}
// The lab reuses static obstacle queries between routes. No movement or need rules change.
const fastNavigationStates=new WeakSet(), navigationCaches=new WeakMap();
let activeNavigation=null;
export function enableFastNavigation(s){fastNavigationStates.add(s);}
function prepareNavigation(s){
  let cache=navigationCaches.get(s);
  // Checked in full earlier this tick (or in the tick this one follows): since then a tick can only have finished or cultivated a
  // tended site (the camp, the world's settings and where things stand are the player's to change),
  // and it throws the cache away itself when it fells a tree or adds a site.
  const tick=tickSerial();
  const land=landIndex(s,PROJECTS);
  if(tick&&cache&&(cache.tick===tick||(tickFollows&&cache.tick===tick-1))&&cache.land===land){
    let same=true;
    for(let i=0;i<land.tended.length;i++){
      const p=land.tended[i],old=cache.projects[i];
      if(old.cultivated!==!!p.cultivation||old.complete!==(p.work>=old.needed)){same=false;break;}
    }
    if(same){cache.tick=tick;return cache;}
  }
  const campSignature=JSON.stringify([s.mainRoad?.revision,s.mainRoad?.park,s.landSeed,s.worldSettings,s.camp,s.campSite,s.gear?.map(g=>[g.site,g.destination])]);
  // landIndex checks project identity and order. Only felling changes a wild
  // tree's footprint, so keep just that flag for the forest.
  let same=cache?.pads===s.terrainPads && cache?.padCount===s.terrainPads?.length && cache?.land.tended===land.tended && cache.projects.length===land.tended.length && cache.campSignature===campSignature;
  if(same)for(let i=0;i<cache.trees.length;i++){
    if(cache.trees[i].felled!==cache.felled[i]){same=false;break;}
  }
  if(same)for(let i=0;i<land.tended.length;i++){
    const p=land.tended[i],old=cache.projects[i];
    const size=projectSiteSize(p);
    if(old.id!==p.id||old.key!==p.key||old.x!==p.x||old.z!==p.z||old.rotation!==p.rotation||old.felled!==p.felled||old.cultivated!==!!p.cultivation||old.complete!==(p.work>=PROJECTS[p.key].work)||old.w!==size[0]||old.d!==size[1]){same=false;break;}
  }
  if(!same){
    const obstacles=new Map();
    for(const p of s.projects){
      if(p.felled||p.key==='road'||(p.key==='bridge'&&p.work>=PROJECTS[p.key].work))continue;
      for(const rect of accessGeometry(p,PROJECTS[p.key],footprint(p)).solids){
        for(let x=Math.floor(rect.x-rect.w/2-BODY_RADIUS);x<=Math.floor(rect.x+rect.w/2+BODY_RADIUS);x++)
          for(let z=Math.floor(rect.z-rect.d/2-BODY_RADIUS);z<=Math.floor(rect.z+rect.d/2+BODY_RADIUS);z++){
            const key=obstacleBin(x,z);if(!obstacles.has(key))obstacles.set(key,[]);obstacles.get(key).push(rect);
          }
      }
    }
    const tended=new Set(land.tended);
    const trees=s.projects.filter(p=>!tended.has(p));
    cache={campSignature,pads:s.terrainPads,padCount:s.terrainPads?.length,land,trees,felled:trees.map(p=>p.felled),piers:s.projects.filter(p=>p.key==='fishing-pier'),projects:land.tended.map(p=>{const [w,d]=projectSiteSize(p);return {id:p.id,key:p.key,x:p.x,z:p.z,rotation:p.rotation,felled:p.felled,cultivated:!!p.cultivation,complete:p.work>=PROJECTS[p.key].work,needed:PROJECTS[p.key].work,w,d};}),state:s,cells:cellAnswers(),terrain:cellAnswers(),routes:new Map(),roads:cellAnswers(),obstacles,camp:blockedCamp(s)};navigationCaches.set(s,cache);
  }
  cache.tick=tick;
  return cache;
}
function invalidateNavigation(s){forgetWaterAccess(s);navigationCaches.delete(s);if(activeNavigation?.state===s)activeNavigation=null;}
// The navigation cache remembers a yes or no per half-cell point of the map in a flat array
// (0 not asked yet, 1 no, 2 yes); any other point falls back to a map keyed by its coordinates.
// Only the exact points share an entry. The sums below round, so a walker who stopped at
// -0.49999999999999994 would otherwise pass for the point at -0.5, and where the two differ (one
// is on the edge of a road, the other a hair off it) both would get whichever was asked first.
function halfCell(x,z){
  const gx=(x-CELL_MIN)*2,gz=(z-CELL_MIN)*2;
  return gx>=0&&gz>=0&&gx<HALF_CELLS&&gz<HALF_CELLS&&Number.isInteger(gx)&&Number.isInteger(gz)&&CELL_MIN+gx/2===x&&CELL_MIN+gz/2===z?gx+gz*HALF_CELLS:-1;
}
const cellAnswers=()=>({flat:new Int8Array(HALF_CELLS*HALF_CELLS),other:new Map()});
function occupied(s,x,z){
  if(activeNavigation?.state!==s)return occupiedUncached(s,x,z);
  const cache=activeNavigation.cells,at=halfCell(x,z);
  if(at>=0){
    const known=cache.flat[at];
    if(known)return known===2;
    const answer=occupiedUncached(s,x,z);
    cache.flat[at]=answer?2:1;
    return answer;
  }
  const key=`${x},${z}`;
  if(!cache.other.has(key))cache.other.set(key,occupiedUncached(s,x,z));
  return cache.other.get(key);
}
function terrainBlocked(s,x,z,cache){
  const at=cache?halfCell(x,z):-1;
  if(at>=0){const known=cache.terrain.flat[at];if(known)return known===2;}
  const key=cache&&at<0?`${x},${z}`:'';
  if(key&&cache.terrain.other.has(key))return cache.terrain.other.get(key);
  const blocked=(coastAt(x,z,1,s.landSeed)&&!onPier(s,x,z,PROJECTS,cache?.piers))||(riverBankAt(x,z,.5,s.landSeed)&&!crossingAt(s,x,z))||(cache?.camp||blockedCamp(s)).some(c=>c.x===x&&c.z===z);
  if(at>=0)cache.terrain.flat[at]=blocked?2:1;
  else if(key)cache.terrain.other.set(key,blocked);
  return blocked;
}
function occupiedUncached(s, x, z) {
  if(activeNavigation?.state===s)return terrainBlocked(s,x,z,activeNavigation) ||
    (activeNavigation.obstacles.get(obstacleBin(Math.floor(x),Math.floor(z)))||[]).some(rect=>insideSolid({x,z},rect,BODY_RADIUS));
  return (
    (coastAt(x,z,1,s.landSeed)&&!onPier(s,x,z,PROJECTS)) ||
    (riverBankAt(x, z, 0.5, s.landSeed) && !crossingAt(s, x, z)) ||
    blockedCamp(s).some((c) => c.x === x && c.z === z) ||
    s.projects.some(
      (p) =>
        !(
          p.felled || p.key === "road" || (p.key === "bridge" && p.work >= PROJECTS[p.key].work)
        ) &&
        accessGeometry(p,PROJECTS[p.key],footprint(p)).solids.some(rect=>insideSolid({x,z},rect,BODY_RADIUS)),
    )
  );
}
// Test the whole swept body, not just waypoint cells. Expanded cell rectangles
// leave shoulders clear of tents, construction sites and the riverbank.
const cellSolid={x:0,z:0,w:1,d:1};
let stretchLow=0,stretchHigh=0;
// One number per map cell, for the bins of building solids.
const obstacleBin=(x,z)=>(x+32768)*65536+(z+32768);
export function walkSegmentClear(s, from, to) {
  // Terrain and camp obstacles retain their cell geometry; buildings use physical solids.
  const minX=Math.floor(Math.min(from.x,to.x)-1),maxX=Math.ceil(Math.max(from.x,to.x)+1);
  const minZ=Math.floor(Math.min(from.z,to.z)-1),maxZ=Math.ceil(Math.max(from.z,to.z)+1);
  const cached=activeNavigation?.state===s?activeNavigation:null;
  // Only cell centres within half a tile plus the walker's radius can
  // intersect this segment. Obstacles already occupy expanded grid bins.
  const reach=.5+BODY_RADIUS+1e-9;
  const left=Math.min(from.x,to.x),right=Math.max(from.x,to.x);
  const top=Math.min(from.z,to.z),bottom=Math.max(from.z,to.z);
  // A long diagonal's bounding box is mostly cells it never comes near: in each column, look
  // only along the stretch of the segment that crosses it (a little more never hurts).
  const dx=to.x-from.x,dz=to.z-from.z,upright=Math.abs(dx)<1e-6;
  const stretch=(a,b)=>{
    if(upright){stretchLow=top;stretchHigh=bottom;return;}
    const t1=Math.max(0,Math.min(1,(a-from.x)/dx)),t2=Math.max(0,Math.min(1,(b-from.x)/dx));
    const z1=from.z+dz*t1,z2=from.z+dz*t2;
    stretchLow=Math.min(z1,z2)-1e-6;stretchHigh=Math.max(z1,z2)+1e-6;
  };
  for(let x=Math.ceil(left-reach);x<=right+reach;x++){
    stretch(x-reach,x+reach);
    for(let z=Math.ceil(stretchLow-reach);z<=stretchHigh+reach;z++){
      if(!terrainBlocked(s,x,z,cached))continue;
      cellSolid.x=x;cellSolid.z=z;
      if(segmentHitsSolid(from,to,cellSolid))return false;
    }
  }
  if(cached){
    for(let x=Math.floor(left);x<=right;x++){
      stretch(x,x+1);
      for(let z=Math.floor(stretchLow);z<=stretchHigh;z++){
        const bin=cached.obstacles.get(obstacleBin(x,z));
        if(bin)for(const rect of bin)if(segmentHitsSolid(from,to,rect))return false;
      }
    }
    return true;
  }
  for(const p of s.projects){
    if(p.felled||p.key==='road'||(p.key==='bridge'&&p.work>=PROJECTS[p.key].work))continue;
    for(const rect of accessGeometry(p,PROJECTS[p.key],footprint(p)).solids){
      if(rect.x+rect.w/2<minX||rect.x-rect.w/2>maxX||rect.z+rect.d/2<minZ||rect.z-rect.d/2>maxZ)continue;
      if(segmentHitsSolid(from,to,rect))return false;
    }
  }
  return true;
}

// Manual and scheduled walkers share the swept shoulder clearance, including
// the exceptions for completed bridges and piers.
export function walkUnavailable(s,r) {
  if(s.stage!=="playing" || s.arrivalAnimating) return "Wait until camp is ready.";
  if(isChild(s,r)) return "Only grown-ups can be followed in first person.";
  if(r.canoe || isAway(r) || r.action==="town") return "Wait for their return to the village.";
  if(r.tentPhase || r.sleepUntil || r.energy<5) return "Wait until they are rested and outside.";
  if(r.needTask?.private && r.needTask.elapsed>0) return "Let them finish their break.";
  if(!walkSegmentClear(s,r,r)) return "Wait until they reach open ground.";
  return "";
}

export function beginWalk(s,r) {
  if(walkUnavailable(s,r))return false;
  setOnFoot(r,true);
  const inHand=workInHand(s,r);
  if(inHand)setChosenWork(r,{...inHand,label:workLabel(s,inHand),acting:false});
  return true;
}

const walked=new WeakSet();
function leaveActivity(s,r){
  if(walked.has(r))return;
  walked.add(r);
  if(r.needTask)cancelNeed(s,r);
  clearDowntime(r);
  // Keep the load and job. An old path would pull the resident straight
  // through obstacles on the way back to its first waypoint.
  r.walk=[]; r.target=null; r.moveSpeed=0; r.lookAt=null;
  r.action=r.cargo?"carry":"idle";
  delete r.handling;
}

export function endWalk(r) {
  walked.delete(r);
  setOnFoot(r,false);
}

// The shortages and closing time that residentsStep last worked out, for offers made between ticks.
const workday=new WeakMap();
const lifecycle={clearPlace:(s,p)=>clearPlace(s,p,{change:changeMaterial,earn:amount=>transact(s,amount,'stall','Money box of the roadside stall')}),leaveSoil,bridgeAccessError,defs:PROJECTS,recipes:PROCESSES,workSpot,go,stored:storedMaterials,capacity:storageCapacity,change:changeMaterial,invalidate:invalidateNavigation,say,placement:placementError,grade:gradeFoundation};
// The player's turn: the picked job runs through the same steps as the ladder in residentTurn.
function playedTurn(s,r,i,dt,needApi,pending){
  playerTurn(r,{
    finished:({kind,thing})=>
      kind==='project' ? !s.projects.includes(thing)||thing.work>=PROJECTS[thing.key].work :
      kind==='removal' ? !s.projects.includes(thing)||!thing.removal :
      kind==='operation' ? thing.done||!s.operations.includes(thing) :
      kind==='care' ? thing.done||!s.upkeep.jobs.includes(thing) :
      kind==='link' ? thing.work>=thing.required||!s.infrastructure.links.includes(thing)&&!s.infrastructure.lines?.includes(thing) :
      kind==='road' ? !trackWorks(s).includes(thing) :
      kind==='unpack' ? !s.unpack : kind==='stock' ? !r.stockRun : kind==='errand' ? !r.errand : !r.needTask,
    blocked:w=>workBlocked(r,w,pending,(op,group)=>matchesWorkGroup(s,op,group)),
    project:w=>{
      const p=w.thing;
      if(p.removal||p.pendingMaterials||p.localSupply||!(r.cargo||roomOnCrew(s,r,p)))return false;
      r.job=p.id;r.operation=null;
      // Any side of the site will do: ask for the spot nearest to where the player now stands.
      if(!w.acting)r.workSpot=null;
      constructionTurn(s,r,i,dt,needApi,pending);
      // A finished stretch of path hands over the next one.
      if(p.key==='road'&&r.job!=null&&r.job!==p.id)w.thing=s.projects.find(next=>next.id===r.job)||p;
      return r.job!=null||w.thing.work>=PROJECTS[p.key].work;
    },
    removal:()=>removalStep(s,r,dt,lifecycle),
    operation:({thing})=>operationalWork(s,r,i,dt,false,workGroup(thing,PROCESSES)),
    link:({thing})=>s.infrastructure.lines?.includes(thing)?installLine(s,r,dt):operationalWork(s,r,i,dt),
    care:()=>performUpkeep(s,r,dt,go,changeMaterial,MATERIALS,i=>carDoor(i,roadOf(s)),useWater,workSpot,false,serviceShelf),
    unpack:()=>unpackStep(s,r,dt),
    road:({thing})=>roadTurn(s,r,dt,thing),
    stock:()=>{
      if(pending.offDuty&&!r.stockRun.picked){delete r.stockRun;return false;}
      stockRunStep(s,r,i);
    },
    errand:()=>errandTurn(s,r,dt,errandApi(s,i),[]),
    talk:()=>advanceNeed(s,r,dt,needApi),
    partWays:()=>cancelNeed(s,r),
  });
}
function workLabel(s,{kind,thing}){
  const at=id=>{const p=projectById(s,PROJECTS,id);return p?projectLabel(p,PROJECTS,s):'the camp';};
  if(kind==='project')return thing.key==='road' ? 'Lay the village path' : (thing.delivered<requiredLoads(thing)?'Carry materials to ':'Build ')+at(thing.id);
  if(kind==='removal')return (thing.removal.mode==='move'?'Move ':'Take down ')+at(thing.id);
  if(kind==='care')return thing.care ? 'Feed the animals at '+at(thing.target) : thing.vehicle!==undefined ? 'Service the car' : (thing.soil?'Spread compost at ':'Service ')+at(thing.target);
  if(kind==='link')return s.infrastructure.lines?.includes(thing) ? 'Lay the '+LINE_KINDS[thing.kind].name+' from '+at(thing.from) : 'Connect '+at(thing.from);
  if(kind==='unpack')return 'Carry the camp gear';
  if(kind==='road')return TRACK_WORKS[thing.kind].name;
  if(kind==='stock')return 'Restock '+at(thing.to);
  if(kind==='errand')return errandLabel(s,thing);
  if(thing.water)return (thing.water.service?'Empty the waste tanks at ':'Carry water to ')+at(thing.site);
  return farmRecipe(thing,PROCESSES).name+' · '+at(thing.site);
}
// Jobs the walking resident could take up here: {kind, thing, label, blocked}.
export function jobsInReach(s,r){
  const pending=workday.get(s)||{offDuty:offDuty(s)};
  return workNearby(s,r,{
    defs:PROJECTS,footprint,carDoor:i=>carDoor(i,roadOf(s)),lines:linesToInstall(s),
    road:trackWorks(s).map(job=>({job,at:workPoint(s,r,job,p=>!occupied(s,p.x,p.z))})),
    tended:()=>tendedProjects(s,PROJECTS),project:id=>projectById(s,PROJECTS,id),
    paths:()=>new Set([...pathRoutes(tendedProjects(s,PROJECTS),PROJECTS.road.work).values()].map(path=>path.head)),
    room:p=>roomOnCrew(s,r,p),
    gearLeft:()=>campLoads(s).some((item,k)=>(!s.gear||item.site)&&!s.unpack.delivered.includes(k)&&!s.people.some(p=>p!==r&&p.unpack?.load===k)),
  }).map(offer=>({...offer,label:workLabel(s,offer),blocked:workBlocked(r,offer,pending,(op,group)=>matchesWorkGroup(s,op,group))}));
}
// Returns why not, or ''.
export function takeUpWork(s,r,offer){
  if(!onFoot(r))return 'Walk as a resident first.';
  if(offer.blocked)return offer.blocked;
  const refused=leaveWork(s,r);
  if(refused)return refused;
  leaveActivity(s,r);
  if(offer.kind==='project')r.job=offer.thing.id;
  if(offer.kind==='operation')r.operation=offer.thing.id;
  setChosenWork(r,{kind:offer.kind,thing:offer.thing,label:offer.label,acting:true});
  return '';
}
// Give the job back for someone else to finish. Goods in hand have to be set down first.
export function leaveWork(s,r){
  const w=chosenWork(r);
  if(carryingLoad(r))return 'Set down what you are carrying first.';
  if(r.needTask)cancelNeed(s,r);
  if(w?.kind==='care'&&w.thing.person===r.id)delete w.thing.person;
  r.job=null;r.workSpot=null;r.supplyGoal=null;r.operation=null;r.linkJob=null;
  delete r.removalJob;delete r.unpack;delete r.stockRun;delete r.trackJob;delete r.errand;
  r.action='idle';
  setChosenWork(r,null);
  return '';
}
export const talkBlocker=talkRefusal;
export function talkTo(s,r,friend){
  if(!onFoot(r))return 'Walk as a resident first.';
  const refused=talkRefusal(s,r,friend)||leaveWork(s,r);
  if(refused)return refused;
  leaveActivity(s,r);
  const previous=activeNavigation;
  activeNavigation=prepareNavigation(s);
  try{
    if(!inviteConversation(s,r,s.people.indexOf(r),{groundSpot:groundSpotFor(s)},{friend}))return 'There is no open ground here to stand and talk.';
  }finally{activeNavigation=previous;}
  setChosenWork(r,{kind:'talk',thing:friend,label:'Talking with '+friend.name,acting:true,talks:r.needHistory?.social||0});
  return '';
}
// The action key: start, or stop, whatever the picked job wants done here.
export function act(s,r){
  const w=chosenWork(r);
  if(!w)return;
  if(w.kind==='talk')leaveWork(s,r);
  else w.acting=!w.acting;
}
export function workStep(s,r){
  const w=chosenWork(r);
  if(!w)return null;
  const t=w.thing;
  const [done,total]=w.kind==='project' ? [t.work,PROJECTS[t.key].work] : w.kind==='removal' ? [t.removal?.work,t.removal?.required] :
    w.kind==='operation'&&!t.water&&t.phase==='process' ? [t.work,farmRecipe(t,PROCESSES).work] : w.kind==='link' ? [t.work,t.required] : [];
  // Lifting and lowering take a moment, as they do for everyone (see residentsStep).
  const settling=!!r.handling&&s.time-r.handling.start<1.15;
  // Once the last load is in, carrying becomes building.
  const label=w.kind==='project'?workLabel(s,w):w.label;
  return {...w,label,settling,step:nextStep(r,w,w.kind==='project'?requiredLoads(t):0),progress:done>0?Math.min(1,done/total):null};
}

export function carryingLoad(r){
  return !!r.cargo || r.unpack?.phase==="carry";
}

export function walkBy(s,r,dx,dz,running=true,jog=false) {
  if(!onFoot(r) || !Number.isFinite(dx+dz) || (!dx && !dz))return false;
  const previous=activeNavigation;
  activeNavigation=prepareNavigation(s);
  try {
    const attempt=(x,z)=>{
      if(x<CELL_MIN+1 || x>CELL_MAX-2 || z<CELL_MIN+1 || z>CELL_MAX-2 ||
        !walkSegmentClear(s,r,{x,z}))return false;
      for(const other of s.people){
        if(other===r || other.tentPhase==="inside" || other.action==="town" || atTownJob(other) || other.action==="carried" || other.canoe)continue;
        const before=Math.hypot(other.x-r.x,other.z-r.z);
        if(Math.hypot(other.x-x,other.z-z)<Math.min(.34,before))return false;
      }
      leaveActivity(s,r);
      const from=[r.x,r.z], length=Math.hypot(x-r.x,z-r.z);
      r.x=x; r.z=z;
      if(running){
        s.footfall??={day:Math.floor(s.time/GAME_DAY),squares:{}};
        recordStride(s.footfall,r,from,length);
        const effort=length*(jog&&!carryingLoad(r)?2:1);
        r.energy=Math.max(0,r.energy-effort*TIRING.walk);
        r.needs.hydration=Math.max(0,(r.needs.hydration??100)-effort*.012);
      }
      return true;
    };
    if(attempt(r.x+dx,r.z+dz))return true;
    // Slide along a wall rather than catching on it at a shallow angle.
    if(!dx || !dz)return false;
    return Math.abs(dx)>Math.abs(dz)
      ? attempt(r.x+dx,r.z) || attempt(r.x,r.z+dz)
      : attempt(r.x,r.z+dz) || attempt(r.x+dx,r.z);
  } finally {activeNavigation=previous;}
}

function simplifySurface(s, from, path, surface) {
  const roadClear = (a, b) => {
    if (surface>=STEEPEST) return true;
    const steps = Math.ceil(Math.hypot(a.x - b.x, a.z - b.z) * 3);
    for (let i = 0; i <= steps; i++) {
      const t = steps ? i / steps : 0;
      if (surfaceCost(s, a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)>surface)
        return false;
    }
    return true;
  };
  const direct = [from];
  for (let i = 0; i < path.length; ) {
    let far = path.length - 1;
    while (
      far > i &&
      (!walkSegmentClear(s, direct.at(-1), path[far]) ||
        !roadClear(direct.at(-1), path[far]))
    )
      far--;
    direct.push(path[far]);
    i = far + 1;
  }
  return direct.slice(1);
}
// Round turns after joining the runs, including turns on and off a road.
function roundTurns(s, direct) {
  const curved = [direct[0]];
  for (let i = 1; i < direct.length - 1; i++) {
    const a = direct[i - 1],
      b = direct[i],
      c = direct[i + 1];
    const trim = Math.min(
      0.4,
      Math.hypot(b.x - a.x, b.z - a.z) / 3,
      Math.hypot(c.x - b.x, c.z - b.z) / 3,
    );
    const toward = (p) => {
      const d = Math.hypot(p.x - b.x, p.z - b.z);
      return {
        x: b.x + ((p.x - b.x) * trim) / d,
        z: b.z + ((p.z - b.z) * trim) / d,
      };
    };
    const entry = toward(a),
      exit = toward(c),
      bend = [entry];
    for (let j = 1; j <= 4; j++) {
      const t = j / 4,
        u = 1 - t;
      bend.push({
        x: u * u * entry.x + 2 * u * t * b.x + t * t * exit.x,
        z: u * u * entry.z + 2 * u * t * b.z + t * t * exit.z,
      });
    }
    const points = [curved.at(-1), ...bend, c];
    if (points.slice(1).every((p, j) => walkSegmentClear(s, points[j], p)))
      curved.push(...bend);
    else curved.push(b);
  }
  if (direct.length > 1) curved.push(direct.at(-1));
  return curved.slice(1);
}
// The greenhouse side aisles and gaps around the beds are narrower than
// the half-cell routing grid. Rejoin it via either door, even on reload.
function greenhouseExit(s,from,to,reachOnly){
  const p=s.projects.find(p=>p.key==='greenhouse' && covers(p,from.x,from.z) && p.work>=PROJECTS[p.key].work);
  if(!p)return null;
  const size=footprint(p), across=(p.rotation||0)%2;
  for(const sign of [1,-1]){
    const turn=bedWorld(p,{x:0,z:4.5*sign},size);
    const door=bedWorld(p,{x:0,z:6*sign},size);
    const corner=across?{x:turn.x,z:from.z}:{x:from.x,z:turn.z};
    const points=[from,corner,turn,door];
    if(!points.slice(1).every((point,i)=>walkSegmentClear(s,points[i],point)))continue;
    const path=routeUncached(s,door,to,1,reachOnly)||routeUncached(s,door,to,.5,reachOnly);
    if(path)return reachOnly?[]:[corner,turn,door,...path];
  }
  return null;
}
// The grid finds a safe corridor; residents follow continuous shortcuts and bends.
export function route(s,from,to,reachOnly=false){
  const find=s=>routeUncached(s,from,to,1,reachOnly)||routeUncached(s,from,to,.5,reachOnly)||greenhouseExit(s,from,to,reachOnly);
  if(!fastNavigationStates.has(s))return find(s);
  const previous=activeNavigation;
  // Legacy fields can acquire physical beds after a tick begins. Verify
  // the geometry again before routing, even if the site count is unchanged.
  activeNavigation=prepareNavigation(s);
  try{
    const cache=activeNavigation.routes,key=routeKey(from,to,reachOnly),known=cache.get(key),putOff=known?.tracks;
    if(known!==undefined&&!putOff)return known?.map(p=>({...p}))??null;
    // A search put off by routeLater() goes by the tracks there were at the time.
    const then=putOff?{...s,footfall:putOff}:s;
    if(putOff)activeNavigation={...activeNavigation,state:then};
    const result=find(then);
    // Walk queues consume their arrays, so cached paths must never be shared.
    cache.set(key,result?.map(p=>({...p}))??null);
    if(cache.size>512)cache.delete(cache.keys().next().value);
    return result;
  }finally{activeNavigation=previous;}
}
const routeKey=(from,to,reachOnly)=>`${from.x},${from.z}:${to.x},${to.z}:${reachOnly}`;
// Stands in for a route() whose answer nobody needs yet. Whoever makes the same walk later gets
// the path from this cache as it was when first asked for, even if residents have worn new tracks
// since. So a search put off keeps its place among the cached paths, and the tracks of today.
function routeLater(s,from,to){
  if(!fastNavigationStates.has(s))return true;
  const cache=prepareNavigation(s).routes,key=routeKey(from,to,false);
  if(!cache.has(key)){
    cache.set(key,{tracks:tracksThisTick(s)});
    if(cache.size>512)cache.delete(cache.keys().next().value);
  }
  return true;
}
// Feet only wear the ground at the end of a tick, so the searches put off during one share a
// single copy of the tracks: making it means reading every square anyone has ever stepped on.
let tracksState=null,tracksTick=0,tracksCopy=null;
function tracksThisTick(s){
  const tick=tickSerial();
  if(!tick)return tracksNow(s);
  if(tracksState!==s||tracksTick!==tick){tracksState=s;tracksTick=tick;tracksCopy=tracksNow(s);}
  return tracksCopy;
}
// Half steps can land between two blocked squares of ground, as they do inside the camp. Shoulders
// do not fit there, and a walker who starts clear of those squares never gets in.
function wedged(s, x, z) {
  const cache = activeNavigation?.state === s ? activeNavigation : undefined;
  return [Math.floor(x), Math.ceil(x)].some((cx) =>
    [Math.floor(z), Math.ceil(z)].some((cz) => terrainBlocked(s, cx, cz, cache)));
}
// Search from the destination only after a long forward search. This check
// ignores most swept-body collisions, so exhausting its open cells proves that
// even a point-sized walker cannot reach the start from this pocket.
function isolatedDestination(s, start, end, step) {
  const queue = [end];
  const seen = new Set([`${end[0]},${end[1]}`]);
  for (let i = 0; i < queue.length; i++) {
    const [x, z] = queue[i];
    for (const [dx, dz] of [[step, 0], [-step, 0], [0, step], [0, -step]]) {
      const nx = x + dx, nz = z + dz;
      // A resident can start inside an obstacle and step out of it.
      if (nx === start[0] && nz === start[1]) return false;
      if (nx < CELL_MIN + 1 || nx > CELL_MAX - 2 || nz < CELL_MIN + 1 || nz > CELL_MAX - 2) continue;
      const key = `${nx},${nz}`;
      if (seen.has(key) || occupied(s, nx, nz)) continue;
      if (step < 1 && wildShortcuts() && wedged(s, nx, nz)) continue;
      seen.add(key);
      queue.push([nx, nz]);
      if (queue.length >= 64) return false;
    }
  }
  if (activeNavigation?.state === s) {
    // A rounded start on the boundary can step out of an obstacle into the pocket.
    const possibleStarts = new Set(seen);
    for (const [x, z] of queue) {
      possibleStarts.add(`${x + step},${z}`);
      possibleStarts.add(`${x - step},${z}`);
      possibleStarts.add(`${x},${z + step}`);
      possibleStarts.add(`${x},${z - step}`);
    }
    const pockets = activeNavigation.pockets ??= new Map();
    for (const cell of seen) pockets.set(`${step}:${cell}`, possibleStarts);
  }
  return true;
}
function routeUncached(s, from, to, step=1,reachOnly=false) {
  // Start outside an overlapping obstacle before rounding onto the path grid.
  // An endpoint-only escape can look valid yet move deeper into the obstacle
  // on its first tiny animation step, trapping a resident indefinitely.
  if(!walkSegmentClear(s,from,from)){
    const escapes=[];
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
      let prior=from;
      for(let distance=.1;distance<=6;distance+=.1){
        const point={x:from.x+dx*distance,z:from.z+dz*distance};
        if(!walkSegmentClear(s,prior,point))break;
        if(walkSegmentClear(s,point,point)){escapes.push(point);break;}
        prior=point;
      }
    }
    escapes.sort((a,b)=>Math.hypot(a.x-to.x,a.z-to.z)-Math.hypot(b.x-to.x,b.z-to.z));
    for(const point of escapes){const onward=routeUncached(s,point,to,step,reachOnly);if(onward)return [point,...onward];}
    return null;
  }
  // This river runs across the whole plot. Without a completed crossing,
  // searching thousands of cells on the opposite bank cannot find a route.
  const bank = point => Math.sign((point.x-32)*2 - riverCenter((point.z-32)*2,s.landSeed));
  if (bank(from) !== bank(to) && !s.projects.some(p=>p.key === "bridge" && p.work >= PROJECTS[p.key].work)) return null;
  const snap=n=>Math.round(n/step)*step;
  const start = [snap(from.x), snap(from.z)],
    end = [snap(to.x), snap(to.z)];
  if(occupied(s,...end)||!walkSegmentClear(s,to,to))return null;
  const key = (x, z) => `${x},${z}`;
  if (start[0] === end[0] && start[1] === end[1])
    return walkSegmentClear(s, from, to)
      ? Math.hypot(from.x - to.x, from.z - to.z) > 0.001
        ? [{ x: to.x, z: to.z }]
        : []
      : null;
  // A* cannot enter a blocked destination cell. Reject it before searching
  // the entire connected bank, especially for repeatedly checked work/need spots.
  if(occupied(s,end[0],end[1])||end[0]<CELL_MIN+1||end[0]>CELL_MAX-2||end[1]<CELL_MIN+1||end[1]>CELL_MAX-2)return null;
  if(reachOnly&&step===1&&(from===s.stock||!wildShortcuts())&&activeNavigation?.state===s){
    // All placement targets share one flood from stores; stop as soon as this target is found.
    // A resident asks about one or two places: heading for them below looks at far fewer cells.
    const origin=`${from.x},${from.z}`;
    activeNavigation.reach ??= new Map();
    let flood=activeNavigation.reach.get(origin);
    if(!flood){flood={queue:[start],head:0,seen:new Set([key(...start)])};activeNavigation.reach.set(origin,flood);}
    const goal=key(...end);
    while(!flood.seen.has(goal)&&flood.head<flood.queue.length){
      const [x,z]=flood.queue[flood.head++];
      for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
        const nx=x+dx,nz=z+dz,k=key(nx,nz);
        if(nx<CELL_MIN+1||nx>CELL_MAX-2||nz<CELL_MIN+1||nz>CELL_MAX-2||flood.seen.has(k)||occupied(s,nx,nz))continue;
        if(x===start[0]&&z===start[1]&&!walkSegmentClear(s,from,{x:nx,z:nz}))continue;
        flood.seen.add(k);flood.queue.push([nx,nz]);
      }
    }
    return flood.seen.has(goal)&&walkSegmentClear(s,{x:end[0],z:end[1]},to)?[]:null;
  }
  if (activeNavigation?.state === s && activeNavigation.pockets) {
    const possibleStarts = activeNavigation.pockets.get(`${step}:${key(...end)}`);
    if (possibleStarts && !possibleStarts.has(key(...start))) return null;
    // A way out of a pocket would also be a way in.
    const around = wildShortcuts() && activeNavigation.pockets.get(`${step}:${key(...start)}`);
    if (around && !around.has(key(...end))) return null;
  }
  // Costs and the way back are kept per half-cell in arrays reused by every search; a cell's
  // entries count only while its stamp is this search's. A walker standing off the map starts
  // from a slot of its own (nothing can step back onto a cell out there).
  const search=++searchStamp, OFF_MAP=HALF_CELLS*HALF_CELLS;
  const startAt=halfCell(start[0],start[1]), origin=startAt<0?OFF_MAP:startAt;
  searchSeen[origin]=search;searchCost[origin]=0;searchParent[origin]=-1;
  let reached=1;
  // The open cells wait in a binary heap of entry numbers, lowest priority first.
  let entries=0,waiting=0;
  const enqueue=(at,cost,priority)=>{
    const entry=entries++;
    entryAt[entry]=at;entryCost[entry]=cost;entryPriority[entry]=priority;
    let i=waiting++;
    while(i>0){
      const up=(i-1)>>1;
      if(entryPriority[heap[up]]<=priority)break;
      heap[i]=heap[up];i=up;
    }
    heap[i]=entry;
  };
  // Keep the A* lower bound tight on maps without player-built roads.
  const roads=activeNavigation?.state===s?activeNavigation.roads:null;
  const hasPaving=roads?.hasPaving??s.projects.some(p=>p.key==='road'&&p.work>=PROJECTS.road.work);
  if(roads)roads.hasPaving=hasPaving;
  const pavingCost=hasPaving?PAVING_COST:ROAD_SPEED_COST,skipReached=wildShortcuts();
  enqueue(origin,0,0);
  let checkedDestination = false;
  while (waiting) {
    if (!checkedDestination && reached >= 1024) {
      checkedDestination = true;
      if (isolatedDestination(s, start, end, step)) return null;
    }
    searchSteps++;
    const first=heap[0],last=heap[--waiting];
    if(waiting){
      const priority=entryPriority[last];
      let i=0;
      while(i*2+1<waiting){
        let c=i*2+1;
        if(c+1<waiting&&entryPriority[heap[c+1]]<entryPriority[heap[c]])c++;
        if(entryPriority[heap[c]]>=priority)break;
        heap[i]=heap[c];i=c;
      }
      heap[i]=last;
    }
    const at=entryAt[first],cost=entryCost[first];
    const x=at===OFF_MAP?start[0]:CELL_MIN+(at%HALF_CELLS)/2,z=at===OFF_MAP?start[1]:CELL_MIN+Math.floor(at/HALF_CELLS)/2;
    if (cost > searchCost[at]) continue;
    if (x === end[0] && z === end[1]) {
      if(reachOnly)return walkSegmentClear(s,{x,z},to)?[]:null;
      const path = [];
      for (let k = at; searchParent[k] >= 0; k = searchParent[k])
        path.unshift({ x: CELL_MIN + (k % HALF_CELLS) / 2, z: CELL_MIN + Math.floor(k / HALF_CELLS) / 2 });
      if (path.length && (to.x !== end[0] || to.z !== end[1]))
        path.push({ x: to.x, z: to.z });
      if(path.length&&!walkSegmentClear(s,path.at(-2)||from,path.at(-1)))return null;
      const direct = [from];
      // Smooth within a surface. Keep both ends of a paved run, otherwise
      // a straight line between two dirt shoulders can skip the whole road.
      let anchor=from, surface=surfaceCost(s,from.x,from.z), chunk=[];
      for(const point of path){
        const next=surfaceCost(s,point.x,point.z);
        if(next!==surface){
          if(chunk.length)direct.push(...simplifySurface(s,anchor,chunk,surface));
          direct.push(point);
          anchor=point;
          chunk=[];
          surface=next;
        }else chunk.push(point);
      }
      if(chunk.length)direct.push(...simplifySurface(s,anchor,chunk,surface));
      const result=roundTurns(s,direct);
      if(!result.every((point,index)=>walkSegmentClear(s,index?result[index-1]:from,point)))return null;
      return result;
    }
    const atStart = x===start[0]&&z===start[1];
    for (let side = 0; side < 4; side++) {
      const nx = x + STEP_X[side]*step,
        nz = z + STEP_Z[side]*step;
      const known = (nx-CELL_MIN)*2 + (nz-CELL_MIN)*2*HALF_CELLS;
      // No step costs less than one along the best surface. Half the neighbours are already reached
      // for no more than that, and need neither the collision checks nor the state of their ground.
      if (skipReached && searchSeen[known] === search && searchCost[known] <= cost + step*pavingCost) continue;
      if (
        nx < CELL_MIN + 1 ||
        nx > CELL_MAX - 2 ||
        nz < CELL_MIN + 1 ||
        nz > CELL_MAX - 2 ||
        occupied(s, nx, nz) || (step<1&&!walkSegmentClear(s,{x,z},{x:nx,z:nz})) ||
        (atStart&&!walkSegmentClear(s,from,{x:nx,z:nz}))
      )
        continue;
      // Walkers favour made roads, then tracks others have already worn.
      const nextCost = cost + step*surfaceCost(s,nx,nz,hasPaving);
      const k = (nx-CELL_MIN)*2 + (nz-CELL_MIN)*2*HALF_CELLS;
      if (searchSeen[k] === search) { if (nextCost >= searchCost[k]) continue; }
      else { searchSeen[k] = search; reached++; }
      searchCost[k] = nextCost;
      searchParent[k] = at;
      enqueue(k,nextCost,nextCost + pavingCost * (Math.abs(nx - end[0]) + Math.abs(nz - end[1])));
    }
  }
  // If the way is shut right round the start, remember that pocket too: someone shut in asks for
  // hundreds of places in one tick, and the rest of them need no search.
  if (activeNavigation?.state === s && wildShortcuts()) isolatedDestination(s, end, start, step);
  return null;
}
const entryAt=[],entryCost=[],entryPriority=[],heap=[];
// How many cells route searches have taken up so far: verify-v02-blocked-route.mjs bounds a search with it.
let searchSteps=0;
export const routeSearchSteps=()=>searchSteps;
const STEP_X=[1,-1,0,0], STEP_Z=[0,0,1,-1];
let searchStamp=0;
const searchSeen=new Uint32Array(HALF_CELLS*HALF_CELLS+1), searchCost=new Float64Array(HALF_CELLS*HALF_CELLS+1), searchParent=new Int32Array(HALF_CELLS*HALF_CELLS+1);
function go(s, r, target) {
  if (onFoot(r)) return reach(r, target, () => walkSegmentClear(s, r, target));
  if (Math.hypot(r.x - target.x, r.z - target.z) < 0.01) {
    r.target = null;
    r.walk = [];
    return true;
  }
  if (!r.target || r.target.x !== target.x || r.target.z !== target.z) {
    r.target = target;
    r.walk = route(s, r, target) || [];
  }
  if (!r.walk.length) {
    r.target = null;
    const reached=Math.hypot(r.x-target.x,r.z-target.z)<.05;
    if(!reached){r.action="blocked";const op=s.operations?.find(o=>o.id===r.operation&&!o.done);if(op)op.status="No reachable route to the work destination";}
    return reached;
  }
  return false;
}
// Carrying the camp over from the cars: one load per walk, set down on the
// apron in front of the tents. The store of building supplies stays where the
// cars unloaded it.
function unpackStep(s, r, dt) {
  const u = s.unpack;
  if (!u) { if (r.unpack) delete r.unpack; return false; }
  if (r.unpack && u.delivered.includes(r.unpack.load)) delete r.unpack;
  if (!r.unpack) {
    if (r.energy < 25 || r.cargo || r.operation || r.outsideWork) return false;
    const held = s.people.filter((p) => p.unpack && !p.sleepUntil && !p.tentPhase && p.action !== "rest" &&
      // Someone who left before reaching the cars has not taken anything along.
      !(p.unpack.phase === "fetch" && (p.outsideWork || p.action === "town"))).map((p) => p.unpack.load);
    const load = campLoads(s).findIndex((item, k) => (!s.gear||item.site) && !u.delivered.includes(k) && !held.includes(k));
    if (load < 0) return false;
    for (const other of s.people) if (other.unpack?.load === load) delete other.unpack;
    r.unpack = { load, phase: "fetch", wait: 0 };
    r.job = null; r.workSpot = null; r.supplyGoal = null;
    clearDowntime(r);
  }
  const job = r.unpack, carrying = job.phase === "carry";
  const item=campLoads(s)[job.load],door=carDoor(item.car,roadOf(s));
  const target = item.dismantle ? (carrying?item.destination||s.stock:item.site) : carrying
    ? item.site||campDropSpot(campLocation(s), job.load)
    : item.stored?s.stock:{ x: door.x, z: door.z + ((job.load >> 1) % 3) * 0.6 };
  r.action = "unpack";
  const arrived = go(s, r, target);
  if (!arrived && (r.walk.length || onFoot(r))) return true;
  // A boxed-in spot must not stall the whole camp: hand the load on instead.
  r.action = "unpack";
  job.wait += dt;
  if (arrived && job.wait < (item.dismantle&&!carrying?3:carrying ? 0.8 : 1.2)) return true;
  if(!arrived&&s.gear){
    if(!carrying&&!item.dismantle){item.stored=true;job.wait=0;}
    r.action='blocked';return true;
  }
  if (!carrying) { r.unpack = { load: job.load, phase: "carry", wait: 0 }; return true; }
  if(item.dismantle){
    const pad=s.terrainPads.findIndex(p=>samePad(p,item.pad));
    if(pad>=0)s.terrainPads.splice(pad,1);
    const wasCenter=s.campSite.x===item.site.x&&s.campSite.z===item.site.z;
    delete item.pad;delete item.site;delete item.dismantle;
    if(item.destination){
      item.site=item.destination;item.pad=item.nextPad;
      delete item.destination;delete item.nextPad;
      say(s,r.name+' finished moving '+item.name+'.');
    }else{
      item.packed=true;
      say(s,r.name+' stored '+item.name+' for reuse.');
    }
    if(wasCenter)Object.assign(s.campSite,item.site||s.gear.find(g=>g.site)?.site||s.stock);
    // Where the camp stands is part of what walkers must go around.
    invalidateNavigation(s);
  }
  delete item.stored;
  if(item.id==='water'&&!item.packed)s.infrastructure.nodes[0].capacity[0]=100*Math.ceil((s.foundingCount??5)/5);
  u.delivered.push(job.load);
  delete r.unpack;
  r.action = "idle";
  if (!s.gear&&item.id === "tent-a") say(s, `${r.name} sets down the first tent and it goes up.`);
  if (u.delivered.length >= campLoads(s).length) {
    delete s.unpack;
    if(!s.gear)say(s, "The camp is unpacked. Both tents are up and the bedding, cooler, water, cookware and chairs are here.");
  }
  return true;
}
function freeLatrine(s,r){
  return s.gear.filter((g,i)=>openLatrine(s,g)&&!gearBusy(s,i))
    .sort((a,b)=>Math.hypot(a.site.x-r.x,a.site.z-r.z)-Math.hypot(b.site.x-r.x,b.site.z-r.z))
    .find(g=>route(s,r,g.site,true));
}
const restingPlaces = new WeakMap(),campRestEntrances=new WeakMap();
export function tentDoor(s, i) {
  if(s.gear)return tentAt(s,i)||campLocation(s);
  return campDoor(campLocation(s), i);
}
export function restingDoor(s, i) {
  const r = s.people[i];
  const p = projectById(s,PROJECTS,r.restSite);
  if (!p&&s.gear) return tentDoor(s,i);
  if (!p) return campRestEntrances.get(r)||tentDoor(s,i);
  return buildingFront(p);
}
// Homes for residents. One that is open to guests is not.
export function availableHomes(s) {
  return s.projects.filter(p => !p.removal && !forGuests(p) && PROJECTS[p.key]?.kind === 'home' && p.work >= PROJECTS[p.key].work);
}
export function homeResidents(s, id) {
  return s.people.filter(r => r.home === id);
}
// Reconstruct Monday's pool including this week's successful applicants.
// Accepting a letter consumes its slot until the next Monday.
export function applicants(s){
  const week=Math.floor(clock(s.time).absoluteDay/7);
  const members=new Map(s.people.map(r=>[r.id,r]));
  for(const a of s.community?.arrivals||[])members.set(a.id,{joinedWeek:a.week});
  const pool=CAST.filter(id=>members.has(id)?members.get(id).joinedWeek===week:!awayTooRecently(s,id));
  if(s.mode==='sandbox')return pool.filter(id=>!members.has(id));
  if(!pool.length)return [];
  return Array.from({length:Math.min(weeklyLetters(s),pool.length)},(_,i)=>pool[(week*3+i)%pool.length])
    .concat(guestLetters(s))
    .filter((id,i,all)=>!members.has(id)&&all.indexOf(id)===i);
}
// Opens a home or tent to paying guests, changes what they are fed, or with meals null closes it.
export function setGuestPlace(s,id,meals){
  return openToGuests(s,s.projects.find(p=>p.id===id),meals,PROJECTS);
}
export function homeReachable(s,home,r){
  const door=buildingFront(home);
  return !!(door&&route(s,s.stock,door,true)&&(!r||route(s,r,door,true)));
}
// Small children share their parents' bed and take none of their own.
export const bedsTaken=(s,homeId)=>homeResidents(s,homeId).filter(needsBed).length;
const bedsPromised=(s,homeId,but=null)=>(s.community?.arrivals||[]).filter(a=>a.home===homeId).reduce((n,a)=>n+partyBeds(s,a.id),0)+
  s.people.filter(r=>r!==but&&r.familyDay!==undefined&&r.home===homeId).reduce((n,r)=>n+partyBeds(s,r.id)-1,0);
export const bedsFree=(s,home,but=null)=>(PROJECTS[home.key].beds||2)-bedsTaken(s,home.id)-bedsPromised(s,home.id,but);
export function welcomeHomes(s,id){
  const bedtime=profileFor({id}).temperament.bedtime;
  return availableHomes(s).flatMap(home=>{
    const mates=homeResidents(s,home.id);
    const free=bedsFree(s,home);
    if(free<partyBeds(s,id))return [];
    if(!homeReachable(s,home))return [];
    const score=mates.reduce((sum,m)=>{
      const familiar=(m.friendships?.[id]||0)>=24||connections.some(([a,b])=>a===id&&b===m.id||b===id&&a===m.id);
      return sum+(familiar?4:0)+1-Math.abs(bedtime-profileFor(m).temperament.bedtime);
    },0)/Math.max(1,mates.length);
    return [{home,mates,free,score}];
  }).sort((a,b)=>b.score-a.score||a.home.id-b.home.id);
}
export function deferArrival(s,id){
  const a=s.community?.arrivals?.find(a=>a.id===id);
  if(!a||!s.commons)return 'Choose an agreed arrival.';
  const day=a.day+7;
  return gate(s,'delay',[id,day],['membership'],'Invite '+names[id]+' to move on Day '+(day+1));
}
export function welcomeResident(s,id,homeId,delayDays=0){
  if(![0,7,14,28].includes(delayDays))return 'Choose a valid moving date.';
  if(s.people.some(r=>r.id===id)||s.community?.arrivals?.some(a=>a.id===id))return 'Already a resident or on the way.';
  if(s.commons?.queue.some(p=>p.type==='welcome'&&p.args[0]===id&&(p.args[1]!==homeId||(p.args[2]||0)!==delayDays)))return 'Review the existing invitation first.';
  if(s.stage!=='playing'||(!applicants(s).includes(id)&&!s.commons?.queue.some(p=>p.type==='welcome'&&p.args[0]===id)))
    return 'This invitation is no longer available.';
  const place=welcomeHomes(s,id).find(p=>p.home.id===homeId);
  if(!place)return partyBeds(s,id)>1?`Choose a reachable, open home with ${partyBeds(s,id)} free beds.`:'Choose a reachable, open home with a free bed.';
  const pending=gate(s,'welcome',[id,homeId,delayDays],['membership','water'],'Welcome '+names[id]+' · '+(MOVING_DAYS+delayDays)+' days after acceptance');if(pending)return pending;
  const refusal=visitRefusal(s,id,names[id],delayDays);
  if(refusal)return refusal;
  const today=clock(s.time).absoluteDay,week=Math.floor(today/7);
  if(s.mode==='sandbox'){moveIn(s,id,place.home,week);return '';}
  // They have a lease to end and a home to pack up first.
  const booking={id,home:homeId,day:today+MOVING_DAYS+delayDays,week};
  (ensureCommunity(s).arrivals??=[]).push(booking);
  say(s,`${names[id]} said yes. They will give notice where they live and move in on Day ${booking.day+1}.`);
  return '';
}
// Once a day: whoever was due today turns up. If their bed has gone they take
// another, and with none free they ask again in a week.
export const MOVING_DAYS=30;
function arrivalsStep(s){
  const list=s.community?.arrivals;
  if(!list?.length)return;
  const {absoluteDay:today,hour}=clock(s.time);
  if(hour<9||hour>=17)return;
  for(const a of list.filter(a=>a.day<=today)){
    list.splice(list.indexOf(a),1);
    const homes=welcomeHomes(s,a.id),home=(homes.find(h=>h.home.id===a.home)||homes[0])?.home;
    const reason=!home?`${names[a.id]} needs a reachable home with ${partyBeds(s,a.id)>1?partyBeds(s,a.id)+' free beds':'a free bed'}.`:s.commons?visitRefusal(s,a.id,names[a.id],-MOVING_DAYS):'';
    if(!reason)moveIn(s,a.id,home,a.week);
    else if((a.waits||0)<4){
      list.push({...a,reason,day:today+7,waits:(a.waits||0)+1});
      say(s,`${reason} They will ask again in a week.`);
    }else say(s,`${names[a.id]} found somewhere else to live.`);
  }
}
function moveIn(s,id,home,week){
  const party=companions(s,id);
  const r=joinVillage(s,id,s.stock,{home:home.id,joinedWeek:week});
  cameBack(s,id);
  for(const k of party)joinFamily(s,r,k);
  fieldNote(s,'arrival',`${[r.name,...party.map(k=>names[k.id])].join(party.length>1?', ':' and ')} moved in. The household now needs about ${platesADay(s)} portions a day.`,[id,...party.map(k=>k.id)]);
  recognize(s.people);
  beginWelcome(s,r,home);
}
// One more person in the village, standing where `at` is.
function joinVillage(s,id,at,more){
  const r=Object.assign(createResidentState(id,at.x,at.z),more);
  if(sharesAtFirst(s,r))r.sharesBed=true;
  s.people.push(r);
  if(!isChild(s,r))settleArrival(s,r);
  return r;
}
function joinFamily(s,r,k){
  const {id,...known}=k;
  const kid=joinVillage(s,id,r,{home:r.home,...known,...(r.joinedWeek===undefined?{}:{joinedWeek:r.joinedWeek})});
  if(s.gone)s.gone=s.gone.filter(g=>g.id!==id);
  (r.friendships??={})[id]=(kid.friendships??={})[r.id]=80;
  return kid;
}
// A resident whose relatives are waiting elsewhere sends for them once their home has the beds.
const SENDS_FOR=14;
function familiesJoin(s){
  const today=clock(s.time).absoluteDay,homes=availableHomes(s);
  for(const r of [...s.people]){
    const waiting=r.farewell||r.wellbeing?.leaving?[]:companions(s,r.id),home=waiting.length&&homes.find(h=>h.id===r.home);
    if(!home||bedsFree(s,home,r)<partyBeds(s,r.id)-1){delete r.familyDay;continue;}
    const who=waiting.map(k=>names[k.id]).join(' and ');
    if(r.familyDay===undefined){
      r.familyDay=today+(s.mode==='sandbox'?1:SENDS_FOR);
      say(s,`${r.name} has room at home for ${who}, who will move in on Day ${r.familyDay+1}.`);
    }else if(today>=r.familyDay){
      delete r.familyDay;
      for(const k of waiting)joinFamily(s,r,k);
      const text=`${who} moved in with ${r.name}.`;
      say(s,text);fieldNote(s,'arrival',text,[r.id,...waiting.map(k=>k.id)]);
    }
  }
}
function familyTickStep(s,{dt}){
  familyStep(s,dt,{say,note:fieldNote,
    arrive:(id,parent,more)=>{
      const kid=joinFamily(s,parent,{id,...more});
      for(const p of parentsOf(s,kid))(p.friendships??={})[id]=(kid.friendships??={})[p.id]=80;
      return kid;
    },
    join:{freeBed:r=>{const home=availableHomes(s).find(h=>h.id===r.home);return !!home&&bedsFree(s,home)>0;},family:()=>familiesJoin(s)}});
}
function freeToGreet(s,r){
  return canWork(s,r)&&!careDuty(s,r)&&!onFoot(r)&&!r.welcome&&!r.needTask&&!r.job&&!r.operation&&!r.linkJob&&!r.handling&&
    !r.dayShiftBooked&&!r.favourBooked&&!r.outsideWork&&!r.cargo&&!r.stockRun&&!r.unpack&&
    !r.sleepUntil&&!r.tentPhase&&!r.canoe&&r.energy>30&&
    ['idle','relax','breathe','look','stroll','stretch'].includes(r.action);
}
function beginWelcome(s,guest,home){
  const guide=s.people.filter(p=>p!==guest&&freeToGreet(s,p))
    .sort((a,b)=>(guest.friendships?.[b.id]||0)-(guest.friendships?.[a.id]||0))
    .find(p=>route(s,p,s.stock,true));
  const end=s.time+180;
  guest.welcome={guest:guest.id,guide:guide?.id,home:home.id,end,phase:guide?'meet':'walk'};
  if(guide){
    clearDowntime(guide);
    guide.walk=[];guide.target=null;
    guide.welcome={...guest.welcome};
  }
}
// The ordinary walking step still owns speed, route changes and collisions.
function welcomeTurn(s,r,urgent){
  const w=r.welcome;
  const guest=s.people.find(p=>p.id===w.guest),guide=s.people.find(p=>p.id===w.guide);
  const pair=guide?[guest,guide]:[guest];
  const home=s.projects.find(p=>p.id===w.home&&!p.removal);
  const cancel=()=>{
    for(const p of pair)if(p?.welcome?.guest===w.guest){
      delete p.welcome;
      if(!onFoot(p)&&!p.needTask){p.walk=[];p.target=null;p.action='idle';}
    }
  };
  if(!home||!guest||s.time>w.end||urgent||guest?.home!==w.home||pair.some(p=>!p?.welcome||p.welcome.guest!==w.guest||
    onFoot(p)||p.needTask||p.job||p.operation||p.cargo||p.outsideWork||p.dayShiftBooked||p.favourBooked||p.energy<25)){
    cancel();return false;
  }
  const target=w.phase==='meet'?s.stock:buildingFront(home);
  const radius=p=>p===guide ? .78 : .12;

  if(w.phase!=='break'){
    if(Math.hypot(r.x-target.x,r.z-target.z)>radius(r)){
      r.action='stroll';
      if(!r.walk.length)go(s,r,target);
      if(!r.walk.length)cancel();
      return false;
    }
    r.action='look';r.walk=[];r.target=null;
    if(pair.some(p=>Math.hypot(p.x-target.x,p.z-target.z)>radius(p)))return true;
    if(!guide){cancel();return false;}
    const next=w.phase==='meet'?'walk':'break';
    for(const p of pair){
      p.welcome.phase=next;
      p.welcome.since=s.time;
    }
    return true;
  }
  r.action='chat';
  if(s.time-w.since<8)return true;
  shareTime(s,guest,guide,1);
  for(const p of pair){
    p.needs.social=Math.min(100,p.needs.social+10);
  }
  fieldNote(s,'welcome',guide.name+' walked home with '+guest.name+'.',[guest.id,guide.id]);
  cancel();return false;
}

export function assignHome(s, residentId, homeId) {
  const r = s.people.find(r => r.id === residentId);
  if (!r || s.stage !== 'playing') return 'Cannot assign a home now.';
  if (homeId != null) {
    const home = availableHomes(s).find(p => p.id === homeId);
    if (!home) return 'Choose a completed home.';
    if(!homeReachable(s,home,r))return 'Choose a reachable home.';
    const party = householdOf(s, r).filter(needsBed), want = party.length;
    const taken = homeResidents(s, homeId).filter(other => needsBed(other) && !party.includes(other)).length, beds = PROJECTS[home.key].beds || 2;
    if (taken + want > beds) return want > 1 ? `${r.name}’s family needs ${want} free beds here.` : 'This home has no free beds.';
    if (taken + want + bedsPromised(s, homeId, r) > beds) return 'The free bed here is promised to someone moving in.';
  }
  for (const p of householdOf(s, r)) p.home = homeId ?? null;
  return '';
}
// Who moves when this person does: themselves and the children who live with them, unless another
// parent stays behind in the same home.
export function householdOf(s, r) {
  return [r, ...isChild(s,r) ? [] : childrenOf(s,r).filter(c => isChild(s,c) && (c.home ?? null) === (r.home ?? null) &&
    (r.home == null || !parentsOf(s,c).some(p => p !== r && p.home === r.home)))];
}
function restoreHomeAssignments(s) {
  const counts = new Map(), homes = new Map(s.projects.filter(p=>PROJECTS[p.key]?.kind==="home"&&!forGuests(p)&&p.work>=PROJECTS[p.key].work).map(p => [p.id, p]));
  for (const r of s.people) {
    const home = homes.get(r.home), count = counts.get(r.home) || 0;
    if (!home || needsBed(r) && count >= (PROJECTS[home.key].beds || 2)) r.home = null;
    else if (needsBed(r)) counts.set(r.home, count + 1);
  }
}
function recoveryEnergy(s, r, constructionPending) {
  // A short construction nap must leave an outside worker rested enough to
  // accept the next shift (which requires 65 energy).
  if (r.outsideJobEnabled || r.dayShiftBooked || !constructionPending) return 80;
  return s.projects.some(p => p.work < PROJECTS[p.key].work) ? 60 : 80;
}
function chooseRestingPlace(s, r, i) {
  if (r.restSite && s.projects.some((p) => p.id === r.restSite&&!p.removal)) return;
  r.restSite=null;
  const choices = s.projects.filter(
    (p) =>
      !p.removal && !forGuests(p) && p.work >= PROJECTS[p.key].work &&
      (PROJECTS[p.key].kind === "home" || p.key.startsWith("canvas-tent")) &&
      (!needsBed(r) && p.id === r.home ||
        s.people.filter((other) => other !== r && needsBed(other) && (other.restSite === p.id || other.home === p.id))
          .length < (PROJECTS[p.key].beds || 2)),
  );
  choices.sort(
    (a, b) =>
      (b.id === r.home) - (a.id === r.home) ||
      (PROJECTS[b.key].kind === "home") - (PROJECTS[a.key].kind === "home") ||
      Math.hypot(a.x - r.x, a.z - r.z) - Math.hypot(b.x - r.x, b.z - r.z),
  );
  for (const p of choices) {
    r.restSite = p.id;
    if (route(s, r, restingDoor(s, i))) return;
  }
  r.restSite = null;
  if(s.gear)return;
  const front=tentDoor(s,i);if(route(s,r,front)){campRestEntrances.set(r,front);return;}
    // Older layouts could block the camp doors. Try another edge of the same
    // tents, rather than leaving exhausted residents stuck in a walking loop.
    const c=campLocation(s),edges=campEdges(c);
    edges.sort((a,b)=>Math.hypot(a.x-r.x,a.z-r.z)-Math.hypot(b.x-r.x,b.z-r.z));
    campRestEntrances.set(r,edges.find(edge=>route(s,r,edge))||front);
}
function restSpot(s, i) {
  const layout = JSON.stringify([
    s.camp, s.campSite,
    s.projects.map((p) => [p.id, p.x, p.z, finished(s, p.key)]),
  ]);
  let cache = restingPlaces.get(s);
  if (!cache || cache.layout !== layout) {
    cache = { layout, spots: [] };
    restingPlaces.set(s, cache);
  }
  if (cache.spots[i]) return cache.spots[i];
  const c = campLocation(s);
  const p = s.projects.find(
    (p) => PROJECTS[p.key].kind === "square" && p.work >= PROJECTS[p.key].work,
  );
  const origin = p || c;
  const offsets = [
    [-1, 0],
    [-1, 1],
    [2, 0],
    [2, 1],
    [0, 2],
    [-2, 2],
    [2, 2],
    [-2, 0],
    [0, 3],
  ];
  for (let j = 0; j < offsets.length; j++) {
    const [x, z] = offsets[(i + j) % offsets.length],
      target = p ? { x: origin.x + x, z: origin.z + z } : campPoint(c, x, z);
    if (
      !occupied(s, target.x, target.z) &&
      !cache.spots.some(
        (spot) => spot && spot.x === target.x && spot.z === target.z,
      ) &&
      route(s, s.people[i], target)
    ) {
      cache.spots[i] = target;
      return target;
    }
  }
  return { x: 31, z: 24 };
}
// Use authored doorways, including rotated and recessed verandas. Keep a
// reachable unloading point if another project covers the preferred door.
function shelfDoor(s,r,site) {
  if(!site||site.removal||!roomFor(site,PROJECTS))return null;
  // Leave the working position free for the craftsperson. Restocking
  // can use the side of a busy bench or workshop instead.
  if(r.stockRun && ['workshop','supply-5'].includes(PROJECTS[site.key].kind) &&
     s.operations?.some(op=>op.site===site.id&&!op.done&&!op.water)){
    const side=workSpot(s,r,site);
    if(side)return side;
  }
  const geometry=accessGeometry(site,PROJECTS[site.key],footprint(site));
  return geometry.work.find(t=>!occupied(s,t.x,t.z)&&route(s,r,t,true)) || workSpot(s,r,site);
}
function storageStop(s,r,i,id) {
  const site=id&&projectById(s,PROJECTS,id);
  const point=site&&shelfDoor(s,r,site);
  return point ? {site,point,name:projectLabel(site,PROJECTS)} :
    {point:supplySpot(s,r,i),name:'Receiving crates'};
}
function storageDestination(s,r,i,items){
  // The compost heap is outdoors. Pure residues are never put on pantry shelves.
  if(items.scraps && Object.keys(items).length===1){
    const bins=tendedProjects(s,PROJECTS).filter(p=>p.key==='compost' && !p.removal &&
      p.work>=PROJECTS.compost.work && s.infrastructure.nodes[p.id]?.enabled!==false);
    bins.sort((a,b)=>Math.hypot(a.x-r.x,a.z-r.z)-Math.hypot(b.x-r.x,b.z-r.z));
    for(const bin of bins){
      const point=workSpot(s,r,bin);
      if(point)return {point,name:projectLabel(bin,PROJECTS)};
    }
    return {point:supplySpot(s,r,i),name:'Outdoor heap'};
  }
  for(const site of storeDestinations(s,PROJECTS,items,r)){
    const point=shelfDoor(s,r,site);
    if(point)return {site,point,name:projectLabel(site,PROJECTS)};
  }
  return storageStop(s,r,i,0);
}
function serviceShelf(s,r,parts){
  const sites=tendedProjects(s,PROJECTS).filter(p=>p.stores&&!p.removal&&Object.keys(parts).some(id=>p.stores[id]>0));
  const missing=p=>Object.entries(parts).filter(([id,n])=>!(p.stores[id]>=n)).length;
  sites.sort((a,b)=>missing(a)-missing(b)||Math.hypot(a.x-r.x,a.z-r.z)-Math.hypot(b.x-r.x,b.z-r.z));
  for(const p of sites){
    const point=shelfDoor(s,r,p);
    if(point)return {point,preferred:p.id};
  }
  return {point:s.stock,preferred:0};
}

// Cells of 2 m someone walks for a plate they really want, or for food about to spoil. Sitting down
// at somebody else's table counts as that much farther.
const WORTH_THE_WALK=25,OTHER_TABLE=10;
function mealShelf(s,r){
  // Count diners already walking or eating here. Keep busy shelves as a
  // fallback if no other pantry is reachable. Stock changes only on eating.
  const candidates=[];
  for(const site of tendedProjects(s,PROJECTS)){
    if(!site.stores||site.removal)continue;
    const servings=countPortions(site.stores);
    if(!servings)continue;
    const diners=s.people.filter(other=>other!==r && other.needTask?.kind==='hunger' && other.needTask.shelf===site.id).length;
    const walk=site.id===r.home?0:Math.hypot(site.x-r.x,site.z-r.z)+(PROJECTS[site.key].kind==='home'?OTHER_TABLE:0);
    const plate=s.mode==='sandbox'?{score:0}:shelfMeal(s,site.id,r);
    if(plate)candidates.push({site,busy:diners>=servings||site.key==='shared-fridge'&&freePortions(s,site,r)<=diners,score:plate.score-walk/WORTH_THE_WALK});
  }
  candidates.sort((a,b)=>a.busy-b.busy||b.score-a.score||a.site.id-b.site.id);
  // The normal no-shelf meal draws from receiving, weighed like any other shelf.
  const dock=candidates.length&&s.mode!=='sandbox'?shelfMeal(s,0,r):null;
  const dockScore=dock?dock.score-Math.hypot(s.stock.x-r.x,s.stock.z-r.z)/WORTH_THE_WALK:-Infinity;
  for(const {site,score} of candidates){
    if(dockScore>score)return;
    const spot=shelfDoor(s,r,site);
    if(!spot)continue;
    const [w,d]=footprint(site);
    return {site,spot,siteCenter:{x:site.x+(w-1)/2,z:site.z+(d-1)/2},
      label:site.id===r.home?'Eating from the home pantry':site.key==='camp-kitchen'?'Eating by the camp kitchen':'Eating at '+projectLabel(site,PROJECTS)};
  }
}

// Two independent shelf runs at most, after priority jobs. An empty-handed trip can yield
// to a need. Once collected, the goods and their expiry dates travel together.
function stockRunStep(s,r,i){
  const job=r.stockRun;
  const site=projectById(s,PROJECTS,job.to);
  const destination=shelfDoor(s,r,site);
  if(!job.picked){
    const source=storageStop(s,r,i,job.from);
    const available=source.site?.stores?.[job.id]??(job.from?0:receivingStock(s,PROJECTS)[job.id]);
    if(!destination||site.storagePaused||!available){
      delete r.stockRun;r.action='idle';return;
    }
    r.action='collect';
    if(!go(s,r,source.point))return;
    job.n=Math.min(available,job.n,transferable(s,job.id,protectedEquipment));
    if(job.n<1){delete r.stockRun;r.action='idle';return;}
    job.lots=changeMaterial(s,job.id,-job.n,undefined,'shelf pickup',{preferred:job.from,cooling:job.cooling});
    job.picked=true;
    r.cargo=true;r.action='carry';
    return;
  }
  r.cargo=true;r.action='carry';
  const point=destination&&!site.storagePaused?destination:supplySpot(s,r,i);
  if(!go(s,r,point))return;
  deliverToStore(s,destination?site:null,PROJECTS,job.id,job.n,job.lots,'shelf delivery');
  delete r.stockRun;
  r.cargo=false;r.action='idle';
}
function startStockRun(s,r,i,homeOnly=false){
  if(s.time<(s.nextShelfCheck||0)||r.energy<35||r.operation||r.linkJob||r.cargo||r.removalJob||
    r.dayShiftBooked||r.favourBooked||s.people.filter(a=>a.stockRun).length>=2)return false;
  const job=stockJob(s,PROJECTS,r,protectedEquipment);
  if(homeOnly&&job&&job.to!==r.home)return false;
  s.nextShelfCheck=s.time+12;
  if(!job)return false;
  clearDowntime(r);r.walk=[];r.target=null;r.lookAt=null;
  r.stockRun=job;
  stockRunStep(s,r,i);
  return true;
}

function supplySpot(s, r, i) {
  const offsets = [
    [-1, 0],
    [1, 0],
    [0, 1],
    [-1, 1],
    [1, 1],
    [-2, 0],
    [2, 0],
  ];
  for (let n = 0; n < offsets.length; n++) {
    const [dx, dz] = offsets[(n + i) % offsets.length],
      goal = { x: s.stock.x + dx, z: s.stock.z + dz };
    if (
      occupied(s, goal.x, goal.z) ||
      s.people.some(
        (other) =>
          other !== r && !atTownJob(other) &&
          ((other.target &&
            other.target.x === goal.x &&
            other.target.z === goal.z) ||
            Math.hypot(other.x - goal.x, other.z - goal.z) < 0.6),
      )
    )
      continue;
    if (route(s, r, goal)) return goal;
  }
  return { x: s.stock.x - 2, z: s.stock.z + 1 };
}
function workSpot(s, r, p) {
  if(p.key==='road' && !occupied(s,p.x,p.z) && route(s,r,p,true)) return {x:p.x,z:p.z};
  const reserved = s.people
    .filter((other) => other !== r && other.job === p.id && other.workSpot)
    .map((other) => other.workSpot);
  const [w, d] = footprint(p);
  const offsets = [];
  for (let z = 0; z < d; z++) {
    offsets.push([-1, z], [w, z]);
  }
  for (let x = 0; x < w; x++) {
    offsets.push([x, d], [x, -1]);
  }
  return offsets
    .map(([x, z]) => ({ x: p.x + x, z: p.z + z }))
    .sort((a,b) => Math.hypot(a.x-r.x,a.z-r.z) - Math.hypot(b.x-r.x,b.z-r.z))
    .find(
      (spot) =>
        !occupied(s, spot.x, spot.z) &&
        !s.people.some(
          (other) =>
            other !== r &&
            !other.tentPhase && !atTownJob(other) &&
            (Math.hypot(other.x - spot.x, other.z - spot.z) < 0.55 ||
              (other.target?.x === spot.x && other.target?.z === spot.z)),
        ) &&
        !reserved.some((other) => other.x === spot.x && other.z === spot.z) &&
        route(s, r, spot),
    );
}
function leisureSpot(s,r,p) {
  const kind=PROJECTS[p.key].kind;
  if(!['shed','rain-shelter'].includes(kind) && !COMMUNITY[kind]?.sheltered)return workSpot(s,r,p);
  const [w,d]=footprint(p);
  // Keep both sides of a two-cell canopy usable. The old inset placed
  // them only .6 cells apart, inside the .8-cell reservation radius.
  const inset=p.key==='table-canopy'?.075:.2;
  const dx=Math.min(inset,(w-1)/2),dz=Math.min(inset,(d-1)/2);
  return Array.from({length:w*d},(_,i)=>({x:p.x+i%w,z:p.z+Math.floor(i/w)}))
    .filter(spot=>shelteredFrontCell(p,spot.x,spot.z))
    // Leave a body-width margin beneath the roof rather than stopping at its drip edge.
    .map(spot=>({x:Math.max(p.x+dx,Math.min(p.x+w-1-dx,spot.x)),
      z:Math.max(p.z+dz,Math.min(p.z+d-1-dz,spot.z))}))
    .sort((a,b)=>Math.hypot(a.x-r.x,a.z-r.z)-Math.hypot(b.x-r.x,b.z-r.z))
    .find(spot=>!s.people.some(other=>other!==r && !atTownJob(other) && (
      (!other.tentPhase && Math.hypot(other.x-spot.x,other.z-spot.z)<.7) ||
      (other.downtime && Math.hypot(other.downtime.target.x-spot.x,other.downtime.target.z-spot.z)<.8)
    )) && route(s,r,spot));
}
function roomOnCrew(s, r, p) {
  let hands=0, claimed=0;
  for(const other of s.people){
    if(other===r || other.job!==p.id)continue;
    hands++;
    // Reserve a load on the outward walk too. A loaded cart can have several.
    claimed+=carriedLoads(other)||1;
  }
  if(hands>=crewLimit(PROJECTS[p.key]))return false;
  const missing=requiredLoads(p)-p.delivered;
  return missing<=0 || claimed<missing;
}
// The first building in the village's order this resident can help with. Taste, skill,
// company and distance decide only between buildings of the same importance.
const FIT_WEIGHT=4;
function availableProject(s, r) {
  let forecast;
  const rows=buildOrder(s,PROJECTS).filter(row=>startable(row.p));
  for(const [i,row] of rows.entries()){row.at=i;row.rank=rankOf(row);}
  const score=row=>row.score??=assignmentScore(s,r,row.p,null,null,forecast??=shiftForecast(s))+row.fit*FIT_WEIGHT;
  return rows.sort((a,b)=>a.rank===null||b.rank===null ? a.at-b.at : b.rank-a.rank || score(b)-score(a))
    .find(({p})=>roomOnCrew(s,r,p) && workSpot(s,r,p))?.p;
}
export function canFinish(s) {
  if (s.mode === "sandbox") return false;
  if (s.opening && !s.opening.complete)
    return openingProgress(s, PROJECTS).ready;
  return (
    finished(s, "gathering") &&
    s.projects.some((p) => p.key !== "gathering" && finished(s, p.key)) &&
    !s.trip &&
    (!s.rainSeen || s.rainResolved)
  );
}
export function endWeekend(s) {
  if (!canFinish(s) || s.stage !== "playing") return false;
  if (s.opening) s.opening.complete = true;
  s.stage = "evening";
  s.meal = true;
  for (const r of s.people) {
    r.job = null;
    r.target = null;
    r.walk = [];
    r.cargo = false;
  }
  say(s, "Tools down. Our first meal on our own land.");
  return true;
}
// slowDt is the time handed to the SLOW steps below. Normal play leaves it alone, so every step
// advances by dt. Advance days passes 0 on most ticks and a whole game second on every tenth:
// residents keep their short steps while upkeep, utilities, crops, stores and planners catch up
// once a second.
// `follows` is a promise from a caller stepping many ticks in a row: the last tick() call was for
// this state and nothing has touched it since, so the checks for changes made between ticks (a
// player's edit, a moved site) can be skipped.
let lastTicked=null,tickFollows=false;
export function tick(s,dt,slowDt=dt,follows=false){
  // Nobody has set foot on the land until the arrival is over.
  const before=s.stage==='arrival'||s.arrivalAnimating?null:footfallBefore(s);
  tickFollows=follows===true&&lastTicked===s;lastTicked=s;
  const outer=beginTick(tickFollows);
  try { return tickWithNavigation(s,dt,slowDt); } finally { endTick(outer); releaseEquipment(s); if(before&&dt>0)recordFootfall(s,before,dt); }
}
function tickWithNavigation(s,dt,slowDt){
  if(!fastNavigationStates.has(s))return tickUncached(s,dt,slowDt);
  const previous=activeNavigation;
  try{return tickUncached(s,dt,slowDt);}finally{activeNavigation=previous;}
}
function tickUncached(s, dt, slowDt) {
  if (!Number.isFinite(dt) || dt <= 0) return;
  if(s.arrivalAnimating){
    s.arrivalElapsed=Math.min(ARRIVAL_DURATION,s.arrivalElapsed+Math.min(dt,1));
    if(s.arrivalElapsed>=ARRIVAL_DURATION)s.arrivalAnimating=false;
    return;
  }
  if (s.stage === "arrival") {
    s.arrivalElapsed = ARRIVAL_DURATION;
    return;
  }
  dt = Math.min(dt, 1);
  // The slow steps create the utility system the others read, so a village's first tick runs them.
  slowDt = Number.isFinite(slowDt) && slowDt >= 0 && s.infrastructure ? Math.min(slowDt, 1) : dt;
  const ctx = {dt, sys: null};
  for (const [, step, slow] of TICK_STEPS) {
    if (slow && !slowDt) continue;
    ctx.dt = slow ? slowDt : dt;
    step(s, ctx);
  }
}

// One game tick, in order. Adding a per-tick behaviour means adding a step here (or calling it from
// the step it belongs to); each step reads and writes ctx = {dt, sys}. A SLOW step may be handed a
// whole game second at once (see tick), so it must not depend on running every tick.
const SLOW = true;
const TICK_STEPS = [
  ['world', worldStep],
  ['clock', clockStep],
  ['upkeep', upkeepTickStep, SLOW],
  ['infrastructure', infrastructureTickStep, SLOW],
  ['wildlife', natureStep, SLOW],
  ['storms', s=>stormStep(s,PROJECTS,weatherApi(s)), SLOW],
  ['crops', cropStep, SLOW],
  ['food storage', foodStoreStep, SLOW],
  ['farm track', farmTrackStep, SLOW],
  ['delivery', deliveryTickStep],
  ['sales', salesStep],
  ['friendships', friendshipStep, SLOW],
  ['planning', planningStep, SLOW],
  ['guests', guestsTickStep, SLOW],
  ['families', familyTickStep, SLOW],
  ['resident needs', residentNeedsStep],
  ['trips', tripStep],
  ['residents', residentsStep],
];

// Hourly wildlife survey, and trees growing back.
function natureStep(s) {
  const slot=s.nature?.slot,recovery=fishRecovery(s);
  survey(s,PROJECTS,footprint,campLocation(s));
  if(s.nature?.slot===slot)return;
  settleFishery(s,recovery);
  const grown=regrowTrees(s,PROJECTS,footprint);
  if(grown.length)invalidateNavigation(s);
  if(grown.length)say(s,`${grown.length===1?`A ${PROJECTS[grown[0].key].name.toLowerCase()} has`:`${grown.length} trees have`} grown tall enough to stand on cleared ground.`);
}
const weatherApi=s=>({
  count:id=>materialCount(s,id),
  change:(id,n,reason)=>changeMaterial(s,id,n,undefined,reason),
  landChanged:()=>invalidateNavigation(s),
  say:text=>say(s,text),
});
// Prepare for the storm on its way: 'secure' or 'crops'.
export const chooseStorm=(s,choice)=>prepareForStorm(s,choice,PROJECTS,weatherApi(s));

// Lazily created land and finances; sandbox supplies are topped up every tick.
function worldStep(s, ctx) {
  ensureNaturalLand(s,PROJECTS);
  // The first tick may have just populated the land with trees and deposits.
  if(fastNavigationStates.has(s))activeNavigation=prepareNavigation(s);
  ensureFinances(s);
  if (s.mode === "sandbox") sandboxSupplies(s);
}

// Game time and weather.
function clockStep(s, ctx) {
  const {dt} = ctx;
  // Tenths of a second and the thirds at hour/tide boundaries both fit
  // in 30 units per second. Keep fixed steps on that grid so repeated
  // additions cannot leave the clock just short of midnight. Preserve
  // arbitrary start times and custom steps that aren't on the grid.
  const units = s.time * 30, nearest = Math.round(units);
  if ((dt === .1 || dt === 1) && Math.abs(units - nearest) <= 4 * Number.EPSILON * units)
    // Even a tiny offset may be deliberate. Advance the grid component
    // exactly and carry the remaining fraction through unchanged.
    s.time = (nearest + dt * 30) / 30 + (s.time - nearest / 30);
  else s.time += dt;
  weatherStep(s,dt);
}

// Fruit plantings only matter to a flock that ranges.
const rangeSites=(s,herds)=>herds.some(([p])=>p.animalCare.ranging)?tendedProjects(s,PROJECTS).filter(p=>!p.animalCare):[];
const herdApi={
  count:materialCount,
  change:(s,id,n)=>changeMaterial(s,id,n,undefined,n<0?'animals housed':'animals moved out'),
  room:s=>storageCapacity(s)-committedStorage(s),
  incoming:(s,id)=>incomingSeeds(s,id)>0,
  buy:(s,id)=>{
    const item=MATERIALS[id],blocked=groceryBlocker(s,item,id);
    if(blocked)return blocked;
    if(spendableMoney(s)<item.price+pickupFare(s,id,MATERIALS))return `Needs ${brl(item.price+pickupFare(s,id,MATERIALS))} including transport.`;
    return supplyRun(s,id,null,false,true)?'':'The order could not be placed. Check Resources for vehicles and storage.';
  },
  say:(s,p,text)=>say(s,`${projectLabel(p,PROJECTS)}: ${text}`),
};
export const addAnimals=(s,p)=>growHerd(s,p,PROJECTS[p.key].kind,herdApi);
export const removeAnimals=(s,p)=>shrinkHerd(s,p,PROJECTS[p.key].kind,herdApi);
export const animalsInStock=(s,kind)=>materialCount(s,ANIMAL_STOCK[kind]);

// Asset upkeep and the community; sys (the utility network) is shared with later steps.
// Upkeep can reduce battery capacity and service quality before power is allocated.
function updateWaterAccess(s){
  if(!s.commons||!s.infrastructure)return;
  surveyWaterAccess(s,n=>{
    if(n.id===0){
      const stall=serviceAt(s,'water');
      return !stall||!!route(s,s.stock,stall,true);
    }
    const p=projectById(s,PROJECTS,n.id);
    if(!p||p.removal)return false;
    return accessGeometry(p,PROJECTS[p.key],footprint(p)).work.some(spot=>
      !occupied(s,spot.x,spot.z)&&route(s,s.stock,spot,true));
  });
}
// What one resident's place in their home cost in materials, in cents.
export function homeCost(s,r){
  const home=r.home==null?null:projectById(s,PROJECTS,r.home);
  if(!home)return 0;
  const bill=Object.entries(installedProjectMaterials(home,PROJECTS));
  return Math.round(bill.reduce((n,[id,k])=>n+k*(MATERIALS[id]?.price||0)/(MATERIALS[id]?.quantity||1),0)*100/(PROJECTS[home.key].beds||2));
}
function moneyTurn(s){
  const acted=sharesStep(s,{say,homeCost,nameOf:id=>names[id]||id,groceries:()=>Math.round(platesADay(s)*7*groceryPrice(s,MATERIALS)*100)});
  if(!acted)return;
  const {people,why}=plannedPaidDays(s,PROJECTS,PROCESSES,MATERIALS);
  if(people.length)say(s,`${people.map(r=>r.name).join(people.length===2?' and ':', ')} will take a paid day in town tomorrow, ${why}.`);
}
function upkeepTickStep(s, ctx) {
  const {dt} = ctx;
  const sys = ctx.sys = autoConnectUtilities(s, PROJECTS);
  const herds=[];
  for(const p of sitesWhere(s,PROJECTS,keepsAnimals))if(p.animalCare)herds.push([p,p.animalHealth??100]);
  upkeepStep(s, PROJECTS, dt, project => syncProjectNode(sys, project, PROJECTS));
  herdStep(s, PROJECTS, dt, herds.map(([p])=>p).concat(rangeSites(s, herds)), herdApi);
  const goatPens=herds.map(([p])=>p).filter(p=>isGoatPen(PROJECTS[p.key],p));
  everydayStep(s,PROJECTS,dt,neighbourApi(s));
  if(goatPens.length)goatStep(s, goatPens, sitesWhere(s,PROJECTS,hasBeds), dt, goatApi(s));
  updateWaterAccess(s);
  arrivalsStep(s);
  if(s.commons){
    councilStep(s,p=>applyDecision(s,p),say);
    // A newly approved path stroke may have exchanged the utility snapshot.
    ctx.sys=s.infrastructure;
  }
  communityStep(s, dt, PROJECTS, {say, ready: p => p.delivered >= requiredLoads(p), camp: () => campLocation(s), visit: (s, v) => seedVisit(s, v, PROJECTS, say)});
  moneyTurn(s);
  // Animals going without feed or water are easy to miss; say so as it happens.
  for(const [p,before] of herds){
    const now=p.animalHealth??100;
    if(before>=50&&now<50)say(s,`${projectLabel(p,PROJECTS)}: the animals are going hungry. They need fodder and drinking water every day.`);
    else if(before>0&&now<=0)say(s,`${projectLabel(p,PROJECTS)}: the animals are starving and have stopped producing.`);
  }
}

// Water, power and sanitation networks.
function infrastructureTickStep(s, ctx) {
  const {dt} = ctx;
  const change = outageStep(s);
  if (change && ctx.sys.grid.enabled) {
    if (change === 'restored') say(s, 'Grid power is back.');
    else {
      const {available} = batteryReserve(s, nodeIndex(ctx.sys).live);
      say(s, `${ctx.sys.grid.cut.cause === 'storm' ? 'The storm brought down the power line' : 'Power cut across the district'}: ${outageText(s)}. ${available >= .05 ? `Village batteries hold ${amount(available)} kWh.` : 'The village has no stored power to fall back on.'}`);
    }
  }
  for (const line of crewStep(s, dt)) lineFinished(s, 'The hired crew', line);
  infrastructureStep(s, PROJECTS, dt, ctx.sys);
  if (ctx.sys.grid.exporting > 0 && !ctx.sys.grid.exportNoted) {
    ctx.sys.grid.exportNoted = true;
    say(s, 'The village is sending spare electricity to the grid. Choose on the Power page whether to bank the credits or share them with neighbours.');
  }
}

// Biological cycles and fields, with a message when a field's condition changes.
function cropStep(s, ctx) {
  if(s.soilPatches&&s.mode!=='sandbox'){
    const heat=Math.max(.7,Math.min(1.6,1+.05*((s.weather?.temperatureC??22)-22)));
    const delta=(rainfallRate(s)-heat/24)*ctx.dt/HOUR/16;
    for(const soil of Object.values(s.soilPatches))soil.moisture=Math.min(1,Math.max(0,soil.moisture+delta));
  }
  const {dt} = ctx;
  biologicalStep(s,dt,useWater,sitesWhere(s,PROJECTS,hasSoil));
  const fields=sitesWhere(s,PROJECTS,hasBeds);
  if(s.soilPatches)for(const p of fields){
    if(p.cultivation||p.work<PROJECTS[p.key].work)continue;
    const farm=ensureCultivation(s,p);
    if(farm)reclaimSoil(s,p,farm.beds);
  }
  cultivationStep(s,dt,useWater,PROJECTS,fields);
  for(const p of fields){
    const beds=p.cultivation?.beds;
    if(!beds)continue;
    // The worst bed names the warning for the whole site.
    let failed=false,expired=false,damaged=false,wilting=false;
    for(const b of beds){
      if(b.stage==='failed'){failed=true;break;}
      const ripe=b.stage==='harvestable';
      if(!ripe&&b.stage!=='growing')continue;
      if(ripe&&harvestExpired(b,s.time))expired=true;
      if(b.droughtDamage>0)damaged=true;
      else if(b.moisture<.2)wilting=true;
    }
    const warning=failed?'failed':expired?'expired':damaged?'damaged':wilting?'wilting':'healthy';
    if(warning!==p.cropWarning){
      if(warning!=='healthy')say(s,`${projectLabel(p,PROJECTS)}: crops ${warning}. ${warning==='failed'||warning==='expired'?'Residents will clear these beds and follow the planting plan.':'Check the irrigation supply.'}`,`crop-condition-${p.id}-${warning}`);
      p.cropWarning=warning;
    }
  }
}

// Cooling, spoilage and a message for food lost.
function foodStoreStep(s, ctx) {
  const {dt} = ctx;
  const nodes=nodeIndex(ctx.sys).live;
  coolStoredFood(s,dt,nodes);
  shadeStoredFood(s,dt,nodes);
  leakStoredFood(s,dt,PROJECTS);
  const spoiledBefore={...s.foodStorage?.spoiled};
  foodStorageStep(s,PROCESSES,MATERIALS);
  // Record only after cooling and expiry settle, before new deliveries.
  if(s.disposal&&s.fieldNotes?.day!==clock(s.time).absoluteDay)settlePits(s,s.time);
  observeDay(s);
  for(const [id,n] of Object.entries(s.foodStorage?.spoiled||{})){
    const lost=n-(spoiledBefore[id]||0);
    if(lost>0)say(s,`${materialText(id,lost)} spoiled before it could be used.`);
  }
}

// The farm track gets wet, dries, grows over and gives work.
function farmTrackStep(s, ctx) {
  if (!s.mainRoad) return;
  trackStep(s, ctx.dt);
  if (footingChanged(s)) invalidateNavigation(s);
  trackWorksStep(s);
}
const trackApi = (s, r, dt) => ({
  go, free: p => !occupied(s, p.x, p.z) && !!route(s, r, p), walks: !onFoot(r), tire: TIRING.build,
  stone: () => materialCount(s, 'stone'),
  takeStone: n => changeMaterial(s, 'stone', -n, undefined, 'farm track'),
  practise: (person, seconds) => practise(s, person, 'building', seconds),
  say: text => say(s, text),
  begin: person => clearDowntime(person),
  fell: ids => {
    for (const p of s.projects) if (ids.includes(p.id) && !p.felled) {
      // Anything the stores cannot hold is left beside the track to rot.
      const logs = Math.min(timberFrom(s, p, PROCESSES.fell_tree.output.logs), Math.floor(storageCapacity(s) - storedMaterials(s)));
      if (logs > 0) changeMaterial(s, 'logs', logs, undefined, 'farm track');
      p.felled = true; delete p.young; p.felledAt = s.time;
    }
    if (ids.length) invalidateNavigation(s);
  },
  opened: () => {
    invalidateNavigation(s);
    // Whoever stands where the cars now park steps aside.
    for (const p of s.people) if (occupied(s, p.x, p.z)) {
      const spots = [];
      for (let a = -5; a <= 5; a++) for (let b = -5; b <= 5; b++) spots.push({ x: Math.round(p.x) + a, z: Math.round(p.z) + b });
      const free = spots.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)).find(q => !occupied(s, q.x, q.z) && route(s, s.stock, q));
      if (free) { p.x = free.x; p.z = free.z; p.walk = []; p.target = null; }
    }
  },
});
// Free ground beside a site or a bed, nearest first, that can be reached on foot.
function freeBeside(s,cells,near,from=s.stock){
  return cells.filter(c=>!occupied(s,c.x,c.z)).sort((a,b)=>Math.hypot(a.x-near.x,a.z-near.z)-Math.hypot(b.x-near.x,b.z-near.z))
    .find(c=>route(s,from,c));
}
function fenceCells(p){
  const [w,d]=footprint(p),cells=[];
  for(let x=-1;x<=w;x++)cells.push({x:p.x+x,z:p.z-1},{x:p.x+x,z:p.z+d});
  for(let z=0;z<d;z++)cells.push({x:p.x-1,z:p.z+z},{x:p.x+w,z:p.z+z});
  return cells;
}
const around=c=>[[0,0],[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]].map(([x,z])=>({x:Math.round(c.x)+x,z:Math.round(c.z)+z}));
const neighbourApi=s=>({
  materials:MATERIALS,say:text=>say(s,text),text:materialText,
  label:p=>projectLabel(p,PROJECTS,s),
  value:id=>MATERIALS[id].price/MATERIALS[id].quantity,
  spare:id=>{const level=saleReserves(s,{})[id]||0;return Math.max(0,Math.floor(materialCount(s,id)-Math.max(level,protectedEquipment(s,id)+1)));},
});
const goatApi=s=>({
  footprint,
  outside:(p,near)=>freeBeside(s,fenceCells(p),near),
  // Goats step right up to a bed, wherever it can be reached from.
  beside:(p,b,from)=>freeBeside(s,around(bedWorld(p,b,footprint(p))),from,from),
  route:(from,to)=>route(s,from,to),
  label:p=>projectLabel(p,PROJECTS,s),
  say:text=>say(s,text),
});
const goatsAbroad=s=>sitesWhere(s,PROJECTS,isGoatPen).some(p=>p.strays?.seen);
const errandApi=(s,i)=>({
  go,practise:(r,field,dt)=>practise(s,r,field,dt),begin:r=>clearDowntime(r),say:text=>say(s,text),
  label:p=>projectLabel(p,PROJECTS,s),
  site:id=>projectById(s,PROJECTS,id),
  pens:()=>sitesWhere(s,PROJECTS,isGoatPen),
  free:o=>canWork(s,o)&&o.offDuty!=='care'&&!onFoot(o)&&!o.cargo&&!o.operation&&!o.needTask&&!o.errand&&!o.sleepUntil&&!o.tentPhase&&!o.outsideWork&&!o.canoe&&o.action!=='town'&&o.energy>=30,
  home:(r,p)=>workSpot(s,r,p),
  near:(r,c)=>freeBeside(s,around(c),r,r),
  sites:key=>tendedProjects(s,PROJECTS).filter(p=>p.key===key&&p.work>=PROJECTS[key].work),
  count:id=>materialCount(s,id),
  shelfFor:(r,parts)=>serviceShelf(s,r,parts),
  take:(id,n,preferred,reason)=>changeMaterial(s,id,-n,undefined,reason,{preferred}),
  dest:(r,items)=>storageDestination(s,r,i,items),
  put:(site,id,n,lots,reason)=>deliverToStore(s,site,PROJECTS,id,n,FOOD_DAYS[id]?lots:undefined,reason),
  waste:kg=>addOrganicWaste(s,kg),
  earn:amount=>transact(s,amount,'stall','Money box of the roadside stall'),
});
const roadTurn = (s, r, dt, only) => trackWorkTurn(s, r, dt, trackApi(s, r, dt), only);
// A new line for the track, ending where the player wants the cars: {plan, steps, length, hours} or {error}.
export function planNewTrack(s, park) {
  const tended = new Set(tendedProjects(s, PROJECTS)), taken = new Set();
  const take = (x, z, w = 1, d = 1) => { for (let a = 0; a < w; a++) for (let b = 0; b < d; b++) taken.add(`${x + a},${z + b}`); };
  if (s.projects.some(p => PROJECTS[p.key].fixedSite && !p.removal))
    return { error: 'The car shelter stands over the parked cars. Take it down before moving the parking.' };
  const trees = [];
  for (const p of s.projects) if (p.felled || p.key === 'road') continue;
    else if (PROJECTS[p.key].kind === 'wild-tree') trees.push({ id: p.id, x: p.x, z: p.z });
    else take(p.x, p.z, ...(tended.has(p) ? footprint(p) : [1, 1]));
  for (const g of s.gear || []) for (const site of [g.site, g.destination]) if (site) for (const c of gearCells(g, site)) take(c.x, c.z);
  const camp = !s.gear && campLocation(s);
  if (camp) for (const c of campCells(camp)) take(c.x, c.z);
  const shelved = new Map();
  for (const p of tended) for (const [id, n] of Object.entries(p.stores || {})) shelved.set(id, (shelved.get(id) || 0) + n);
  const loose = Object.fromEntries(Object.keys(MATERIALS).map(id => [id, Math.max(0, materialCount(s, id) - (shelved.get(id) || 0))]).filter(([, n]) => Number.isFinite(n) && n > 0));
  return planTrack(s, park, { blocked: (column, row) => taken.has(`${column},${row}`), trees, supplies: s.mode === 'sandbox' ? 0 : cargoSize(loose).kg });
}
export function buildNewTrack(s, park) {
  const found = planNewTrack(s, park);
  if (found.error) return found.error;
  const pending = gate(s, 'track', [park], ['land', 'work'], `Cut a new farm track · ${Math.round(found.length)} m · ${Math.round(found.hours)} hours of work`);
  if (pending) return pending;
  const error = startTrack(s, found);
  if (!error) { say(s, 'A new farm track is marked out. Residents will cut it from the gate and move the parking when it is ready.'); }
  return error;
}

// The supplier truck.
function deliveryTickStep(s, ctx) {
  const {dt} = ctx;
  if (s.delivery || s.truckLeaving) {
    const freight = s.delivery || {}, before = freight.left;
    deliveryStep(s, dt, MATERIALS, (state,id,n,lots)=>{
      if(n>0&&FOOD_DAYS[id])journal(state).imports+=n;
      return changeMaterial(state,id,n,lots);
    }, storedMaterials(s), storageCapacity(s));
    if(before>TRUCK_DRIVE&&freight.left<=TRUCK_DRIVE&&!truckRefuses(s))recordPass(s,'truck');
    else if(before>TRUCK_DRIVE&&freight.left<=TRUCK_DRIVE){
      dropAtGate(s,deliveryKg(freight));
      say(s,'The track is too soft for the truck. The driver left the load at the gate, and residents will barrow it in.');
    }
    if (freight.material && !s.delivery && !freight.gate) recordPass(s,'truck');
    if (!s.delivery && freight.shipments) say(s, freight.gate ? "The building materials left at the gate are at the receiving pile now." : "The supplier truck unloaded the ordered building materials.");
  }
}

// Automatic surplus sales, once a game second.
function salesStep(s, ctx) {
  if(s.time>=(s.nextAutomaticSale||0)){automaticSales(s);sellFoodSurplus(s);s.nextAutomaticSale=s.time+1;}
}

// Strain between residents, lapsed invitations and card results, once a game hour.
function friendshipStep(s, ctx) {
  const before=s.ties?.hour;
  frictionStep(s,say);
  if(s.ties&&s.ties.hour!==before)leisureHour(s,tendedProjects(s,PROJECTS),say);
}

function planWorkshops(s) {
  if(s.mode==='sandbox'||s.stage!=='playing')return;
  reserveLocalParts(s,PROJECTS,materialCount,
    (state,id,n,p)=>changeMaterial(state,id,-n,undefined,'construction reservation',{near:p}),
    (state,p)=>say(state,`${projectLabel(p,PROJECTS)}: every part is ready. Residents can start building${p.pendingMaterials?' once the purchases arrive':''}.`));
  runWorkshops(s,PROJECTS,PROCESSES,{count:materialCount,room:storageCapacity(s)-committedStorage(s),
    queue:(state,site,recipe,load)=>queueProduction(state,site,recipe,undefined,load)});
}

// Village planners. checkSupplies is read once, before maintainFood moves nextFoodCheck.
function planningStep(s, ctx) {
  tidyQueue(s,PROJECTS);
  if (takeStock(s,PROJECTS,storesNow(s))) shiftBuilders(s);
  arrangePlantingSeeds(s);
  const checkSupplies = s.time >= (s.nextFoodCheck || 0);
  if (checkSupplies) scheduleFarmWork(s);
  maintainFood(s);
  if (checkSupplies) maintainFuel(s);
  if (checkSupplies) restockUpkeep(s);
  maintainWater(s);
  if(checkSupplies)dispatchCraftOrders(s,PROCESSES,craftApi);
  if(checkSupplies)runTargets(s,PROJECTS,PROCESSES,autonomyApi);
  manageKitchens(s,PROJECTS,PROCESSES,{blocker:productionBlocker,queue:queueProduction,stored:committedStorage,capacity:storageCapacity});
  if(checkSupplies)planWorkshops(s);
  if (checkSupplies) goalStep(s);
  if (checkSupplies) {
    startAutonomousWork(s,PROCESSES,PROJECTS,autonomyApi);
    const purchase=shopForCrafts(s,PROJECTS,PROCESSES,MATERIALS,craftShoppingApi);
    if(purchase)say(s,PROCESSES[purchase.key].name+' · '+MATERIALS[purchase.id].name+' ordered for '+brl(purchase.cost)+' including transport.');
  }
}

// Moves a visitor, who is nobody's resident, along the ordinary paths at a walking pace.
// True once there, null when there is no way.
const VISITOR_PACE=.9;
export function walkVisitor(s,g,target,dt){
  let left=dt*VISITOR_PACE;
  if(Math.hypot(g.x-target.x,g.z-target.z)<.03){g.walk=[];return true;}
  const last=g.walk.at(-1);
  if(!last||last.x!==target.x||last.z!==target.z){
    const path=route(s,g,target);
    if(!path)return null;
    g.walk=path;
    // The search ends on the grid. The last pace goes to the exact spot.
    const end=path.at(-1);
    if(!end||end.x!==target.x||end.z!==target.z)path.push({x:target.x,z:target.z});
  }
  while(left>0&&g.walk.length){
    const next=g.walk[0],distance=Math.hypot(next.x-g.x,next.z-g.z),step=Math.min(left,distance);
    const point=distance?{x:g.x+(next.x-g.x)/distance*step,z:g.z+(next.z-g.z)/distance*step}:g;
    // Something was built across the way: look for another next time.
    if(!walkSegmentClear(s,g,point)){g.walk=[];return false;}
    g.x=point.x;g.z=point.z;left-=step;
    if(distance<=step+1e-6)g.walk.shift();
  }
  return !g.walk.length;
}
// What staying guests can find, reach and use. The rules are in guest-stays.js.
const SIGHTS=['orchard','grove','quintal','coffee','goat_pasture','coop','apiary','greenhouse','garden','seed-house','workshop','square','fire-circle','community-hall','fishing-pier'];
const isSight=(def,p)=>SIGHTS.includes(def.kind)||!!COMMUNITY[p.key]?.leisure||!!p.cultivation;
const guestTable=(def,p)=>['table-canopy','camp-kitchen','picnic-table'].includes(p.key)||['square','kitchen'].includes(def.kind);
const eveningPlace=(def,p)=>['fire-circle','square'].includes(def.kind)||!!COMMUNITY[p.key]?.leisure;
function guestApi(s){
  const spot=groundSpotFor(s),nodes=()=>nodeIndex(s.infrastructure).live.filter(n=>n.enabled!==false);
  const near=(g,list)=>list.sort((a,b)=>Math.hypot(a.x-g.x,a.z-g.z)-Math.hypot(b.x-g.x,b.z-g.z)||a.id-b.id);
  const places=test=>tendedProjects(s,PROJECTS).filter(p=>test(PROJECTS[p.key],p)&&!p.removal&&!p.natural&&p.work>=PROJECTS[p.key].work);
  const beside=(g,k,p)=>{const at=spot(g,buildingFront(p),k*3);return at&&{...at,site:p.id,facing:{x:p.x+(footprint(p)[0]-1)/2,z:p.z+(footprint(p)[1]-1)/2}};};
  const service=(g,own,test)=>{
    for(const n of near(g,nodes().filter(test)).sort((a,b)=>(b.id===own.id)-(a.id===own.id))){
      const at=n.id===own.id?buildingFront(own):utilitySpot(s,n,g);
      if(at&&route(s,g,at,true))return {x:at.x,z:at.z,site:n.id};
    }
    return null;
  };
  return {
    say,label:p=>projectLabel(p,PROJECTS),exit:()=>roadExit(s),door:buildingFront,
    walk:(g,target,dt)=>walkVisitor(s,g,target,dt),
    front:(p,k,g)=>spot(g,buildingFront(p),k*3),
    toilet:(g,own,solid)=>{
      const kind=solid?'bowels':'bladder',open=n=>toiletSpace(n)>=toiletWaste(s.infrastructure,n,kind);
      const built=service(g,own,n=>isToilet(n.kind)&&open(n));
      if(built)return built;
      const camp=s.infrastructure.nodes[0];
      if(!camp?.enabled||!open(camp))return null;
      const at=s.gear?freeLatrine(s,g)?.site:spot(g,campLocation(s)||s.stock,8,true);
      return at?{x:at.x,z:at.z,site:0}:null;
    },
    useToilet:(id,solid)=>{
      const n=s.infrastructure.nodes[id];
      if(!n?.enabled)return false;
      const waste=toiletWaste(s.infrastructure,n,solid?'bowels':'bladder');
      if(toiletSpace(n)<waste)return false;
      n.water[3]+=waste;s.infrastructure.account.waterReceived+=waste;
      return true;
    },
    washPlace:(g,own)=>service(g,own,n=>['home','wash-station','eco_toilet','camp'].includes(n.kind)&&canWash(s,n)),
    wash:id=>{const n=s.infrastructure.nodes[id];return !!n?.enabled&&canWash(s,n)&&useWater(s,id,1);},
    drink:g=>near(g,nodes().filter(n=>n.water[0]>=.5&&!['coop','goat_pasture','wetland'].includes(n.kind))).some(n=>drinkWater(s,n.id,.5)),
    table:(g,k)=>{
      const place=near(g,places(guestTable))[0];
      return place?beside(g,k,place):spot(g,campLocation(s)||s.stock,k*3);
    },
    evening:(g,k)=>{
      const party=(s.community?.events||[]).find(e=>e.kind==='festa'&&e.phase==='running'&&e.centre);
      if(party){
        const at=spot(g,party.centre,k*3+1)||spot(g,buildingFront(projectById(s,PROJECTS,party.site)),k*3);
        if(at)return {...at,facing:{x:party.centre.x,z:party.centre.z},pose:'chat'};
      }
      const place=near(g,places(eveningPlace).filter(p=>!s.rain||COMMUNITY[p.key]?.sheltered))[0];
      return place?beside(g,k,place):null;
    },
    sight:(g,k,index,seen)=>{
      const river=nearestRiverAccess(s,g);
      const all=[...places(isSight),...(river?[{id:-1,...river}]:[])],fresh=all.filter(p=>!seen.includes(p.id)),from=fresh.length?fresh:all;
      for(let i=0;i<Math.min(6,from.length);i++){
        const p=from[(index+i)%from.length];
        const at=p.id===-1?spot(g,p,k*3):beside(g,k,p);
        if(at)return {...at,site:p.id};
      }
      return null;
    },
  };
}
function guestsTickStep(s,ctx){
  if(!s.lodging)return;
  for(const p of toPrepare(s,PROJECTS))if(!s.operations?.some(o=>!o.done&&o.site===p.id&&!o.water)){
    if(!queueProduction(s,p.id,prepareRecipe(p)))s.operations.at(-1).auto=true;
  }
  guestStep(s,ctx.dt,PROJECTS,guestApi(s));
}

// Goals reached since the last look. See village-goals.js.
function goalStep(s) {
  if (s.mode==='sandbox' || s.stage!=='playing') return;
  for (const goal of noteGoals(s,look(s,PROJECTS,goalPrices(s,PROJECTS,MATERIALS,blueprintQuote)))) {
    const end=chapterFinished(s,goal);
    say(s,'Goal reached · '+goal.title+'.'+(end ? ' '+end.chapter.title+' is complete.'+(end.next ? ' Next: '+end.next.title+'.' : ' Review your community commitments at the roda.') : ''));
  }
}

// Needs decay, aspirations, tiredness and bedtime for every resident.
function residentNeedsStep(s, ctx) {
  const {dt} = ctx;
  ctx.sites=tendedProjects(s,PROJECTS);
  for (const [i,r] of s.people.entries()) {
    if(isBaby(s,r))continue;
    if(!isChild(s,r))countWorkday(s,r,dt);
    if(atTownJob(r))continue;
    decayNeeds(s,r,i,dt);
    const dream=noticeAspiration(s,r,PROJECTS,ctx.sites);
    if(dream)say(s,dream);
    // Being awake is tiring even when no construction is underway.
    if(r.tentPhase !== 'inside') r.energy=Math.max(0,r.energy-dt*TIRING.awake*tirePace(s));
    const hours=9+s.time*.45/60, hour=hours%24, bedtime=bedtimeOf(s,r,profileFor(r).temperament.bedtime);
    const sleepNight=Math.floor((hours-5)/24);
    if(!r.canoe && !r.sleepUntil && !r.needTask && Math.min(r.needs.bladder,r.needs.bowels,r.needs.hydration)>20 && (r.needs.hunger>20 || !mealToTry(s,r)) && r.sleepNight!==sleepNight && (hour>=bedtime || hour<5) && !r.cargo && r.action!=='town' && !r.outsideWork) {
      r.sleepNight=sleepNight;
      r.sleepUntil=s.time+(sleepHours(s,r)??7.5+1.5*(1-r.energy/100))*60/.45;
      if(isChild(s,r))r.sleepUntil=Math.min(r.sleepUntil,schoolMorning(s,r));
      r.job=null;r.operation=null;r.walk=[];r.target=null;r.action='rest';
      cancelNeed(s,r);
    }
  }
  s.infrastructure.hungry = s.people.some(r=>!atTownJob(r) && r.action!=='town' && !r.canoe && r.needs.hunger<15);
  if(s.infrastructure.hungry){const j=journal(s);j.hungry=true;j.hungryTime=(j.hungryTime||0)+dt;}
  if(!s.fieldNotes?.unmet&&nodeIndex(s.infrastructure).live.some(n=>n.enabled!==false&&n.demand>0&&n.power<.99))journal(s).unmet=true;
}

// A car can remain parked without tying a resident to it. Inbound stock
// still counts against future orders, and perishable lots continue to age.
function releaseCarrier(s,trip,r) {
  if (r) {
    r.cargo=false;
    r.action='idle';
    r.target=null;
    r.walk=[];
  }
  delete trip.load;
  delete trip.unloadAt;
  releaseBarrow(trip);
  trip.person=null;
  trip.toCar=true;
  trip.retryAt=s.time+3;
}

function readyForUnload(s,r) {
  // A second carry means walking back to the car and out again. Eat
  // first if a meal is reachable, but never strand food in a parked car.
  return r.energy>=25 && (r.needs.hunger>25 || !mealToTry(s,r)) &&
    Math.min(r.needs.bladder,r.needs.bowels,r.needs.hydration)>15;
}

function unloadingTarget(s,trip) {
  const door=carDoor(trip.vehicle,roadOf(s));
  let r=s.people.find(r=>r.id===trip.person);
  if(!trip.load){
    const n=unloadSpace(s,trip,MATERIALS);
    const missing=n>0 ? storedMaterials(s)+n-storageCapacity(s) : 0;
    if(missing>0){
      if(r)releaseCarrier(s,trip,r);
      trip.spaceNeeded=Math.ceil(missing);
      return null;
    }
    delete trip.spaceNeeded;
    if(!r){
      if(s.time<trip.retryAt)return null;
      // Never pull a resident away from a load, a meal or another commitment.
      r=s.people.find(p=>canWork(s,p) && !lightWork(s,p) && !careDuty(s,p) && !onFoot(p) && !carryingLoad(p) && !p.job && !p.linkJob && !p.operation && !p.stockRun && !p.canoe &&
        !p.sleepUntil && !p.tentPhase && !p.needTask && !p.outsideWork && !p.removalJob &&
        p.action!=='service' && p.action!=='roadwork' && p.action!=='town' && !dayShiftDue(s,p) && readyForUnload(s,p) && route(s,p,door));
      if(!r){trip.retryAt=s.time+3;return null;}
      clearDowntime(r);
      trip.person=r.id;
      r.action='town';
      r.walk=[];r.target=null;
      delete trip.retryAt;
    }
    if(trip.toCar && Math.hypot(r.x-door.x,r.z-door.z)>=.025)return {point:door};
    delete trip.toCar;
    pickUpLoad(s,trip,MATERIALS);
    r.cargo=!!trip.load;
    if(!trip.load)return {point:door};
  }
  if(!trip.load.id)return {point:s.stock};
  if(trip.unloadAt!==undefined)return trip.unloadAt ? storageStop(s,r,0,trip.unloadAt) : {point:s.stock};
  const stop=storageDestination(s,r,0,{[trip.load.id]:trip.load.n});
  trip.unloadAt=stop.site?.id||0;
  return stop.site ? stop : {point:s.stock};
}

function finishUnload(s,trip,r,store) {
  if(trip.toCar)return;
  // Storage may have changed since pickup. The manifest remains authoritative
  // if this load has to wait. No sale, refund or second purchase is made.
  if(trip.load?.id && storedMaterials(s)+trip.load.n>storageCapacity(s)){
    releaseCarrier(s,trip,r);
    return;
  }
  const returnedExport=!!trip.load?.order;
  const done=putDownLoad(s,trip,MATERIALS,(id,n,lots)=>{
    if(!returnedExport&&FOOD_DAYS[id])journal(s).imports+=n;
    deliverToStore(s,store.site,PROJECTS,id,n,lots,'town delivery');
  });
  r.cargo=false;
  if(!done){
    trip.toCar=true;
    if(!readyForUnload(s,r))releaseCarrier(s,trip,r);
    return;
  }
  if(trip.project && !trip.shipments){
    for(const p of s.projects)if((trip.projects||[trip.project]).includes(p.id))delete p.pendingMaterials;
  }
  returnUnsoldFood(s,trip);
  if(trip.also){
    say(s,`${r.name} has more to carry in: ${trip.also.map(({id,n})=>materialText(id,n)).join(', ')}.`);
    nextItem(trip);
    if(FOOD_DAYS[trip.material])trip.foodLots=freshLots(s,trip.material,trip.remaining,null,{bought:1});
    trip.toCar=true;
    if(!readyForUnload(s,r))releaseCarrier(s,trip,r);
    return;
  }
  practise(s,r,'trading',trip.duration||0);
  releaseBarrow(trip);
  r.action='idle';
  if(s.trip===trip)s.trip=null;else s.secondTrip=null;
  const item=MATERIALS[trip.material];
  if(trip.foodSpoiled)say(s,`${r.name} returned from town. Some of the purchased food spoiled during the trip.`);
  else if(trip.saleOnly)say(s,`${r.name} returned from selling the village surplus.`);
  else if(trip.project)say(s,`${r.name} unloaded the reserved building materials. Any remaining materials will follow on another trip.`);
  else say(s,`${r.name} unloaded ${trip.quantity??item.quantity} ${item.name} from the car.`);
}

function finishMarketVisit(s,trip,r){
  if(trip.tradeSettled)return;
  const sold=trip.exports?.length ? s.trade.orders.filter(o=>o.status==='loaded' && trip.exports.includes(o.id)) : [];
  settleExports(s,trip,transact,materialText);
  if(!trip.tradeSettled || !sold.some(o=>o.surplus))return;
  const cents=sold.reduce((n,o)=>n+o.cents,0);
  const goods={};
  for(const o of sold)goods[o.material]=(goods[o.material]||0)+o.quantity;
  const summary=Object.entries(goods).map(([id,n])=>materialText(id,n)).join(', ');
  say(s,`${r.name} sold ${summary} at the town market for ${brl(cents/100)}.`);
  if(!trip.saleOnly || s.deliveryOnly || !foodPolicy(s).automatic || !marketOpen(s))return;
  const incoming=[...inboundFood(s),...homeMeals(s,PROJECTS,PROCESSES,true)];
  const {served,shortfall}=pantryForecast(s,s.foodReserveDays,incoming);
  buyNeededFood(s,incoming,served,shortfall,trip);
}

// Blueprint pickups, exports and town trips: boarding, driving, unloading.
function tripStep(s, ctx) {
  const {dt} = ctx;
  dispatchPlannedMaterials(s,ctx.sites);
  for (const trip of activeTrips(s)) {
    const store=trip.phase==='unloading' ? unloadingTarget(s,trip) : null;
    if(trip.phase==='unloading' && !store)continue;
    const r=s.people.find(person=>person.id===trip.person);
    if (trip.phase === "boarding" || trip.phase === "unloading") {
      const target=store?.point||carDoor(trip.vehicle,roadOf(s));
      r.target = target;
      if (!r.walk.length) {
        const path=route(s,r,target);
        if (!path && trip.phase==='unloading') {
          releaseCarrier(s,trip,r);
          continue;
        }
        r.walk=path||[];
      }
      const next = r.walk[0];
      if (next) {
        const distance = Math.hypot(next.x - r.x, next.z - r.z);
        r.moveSpeed = Math.min(r.cargo ? (trip.barrow ? .82 : .72) : .95, (r.moveSpeed || 0) + dt * 1.8);
        const step = Math.min(distance, dt * r.moveSpeed);
        const candidate = {
          x: r.x + (distance ? ((next.x - r.x) / distance) * step : 0),
          z: r.z + (distance ? ((next.z - r.z) / distance) * step : 0),
        };
        if (walkSegmentClear(s, r, candidate)) {
          r.x = candidate.x;
          r.z = candidate.z;
          if (distance <= step + 0.001) r.walk.shift();
        } else r.walk = [];
      }
      if (Math.hypot(r.x - target.x, r.z - target.z) < 0.025) {
        r.walk = [];
        r.target = null;
        r.moveSpeed = 0;
        if (trip.phase === "boarding") {
          if(trip.boardingFare!==undefined){
            recordVehicleDistance(s,trip.vehicle,tripEstimate(s.worldSettings?.town).km);
            if(s.opening)s.opening.townTrips++;
            delete trip.boardingFare;
          }
          trip.phase="outbound";
          recordPass(s,"car");
        }
        else finishUnload(s,trip,r,store);
      }
    } else {
      // Mud and ruts hold a car up half way along the track.
      if (trip.held > 0) {
        trip.held -= dt;
        if (trip.held > 0) continue;
        delete trip.held;
      }
      const before = trip.left;
      trip.left = Math.max(0, trip.left - dt);
      for (const middle of [(trip.duration||TRIP_DURATION) - DRIVE_DURATION / 2, DRIVE_DURATION / 2])
        if (before > middle && trip.left <= middle) holdOnTrack(s, trip, r, middle);
      trip.phase =
        trip.left > (trip.duration||TRIP_DURATION) - DRIVE_DURATION
          ? "outbound"
          : trip.left > DRIVE_DURATION
            ? "away"
            : trip.left > 0
              ? "inbound"
              : "unloading";
      if (["inbound","unloading"].includes(trip.phase)) finishMarketVisit(s,trip,r);
      if (trip.phase === "unloading") {
        recordPass(s,"car");
        Object.assign(r, carDoor(trip.vehicle,roadOf(s)));
        r.walk = [];
        r.target = null;
        r.cargo = false;
      }
    }
  }
  normalizeTrips(s);
}

function holdOnTrack(s, trip, r, middle) {
  if (!s.mainRoad) return;
  const {seconds, stuck} = carDelay(s);
  if (seconds < .05) return;
  trip.left = middle;
  trip.held = seconds;
  if (stuck < 0) return;
  // Spinning wheels dig the hole deeper.
  const q = s.mainRoad.sections[stuck];
  q.rut = Math.min(300, q.rut + 10); q.spread += (1 - q.spread) * .2;
  say(s, `${r.name}’s car sank in the mud ${Math.round((stuck + .5) * SECTION)} m from the gate. Digging it out takes about half an hour.`);
}

// The cancel action autosaves immediately, even while time is paused.
function normalizeTrips(s) {
  if (!s.trip && s.secondTrip) {
    s.trip = s.secondTrip;
    s.secondTrip = null;
  }
}

// Each resident's turn: the priority ladder from urgent needs to construction.
// Open, reachable ground near a point for a break or a conversation.
const groundSpotFor=s=>(r,center,index,privateBreak=false,reserveBreaks=false)=>{
  const radius=privateBreak?6:1;
  for(let ring=radius;ring<=radius+2;ring++)for(let j=0;j<12;j++) {
    const angle=(j+index)*Math.PI/6;
    const point={x:Math.round(center.x+Math.cos(angle)*ring),z:Math.round(center.z+Math.sin(angle)*ring)};
    if(point.x<CELL_MIN+2 || point.x>CELL_MAX-2 || point.z<CELL_MIN+2 || point.z>CELL_MAX-2 || occupied(s,point.x,point.z))continue;
    if(reserveBreaks && s.people.some(p=>p!==r && p.downtime && Math.hypot(p.downtime.target.x-point.x,p.downtime.target.z-point.z)<.8))continue;
    if(privateBreak && (riverBankAt(point.x,point.z,5,s.landSeed) || Math.hypot(point.x-s.stock.x,point.z-s.stock.z)<5))continue;
    if(s.people.some(p=>p!==r && !atTownJob(p) && ((p.needTask && Math.hypot(p.needTask.target.x-point.x,p.needTask.target.z-point.z)<.8) || Math.hypot(p.x-point.x,p.z-point.z)<.7)))continue;
    if(route(s,r,point))return point;
  }
  return null;
};
// Where a resident goes for each need, and how they get there.
const needApiFor=(s,sites)=>({
  ate:(r,shelf)=>{if(shelf&&shelf.key==='shared-fridge')ateFromFridge(s,shelf,r,say);},
  firstMeal:r=>{
    if(s.mode==='sandbox')return;
    const text=`${r.name} is the first to eat a meal on our own land.`;
    fieldNote(s,'arrival',text,[r.id]);
    say(s,`${text} ${counted(foodPortions(s),'portion')} left in the stores.`);
  },
  sites,
  route: (r,point)=>route(s,r,point),
  go: (r,point)=>go(s,r,point),
  serviceSpot: (node,r)=>utilitySpot(s,node,r),
  camp: ()=>campLocation(s)||s.stock,
  latrine:r=>freeLatrine(s,r),
  pantry: r=>mealShelf(s,r),
  mealDoor:buildingFront,
  mealOpen:p=>!p.removal&&p.work>=PROJECTS[p.key].work&&s.infrastructure.nodes[p.id]?.enabled!==false,
  mealSize:footprint,
  shade:center=>s.projects.filter(p=>p.natural&&!p.felled&&PROJECTS[p.key].kind==='wild-tree'&&
    Math.hypot(p.x-center.x,p.z-center.z)<6).slice(0,2),
  // Meals are eaten at the table canopy or the camp kitchen once there is one.
  mealPlace: (r)=>tendedProjects(s,PROJECTS).filter(p=>['table-canopy','camp-kitchen'].includes(p.key)&&p.work>=PROJECTS[p.key].work&&!p.removal)
    .sort((a,b)=>Math.hypot(a.x-r.x,a.z-r.z)-Math.hypot(b.x-r.x,b.z-r.z)||a.id-b.id)[0]||null,
  river: (r)=>nearestRiverAccess(s,r),
  groundSpot: groundSpotFor(s),
  // For children and for those who help someone else.
  door:r=>{const home=r.home!=null&&projectById(s,PROJECTS,r.home);return home?buildingFront(home):null;},
  places:()=>sites.filter(p=>!p.removal&&p.work>=PROJECTS[p.key].work&&COMMUNITY[PROJECTS[p.key].kind]?.leisure),
  washFor:old=>{
    const nodes=[s.infrastructure.nodes[old.home],...nodeIndex(s.infrastructure).live.filter(n=>n.enabled)];
    const node=nodes.find(n=>n&&SERVICES.wash(s,n));
    return !!node&&useWater(s,node.id,1);
  },
});
// The walks the Access and Comfort views show. Places and routes are chosen by the rules residents
// follow, so ask about a copy of the village with nobody in it (walk-views.js): a route asked for
// here would otherwise stay in the residents' own cache and change where they walk later.
export function onLand(view,measure){
  const previous=activeNavigation;
  activeNavigation=prepareNavigation(view);
  try{return measure(activeNavigation);}finally{activeNavigation=previous;}
}
const walkAlong=(from,path)=>{
  const points=[{x:from.x,z:from.z},...path];
  return {points,cells:points.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p.x-points[i].x,p.z-points[i].z),0)};
};
// From the shared supplies to where people work at a site. Null when nobody can get there.
export function supplyWalk(view,p){
  const from=view.stock,done=p.work>=PROJECTS[p.key].work;
  const spot=done&&accessGeometry(p,PROJECTS[p.key],footprint(p)).work.find(t=>!occupied(view,t.x,t.z)&&route(view,from,t))||workSpot(view,from,p);
  const path=spot&&route(view,from,spot);
  return path?walkAlong(from,path):null;
}
// From a home's door to a meal, a wash, a toilet and something to do. Each answer has the walk and
// the place it leads to, or says whether a place is missing or only out of reach.
export function homeWalks(view,home){
  const door=buildingFront(home),r={id:home.id,home:home.id,x:door.x,z:door.z};
  const api=needApiFor(view,tendedProjects(view,PROJECTS));
  const to=(kind,spot,place)=>{
    const path=spot&&route(view,r,spot);
    return path?{kind,...place,walk:walkAlong(r,path)}:null;
  };
  // Residents try places nearest first, as the crow flies, and take the first they can walk to.
  const seek=(kind,suits,fallback)=>{
    const places=nodeIndex(view.infrastructure).live.filter(n=>n.enabled&&suits(view,n))
      .sort((a,b)=>Math.hypot(a.x-r.x,a.z-r.z)-Math.hypot(b.x-r.x,b.z-r.z));
    for(const node of places){
      if(node.id===home.id)return {kind,home:true,walk:{points:[],cells:0}};
      const site=COMMUNITY[node.kind]?.leisure&&projectById(view,PROJECTS,node.id);
      const found=to(kind,site?reserveLeisure(view,r,site,api.route)?.target:api.serviceSpot(node,r),{site:node.id});
      if(found)return found;
    }
    return fallback?.()||{kind,blocked:places.length>0};
  };
  const shelf=api.pantry(r),table=api.mealPlace(r);
  const meals=shelf?.site.id===home.id?{kind:'meals',home:true,walk:{points:[],cells:0}}:
    shelf?to('meals',shelf.spot,{site:shelf.site.id}):
    to('meals',api.groundSpot(r,table||view.stock,0),table?{site:table.id}:{name:'shared supplies'});
  const camp=view.infrastructure.nodes[0];
  return [
    meals||{kind:'meals',blocked:true},
    seek('washing',SERVICES.wash,()=>{
      const bank=view.hydrology?.river>=1&&api.river(r);
      return bank&&to('washing',api.groundSpot(r,bank,0),{name:'river'});
    }),
    seek('toilet',SERVICES.toilet,()=>{
      if(!camp?.enabled||toiletSpace(camp)<toiletWaste(view.infrastructure,camp,'bowels'))return null;
      return to('toilet',view.gear?api.latrine(r)?.site:api.groundSpot(r,api.camp(),8,true),{name:'camp latrine'});
    }),
    seek('leisure',SERVICES.leisure),
  ];
}
function residentsStep(s, ctx) {
  const {dt} = ctx;
  const needApi = needApiFor(s, ctx.sites);
  // Residents can finish orders during this pass. Skip absent categories and recheck live orders before assigning them.
  const removalsPending = ctx.sites.some(p => p.removal);
  const constructionPending = removalsPending || anyUnfinished(ctx.sites, PROJECTS);
  const operationsPending = s.operations?.some(o => !o.done);
  const animalCarePending = s.upkeep?.jobs.some(job => job.care && !job.done);
  const farmJobsPending = operationsPending && s.operations.some(op => !op.done && !op.waitingSeeds && op.phase !== 'growing' && isFarmWork(s,op));
  // Someone on the way to an available meal does not need a second cook.
  const here=r=>!atTownJob(r) && r.action!=='town' && !r.canoe;
  const mealShortage=operationsPending && s.infrastructure.hungry &&
    s.people.filter(r=>here(r) && r.needs.hunger<15).length>foodPortions(s);
  const waterShortage=operationsPending && s.infrastructure.thirst &&
    s.people.some(r=>here(r) && r.needs.hydration<30 && r.needTask?.kind!=='hydration') &&
    !nodeIndex(s.infrastructure).live.some(n=>n.enabled && ['camp','well','water-storage'].includes(n.kind) && n.water[0]>=.5);
  // Prepare for the next shared meal and refill before the last round of drinks.
  // Predictive jobs never extend the workday or displace an assigned worker.
  const off=offDuty(s);
  const prepareMeal=!off && operationsPending && foodPortions(s)*3<platesADay(s)*2 &&
    s.operations.some(op=>!op.done && providesMeal(op));
  const topUp=!off && operationsPending && s.operations.some(op=>!op.done && matchesWorkGroup(s,op,'drink') &&
    s.infrastructure.nodes[op.site].water[0]<s.people.length*.5);
  const pending = {removalsPending, constructionPending, operationsPending, animalCarePending, farmJobsPending, mealShortage, waterShortage, prepareMeal, topUp, offDuty: off};
  workday.set(s,pending);
  for (const [i,r] of s.people.entries()){
    if(onFoot(r)&&!chosenWork(r))continue;
    if(r.handling && s.time-r.handling.start<1.15 && r.action!=='town')continue;
    delete r.handling;
    if(r.resumeWork && (s.time>=r.resumeWork.until ||
       r.resumeWork.id===(r.resumeWork.kind==='operation'?r.operation:r.job)))delete r.resumeWork;
    const carrying=r.cargo,run=r.stockRun;
    residentTurn(s,r,i,dt,needApi,pending);
    if(!!carrying!==!!r.cargo && r.action!=='town' && !r.tentPhase && !r.needTask && !r.outsideWork){
      const trip=run||r.stockRun;
      const siteId=trip ? (r.cargo?trip.from:trip.to) : r.handlingSite;
      const site=siteId&&projectById(s,PROJECTS,siteId);
      const [w,d]=site?footprint(site):[0,0];
      const facing=site&&!site.removal&&(!site.storagePaused||r.cargo)
        ? {x:site.x+(w-1)/2,z:site.z+(d-1)/2} : trip?s.stock:null;
      r.moveSpeed=0;
      r.handling={start:s.time,lifting:!!r.cargo,facing,site:facing && facing!==s.stock ? site?.id : undefined};
    }
    if(r.handlingSite!==undefined)delete r.handlingSite;
  }
}

// One resident's turn. The rungs are tried in order and each `continue` ends the turn: the body is
// a one-pass do…while so the ladder reads exactly as it did inside the residents loop.
function carryToolBonus(s,r,dt) {
  const loan=s.equipment?.loans[r.id];
  return loan && ['bucket','watering-can','produce-crates'].includes(loan.item) ? useEquipment(s,r,loan.item,loan.task,dt) : 1;
}
function residentTurn(s, r, i, dt, needApi, village) {
  if(isBaby(s,r)){babyTurn(s,r,dt);return;}
  if(onFoot(r))return playedTurn(s,r,i,dt,needApi,village);
  const child = isChild(s,r), duty = child ? '' : careDuty(s,r);
  // Someone who has put in a full day stops, and so does someone who needs time to themselves.
  const stop = child ? 'child' : duty ? 'care' : onLeave(s, r) || needsHelp(s, r) ? 'leave' : village.offDuty ? null : dayDone(s, r) ? 'done' : needsTimeOff(s, r) && !r.dayShiftBooked && !r.favourBooked ? 'rest' : lightWork(s, r) ? 'light' : null;
  const gentle = !child && lightWork(s, r);
  if (gentle && r.job != null && !r.cargo) { r.job = null; r.workSpot = null; r.supplyGoal = null; }
  const pending = stop || gentle ? {...village, offDuty: stop || village.offDuty, ...gentle ? {removalsPending: false, constructionPending: false} : {}} : village;
  const {removalsPending, constructionPending, operationsPending, animalCarePending, farmJobsPending} = pending;
  do {
      // Stay with the boat until moored. Ordinary walking and personal
      // tasks cannot send a crew member across the water on foot.
      if(r.canoe){canoeTurn(s,r,dt,fishOffshore);continue;}
      if(downtimeInvalid(s,r,PROJECTS,needApi.sites)){clearDowntime(r);r.walk=[];r.target=null;}
      if(r.downtime && (r.job!=null || r.operation!=null || r.linkJob!=null || r.needTask || r.cargo || r.tentPhase || r.sleepUntil || r.outsideWork || r.action==='town'))clearDowntime(r);
      if(r.stockRun&&!r.stockRun.picked&&(r.action==='town'||r.outsideWork||r.sleepUntil||r.energy<25||pending.offDuty))delete r.stockRun;
      if(r.errand&&(r.action==='town'||r.outsideWork||r.sleepUntil||r.energy<25||pending.offDuty&&!URGENT.includes(r.errand.kind)))dropErrand(r);
      if (r.action === "town") continue;
      if(r.away?.phase==='gone'){awayTurn(s,r,roadExit(s),go);continue;}
      if(atTownJob(r)){outsideWorkStep(s,r,dt,go,say,materialText);continue;}
      const canDrink=r.needs.hydration<10&&nodeIndex(s.infrastructure).live.some(n=>{
        if(!n.enabled||n.water[0]<.5||['coop','goat_pasture','wetland'].includes(n.kind))return false;
        const spot=utilitySpot(s,n,r);return spot&&route(s,r,spot);
      });
      // A full tank cannot be used. Let tired residents recover enough
      // to service it instead of waking them on every tick.
      const toiletUrgent=Math.min(r.needs.bladder,r.needs.bowels)<10 &&
        nodeIndex(s.infrastructure).live.some(n=>n.enabled&&['camp','home','eco_toilet'].includes(n.kind)&&
          toiletSpace(n)>=toiletWaste(s.infrastructure,n,r.needs.bladder<10?'bladder':'bowels')&&
          (n.kind!=='camp'||!s.gear||!(r.sleepUntil||r.tentPhase==='inside')||freeLatrine(s,r)));
      const urgent=toiletUrgent || canDrink || (r.needs.hunger<15 && mealToTry(s,r));
      if((r.sleepUntil || r.tentPhase==='inside') && urgent) {
        if(r.sleepUntil)r.resumeSleepUntil=r.sleepUntil;
        r.sleepUntil=null;
        if(r.tentPhase){r.tentPhase='exit';r.tentAt=s.time;}
        else {r.action='idle';r.walk=[];r.target=null;}
      }
      if(r.resumeSleepUntil && !r.needTask && !r.tentPhase && !r.cargo && !urgent && Math.min(r.needs.bladder,r.needs.bowels,r.needs.hydration)>30 && (r.needs.hunger>30 || !mealToTry(s,r))) {
        if(r.resumeSleepUntil>s.time){r.sleepUntil=r.resumeSleepUntil;r.action='rest';r.walk=[];r.target=null;}
        r.resumeSleepUntil=null;
      }
      if (!r.sleepUntil && (!r.away || urgent)) chooseNeed(s,r,i,needApi);
      if (r.tentPhase) {
        r.action = "rest";
        if (r.tentPhase === "enter" && s.time - r.tentAt >= 1.5)
          r.tentPhase = "inside";
        if (r.tentPhase === "inside") {
          r.energy = Math.min(100, r.energy + dt * (r.sleepUntil ? RESTING.sleep : RESTING.nap) * restFactor(s,r,PROJECTS) * leakRest(s,r,PROJECTS) * (r.sleepUntil ? nightFeeds(s,r) : 1));
          const recovered = recoveryEnergy(s, r, constructionPending);
          if ((r.sleepUntil ? s.time >= r.sleepUntil : r.energy >= recovered) || s.stage === "evening") {
            if(r.sleepUntil)wakeRested(s,r,PROJECTS);
            r.sleepUntil=null;
            r.tentPhase = "exit";
            r.tentAt = s.time;
          }
        }
        if (r.tentPhase === "exit" && s.time - r.tentAt >= 1.5) {
          r.tentPhase = null;
          delete r.restTent;
          r.restSite = null;
          r.action = "idle";
        }
        continue;
      }
      // Going off duty turns an empty-handed resident back from the job they were walking to.
      if (!pending.offDuty) delete r.offDuty;
      else if (r.offDuty) r.offDuty = pending.offDuty;
      else {
        r.offDuty = pending.offDuty;
        delete r.removalJob;
        if (!r.cargo && !r.needTask && !r.outsideWork && !r.downtime && r.action !== 'service' && !r.dayShiftBooked && !r.favourBooked) { r.walk = []; r.target = null; }
      }
      if(r.welcome&&welcomeTurn(s,r,urgent))continue;
      // Leisure is interruptible: a newly available task beats finishing a stroll.
      if (
        s.stage === "playing" &&
        !r.job &&
        r.operation == null &&
        r.linkJob == null &&
        !r.needTask &&
        r.energy >= 25 &&
        [
          "idle",
          "relax",
          "look",
          "stretch",
          "chat",
          "stroll",
          "breathe",
        ].includes(r.action) &&
        !r.welcome && !pending.offDuty && constructionPending && availableProject(s, r)
      ) {
        r.walk = [];
        r.target = null;
        clearDowntime(r);
      }
      if (r.energy < 25 && r.job && !r.cargo && !r.needTask) {
        r.walk=[]; r.target=null; r.job=null; r.supplyGoal=null;
      }
      if (r.dayShiftBooked || r.favourBooked) startOutsideWork(s,r,route);
      if (waitsForHelp(s, r) && !r.needTask && !r.cargo && !r.sleepUntil && !r.operation && !r.job) {
        clearDowntime(r);
        r.walk = []; r.target = null; r.action = 'idle';
        continue;
      }
      if (r.walk.length) {
        const next = r.walk[0],
          dx = next.x - r.x,
          dz = next.z - r.z,
          d = Math.hypot(dx, dz),
          desiredSpeed =
            (r.cargo ? 0.72 : r.downtime?.kind==="shelter" ? 1.38 : 0.95) / surfaceCost(s,Math.round(r.x),Math.round(r.z)) *
            (r.cargo ? carryToolBonus(s,r,dt) : 1) *
            (0.92 + rhythm(r.id) * 0.035) *
            (r.energy < 35 ? 0.8 : 1) * walkPace(s,r),
          braking = r.walk.length === 1 ? Math.max(0.25, Math.min(1, d * 2)) : 1;
        r.moveSpeed = Math.min(
          desiredSpeed * braking,
          (r.moveSpeed || 0) + dt * 1.8,
        );
        const nearby = s.people.some(
          (other) =>
            other !== r &&
            other.action !== "town" && !atTownJob(other) &&
            Math.hypot(other.x - r.x, other.z - r.z) < 0.75,
        );
        const step = dt * r.moveSpeed * (nearby ? 0.65 : 1);
        const travel = Math.min(step, d);
        const candidate = {
          x: r.x + (d ? (dx / d) * travel : 0),
          z: r.z + (d ? (dz / d) * travel : 0),
        };
        // Ease the sidestep as we brake at a busy door. With remaining
        // distance a = d - travel, a² + lateral² <= a*d < d². Even a
        // tired carrier taking one-second steps gets closer every time.
        if (d > 0.1 && travel < d && nearby) {
          const lateral = Math.min(dt * 0.18, Math.sqrt(travel * (d - travel)));
          const sidestep = {
            x: candidate.x + (dz / d) * lateral,
            z: candidate.z - (dx / d) * lateral,
          };
          if (
            walkSegmentClear(s, r, sidestep) &&
            walkSegmentClear(s, sidestep, next)
          ) {
            candidate.x = sidestep.x;
            candidate.z = sidestep.z;
          }
        }
        if (walkSegmentClear(s, r, candidate)) {
          r.x = candidate.x;
          r.z = candidate.z;
          if (Math.hypot(r.x - next.x, r.z - next.z) < 0.015) r.walk.shift();
        } else {
          r.walk = route(s, r, r.target || next) || [];
        }
        r.energy = Math.max(0, r.energy - dt * TIRING.walk);
        continue;
      }
      r.moveSpeed = 0;
      if (r.outsideWork) {
        if (!advanceNeed(s,r,dt,needApi)) outsideWorkStep(s,r,dt,go,say,materialText);
        continue;
      }
      if (r.away && awayTurn(s, r, roadExit(s), go)) continue;
      if (r.farewell && farewellTurn(s, r, roadExit(s), go)) continue;
      if (s.stage === "evening") {
        r.action = "meal";
        go(s, r, restSpot(s, i));
        continue;
      }
      if (advanceNeed(s,r,dt,needApi)) continue;
      if(r.stockRun){stockRunStep(s,r,i);continue;}
      if(r.errand&&errandTurn(s,r,dt,errandApi(s,i),[]))continue;
      if (
        !r.cargo && (r.sleepUntil || r.energy < 25 ||
        (r.action === "rest" &&
          r.energy <
            recoveryEnergy(s, r, constructionPending)))
      ) {
        r.action = "rest";
        r.job = null;
        r.workSpot = null;
        r.cargo = false;
        chooseRestingPlace(s, r, i);
        const portable=s.gear&&!r.restSite;
        const door=portable?tentAt(s,i):restingDoor(s,i);
        if(!door){
          // An incomplete camp has no invisible extra beds. Rest in place.
          r.walk=[];r.target=null;
          r.energy=Math.min(100,r.energy+dt*RESTING.outdoors);
          if(s.time>=r.sleepUntil)r.sleepUntil=null;
          continue;
        }
        if (go(s,r,door)) {
          if(portable)r.restTent=s.gear.findIndex(g=>g.site===door);
          r.tentPhase = "enter";
          r.tentAt = s.time;
          r.walk = [];
          r.target = null;
          if(r.sleepUntil)cameHome(s,r,say);
        }
        continue;
      }
      if (child) {
        r.job = r.operation = r.linkJob = r.workSpot = r.supplyGoal = null;
        childTurn(s, r, i, dt, needApi);
        continue;
      }
      if(operationsPending&&!stop&&!r.cargo&&!r.job&&!r.outsideWork&&
        !toiletOpen(s.infrastructure.nodes[0])&&
        operationalWork(s,r,i,dt,false,'sanitation'))continue;
      if (s.unpack && !gentle && stop !== 'care' && stop !== 'leave' && unpackStep(s, r, dt)) continue;
      if (
        r.operation &&
        s.operations?.some(
          (o) =>
            o.id === r.operation &&
            !o.done &&
            (o.phase === "return" && (!pending.offDuty || !o.returningToSite) || (o.water && o.phase === "deliver" && r.cargo)),
        )
      ) {
        if (operationalWork(s, r, i, dt)) continue;
      }
      // Off duty: what is in hand was finished above. Animals, a hungry or thirsty village
      // and, in rain, work under a roof still get done; everything else waits.
      if (pending.offDuty && !r.cargo && !r.outsideWork) {
        // Both hands are on a baby, or on somebody who needs an arm. Someone on leave has none to spare either.
        if (duty === 'help' || duty === 'baby' || stop === 'leave') {
          r.job = null; r.workSpot = null; r.supplyGoal = null; r.operation = null; r.linkJob = null;
          if (!duty || !careTurn(s, r, i, dt, needApi, village.offDuty === 'evening')) relax(s, r, i, dt, needApi);
          continue;
        }
        if (!gentle && goatsAbroad(s) && errandTurn(s,r,dt,errandApi(s,i),URGENT)) continue;
        if (!gentle && animalCarePending && performUpkeep(s,r,dt,go,changeMaterial,MATERIALS,i=>carDoor(i,roadOf(s)),useWater,workSpot,true,serviceShelf)) continue;
        // Feeding needs fresh water even when rain or night stops field work.
        if (!gentle && animalCarePending && operationsPending && operationalWork(s,r,i,dt,true)) continue;
        if (!gentle && pending.waterShortage && operationalWork(s,r,i,dt,false,'drink')) continue;
        if (pending.mealShortage && operationalWork(s,r,i,dt,false,'meal')) continue;
        const camp = s.infrastructure.nodes[0];
        if (!gentle && operationsPending && !toiletOpen(camp) && operationalWork(s,r,i,dt,false,'sanitation')) continue;
        if (operationsPending && (pending.offDuty === 'rain' || stop === 'light' || duty && village.offDuty !== 'evening') && operationalWork(s,r,i,dt,false,'indoor')) continue;
        r.job = null; r.workSpot = null; r.supplyGoal = null; r.operation = null; r.linkJob = null;
        if (duty && careTurn(s, r, i, dt, needApi, village.offDuty === 'evening')) continue;
        relax(s, r, i, dt, needApi);
        continue;
      }
      let digging = false;
      if (!r.cargo && !r.operation && !r.outsideWork && !r.removalJob && r.action !== 'service') {
        if (goatsAbroad(s) && errandTurn(s,r,dt,errandApi(s,i),URGENT)) continue;
        if (animalCarePending && performUpkeep(s,r,dt,go,changeMaterial,MATERIALS,i=>carDoor(i,roadOf(s)),useWater,workSpot,true,serviceShelf)) continue;
        if (pending.waterShortage && operationalWork(s,r,i,dt,false,'drink')) continue;
        if (pending.mealShortage && operationalWork(s,r,i,dt,false,'meal')) continue;
        if(!r.job && pending.topUp && operationalWork(s,r,i,dt,false,'drink'))continue;
        if(!r.job && pending.prepareMeal && operationalWork(s,r,i,dt,false,'meal'))continue;
        // One runner can refill an empty home even on a busy farm.
        if(r.home&&!r.job&&!pending.constructionPending&&!s.infrastructure.hungry&&
          !projectById(s,PROJECTS,r.home)?.stores?.meals && startStockRun(s,r,i,true))continue;
        // Ripe crops, thirsty beds and animals cannot wait. Preparing and planting can:
        // while building or clearing is waiting, only part of the village tends beds.
        digging = farmJobsPending && buildsForWater(s,r,pending);
        if (farmJobsPending && !digging && operationalWork(s,r,i,dt,false,bedHandsFull(s,r,pending) ? 'farm-pressing' : 'farm')) continue;
      }
      if (operationsPending && !r.cargo && !r.operation && !r.job && !r.removalJob && napForTide(s,r)) { r.action = 'rest'; continue; }
      // Finish an assigned batch before reconsidering work categories. Otherwise
      // changing availability can shuffle the reserved slots on every tick.
      if (removalsPending && r.energy >= 25 && removalStep(s,r,dt,lifecycle)) continue;
      if (r.outsideJobEnabled && !r.dayShiftBooked && startOutsideWork(s,r,route)) {
        outsideWorkStep(s,r,dt,go,say,materialText);
        continue;
      }
      if(r.energy>=25&&performUpkeep(s,r,dt,go,changeMaterial,MATERIALS,i=>carDoor(i,roadOf(s)),useWater,workSpot,false,serviceShelf))continue;
      if(!gentle&&(s.mainRoad?.works?.length||r.trackJob)&&roadTurn(s,r,dt))continue;
      if(!r.job&&!r.operation&&!r.outsideWork&&!r.dayShiftBooked&&errandTurn(s,r,dt,errandApi(s,i),EVERYDAY_WALKS))continue;
      const activeOperation = operationsPending && s.operations.find(o => o.id === r.operation && !o.done);
      if(activeOperation && !r.job && operationalWork(s,r,i,dt,false,workGroup(activeOperation,PROCESSES))) continue;
      if (s.infrastructure.lines?.length && installLine(s, r, dt)) continue;
      // Needs and completed carrying trips always win. Reserve available people,
      // not fixed residents who might be asleep, for essential and income work.
      const priorities = economyPolicies(s).work;
      if (operationsPending && !digging) {
        const ready = s.people.filter(a => canWork(s,a) && a.offDuty !== 'care' && !a.canoe && a.energy >= 25 && !a.tentPhase && !a.sleepUntil && !a.needTask && !a.cargo && a.action !== 'town' && !a.outsideWork);
        const slot = ready.indexOf(r);
        const essentialSlots = priorities.essentialWorkers ?? 1;
        const essential = slot >= 0 && slot < essentialSlots;
        const producer = slot >= 0 && slot >= essentialSlots && slot < essentialSlots + (priorities.productionWorkers ?? 1);
        const groups = ['food', 'maintenance', 'production'].sort((a,b) => (priorities[b] ?? 2) - (priorities[a] ?? 2));
        let serviced = false;
        for (const group of groups) {
          const reserved = group === 'production' ? producer : essential;
          if (!r.cargo && (reserved || (priorities[group] ?? 2) > (priorities.construction ?? 2)) && operationalWork(s, r, i, dt, false, group)) {
            serviced = true;
            break;
          }
        }
        if (serviced) continue;
      }
      constructionTurn(s, r, i, dt, needApi, pending);
  } while (false);
}

// The nearest tank with water to spare beyond drinking, within a walk with a watering can.
function canTank(s,p){
  let best,far=20;
  for(const site of tendedProjects(s,PROJECTS)){
    const node=s.infrastructure.nodes[site.id];
    if(!node?.enabled||isTrough(node)||site.removal||!(node.capacity[0]>0)||node.water[0]<drinkingReserve(s,node)+40)continue;
    const away=Math.hypot(site.x-p.x,site.z-p.z);
    if(away<far){far=away;best=node;}
  }
  return best;
}
function relax(s, r, i, dt, needApi) {
  idleActivity(s, r, i, dt, {
    ...needApi,catalog:PROJECTS,
    openPatch:(a,b)=>[a,b].every(q=>q.x>CELL_MIN+1 && q.x<CELL_MAX-1 && q.z>CELL_MIN+1 && q.z<CELL_MAX-1) && walkSegmentClear(s,a,b),
    wash:id=>useWater(s,id,4),
    say,label:p=>projectLabel(p,PROJECTS,s),
    change:(id,n,lots,reason)=>changeMaterial(s,id,n,lots,reason),
    tank:p=>canTank(s,p),
    pour:(p,litres)=>{
      const tank=canTank(s,p),got=tank?Math.min(litres,Math.floor(tank.water[0]-drinkingReserve(s,tank))):0;
      return got>0&&useWater(s,tank.id,got,true)?got:0;
    },
    projectSpot:(p,resident)=>leisureSpot(s,resident,p),
    center:p=>({x:p.x+(footprint(p)[0]-1)/2,z:p.z+(footprint(p)[1]-1)/2}),
    sheltered:kind=>['shed','rain-shelter'].includes(kind)||!!COMMUNITY[kind]?.sheltered,
  });
}

// The last rung: take or keep a construction job, fetch its loads, carry them and build.
// Each `continue` ends the turn, as in residentTurn.
function constructionTurn(s, r, i, dt, needApi, pending) {
  const {removalsPending, constructionPending, operationsPending, animalCarePending, farmJobsPending} = pending;
  do {
      let p = r.job != null && s.projects.find(
        (p) => !p.removal && p.id === r.job && !p.pendingMaterials && !p.localSupply && p.work < PROJECTS[p.key].work &&
          (r.cargo || roomOnCrew(s,r,p)),
      );
      if (!p) {
        r.job = null;
        r.workSpot = null;
        r.cargo = false;
        p = constructionPending && availableProject(s, r);
        if (p) {
          r.operation=null;
          r.workSpot = workSpot(s, r, p);
          r.job = p.id;
          clearDowntime(r);
          r.lookAt = null;
          r.supplyGoal = null;
          r.target = null;
        }
      }
      if (!p) {
        // A skilled resident returning from a break should resume their
        // unfinished craft before volunteering for a restocking run.
        if(operationsPending && s.operations.some(o=>!o.done && o.crafter===r.id) &&
           operationalWork(s,r,i,dt))continue;
        if(startStockRun(s,r,i))continue;
        if (operationalWork(s, r, i, dt)) continue;
        relax(s, r, i, dt, needApi);
        // Leisure restores fun and social needs; it does not substitute for sleep.
        continue;
      }
      if (!r.workSpot || occupied(s, r.workSpot.x, r.workSpot.z))
        r.workSpot = workSpot(s, r, p);
      if (!r.workSpot) {
        r.job = null;
        continue;
      }
      const dest = r.workSpot;
      const loads = requiredLoads(p);
      // The ground is levelled before anything is stacked or built on it.
      if (p.digging > 0 && !r.cargo) {
        r.action = 'walk';
        if (r.energy < 25 || pending.offDuty) { r.action = 'idle'; continue; }
        if (!go(s,r,dest)) continue;
        r.action = 'build';
        r.work += dt;
        r.energy = Math.max(0, r.energy - dt * TIRING.dig);
        p.digging -= dt * workMultiplier(r,p.key) * workPace(s,r) * (r.needs.hunger<15 ? 0.65 : 1);
        if (!(p.digging > 0)) { delete p.digging; r.target = null; }
        continue;
      }
      // Collect reserved batches at their original shelf. Loads entirely
      // from receiving can still be staged at a nearby depot.
      const transit = s.people.filter(other => other.job === p.id && other.cargo);
      const inTransit = transit.reduce((n,other) => n + carriedLoads(other), 0);
      const remaining = Math.max(0, loads - p.delivered - (p.staged || 0) - inTransit);
      let depot = s.projects.find(other => other.id === p.depot && other.work >= PROJECTS[other.key].work);
      if (!p.loadOrigins && !depot && !(p.staged > 0)) {
        depot = s.projects.filter(other => other.id !== p.id && STORAGE_KINDS.includes(PROJECTS[other.key].kind) && other.work >= PROJECTS[other.key].work &&
          Math.hypot(other.x-p.x,other.z-p.z) < 8 &&
          Math.hypot(other.x-s.stock.x,other.z-s.stock.z)+Math.hypot(other.x-p.x,other.z-p.z) < Math.hypot(p.x-s.stock.x,p.z-s.stock.z)*1.35)
          .sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))
          .find(other=>workSpot(s,r,other));
        p.depot = depot?.id;
      }
      if (!r.cargo && p.delivered < loads) {
        const staged = (p.staged || 0) > 0 && depot;
        if (!staged && !remaining) {
          r.job=null; r.workSpot=null; r.action='idle'; r.target=null;
          continue;
        }
        r.action = 'collect';
        const sourceId=staged ? depot.id : p.loadOrigins?.[p.delivered+inTransit]||0;
        const source=staged?workSpot(s,r,depot):storageStop(s,r,i,sourceId).point;
        if (!source) { r.job=null; continue; }
        if(r.supplySource!==sourceId){r.supplyGoal=null;r.walk=[];r.target=null;}
        r.supplySource=sourceId;
        if (!r.supplyGoal) r.supplyGoal=source;
        if (go(s,r,r.supplyGoal)) {
          const limit=Math.min(staged?2:4,staged?p.staged:remaining);
          const first=staged ? p.delivered+transit.reduce((n,a)=>n+(a.haulStage==='site'?carriedLoads(a):0),0) : loads-remaining;
          r.haulLoads=depot ? depotLoadCount(projectMaterials(p,PROJECTS),MATERIALS,first,limit) : 1;
          r.haulStage = staged || !depot ? 'site' : 'storage';
          if(staged) p.staged-=r.haulLoads;
          r.supplyGoal=null; r.cargo=true; r.target=null;
        }
        continue;
      }
      r.action = r.cargo ? 'carry' : 'walk';
      const delivery = r.cargo && r.haulStage==='storage' && depot ? workSpot(s,r,depot) : dest;
      if(!delivery || !go(s,r,delivery)) continue;
      if(r.cargo) {
        if(r.haulStage==='storage' && depot) p.staged=(p.staged||0)+carriedLoads(r);
        else p.delivered=Math.min(loads,p.delivered+carriedLoads(r));
        r.cargo=false; r.haulLoads=0; r.haulStage=null;
        r.target=null;
        if(p.delivered<loads || pending.offDuty) continue;
      }
      if (p.delivered < loads || r.energy < 25) continue;
      r.action = "build";
      const before = p.work;
      p.work = Math.min(
        PROJECTS[p.key].work,
        p.work +
          dt *
            practise(s,r,'building',dt) * workMultiplier(r,p.key) * workPace(s,r) * (p.localDesign&&PROJECTS[p.key].kind==='home'?PROJECTS[p.key].construction.hours/assemblyHours(PROJECTS[p.key],p.billOfMaterials):1) *
            crewEfficiency(s.people.filter(other=>other.job===p.id&&other.action==='build').length) *
            useEquipment(s,r,"carpentry-tools",`job:${p.id}`,dt,PROJECTS[p.key].work) *
            (s.opening &&
            !s.opening.complete &&
            s.rain &&
            !openingProgress(s, PROJECTS).shelter
              ? 0.8
              : 1) *
            (r.needs.hunger<15 ? 0.65 : 1),
      );
      r.work += dt;
      r.energy = Math.max(0, r.energy - dt * TIRING.build);
      if (before < PROJECTS[p.key].work && p.work >= PROJECTS[p.key].work) {
        invalidateNavigation(s);
        if(p.key==='road'){
          const path = pathRoutes(s.projects,PROJECTS.road.work).get(pathId(p));
          tidyQueue(s,PROJECTS);
          r.job=path.head && !path.head.pendingMaterials ? path.head.id : null;
          r.workSpot=null;
          r.supplyGoal=null;
          r.target=null;
          if(!path.head) say(s,`${path.count*2} m of village path ready.`);
          continue;
        }
        if (s.opening && !s.opening.complete) {
          const progress = openingProgress(s, PROJECTS);
          for (const [key, line] of Object.entries({
            gathering:
              speaker(s,'company')+": Somewhere to sit together. This is starting to feel like our place.",
            shelter:
              speaker(s,'wash')+": A dry place to take a break. We can stop rushing when the rain comes.",
            supplies:
              speaker(s,'shelter')+": Tools and supplies are protected. We can save the rest of our money for tomorrow.",
          })) {
            if (progress[key] && !s.opening[key]) {
              s.opening[key] = true;
              say(s, line);
            }
          }
        }
        say(
          s,
          `${PROJECTS[p.key].name} is ready. ${p.key === "gathering" ? "Somewhere to sit together at last." : p.key === "shelter" ? "A roof for our first night." : p.key === "water" ? "Water close at hand." : PROJECTS[p.key].kind === "eco_toilet" ? "A little privacy goes a long way." : "Ready for the community to use."}`,
        );
      }
  } while (false);
}
export function save(s) {
  // Resting wild-tree nodes are rebuilt on load (see wild-land.js).
  return JSON.stringify(s.infrastructure?.nodes ? {...s, infrastructure: {...s.infrastructure, nodes: savedNodes(s, PROJECTS)}} : s);
}
export function restore(text) {
  return restoreWithReason(text).state;
}
// Why a save was rejected: the first failed check, or the exception. restore() returns only the state.
export function restoreWithReason(text) {
  let reason = '';
  const fail = why => {reason = why; return null;};
  const state = restoreState(text, fail);
  return {state, reason: state ? '' : reason || 'unknown'};
}
function restoreState(text, fail) {
  try {
    const s = JSON.parse(text);
    if (
      s.version !== 2 ||
      !["arrival", "playing", "evening"].includes(s.stage) ||
      !Array.isArray(s.people) ||
      !validResidents(s.people.map(r=>r?.id)) ||
      (s.foundingCount!==undefined && (!Number.isInteger(s.foundingCount) || s.foundingCount<5 || s.foundingCount>CAST.length)) ||
      !Array.isArray(s.projects) ||
      s.projects.length > 128 * 128
    )
      return fail('shape: version, stage, resident roster or project count');
    if(s.projects.some(p=>p?.pathId!==undefined && (p.key!=='road'||!Number.isInteger(p.pathId)||p.pathId<1||p.pathId>p.id)))return fail('path route');
    restoreWildNodes(s, PROJECTS);
    for(const r of s.people)if(r?.removalJob!==undefined&&!s.projects.some(p=>p?.id===r.removalJob))delete r.removalJob;
    if(Array.isArray(s.operations)&&s.infrastructure?.nodes){
      s.operations=s.operations.filter(op=>{
        if(!op?.water||op.water.from===-1||s.infrastructure.nodes[op.water.from])return true;
        if(op.phase==='deliver'){op.water.from=-1;return true;}
        for(const r of s.people)if(r.operation===op.id){r.operation=null;r.cargo=false;r.action='idle';}
        return false;
      });
    }
    if(activeTrips(s).some(t=>!validAlso(t,MATERIALS)))return fail('trip shopping list');
    if(activeTrips(s).some(t=>t.quantity!==undefined && (t.material!=='food'||t.quantity!==MATERIALS.food.quantity/2||t.saleOnly||t.project||!t.foodLots)))return fail('split food order');
    if(activeTrips(s).some(t=>t.boardingFare!==undefined && (t.phase!=='boarding'||t.boardingFare!==transportCost({...s,deliveryOnly:false}))))return fail('trip boarding fare');
    if(!validWeather(s))return fail('weather');if(!validHydrology(s))return fail('hydrology');if(!validAnimalCare(s,PROJECTS))return fail('animal care');
    ensureHydrology(s);
    if(s.weather===undefined)weatherStep(s);
    if(!validGathering(s))return fail('gathering');
    retireDrySpells(s);
    restoreHomeAssignments(s);
    repairFootfall(s);
    retireUntreatedWater(s);
    numberProjects(s, PROJECTS);
    // Saves predating narrow footbridges retain their exact 8×2 occupancy,
    // centre, rotations and deck width. New plans explicitly write version 1.
    for (const project of s.projects) {
      if (!project || !validSiteVersion(project)) return fail('project site version');
      if (project.key === 'bridge') project.siteVersion ??= 0;
    }
    // Retired reclaimed-parts economy: remove obsolete stock, sites and jobs.
    delete s.materials?.salvage;
    const retiredSites=new Set(s.projects.filter(p=>p.key==='supply-4').map(p=>p.id));
    s.projects=s.projects.filter(p=>!retiredSites.has(p.id));
    if(Array.isArray(s.operations))s.operations=s.operations.filter(o=>!retiredSites.has(o.site)&&!['salvage','hardware','tools'].includes(o.recipe));
    if(s.infrastructure?.nodes){
      for(const id of retiredSites)delete s.infrastructure.nodes[id];
      nodesChanged(s.infrastructure.nodes);
      if(Array.isArray(s.infrastructure.links))s.infrastructure.links=s.infrastructure.links.filter(l=>!retiredSites.has(l.from)&&!retiredSites.has(l.to));
    }
    if(s.trip?.material==='salvage'){
      s.money+=30; // Refund the retired shop batch already paid for.
      const traveler=s.people.find(r=>r.id===s.trip.person);
      if(traveler){traveler.action='idle';traveler.x=s.stock.x;traveler.z=s.stock.z;}
      s.trip=null;
    }
    if (
      s.opening &&
      (s.opening.version !== 1 ||
        !Number.isInteger(s.opening.townTrips) ||
        s.opening.townTrips < 0 ||
        (s.opening.complete !== undefined &&
          typeof s.opening.complete !== "boolean"))
    )
      return fail('opening');
    if (s.mode !== undefined && s.mode !== "sandbox" && s.mode !== "story")
      return fail('mode');
    if (s.instantBuild !== undefined && typeof s.instantBuild !== "boolean")
      return fail('instantBuild');
    s.terrainPads ??= [];
    if (
      !Array.isArray(s.terrainPads) ||
      s.terrainPads.length > 4096 ||
      s.terrainPads.filter(p => p?.terraform).length > 1 ||
      s.terrainPads.some(
        (p) =>
          !p || (p.terraform !== undefined ? !validTerrainVertices(p) : (
          ![p.left, p.right, p.top, p.bottom, p.height].every(
            Number.isFinite,
          ) ||
          p.left < -128 ||
          p.right > 128 ||
          p.top < -128 ||
          p.bottom > 128 ||
          p.left >= p.right ||
          p.top >= p.bottom ||
          p.height < 0 ||
          p.height > 12 ||
          [p.left, p.right, p.top, p.bottom].some((n) => n % 2 !== 0))),
      )
    )
      return fail('terrain pads');
    s.elevationSeed ??= 0;
    if (
      !Number.isInteger(s.elevationSeed) ||
      s.elevationSeed < 0 ||
      s.elevationSeed > 0xffffffff
    )
      return fail('elevationSeed');
    s.landSeed ??= 0;
    if (
      !Number.isInteger(s.landSeed) ||
      s.landSeed < 0 ||
      s.landSeed > 0xffffffff
    )
      return fail('landSeed');
    if(s.worldSettings!==undefined&&!validSettings(s.worldSettings))return fail('world settings');
    registerWorld(s.landSeed,s.worldSettings??DEFAULT_SETTINGS);
    // A village from before tracks wore keeps its old entrance curve, driven bare and wide.
    s.mainRoad ??= newTrack(null,[0,0],1,1);
    if(!validTrack(s)||!validWorks(s))return fail('farm track');
    if(!validFishery(s))return fail('fishery');
    for(const p of s.projects){
      if(p.desalination!==undefined && (typeof p.desalination!=='boolean'||p.key!=='water-pump'))return fail('desalination');
      if(p.key==='wild-shellfish' && (!p.natural || !coastAt(p.x+.5,p.z,4,s.landSeed) || coastAt(p.x+.5,p.z,-1,s.landSeed)))return fail('shellfish bed');
    }
    s.foundingCount??=s.people.length;
    s.arrivalElapsed ??= ARRIVAL_DURATION;
    if (
      !Number.isFinite(s.arrivalElapsed) ||
      s.arrivalElapsed < 0 ||
      s.arrivalElapsed > ARRIVAL_DURATION
    )
      return fail('arrivalElapsed');
    if(s.arrivalAnimating!==undefined && typeof s.arrivalAnimating!=="boolean") return fail('arrivalAnimating');
    if (s.stage === "arrival" && !s.arrivalAnimating) s.arrivalElapsed = ARRIVAL_DURATION;
    if (
      ["rain", "rainSeen", "rainResolved", "meal"].some(
        (k) => typeof s[k] !== "boolean",
      )
    )
      return fail('rain or meal flags');
    if (
      s.stage === "arrival" &&
      (s.projects.some(p=>!p.natural) || s.camp !== null || s.trip)
    )
      return fail('arrival stage has buildings, camp or trip');
    if (
      !Number.isInteger(s.nextId) ||
      s.nextId <= Math.max(0, ...s.projects.map((p) => p.id))
    )
      return fail('nextId');
    if (s.stage !== 'arrival' && !(s.camp === 'custom'
      ? s.campSite && [s.campSite.x,s.campSite.z].every(v=>Number.isInteger(v)&&v>=CELL_MIN&&v<=CELL_MAX) &&
        (s.campSite.rotation===undefined || [0,1,2,3].includes(s.campSite.rotation))
      : CAMPS.some(c=>c.id===s.camp))) return fail('camp site');
    if(!validKit(s,CELL_MIN,CELL_MAX))return fail('portable camp');
    if (s.unpack !== undefined) {
      const u = s.unpack, pad = u?.pad;
      if (!u || s.stage === 'arrival' || !s.camp || !Array.isArray(u.delivered) || u.delivered.length >= campLoads(s).length ||
        new Set(u.delivered).size !== u.delivered.length || u.delivered.some(k=>!Number.isInteger(k)||k<0||k>=campLoads(s).length) ||
        (pad !== null && (!pad || typeof pad !== 'object' || ['left','right','top','bottom','height'].some(k=>!Number.isFinite(pad[k])))))
        return fail('unpacking');
    }
    if (s.materials)
      for (const id of Object.keys(MATERIALS))
        if (id !== "wood" && s.materials[id] === undefined) s.materials[id] = 0;
    if (
      !s.materials ||
      Object.keys(MATERIALS)
        .filter((id) => id !== "wood")
        .some((id) => !Number.isInteger(s.materials[id]) || s.materials[id] < 0)
    )
      return fail('materials');
    for (const k of ["time", "money", "wood", "nextId"])
      if (!Number.isFinite(s[k]) || s[k] < 0) return fail('time, money, wood or nextId');
    if (
      !s.stock ||
      !Number.isInteger(s.stock.x) ||
      !Number.isInteger(s.stock.z) ||
      s.stock.x < CELL_MIN ||
      s.stock.x > CELL_MAX ||
      s.stock.z < CELL_MIN ||
      s.stock.z > CELL_MAX
    )
      return fail('stock pile position');
    migrateItemProjects(s);
    if(s.biologyVersion===undefined){for(const p of s.projects)if(PROJECTS[p.key]?.kind==='orchard')p.orchardEstablished=true;s.biologyVersion=2;}
    if(s.biologyVersion!==2)return fail('biologyVersion');
    if(s.practiceVersion===undefined){if(s.people.every(r=>Object.values(r.practice||{}).every(n=>n>=0&&n<=1500)&&Number.isFinite(r.work)))s.people.forEach(migratePractice);s.practiceVersion=2;}
    if(s.practiceVersion!==2)return fail('practiceVersion');
    if(!captureProjectMaterials(s,PROJECTS,MATERIALS))return fail('project materials');
    // Older saves counted a pair/trio as one item; preserve the actual animals.
    if (s.livestockUnits === undefined) {
      s.materials.goats *= 2;
      s.materials.hens *= 3;
      for (const p of s.projects) {
        if (p.key === "goat_pasture")
          p.delivered = Math.min(requiredLoads(p), p.delivered + 1);
        if (p.key === "coop")
          p.delivered = Math.min(requiredLoads(p), p.delivered + 2);
      }
      s.livestockUnits = 1;
    }
    if (s.livestockUnits !== 1) return fail('livestockUnits');
    for(const op of s.operations||[]) {
      if(PROCESSES[op.recipe]?.craft && op.work>PROCESSES[op.recipe].work)op.work=PROCESSES[op.recipe].work;
    }
    if(!validEquipment(s))return fail('equipment');
    // Restore releases tools to shared storage; continuing jobs borrow again.
    equipmentState(s).loans={};
    // Homes in older saves already paid for their rooftop equipment.
    if (!s.homeEnergyVersion) {
      for (const p of s.projects) if (PROJECTS[p.key]?.kind === 'home') {
        p.solarUpgrade = true;
        const loads = requiredLoads(p), units=Math.ceil(PROJECTS[p.key].size[0]/2);
        const extra=['panels','batteries','electrical'].reduce((sum,id)=>sum+Math.ceil(units/MATERIALS[id].batch),0);
        if (p.delivered > loads && p.delivered <= loads + extra) p.delivered = loads;
        if (p.staged && p.delivered + p.staged <= loads + extra) p.staged = Math.min(p.staged, loads - p.delivered);
      }
      s.homeEnergyVersion = 1;
    }
    if(!migrateConstructionLabor(s,PROJECTS))return fail('construction labor migration');
    for (const p of s.projects) {
      if((p.coldStorage!==undefined&&typeof p.coldStorage!=='boolean')||(p.coolingEnabled!==undefined&&typeof p.coolingEnabled!=='boolean')||(p.coldStorage&&PROJECTS[p.key]?.kind!=='kitchen'))return fail('cold storage flags');
      const recipe = {...projectMaterials(p,PROJECTS), ...(p.solarUpgrade ? Object.fromEntries(['panels','batteries','electrical'].map(id=>[id,Math.ceil(PROJECTS[p.key].size[0]/2)])) : {})};
      if (p.pendingMaterials && (p.work !== 0 || p.delivered !== 0 ||
          !Object.keys(p.pendingMaterials).length || Object.entries(p.pendingMaterials).some(([id,n]) =>
            !Number.isInteger(n) || n <= 0 || !recipe[id] || n > recipe[id]))) return fail('pending materials');
    }
    for(const trip of activeTrips(s)){
    if (trip?.project !== undefined && !s.projects.some(p => p.id === trip.project && p.pendingMaterials)) return fail('trip project');
    // Earlier boarding cars could retain a displaced project after a priority
    // change. Repair only when both copies of the manifest agree.
    if (Array.isArray(trip.projects) && trip.projects.length && !trip.projects.includes(trip.project) &&
        trip.project !== undefined && Array.isArray(trip.shipments) && trip.shipments.length===trip.projects.length &&
        trip.shipments.every((part,i)=>part.project===trip.projects[i])) trip.project=trip.projects[0];
    if (trip?.projects !== undefined && (!Array.isArray(trip.projects) ||
        !trip.projects.includes(trip.project) || new Set(trip.projects).size !== trip.projects.length ||
        trip.projects.some(id=>!s.projects.some(p=>p.id===id && p.pendingMaterials)))) return fail('trip projects');
    }
    const ids = new Set(),
      keys = new Set();
    for (const p of s.projects) {
      if (
        (p.rotation !== undefined &&
          (!Number.isInteger(p.rotation) ||
            p.rotation < 0 ||
            p.rotation > 3)) ||
        (p.prioritized !== undefined && typeof p.prioritized !== 'boolean') ||
        !PROJECTS[p.key] ||
        (s.mode !== "sandbox" &&
          !PROJECTS[p.key]?.repeatable &&
          keys.has(p.key)) ||
        ids.has(p.id) ||
        !Number.isInteger(p.id) ||
        p.id < 1 ||
        !Number.isFinite(p.work) ||
        p.work < 0 ||
        p.work > PROJECTS[p.key].work ||
        !Number.isInteger(p.delivered) ||
        p.delivered < 0 ||
        (p.staged !== undefined && (!Number.isInteger(p.staged) || p.staged < 0 || p.staged + p.delivered > requiredLoads(p))) ||
        (p.depot !== undefined && (!Number.isInteger(p.depot) || !s.projects.some(other => other.id === p.depot && STORAGE_KINDS.includes(PROJECTS[other.key].kind)))) ||
        p.delivered > requiredLoads(p)
      )
        return fail('project fields');
      ids.add(p.id);
      keys.add(p.key);
      // Existing buildings are not new blueprints: later neighbours, roads and
      // terraforming must not invalidate an otherwise well-formed saved village.
      if (![p.x,p.z].every(Number.isInteger) || p.x<CELL_MIN || p.z<CELL_MIN ||
          p.x+footprint(p)[0]>CELL_MAX+1 || p.z+footprint(p)[1]>CELL_MAX+1) return fail('project position');
    }
    for(const p of s.projects){
      if(!validInvitation(s,p))return fail('leisure invitation');
      ensureAnimalCare(s,p,PROJECTS[p.key].kind);
    }
    for (const [i,r] of s.people.entries()) {
      if(r.workday!==undefined&&!(r.workday&&Number.isInteger(r.workday.day)&&r.workday.day>=0&&Number.isFinite(r.workday.time)&&r.workday.time>=0))return fail('resident workday');
      if(r.joinedWeek!==undefined&&(!Number.isInteger(r.joinedWeek)||r.joinedWeek<0||
        r.joinedWeek>Math.floor(clock(s.time).absoluteDay/7)))return fail('joining week');
      if(r.welcome){
        const w=r.welcome;
        if(!Number.isFinite(w.end)||w.end>s.time+180||!['meet','walk','break'].includes(w.phase)||
          (w.phase==='break'&&!Number.isFinite(w.since))||![w.guest,w.guide].includes(r.id)||
          !s.people.some(p=>p.id===w.guest)||w.guide===w.guest||
          (w.guide!==undefined&&!s.people.some(p=>p.id===w.guide)))return fail('welcome');
      }
      if (
        !["x", "z", "energy", "work"].every((k) => Number.isFinite(r[k])) ||
        r.x < CELL_MIN ||
        r.x > CELL_MAX ||
        r.z < CELL_MIN ||
        r.z > CELL_MAX ||
        r.energy < 0 ||
        r.energy > 100
      )
        return fail('resident position or energy');
      if (r.work < 0 || (r.drinkingWater!==undefined&&(!Number.isFinite(r.drinkingWater)||r.drinkingWater<0||r.drinkingWater>10))) return fail('resident work or drinking water');
      for (const k of ["washTime", "cleanedAtWork", "toiletAt", "toiletTime"])
        if (r[k] !== undefined && (!Number.isFinite(r[k]) || r[k] < 0))
          return fail('resident wash/toilet times');
      if (r.lastMealAt!==undefined && (!Number.isFinite(r.lastMealAt) || r.lastMealAt<0 || r.lastMealAt>s.time)) return fail('resident lastMealAt');
      if (!validDecisions(r,s.time) || !validRested(r,s.time)) return fail('resident decisions');
      if (!validNeeds(r)) return fail('resident needs'); if (!validCraftSkills(r)) return fail('resident craft skills'); if (!validMind(r,s.people,s.time)) return fail('resident mind');
      if(r.friendships!==undefined && (!r.friendships || typeof r.friendships!=='object' || Array.isArray(r.friendships) || Object.entries(r.friendships).some(([id,value])=>id===r.id || !s.people.some(p=>p.id===id) || !Number.isFinite(value) || value<0 || value>100))) return fail('resident friendships');
      ensureNeeds(r,i);
      if (r.cargo && r.haulStage === 'site' && r.haulLoads && r.job) {
        const project=projectById(s,PROJECTS,r.job);
        if(project?.depot) project.staged=(project.staged||0)+r.haulLoads;
      }
      r.haulLoads=0; r.haulStage=null;
      r.downtime = null;
      r.leisureRecent = [];
      r.needTask = null;
      r.needRetryAt = 0;
      r.needBlocked = null;
      clearDowntime(r);
      r.lookAt = null;
      r.supplyGoal = null;
      r.job = null;
      r.workSpot = null;
      // A loaded trip belongs to its carrier, even after a reload.
      // The final production tick changes phase before the next tick lifts
      // the output. Preserve that assignment without claiming cargo early.
      const returning=r.operation!=null && Array.isArray(s.operations) && s.operations.some(op=>
        op?.id===r.operation && !op.done && (
          (op.phase==='return' && !op.returningToSite) ||
          (r.cargo && op.phase==='deliver' && op.water?.amount>0 && !op.water.stagedAt)));
      const carryingOutput=returning && !!r.cargo;
      // Keep the remaining steps to avoid backtracking to a rounded cell.
      // Movement still checks each segment against current obstructions.
      const inBounds=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.z)&&
        p.x>=CELL_MIN&&p.x<=CELL_MAX&&p.z>=CELL_MIN&&p.z<=CELL_MAX;
      const end=Array.isArray(r.walk)&&r.walk.at(-1);
      if(!carryingOutput||!inBounds(r.target)||!end||end.x!==r.target.x||
         end.z!==r.target.z||!r.walk.every(inBounds)){
        r.target=null;
        r.walk=[];
      }
      if(!r.canoe && !returning)r.operation = null;
      r.linkJob = null;
      const lift=r.handling;
      if(carryingOutput && lift?.lifting && Number.isFinite(lift.start) &&
         lift.start<=s.time && s.time-lift.start<1.15)
        r.handling={start:lift.start,lifting:true,facing:null};
      else delete r.handling;
      r.cargo = carryingOutput || !!r.stockRun?.picked || carriesGoods(r);
      if (r.unpack !== undefined) {
        const job = r.unpack;
        if (!job || !Number.isInteger(job.load) || job.load < 0 || job.load >= campLoads(s).length ||
          !["fetch", "carry"].includes(job.phase) || !Number.isFinite(job.wait) || job.wait < 0) return fail('resident unpack job');
        if (!s.unpack || (s.gear&&!s.gear[job.load].site) || s.unpack.delivered.includes(job.load) ||
          s.people.some((other, j) => j < i && other.unpack?.load === job.load)) delete r.unpack;
      }
      if (
        r.tentPhase &&
        (!["enter", "inside", "exit"].includes(r.tentPhase) ||
          !Number.isFinite(r.tentAt) ||
          r.tentAt > s.time ||
          !s.camp)
      )
        return fail('resident tent phase');
      if(r.restTent!=null){
        const tent=s.gear?.[r.restTent];
        if(!Number.isInteger(r.restTent)||!r.tentPhase||r.restSite!=null||!tent?.beds||tent.dismantle||
          !pitched(s,tent)||s.people.filter(p=>p.restTent===r.restTent).length>tent.beds)
          return fail('resident sleeping tent');
      }
      if (
        r.restSite != null &&
        !s.projects.some(
          (p) =>
            p.id === r.restSite &&
            p.work >= PROJECTS[p.key].work &&
            (PROJECTS[p.key].kind === "home" ||
              p.key.startsWith("canvas-tent")),
        )
      )
        return fail('resident rest site');
      delete r.trackJob; delete r.trackEnd; delete r.trackSince;
      r.washSite = null;
      r.toiletSite = null;
      r.toiletTime = 0;
      // Without a bed, the rest action itself keeps recovery going above 25 energy.
      const restingOutside = s.gear && !r.restSite && r.action === "rest";
      r.action =
        activeTrips(s).some(t=>t.person===r.id) ? "town" : r.tentPhase ? "rest" : r.canoe ? "produce" : carryingOutput ? "carry" : returning ? "produce" : restingOutside ? "rest" : isBaby(s,r) && r.minder ? "carried" : "idle";
      r.name = names[r.id];
    }
    if(s.secondTrip&&(!s.trip||(s.secondTrip.person!==null && s.secondTrip.person===s.trip.person)||s.secondTrip.vehicle===s.trip.vehicle))return fail('second trip');
    if (s.nextTripVehicle !== undefined && ![0, 1].includes(s.nextTripVehicle)) return fail('nextTripVehicle');
    for(const trip of activeTrips(s)) {
    if (
      trip &&
      (!Object.hasOwn(MATERIALS, trip.material) ||
        (!(trip.phase==='unloading' && trip.person===null && trip.toCar===true) && !s.people.some((r) => r.id === trip.person)) ||
        !Number.isFinite(trip.left) ||
        trip.left < 0 ||
        trip.left > (trip.duration||TRIP_DURATION) ||
        (trip.duration!==undefined && ![45,55,110,...['nearby','drive','remote'].map(townDuration)].includes(trip.duration)) ||
        (trip.held!==undefined && !(trip.held>0 && trip.held<=1000)))
    )
      return fail('trip fields');
    if (trip) {
      trip.vehicle ??= 0;
      trip.phase ??= trip.left > DRIVE_DURATION ? "away" : "inbound";
      if (
        ![0, 1].includes(trip.vehicle) ||
        !["boarding", "outbound", "away", "inbound", "unloading"].includes(
          trip.phase,
        )
      )
        return fail('trip vehicle or phase');
      const r = s.people.find((r) => r.id === trip.person);
      if (r) r.cargo = !!trip.load;
    }
    }
    if(s.expansionReserve!==undefined&&(!Number.isFinite(s.expansionReserve)||s.expansionReserve<0||s.expansionReserve>100000))return fail('expansionReserve');
    if(s.foodReserveDays!==undefined&&(!Number.isFinite(s.foodReserveDays)||s.foodReserveDays<0||s.foodReserveDays>7))return fail('foodReserveDays');
    if(s.foodPurchases!==undefined && (!s.foodPurchases || !Number.isSafeInteger(s.foodPurchases.day) || s.foodPurchases.day<0 ||
      !Number.isFinite(s.foodPurchases.spent) || s.foodPurchases.spent<0 || s.foodPurchases.spent>100000))return fail('foodPurchases');
    if(s.mixedShopping!==undefined&&typeof s.mixedShopping!=='boolean')return fail('mixedShopping');
    if(s.foodPurchaseBudget!==undefined&&(!Number.isFinite(s.foodPurchaseBudget)||s.foodPurchaseBudget<0||s.foodPurchaseBudget>100000))return fail('foodPurchaseBudget');
    if(s.goals?.done&&!s.goals.evidence){
      for(const key of ['local','power','black','neighbours'])if(Object.hasOwn(s.goals.done,key)){
        (s.goals.archived??={})[key]=s.goals.done[key];delete s.goals.done[key];
      }
      s.goals.evidence=1;
    }
    if(s.foodStorage?.lots)for(const id of Object.keys(CROPS))if(s.foodStorage.lots[id]===undefined&&s.materials[id]===0)s.foodStorage.lots[id]=[];
    refreshSandboxFood(s);
    for (const [name, valid] of [
      ['Local stores', () => validStores(s,PROJECTS,MATERIALS)],
      ['Craft shopping',()=>validCraftBudget(s)],
      ['Build queue',()=>validBuildOrder(s)],
      ['Time off',()=>validTimeOff(s)],
      ['Village observations',()=>validJournal(s)],
      ['Goals',()=>validGoals(s)],
      ['Craft references',()=>validOrderRefs(s)],
      ['Advance settings',()=>validStops(s.advanceStops)],
      ['Craft orders',()=>validCraftOrders(s,PROCESSES) && (s.autoCraft===undefined||typeof s.autoCraft==='boolean')],
      ['Seed loans', () => validSeedLoans(s)],
      ['FoodPolicy', () => validFoodPolicy(s)],
      ['Diet', () => validDiet(s)],
      ['AnimalCare', () => validAnimalCare(s,PROJECTS)],
      ['Naturalist journal', () => validNature(s)],
      ['Field study', () => validStudy(s)],
      ['Storms', () => validStorms(s)],
      ['Site levelling', () => validGrading(s)],
      ['Hydrology', () => validHydrology(s)],
      ['Weather', () => validWeather(s)],
      ['Cultivation', () => validCultivation(s)],
      ['Suppliers', () => validSuppliers(s,MATERIALS)],
      ['MaterialLedger', () => validMaterialLedger(s,MATERIALS)],
      ['ProductionHauling', () => validProductionHauling(s,PROCESSES)],
      ['LogisticsPolicy', () => validLogisticsPolicy(s)],
      ['Removals', () => validRemovals(s,PROJECTS,MATERIALS)],
      ['Delivery', () => validDelivery(s,MATERIALS)],
      ['Upkeep', () => validUpkeep(s)],
      ['field plans',()=>s.projects.every(p=>validFieldPlan(p.plantingPlan))],
      ['Local supplies', () => s.projects.every(validLocalSupply)],
      ['Batch loads', () => validLoads(s)],
      ['Curing stacks', () => validStacks(s)],
      ['Local production', () => validIndustry(s,PROJECTS)],
      ['Biology', () => validBiology(s,PROCESSES)],
      ['OutsideWork', () => validOutsideWork(s) && validDeclinedShifts(s)],
      ['Agreements',()=>validReaches(s)&&validCommons(s)&&migrateSoil(s)&&validSoil(s)],
      ['Community', () => validCommunity(s,PROJECTS)],
      ['Families', () => validFamily(s)],
      ['GuestStays', () => validGuestStays(s,PROJECTS)],
      ['Ties', () => validTies(s)],
      ['Goats', () => validGoats(s,PROJECTS)],
      ['Errands', () => validErrands(s,MATERIALS)],
      ['Everyday places', () => validEveryday(s,MATERIALS)],
      ['FoodStorage', () => validFoodStorage(s,PROCESSES,MATERIALS)],
      ['ProductionAccounting', () => validProductionAccounting(s,PROCESSES)],
      ['Infrastructure', () => validInfrastructure(s)],
      ['Utility lines', () => validLines(s)],
      ['building targets',()=>s.projects.every(p=>p.replenish===undefined||validTarget(p,PROJECTS,PROCESSES))],
      ['policies', () => validatePolicies(s,MATERIALS)],
      ['Trade', () => validTrade(s,MATERIALS)],
      ['Unload', () => activeTrips(s).every(t=>validUnload(s,t,MATERIALS))],
      ['Finances', () => validFinances(s)],
      ['Own money', () => validShares(s)],
    ]) if (!valid()) return fail(name);
    if (
      s.infrastructure &&
      Object.values(s.infrastructure.nodes).some(
        (n) =>
          n.id !== 0 &&
          n.id !== -1 &&
          !s.projects.some(
            (p) =>
              p.id === n.id &&
              p.work >= PROJECTS[p.key].work &&
              PROJECTS[p.key].kind === n.kind,
          ),
      )
    )
      return fail('infrastructure node without a finished building');
    if (
      s.operations &&
      (!Array.isArray(s.operations) ||
        s.operations.some(
          (o) =>
            !s.infrastructure?.nodes[o.site] ||
            !["pickup", "process", "growing", "deliver", "return"].includes(o.phase) ||
            (o.water &&
              o.water.from !== -1 &&
              !s.infrastructure?.nodes[o.water.from]) ||
            (o.accessRetryAt!==undefined&&(!o.accessRetryAt||Array.isArray(o.accessRetryAt)||typeof o.accessRetryAt!=='object'||Object.entries(o.accessRetryAt).some(([id,t])=>!s.people.some(r=>r.id===id)||!Number.isFinite(t)||t<0||t>s.time+30.0001))) ||
            !Number.isFinite(o.work) ||
            o.work < 0 ||
            (!o.water && !PROCESSES[o.recipe]) ||
            (o.input!==undefined&&(!o.input||Object.entries(o.input).some(([id,n])=>!Number.isInteger(n)||n<0||n>((PROCESSES[o.recipe]?.input[id]||0)*(o.load||1)+(o.recipe==='wood'&&id==='tree_starts'?4:0))))) ||
            (o.water &&
              (!LIQUIDS.includes(o.water.kind) ||
                !Number.isFinite(o.water.amount) ||
                o.water.amount < 0 ||
                o.water.amount > 12 ||
                (o.water.stagedAt!==undefined&&(!o.water.stagedAt||!Number.isFinite(o.water.stagedAt.x)||!Number.isFinite(o.water.stagedAt.z)||o.phase!=='deliver')))),
        ))
    )
      return fail('operations');
    if(!validCanoes(s))return fail('canoe voyage');
    // A pen job can only haul what was collected there. Never fall back to
    // the recipe's maximum output when reloading a partial load.
    for(const op of s.operations||[]){
      const recipe=PROCESSES[op.recipe];
      if(!recipe?.muck || op.done)continue;
      const site=projectById(s,PROJECTS,op.site);
      if(!site?.animalCare || PROJECTS[site.key].kind!==recipe.kind || op.returnItems ||
         (op.phase==='return' ? !(op.harvestOutput?.scraps>=1) : !(site.animalCare.manureKg>=1)))return fail('pen cleaning');
    }
    // Retire old repeat policies without cancelling paid or in-flight work.
    for(const p of s.projects){if(p.repeat)delete p.productionStatus;delete p.repeat;delete p.stockTarget;}
    // Residents cook for themselves by default; a later player choice is kept.
    if(!s.autonomy){if(s.foodPolicy)s.foodPolicy.automatic=true;s.autonomy=1;}
    s.log = Array.isArray(s.log)
      ? s.log.filter((t) => typeof t === "string").slice(0, 12)
      : [];
    if (Array.isArray(s.events)) s.events = s.events.filter(event => event && typeof event.text === 'string' &&
      (event.time === null || Number.isFinite(event.time) && event.time >= 0) && Number.isInteger(event.count) && event.count > 0).slice(0,48);
    else delete s.events;
    updateWaterAccess(s);
    return s;
  } catch (error) {
    return fail(`threw: ${error.message}`);
  }
}

import {batchOrigin,batchGroups,addOrganicWaste} from './food-storage.js';

import {validReaches,treatmentFactor} from './river-reaches.js';
import {groundRect,inheritSoil,validSoil,migrateSoil} from './soil-memory.js';
import {changeConnection,setWaterPlan,setGridService,setMaintenance,setFoodPlan} from './community-actions.js';
import {setShift,shiftNet,shiftHours} from './shift-roster.js';
import {choose as chooseRemedy} from './roda-choices.js';
import {deliveryFare} from './physical-trade.js';
import {quoteTrial,releaseQuote,settleQuote} from './trial-budget.js';
import {gate,weighty,declined,withinQuote,councilStep,validCommons,recordDuty,adoptRules,signTrial,canHaul} from './commons.js';
import {seedId} from './crops.js';
import {seedUnits,setCropPlan} from './cultivation.js';
import {everydayStep,holdForNeighbours,clearPlace,validEveryday} from './everyday-places.js';
import {ateFromFridge,freePortions} from './shared-fridge.js';
import {EVERYDAY_WALKS,URGENT,errandTurn,dropErrand,carriesGoods,errandLabel,validErrands} from './errands.js';
import {goatStep,isGoatPen,validGoats} from './goat-escapes.js';
import {cropTank,irrigationOffer,forgetWaterAccess,surveyWaterAccess} from './reserve.js';

export function fieldCost(s,size,plan){
 if(!(plan?.autoBuy??farmAutoBuy(s)))return 0;
 const need={},buy={};
 for(const [i,b] of bedLayout({key:'field',fieldSize:size}).entries()){
  const id=seedId(fieldPlanting(i,plan,size).crop);
  need[id]=(need[id]||0)+seedUnits({...b,density:1});
 }
 let cost=0;
 for(const [id,n] of Object.entries(need)){
  const packs=plantingPacks(s,id,n);
  if(packs){buy[id]=packs;cost+=packs*MATERIALS[id].price;}
 }
 return cost?Math.round(100*(cost+errandFare(s,buy,MATERIALS)))/100:0;
}
function farmPurchase(s,site,id){
 const trial=s.commons?.trials.find(t=>t.site===site);
 if(!trial)return supplyRun(s,id);
 const cost=Math.round(100*orderPrice(s,id));
 if(!quoteTrial(trial,id,cost))return false;
 const before=s.money;
 // A trial already has collective authority up to its signed cap.
 const shared=!s.deliveryOnly&&pickupFare(s,id,MATERIALS)===0;
 if(shared?!(addReturnPickup(s,returnPickup(s),id,MATERIALS[id])||addToTrip(s,id)):!orderSupplies(s,id,null,false,MATERIALS[id]))return false;
 return settleQuote(trial,id,Math.round((before-s.money)*100));
}
function applyDecision(s,p){
 const a=p.args,c=s.commons;
 switch(p.type){
 case 'field':{
  const cost=fieldCost(s,a[2],a[4]);
  if(!withinQuote(p,Math.round(cost*100)))return 'First planting exceeds limit by '+brl(cost-p.cap/100);
  if(cost>spendableMoney(s))return 'Insufficient funds for this planting.';
  const error=planField(s,...a);
  if(!error)signTrial(s,s.projects.at(-1).id,p.cap,a[4]?.rotation==='rest');
  return error;
 }
 case 'bulk':{
  const field=s.projects.find(q=>q.id===a[0]);
  if(!field?.cultivation||field.removal||field.cultivation.beds.length!==a[1].length)return 'Field changed. Submit new bed settings.';
  let changed=0;
  for(const id of a[1])if(!configureBed(s,a[0],id,a[2]))changed++;
  if(changed)say(s,changed+' beds updated. Busy or planted beds kept their settings.');
  return changed?'':'No eligible beds. Retry after harvest.';
 }
 case 'fitting':{
  const site=s.projects.find(q=>q.id===a[0]);
  if(!site?.cultivation||site.removal)return 'Field unavailable';
  setFitting(site,a[1],true);s.nextFoodCheck=0;return '';
 }
 case 'maintenance':return setMaintenance(s,...a);
 case 'foodPlan':return setFoodPlan(s,...a);
 case 'procurement':s.autoBuy=a[0];return '';
 case 'purchase':{
  if(!MATERIALS[a[0]]?.quantity||!withinQuote(p,Math.round(orderPrice(s,a[0])*100)))return 'Order price changed. Request a new quote.';
  if(!marketOpen(s))return {wait:'Agreed · the order goes out when the shops open at 07:00'};
  if(supplyRun(s,a[0]))return '';
  const item=MATERIALS[a[0]];
  if(spendableMoney(s)<orderPrice(s,a[0]))return 'Savings cannot cover this order.';
  if(storedMaterials(s)+inboundStock(s)+item.quantity>storageCapacity(s))return 'Make room in stores before ordering.';
  return {wait:'Agreed · '+(groceryBlocker(s,item,a[0])||'Waiting for a car and driver.')};
 }
 case 'remedy':{
  const item=s.community?.agenda?.find(v=>v.topic===a[0]&&!v.choice);
  return item?chooseRemedy(s,item,a[1],PROJECTS,a[2]):'Concern resolved or no longer on the agenda.';
 }
 case 'rules':return adoptRules(s,p);
 case 'sharing':return setSharing(s,a[0],say);
 case 'loan':return signLoan(s,...a,say);
 case 'rota':c.assigned=a[0];return '';
 case 'build':if(!withinQuote(p,Math.round(blueprintQuote(s,a[0]).total*100)))return 'Building quote changed. Review the new cost.';return plan(s,...a);
 case 'welcome':return welcomeResident(s,...a);
 case 'delay':{
   const arrival=s.community?.arrivals?.find(v=>v.id===a[0]);
   if(!arrival||arrival.day+7!==a[1])return 'The moving date already changed.';
   arrival.day=a[1];return '';
 }
 case 'roads':return planRoadStroke(s,...a);
 case 'fell':return a[1]==='fell_tree'?queueProduction(s,...a):'Invalid tree order';
 case 'remainder':return buyLocalRemainder(s,...a);
 case 'resume':return undoRemoval(s,...a);
 case 'link':return connectUtility(s,...a);
 case 'line':return layLine(s,...a);
 case 'waterPlan':return setWaterPlan(s,...a);
 case 'connection':return changeConnection(s,...a);
 case 'service':return setGridService(s,...a);
 case 'dayShift':{
   const r=s.people.find(r=>r.id===a[0]);
   return r&&requestDayShift(s,r)?'':'The proposed shift is no longer available.';
 }
 case 'shift':{
   const r=s.people.find(r=>r.id===a[0]);
   return r&&setShift(s,r,a[1])?'':'Review this resident’s availability.';
 }
 case 'resize':return resizeField(s,...a);
 case 'bed':return configureBed(s,...a);
 case 'remove':return removeProject(s,...a);
 case 'move':return moveProject(s,...a);
 case 'productionTarget':return setBuildingTarget(s,a[0],{recipe:a[1],target:a[2]});
 case 'productionSetting':return setProductionSetting(s,...a);
 case 'track':return buildNewTrack(s,...a);
 case 'rotation':
 case 'buy':{
  const site=s.projects.find(b=>b.id===a[0]);
  if(!site?.cultivation)return 'Garden no longer available';
  if(p.type==='rotation'){
   if(a[1].some(i=>!site.cultivation.beds[i]))return 'Beds changed.';
   for(const id of a[1])setCropPlan(site.cultivation.beds[id],a[2]);
  }else if(a[1]==='inherit')delete site.autoBuyInputs;
  else site.autoBuyInputs=true;
  return '';
 }
 case 'renew':{
  const trial=c.trials.find(t=>t.site===a[0]);if(!trial)return 'Garden no longer available';
  if(trial.short!==a[1])return 'The shortfall has changed. Review current costs.';
  trial.cap+=a[1];delete trial.short;return '';
 }
 default:return 'Unknown action';
 }
}
function ground(p,b){
 return groundRect(p,b,bedWorld(p,b,footprint(p)));
}
function leaveSoil(s,p,beds){
 for(const b of beds)(s.soilPatches??={})[ground(p,b).join(',')]={moisture:b.moisture,fertility:b.fertility};
}
function reclaimSoil(s,p,beds){
 if(!s.soilPatches)return;
 for(const b of beds)inheritSoil(s.soilPatches,ground(p,b),b);
 if(!Object.keys(s.soilPatches).length)delete s.soilPatches;
}
