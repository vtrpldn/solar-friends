import {RELATIVES} from '../residents/kin.js';
import {ageOf,isBaby,isChild,isSmall,lightWork,needsBed,townWorker} from './family.js';
import {familyLines,familyStatus,mindingChoice,noTownWork,roleLine} from './family-ui.js';
import {notForTown} from './outside-work.js';
import {babyInArms,heightAt,sizeResident} from '../residents/rig.js';
import {isAway} from './away.js';
import {createStakedPlans} from './staked-plans.js';
import {installStops,advanceWatch} from './advance-watch.js';
import {readTroubles,recapAlerts} from './advance-stops.js';
import {installAlbum} from './photo-album.js';
import {projectShort} from './screenings.js';
import {hobbyFor} from './personal-hobbies.js';
import {createInspector} from './building-controls.js';
import {pathRoutes,pathId} from './path-work.js';
import {applyLocalFinishes} from "../library/local-finishes.js";
import {voyageLabel} from './canoe.js';
import {equipGenerator,equipPier} from './marine-models.js';
import {fishStock,fishSummary,isTidalGenerator,fishingAction,netWindow,pierRow,tidalPower} from './marine.js';
import {createOcean,createIntakeGuide} from './ocean.js';
import {createDesalinationKit,createTidalStation} from '../library/seashore.js';
import {reachMetres,coastAt,BEACH,isCoastal,shoreZ,seaIntake,tideAt,tideText} from './coast-layout.js';
import {renderShelves} from './storage-ui.js';
import {ANIMAL_RATIONS,PASTURE_CAPACITY,HERD_SIZE,headCount,rationFor} from './animal-care.js';
import {showHerd} from './herd-look.js';
import {showStrays} from './stray-look.js';
import {renderQuintal} from './quintal-ui.js';
import {everydaySignature} from './everyday-places.js';
import {swapVisitors} from './swap-corner.js';
import {stayingGuests} from './guest-stays.js';
import {renderEveryday} from './everyday-ui.js';
import {renderSeedHouse} from './seed-house-ui.js';
import {renderLeisure} from './leisure-ui.js';
import {renderHusbandry} from './husbandry-ui.js';
import {receivingStock} from './stores.js';
import { brl } from "./money.js";
import {query} from './url-flags.js';
import { DREAM_LIGHTS, lightingAt } from "./dream-lighting.js";
import {unfoldPointer,foldLabel} from "./art-study-shader.js";
import {ART_STYLES, createPaintedView, paintVillageModel, villageClouds} from "./painted-village.js";
import {updateGroundLights,lampGlints} from './ground-lights.js';
import {createGroundWear} from './ground-wear.js';
import {orchardPlanting} from './biological-production.js';
import {landWet} from './land-surface.js';
import {createRain} from './rain.js';
import "./keyboard-focus.js";
import {renderDevTools} from './dev-tools.js';
renderDevTools(document.getElementById('dev-tools'));
import {upcomingMilestones, milestoneTime} from './time-skip-milestones.js';
import {skipDays} from './time-skip.js';
import {snapshotVillage, summarizeSkip} from './time-skip-summary.js';
import {renderSkipSummary} from './time-skip-summary-ui.js';
import {installSystemsSummary} from './systems-summary.js';
import {basicNeeds,renderBasicNeeds} from './basic-needs.js';
import {installAlerts} from './alert-center.js';
import {installAccessibility,reducedMotion} from './accessibility.js';
import {createVillageScreens} from './village-screen.js';
import {calendar,weatherText,HOUR} from './weather.js';
import {environmentInfo} from './environment-info.js';
import {createDiagnostics,copyDiagnostics} from './diagnostics.js';
import {bedWorld,ensureCultivation} from './cultivation.js';
import {cropSample,cultivationSignature,harvestSignature,createCultivationModel} from './cultivation-models.js';
import {installFarmingUI} from './cultivation-ui.js';
import {GATHERING,gatheringStatus} from './gathering.js';
import {reviewClearing, reviewParking, reviewRemoval, showPlacementQuote} from './building-decisions.js';
import {renderGoals} from './goals-ui.js';
import {setShift} from './shift-roster.js';
import {constructionReason} from './build-wait.js';
import {renderBuildQueue,queuePlace} from './build-queue-ui.js';
import {purchaseWarning} from './money-ahead.js';
import {changeConnection} from './community-actions.js';
import {undoRemoval,canUndoRemoval} from './building-lifecycle.js';
import {returnPickup,openTrip,pickupFare} from './physical-trade.js';
import {foodReserve} from './food-storage.js';
import {supplierError} from './supplier-stock.js';
import {activeTrips} from "./trip-state.js";
import {marketJourney} from './market-activity.js';
import {riverPowerPreview} from './river-power.js';
import {OUTSIDE_JOBS, FULL_DAY_HOURS} from "./outside-work.js";
import {ownMoneyLines} from "./resident-money.js";
import {dayShiftControls} from './day-shift-ui.js';
import {comfortText} from './house-comfort.js';
import {renderLocalParts} from './local-parts-ui.js';
import {assemblyHours} from '../library/physical-calibration.js';
import {constructionSpecText} from './construction-specs.js';
import {buildingMoney,spendableMoney} from './procurement-budget.js';
import {lastDay} from './finances.js';
import {tradeQuote,transportCost,pendingExports} from './physical-trade.js';
import {installLenses} from './lenses.js';
import {simulationSpeed, simulationFrame, catchUpFrame, createPace, resetPace, laggingSpeed, restoredView, wasteWarnings, operationalStatus, buildingBenefit} from './session-ui.js';
import {eventHistory, eventTime} from './event-history.js';
import {binding, bindingFor, keyLabel, ignoreGameShortcut, applyShortcutHints, renderShortcutHelp} from './keyboard-shortcuts.js';
import {projectLabel, upgradeAction, undoRoadPlan, productionSearchText, productionActivity, residentCareJob, residentProject} from './project-ui.js';
import {renderCommunity,suggestBed} from './community-overview.js';
import { homeReachable, availableHomes, homeResidents, assignHome, homeCost } from './simulation.js';
import { menuHills } from "./menu-landscape.js";
import { createEcovillage, ECOVILLAGES } from "./ecovillages.js";
import { dryingSignature, looksYoung, seedlingModel, seedlingStep, sizeStand, standSize, youngAsset, youngScale } from './growth-look.js';
import { createScalePreview } from './scale-preview.js';
import { METRES_PER_CELL } from '../library/scale.js';
import { bridgeWidthScale, siteDimensions, projectDescription } from './site-space.js';
import { accessGeometry } from './building-access.js';
import { productionAction, runProductionAction } from './food-controls.js';
import { buildingOperatingStatus } from './simulation.js';
import { disabledReason, installDisabledInfo } from './disabled-info.js';
import { protectedEquipment } from './equipment.js';
import {loadVillage} from './load-village.js';
import {fieldNote} from './tree-field-notes.js';
import {ensureNaturalLand,TREE_SPECIES} from './natural-resources.js';
import {plantColonies,plantingSpace,createPlantLayer} from './plant-layer.js';
import {natureLook,naturePreview,naturePreviewFocus,prepareNaturePreview,natureScatter,treeLook,applyTreeLook,shapeTree,mergeTreeColours,depositStep,depositModel,stumpModel,stumpIsFresh} from './natural-look.js';
import {createFoliageWind} from './foliage-wind.js';
import {createStaticBatches,isShown} from './static-batches.js';
import {watchLayout} from './layout-watch.js';
import {keepShaders} from './keep-shaders.js';
import {saveSlots} from "./save-slots.js";
import {installSaveDialog, savedAt} from "./save-dialog.js";
import {fauna} from './fauna.js';
import {fieldWildlife} from "./field-wildlife.js";
import { constructionProgress } from "./construction-logistics.js";
import { createPlannedSites } from "./planned-sites.js";
import { BUILD_CATEGORIES, buildingCategory, inBuildCategory, isBuildOption } from "./build-categories.js";
import {createResourceTrends,resourceSnapshot} from './resource-trends.js';
import {materialTooltip} from './material-tooltip.js';
import {installHints} from './hints.js';
import {BUILDING_HINTS} from './hint-texts.js';
import {createWildlife} from './wildlife.js';
import {createStreetLife,activityOffset} from './neighbourhood-scene.js';
import {installAudio} from './audio.js';
import {settingsFor,BIOMES,richnessFactor,applySettings,DEFAULT_SETTINGS,OCEAN_REACH} from './world-settings.js';
import {beginArrival} from './simulation.js';
import {depositCapacity} from './land-layout.js';
import {profileFor,experienceBonus} from './resident-personality.js';
import {renderRelationships,renderDream} from './relationships-ui.js';
import {siteMotion} from './site-actions.js';
import {residentAction,gestureTime,turnResident} from './resident-motion.js';
import {strideTime} from '../residents/stride.js';
import {downtimeMotion,downtimeLabel} from './resident-downtime.js';
import {residentPlan} from './resident-task.js';
import {disciplines,level,levelProgress,SKILL_HOURS} from './resident-decisions.js';
import {currentThought} from './resident-mind.js';
import { needMeters } from "./resident-needs.js";
import {wellbeingLines} from './wellbeing.js';
import { roadPicker } from "./road-picker.js";
import { ROAD_FINISHES, roadFinish, finishStroke, resurface } from "./road-finishes.js";
import { coveredRoadCells, roadConnections, villageRoad } from "./village-road.js";
import { drapeRoadGeometry } from "./road-surface.js";
import { byHand, gradingText, shapeLand, strokeQuote, undoShaping } from "./earthworks.js";
import { createStormUI, outlookText } from "./storm-ui.js";
import { setStandingOrder } from "./storms.js";
import { REPLANT, heightShare, isReplant, replantSites, seedlingAt, stumpText, treeAgeText, treeGrowth } from "./replanting.js";
import { confirmSighting, recordAnswer } from "./field-study.js";
import { roadLine } from "./placement-helpers.js";
import { prepareHouseLighting, updateHouseLighting, selectBuildingLights } from "./house-lighting.js";
import { autoConnectUtilities } from "./auto-utilities.js";
import { findInstallation, lineOffer } from "./utility-lines.js";
import { placementHint } from "./utility-planning-ui.js";
import { townCarPose } from "./town-trip.js";
import { layFarmTrack } from './farm-track.js';
import { trackAt, parkingSite, roadOf } from "./road-layout.js";
import { MAP_CELLS, MAP_HALF, CELL_MIN, CELL_MAX } from "./map-size.js";
import { fitTerrainCamera } from "./camera-depth.js";
import { elevationAt, foundationPad } from "./elevation.js";
import { freshLandSeed, landRandom } from "./land-layout.js";
import { createTerrain, updateTerrain } from "./terrain.js";
import { RESOURCE_GROUPS } from "./resource-groups.js";
import { createFire, animateFire } from "./fire.js";
import { installRoofSolar } from "../library/roof-forms.js";
import { turnWaterwheel } from "./building-motion.js";
import { saveKey } from "./modes.js";
import { collectAnimals, animateAnimals } from "../library/animal-motion.js";
import { COMMUNITY } from "../library/community-defs.js";
import { createManagement } from "./management.js";
import { illustrate } from "./ui-art.js";
import { createUtilitiesPreview } from "./utilities-preview.js";
import { amount, facts, outOf } from "./amounts.js";
import { infrastructureStep, exteriorOnly, syncInfrastructure, LIQUIDS, liquidIndex as liquidSlot, hasPowerService, canSwitchBuilding, switchBuilding } from "./infrastructure.js";
import { createAccessRoad, createTrackSurfaces, trackLook } from "./access-road.js";
import { captureMotion, interpolateMotion } from "./presentation.js";
import { installCameraNavigation } from "./camera-navigation.js";
import { createShuttle, createJimny, createDeliveryTruck, createCargoBundle } from "../library/vehicles.js";
import { truckPose, bundleCount, bedSlot, pileSlot, unloadProgress, craneCycle, CRANE_REST, MAX_BUNDLES, TRUCK_DRIVE } from "./delivery-truck.js";
import { cargoSize } from "./physical-trade.js";
import {
  ARRIVAL_DURATION,
  vehiclePose,
  shuttlePose,
  arrivalPose,
  arrivalLaneAt,
} from "./arrival.js";
import { createRiver } from "./river.js";
import { riverBankAt, riverAccess, riverCenter, riverWidth } from "./river-layout.js";
import { installCampUI } from "./camp-ui.js";
import { installTrackUI } from "./track-ui.js";
import { installDock, constructionMeters, searchBuildings } from './desktop-ui.js';
import {campLoads} from "./portable-camp.js";
import { campFacing } from "./camp.js";
import { performanceReadout } from "./performance.js";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import {
  compactModel,
  createAsset,
  ASSETS,
  disposeModel,
} from "../library/catalog.js";
import { createResident, animateResident } from "../residents/rig.js";
import { mergeRigColours } from './model-batching.js';
import { walkingHills } from "./terrain.js";
import { walkingSky } from "./walking-sky.js";
import {installBubbles} from "./resident-bubbles.js";
import { firstPerson } from "./first-person.js";
import { createVisitors } from "./visitors.js";
import {
  enableFastNavigation, walkUnavailable,
  CAMPS,
  PROJECTS,
  PROCESSES,
  footprint,
  buildingFront,
  crossingAt,
  bridgeDeckHeight,
  queueProduction,
  queueWater,
  connectUtility,
  sellMaterial,
  storageCapacity,
  storedMaterials,
  inboundStock,
  restingDoor,
  MATERIALS,
  materialText,
  recipeText, planMaterials,
  materialCount,
  missingMaterials,
  blueprintQuote, quoteText,
  requiredLoads,
  createWeekend,
  createSandbox,
  chooseCamp,
  campLocation,
  campPlacementError,
  plan,
  planRoadLine, planRoadStroke, pathErasePreview, erasePathStroke, cancelPath, removeProject,
  moveProject,
  prioritize, moveInQueue, releaseFromQueue,
  cancelProject, cancelProjectError,
  supplyRun,
  resolveRain,
  chooseStorm,
  siteGrading,
  finished,
  tick,
  save,
  restore,
  placementError,
  usesPaving,
} from "./simulation.js";
const $ = (id) => document.getElementById(id),
  SAVE = saveKey(query.get("mode"));
const menuPreview = query.has("menu-preview");
if (menuPreview) document.body.dataset.panorama = "";
const scalePreview = query.has("scale-preview");
const previewCollection = query.get("scale-preview");
// Only the unsaved gallery frame supplies a study renderer. No settings writes.
const artStudy = scalePreview && window.frameElement?.artStudy;
// &look=x,z centres a scale preview on a cell, e.g. ?scale-preview=farm&look=58,70.
const previewLook = (([x, z]) => Number.isFinite(x) && Number.isFinite(z) ? {x, z} : null)((query.get("look") || "").split(",").map(Number));
const dreamPreview = previewCollection === "dream" || previewCollection === "lived";
// The lived-in look is the game's look. The catalog preview can still switch it
// off with ?look=plain to compare against the plain ground.
const livedLook = !(dreamPreview && query.get("look") === "plain");
// The preview drifts its clouds while paused; a paused village holds still.
const livedPreview = dreamPreview && livedLook;
let fixedLighting = (menuPreview || livedPreview) ? DREAM_LIGHTS.clear : dreamPreview ? DREAM_LIGHTS.opal : null;
let previewCycle = false;
const wildlifePreview = query.has("wildlife-preview");
const downtimePreview = query.has("downtime-preview");
const needsPreview = query.has("needs-preview");
const utilitiesPreview = needsPreview || downtimePreview || query.has(
  "utilities-preview",
) || query.has("truck-preview");
const restPreview = query.has("rest-preview");
// ?truck-preview loops a full supplier delivery in the unsaved utilities scene.
const truckPreview = query.has("truck-preview");
const arrivalPreview =
  menuPreview ||
  scalePreview ||
  naturePreview ||
  wildlifePreview ||
  utilitiesPreview ||
  restPreview ||
  query.has("arrival-preview");
let s = menuPreview ? createEcovillage(ECOVILLAGES[0], "sandbox") : naturePreview ? createSandbox(Number(query.get("land-seed")) >>> 0 || 7) : scalePreview ? createScalePreview(false,query.get("scale-preview"),query.get("biome")) : utilitiesPreview
  ? createUtilitiesPreview(
      query.has("interactions"),
      Number(query.get("land-seed")) >>> 0,
    )
  : query.get("mode") === "sandbox"
    ? createSandbox(freshLandSeed())
    : createWeekend(arrivalPreview ? 0 : freshLandSeed());
if(naturePreview)applySettings(s,{
  biome:Object.hasOwn(BIOMES,query.get('biome')) ? query.get('biome') : DEFAULT_SETTINGS.biome,
  coast:naturePreviewFocus==='coast'?'ocean':'inland',
  oceanReach:THREE.MathUtils.clamp(Math.round(Number(query.get('ocean-reach')))||OCEAN_REACH.default,OCEAN_REACH.min,OCEAN_REACH.max),
});
if(!arrivalPreview || query.has('arrival-preview')) beginArrival(s);
// Only unsaved studies can override the clock.
const lightingPreview = (utilitiesPreview || (scalePreview && !dreamPreview)) && query.has("lighting-hour");
if (lightingPreview) {
  const hour = Number(
    query.get("lighting-hour"),
  );
  s.time =
    (((Number.isFinite(hour) ? Math.max(0, Math.min(24, hour)) : 12) + 24 - 9) *
      60) /
    0.45;
  s.rain = query.has("lighting-rain");
  // Pausing before the first tick otherwise leaves every lamp at zero power.
  infrastructureStep(s, PROJECTS, .1, autoConnectUtilities(s, PROJECTS));
}
if (needsPreview) {
  s.time=200;s.rain=false;s.rainSeen=true;s.rainResolved=true;
  s.people.forEach((r,i)=>{
    r.x=32+i;r.z=37;r.energy=80+i*3;
    r.needs={hunger:85,bladder:85,bowels:85,hygiene:85,social:85,fun:85};
    r.needs[['hunger','bladder','hygiene','social','fun'][i]]=8;
  });
  const home=Object.values(s.infrastructure.nodes).find(n=>n.kind==='home');
  if(home) home.water[0]=5;
}
if (downtimePreview) {
  s.log=['Downtime preview: personal activities and fireside company. This scene is not saved.'];
  s.time=1300;s.rain=false;s.rainSeen=true;s.rainResolved=true;
  s.people.forEach((r,i)=>{
    r.x=[32,34,33,32,34][i];r.z=[35,35,36,36,36][i];r.energy=95;
    r.needs={hunger:95,bladder:95,bowels:95,hygiene:95,social:[70,95,75,95,95][i],fun:85};
  });
}
if (restPreview) for (const resident of s.people) resident.energy = 10;
const villageSaves=saveSlots();
let loadFailure = false;
try {
  if (!arrivalPreview) {
    villageSaves.track(s.mode || 'story');
    const loaded=loadVillage(localStorage,SAVE,restore);
    if(loaded) s=loaded;
    else layFarmTrack(applySettings(s,{...DEFAULT_SETTINGS,coast:'ocean'}));
  }
} catch { loadFailure=true; }
if(loadFailure) {
  location.replace('./menu.html?load-error=1');
  throw new Error('Save could not be restored. Original data preserved; autosaving blocked.');
}
if (s.stage === "evening") {
  s.stage = "playing";
  s.meal = false;
  for (const r of s.people)
    if (r.action === "meal") {
      r.action = "idle";
      r.walk = [];
      r.target = null;
    }
}
enableFastNavigation(s);
// Side panels stop above the dock, whose height changes when its buttons wrap.
{
  const dock = document.querySelector("body > footer");
  const measure = () => document.documentElement.style.setProperty("--footer-height", `${dock.offsetHeight}px`);
  if (dock) { new ResizeObserver(measure).observe(dock); measure(); }
}
const savedView = menuPreview ? null : restoredView(s.view);
let speed = savedView?.speed || 1,
  paused = lightingPreview || scalePreview || savedView?.paused || false,
  placing = null,
  moving = null,
  selected = null,
  lastUI = 0,
  lastSave = 0;
const scene = new THREE.Scene();
const foliageWind=createFoliageWind();
scene.background = new THREE.Color("#98c9dd");
scene.fog = new THREE.Fog("#98c9dd", 90, 200);
// The village is smoothed and depth-tested in the painted view's own target, and
// the canvas only receives the finished picture. The menu draws straight to it.
const renderer = new THREE.WebGLRenderer({
  canvas: $("world"),
  antialias: menuPreview,
  depth: menuPreview,
});
if (!menuPreview) renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
const keepNewShaders = keepShaders(renderer);
// Both playable cameras share the selected art treatment.
const renderPaintedView = menuPreview ? null : createPaintedView(renderer, cropSample);
const camera = menuPreview
  ? new THREE.PerspectiveCamera(44, innerWidth / innerHeight, .25, 180)
  : new THREE.OrthographicCamera(-26, 26, 20, -20, 0.1, 300);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = !dreamPreview;
controls.minZoom = 0.18;
controls.maxZoom = 6;
controls.maxPolarAngle = Math.PI * 0.46;
controls.minPolarAngle = 0.25;
const navigation = installCameraNavigation(camera, controls, {
  home: () => focus(campLocation(s)),
});
const daylight = new THREE.HemisphereLight("#e0f3f6", "#607c70", 1.4);
scene.add(daylight);
const sun = new THREE.DirectionalLight("#ffdf9d", 3.4);
sun.position.set(-25, 45, 18);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, {
  left: -48,
  right: 48,
  top: 48,
  bottom: -48,
  near: 1,
  far: 190,
});
scene.add(sun, sun.target);
let cloudCover = dreamPreview ? 0 : Math.max(s.weather?.cloudCover ?? 0, s.rain ? .7 : 0);
const overcastColor = new THREE.Color("#d6e3ef");
const overcastFog = new THREE.Color("#aebcca");
const lightingColor = new THREE.Color();
const atmosphere = {artStyle: "miniature", bloom: 0, paint: 1, lamps: 0, shadowTint: new THREE.Color()};
// About three millimetres of rain soaks the ground; it dries over half a day.
let wetAt = s.time;
landWet.value = !dreamPreview && s.rain ? 1 : 0;
function updateGroundWetness() {
  const elapsed = Math.max(0, Math.min(3200, s.time - wetAt));
  wetAt = s.time;
  const rain = dreamPreview ? 0 : s.weather?.rainMmPerHour || 0;
  landWet.value = Math.max(0, Math.min(1, landWet.value + elapsed * (rain > .05 ? rain / 400 : -1 / 1600)));
}
function updateSunlight(time, dt) {
  updateGroundWetness();
  const weatherCover = dreamPreview ? 0 : Math.max(s.weather?.cloudCover ?? 0, s.rain ? .7 : 0);
  cloudCover += (weatherCover - cloudCover) * (1 - Math.exp(-dt / 3));
  const {sun: solar, from, to, blend} = lightingAt(time);
  const first = fixedLighting ?? from;
  const last = fixedLighting ?? to;
  const mix = key => THREE.MathUtils.lerp(first[key], last[key], blend);
  const color = (target, key) => target.set(first[key]).lerp(lightingColor.set(last[key]), blend);

  if (fixedLighting) sun.position.fromArray(fixedLighting.angle);
  else sun.position.set(solar.x, solar.y + 52*solar.moon, solar.z);
  sun.position.add(sun.target.position);
  color(sun.color, "sun");
  sun.color.lerp(overcastColor, cloudCover * .65);
  sun.intensity = mix("direct") * (1 - .76 * cloudCover);
  sun.shadow.intensity = mix("shadow") * (1 - .74 * cloudCover);
  color(daylight.color, "sky");
  color(daylight.groundColor, "ground");
  daylight.intensity = mix("ambient") * (1 - .12 * cloudCover);
  color(scene.fog.color, "fog");
  scene.fog.color.lerp(overcastFog, cloudCover * (.18 + .45 * solar.daylight));
  if (menuPreview) {
    scene.fog.color.set("#9daea1");
    scene.background.set("#ffe4bb");
  } else scene.background.copy(scene.fog.color);
  updateWalkingSky(walk.resident && walk.camera,sun,solar.daylight,cloudCover,riverTime);
  atmosphere.bloom = mix("bloom") * (1 - .4 * cloudCover);
  atmosphere.paint = mix("paint");
  atmosphere.lamps = fixedLighting?.lamps ?? solar.lamps;
  atmosphere.shadowTint.setRGB(.33, .40, .44).lerp(daylight.groundColor, .25);
}
const mat = (color) =>
  new THREE.MeshStandardMaterial({ color, roughness: 1, flatShading: true });
const groundWear = livedLook ? createGroundWear() : null;
let wearPainted = -Infinity;
const ground = createTerrain(s.landSeed, s.elevationSeed, s.terrainPads, groundWear?.texture);
scene.add(ground);
const horizon=walkingHills(ground,s.landSeed);
scene.add(horizon.mesh);
const rain = createRain(ground);
scene.add(rain.mesh, rain.splashes);
const finishStatic = model => compactModel(paintVillageModel(model));
// What stands still is drawn from shared meshes; each model stays for clicks and measuring.
const staticBatches = createStaticBatches(scene, foliageWind);
let accessRoad = finishStatic(createAccessRoad(s)), accessRoadRevision = s.mainRoad.revision;
scene.add(accessRoad);
staticBatches.place(accessRoad);
// The track itself is redrawn as it wears, dries and is worked on.
let trackSurface = null, trackDrawn = null;
function syncTrackSurface(terrainChanged = false) {
  const look = trackLook(s);
  if (look === trackDrawn && !terrainChanged) return;
  trackDrawn = look;
  if (trackSurface) {
    scene.remove(trackSurface);
    for (const part of trackSurface.children) part.geometry.dispose();
  }
  trackSurface = createTrackSurfaces(s);
  scene.add(trackSurface);
}
syncTrackSurface();
const river = createRiver(s.landSeed);
let riverTime=0;
scene.add(finishStatic(river.root), paintVillageModel(river.current));
// Generate the marked beds before shaping small tidal pools around them.
ensureNaturalLand(s,PROJECTS);
const ocean = isCoastal(s.landSeed) ? createOcean(s.landSeed,s.projects.filter(p=>p.key==='wild-shellfish')) : null;
if(ocean)scene.add(ocean.root);
let intakeGuide=null,tidalGuide=null;
const harborPreview=ocean && naturePreview && query.has('harbor');
if(harborPreview){
  // Unsaved art study. Use actual sites so work, selection and the grid all function.
  const row=pierRow(16,s.landSeed);
  if(!plan(s,'fishing-pier',16,row)){
    const pier=s.projects.at(-1);
    s.time=7*HOUR+1;
    s.rainSeen=s.rainResolved=true;
    Object.assign(s.people[0],{x:pier.x+1,z:row-1,energy:98,
      needs:{hunger:95,bladder:95,bowels:95,hygiene:95,social:95,fun:95}});
    syncInfrastructure(s,PROJECTS);
    const method=query.get('harbor')==='line'?'line_fish':'tide_net';
    if(!queueProduction(s,pier.id,method)){
      // The unsaved study resumes a partly worked batch so all parts of
      // the crossing can be watched in a minute at ordinary speed.
      s.operations.at(-1).work=PROCESSES[method].work-15;
    }
  }
  plan(s,'hydro',24,pierRow(24,s.landSeed)-6);
  s.log=['Fishing trip · Following Iara’s canoe. Pan to look around. This preview is not saved.'];
}

const grid = new THREE.GridHelper(
  MAP_HALF * 2,
  MAP_CELLS,
  "#b6bd8c",
  "#b6bd8c",
);
grid.position.set(1, 0.015, 1);
const gridPoints = grid.geometry.attributes.position;
const gridVertices = [];
for (let i = 0; i < gridPoints.count; i += 2) {
  const ax = gridPoints.getX(i),
    az = gridPoints.getZ(i),
    bx = gridPoints.getX(i + 1),
    bz = gridPoints.getZ(i + 1);
  const steps = Math.ceil(Math.hypot(bx - ax, bz - az) / 2);
  for (let j = 0; j < steps; j++)
    for (const t of [j / steps, (j + 1) / steps]) {
      const x = ax + (bx - ax) * t,
        z = az + (bz - az) * t;
      gridVertices.push(
        x,
        elevationAt(x + 1, z + 1, s.elevationSeed, s.terrainPads),
        z,
      );
    }
}
const gridGeometry = new THREE.BufferGeometry();
gridGeometry.setAttribute(
  "position",
  new THREE.Float32BufferAttribute(gridVertices, 3),
);
gridGeometry.setAttribute(
  "color",
  new THREE.Float32BufferAttribute(
    gridVertices.map(() => 0.7),
    3,
  ),
);
grid.geometry.dispose();
grid.geometry = gridGeometry;
grid.visible = false;
scene.add(grid);
function world(x, z) {
  return new THREE.Vector3(
    (x - 32) * METRES_PER_CELL,
    elevationAt((x - 32) * METRES_PER_CELL, (z - 32) * METRES_PER_CELL, s.elevationSeed, s.terrainPads),
    (z - 32) * METRES_PER_CELL,
  );
}
function prop(id, x, z, rotation = 0, {desalination, tidalStage = null, solar, production, finishes, stand, young} = {}) {
  const model=tidalStage!==null ? createTidalStation(tidalStage) :
    createAsset(id, Math.round(x * 971 + z * 7919 + s.landSeed), production);
  if(stand)sizeStand(model,stand.key,stand.size);
  if(finishes)applyLocalFinishes(model,finishes);
  if(desalination)model.add(createDesalinationKit());
  if(solar)installRoofSolar(model);
  const g = id==='clothesline'||id==='hammock'?paintVillageModel(model):finishStatic(model);
  if(TREE_SPECIES[id]||young)foliageWind.apply(mergeTreeColours(g));
  g.position.copy(world(x, z));
  g.rotation.y = rotation;
  scene.add(g);
  return g;
}
// ?nature-preview lines up every deposit stage and part-fells a grove.
function estuary(){
  if(harborPreview)return {x:20,z:pierRow(16,s.landSeed)+2};
  const x=riverCenter(shoreZ(-48,s.landSeed),s.landSeed)+12;
  return {x:32+x/2,z:32+(shoreZ(x,s.landSeed)-2)/2};
}
const natureFocus = naturePreviewFocus==='coast' ? {coast:estuary()} :
  naturePreview ? prepareNaturePreview(s,PROJECTS,PROCESSES) : null;
const scenery = new THREE.Group();scene.add(scenery);
// Keep low vegetation biome-specific; harvestable trees live in the simulation.
const undergrowthRandom=landRandom(s.landSeed^0x51f92);
const undergrowth=BIOMES[settingsFor(s.landSeed).biome].trees.filter(id=>!PROJECTS[`wild-${id}`]);
const groundPlants=undergrowth.length?undergrowth:['landscape-7','landscape-0'];
for(let i=0;i<100&&!natureLook;i++){
  const x=32+(undergrowthRandom()-.5)*120,z=32+(undergrowthRandom()-.5)*120;
  if(Math.hypot(x-s.stock.x,z-s.stock.z)<9 || coastAt(x,z,BEACH,s.landSeed) || riverBankAt(x,z,1,s.landSeed)||trackAt(s,x,z,2))continue;
  scenery.add(prop(groundPlants[Math.floor(undergrowthRandom()*groundPlants.length)],x,z,undergrowthRandom()*Math.PI*2));
}
if (menuPreview) {
  scene.add(menuHills(world(s.stock.x, s.stock.z + 1), new THREE.Color("#9daea1")));
}
const entrance = prop("produce-crates", s.stock.x, s.stock.z);
staticBatches.place(entrance);
scenery.add(prop("garden-bench", s.stock.x - 2, s.stock.z + 1));
let sceneryMesh = compactModel(scenery);
scene.add(sceneryMesh);
scene.remove(scenery);
// Organic look: growth and loose stone gathered around groves and outcrops,
// drawn from the shared meshes. A piece a building or road now covers is hidden.
const natureItems = [];
let natureSignature = null, plants, pathCheckAt = 0;
if (natureLook) {
  plants=createPlantLayer(plantColonies(s,PROJECTS,settingsFor(s.landSeed).biome),foliageWind);
  scene.add(plants.root);
  const known = new Set(ASSETS.map(a => a.id));
  for (const item of natureScatter(s, PROJECTS, settingsFor(s.landSeed).biome, id => known.has(id))) {
    let model;
    if (item.asset) model = prop(item.asset, item.x, item.z, item.rotation);
    else {
      const raw = item.build();
      model = finishStatic(raw);
      model.rotation.y = item.rotation;
    }
    model.scale.multiplyScalar(item.scale);
    // The scene can do without a model that the shared meshes draw whole.
    if (staticBatches.takesAll(model)) scene.remove(model);
    else scene.add(model);
    natureItems.push({...item, model});
  }
}
function syncNatureScatter(moved) {
  if (!natureLook) return;
  const camp=campLocation(s), ground=`|${s.terrainPads?.length || 0}|${camp?.x}:${camp?.z}:${camp?.rotation}`;
  const signature = !moved && natureSignature?.endsWith(ground) ? natureSignature :
    s.projects.filter(p => !p.natural && !PROJECTS[p.key].natural && !p.felled)
      .map(p => `${p.id}:${p.x}:${p.z}:${p.rotation || 0}:${p.fieldSize || ''}`).join('|') + ground;
  if (signature === natureSignature) {
    if(s.time>=pathCheckAt){plants.update(s,world);pathCheckAt=s.time+120;}
    return;
  }
  natureSignature = signature;
  const clear=plantingSpace(s,PROJECTS,footprint,camp);
  plants.update(s,world,clear);
  pathCheckAt=s.time+120;
  for (const {model, x, z} of natureItems) {
    model.visible = clear(x, z);
    model.position.copy(world(x, z));
    staticBatches.place(model);
  }
}
// A simple arrival car and camping tents use the same flat materials and metre scale.
function box(g, w, h, d, color, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  return m;
}
const vehicles = [0, 1].map((index) => {
  const model = paintVillageModel(createJimny(index)),
    wheels = model.children.filter((part) => part.userData.wheel);
  for (const wheel of wheels) model.remove(wheel);
  const root = compactModel(model);
  root.add(...wheels);
  const pose = vehiclePose(ARRIVAL_DURATION, index, roadOf(s));
  root.position.set(pose.x, 0, pose.z);
  scene.add(root);
  return { root, wheels };
});
const shuttle=s.foundingCount>5&&s.arrivalAnimating?paintVillageModel(createShuttle()):null;
const transport=shuttle&&{root:shuttle,wheels:shuttle.children.filter(part=>part.userData.wheel)};
if(shuttle)scene.add(shuttle);
// The supplier truck, its crane, the lifts on its bed and the receiving pile.
const truck = (() => {
  const model = paintVillageModel(createDeliveryTruck()),
    wheels = model.children.filter((part) => part.userData.wheel),
    crane = model.getObjectByName("crane");
  for (const part of [...wheels, crane]) model.remove(part);
  const root = compactModel(model);
  root.add(...wheels, crane);
  root.visible = false;
  scene.add(root);
  const bundle = (parent) => {
    const g = new THREE.Group();
    g.add(...[0, 1, 2].map((kind) => finishStatic(createCargoBundle(kind))));
    g.visible = false;
    parent.add(g);
    return g;
  };
  return {
    root, wheels, crane, shown: 0, fade: 0,
    boom: crane.getObjectByName("boom"), cable: crane.getObjectByName("cable"), hook: crane.getObjectByName("hook"),
    cargo: Array.from({ length: MAX_BUNDLES }, () => bundle(root)),
    pile: Array.from({ length: MAX_BUNDLES }, () => bundle(scene)),
    pileKinds: Array.from({ length: MAX_BUNDLES }, (_, i) => i % 3),
  };
})();
const showKind = (bundle, kind) => bundle.children.forEach((variant, i) => { variant.visible = i === kind; });
function placeVehicle(vehicle, pose, halfLength, halfWidth, wheelRadius) {
  vehicle.root.visible = pose.visible;
  vehicle.root.position.set(pose.x, elevationAt(pose.x, pose.z, s.elevationSeed, s.terrainPads), pose.z);
  const forwardX = Math.sin(pose.yaw), forwardZ = Math.cos(pose.yaw);
  const height = (right, forward) => elevationAt(
    pose.x + Math.cos(pose.yaw) * right + forwardX * forward,
    pose.z - Math.sin(pose.yaw) * right + forwardZ * forward,
    s.elevationSeed, s.terrainPads);
  vehicle.root.rotation.set(
    -Math.atan2(height(0, halfLength) - height(0, -halfLength), halfLength * 2),
    pose.yaw,
    Math.atan2(height(halfWidth, 0) - height(-halfWidth, 0), halfWidth * 2),
    "YXZ");
  for (const wheel of vehicle.wheels) {
    wheel.rotation.set(0, 0, Math.PI / 2);
    wheel.rotateY((pose.z + 22) / wheelRadius);
  }
}
// Reserved loads still lying at the receiving pile, waiting for a resident to carry them.
function waitingLoads() {
  let count = 0;
  for (const p of s.projects) {
    const def = PROJECTS[p.key];
    if (!def || def.natural || p.natural || p.pendingMaterials || p.localSupply || p.removal || !(def.work > 0) || p.work >= def.work) continue;
    const carried = s.people.reduce((n, r) => n + (r.job === p.id && r.cargo ? r.haulLoads || 1 : 0), 0);
    count += Math.max(0, requiredLoads(p) - p.delivered - (p.staged || 0) - carried);
  }
  return count;
}
function updateTruck(lag, seconds) {
  const d = s.delivery, parked = d && d.left <= 0;
  const pose = truckPose(d && { left: parked ? 0 : d.left + lag }, s.truckLeaving && { left: s.truckLeaving.left + lag }, roadOf(s));
  placeVehicle(truck, pose, 2.3, 1, 0.48);
  truck.root.updateMatrixWorld();
  const waiting = waitingLoads();
  const slotWorld = (index) => {
    const slot = pileSlot(index, roadOf(s));
    return new THREE.Vector3(slot.x, elevationAt(slot.x, slot.z, s.elevationSeed, s.terrainPads) + slot.y, slot.z);
  };
  let hook = CRANE_REST, landed = 0;
  for (const bundle of truck.cargo) bundle.visible = false;
  if (d && pose.visible) {
    const items = {};
    for (const part of d.shipments || [{ items: { [d.material]: d.quantity } }]) for (const [id, n] of Object.entries(part.items)) items[id] = (items[id] || 0) + n;
    const count = truckPreview ? MAX_BUNDLES : bundleCount(cargoSize(items).kg);
    const { done, fraction } = unloadProgress(parked ? Math.max(0, (d.unloaded || 0) - lag) : 0, count);
    landed = done;
    for (let i = 0; i < count - done; i++) {
      const slot = bedSlot(i);
      truck.cargo[i].position.set(slot.x, slot.y, slot.z);
      truck.cargo[i].visible = true;
      showKind(truck.cargo[i], i % 3);
    }
    if (parked && done < count) {
      const index = count - 1 - done, target = (waiting + done) % MAX_BUNDLES;
      const local = (n) => { const v = truck.root.worldToLocal(slotWorld(waiting + n)); return { x: v.x, y: v.y, z: v.z }; };
      hook = craneCycle(fraction, bedSlot(index), local(done), done ? { ...local(done - 1) } : undefined);
      if (hook.carrying) truck.cargo[index].position.set(hook.x, hook.y - 0.56, hook.z);
      else if (fraction >= 0.9) { truck.cargo[index].visible = false; landed = done + 1; }
      truck.pileKinds[target] = index % 3;
    }
  }
  const reach = Math.max(0.4, Math.hypot(hook.x, hook.z - 0.72)), drop = Math.max(0.1, 2.98 - hook.y - 0.06);
  truck.crane.rotation.y = Math.atan2(hook.x, hook.z - 0.72);
  truck.boom.scale.z = reach; truck.boom.position.z = reach / 2;
  truck.cable.scale.y = drop; truck.cable.position.set(0, -drop / 2, reach);
  truck.hook.position.set(0, -drop, reach);
  // The pile grows as lifts land and shrinks one bundle at a time as it is carried off.
  const wanted = Math.min(MAX_BUNDLES, waiting + landed);
  if (wanted >= truck.shown) { truck.shown = wanted; truck.fade = 0; }
  else if ((truck.fade += seconds) > 0.35) { truck.shown--; truck.fade = 0; }
  for (const [i, bundle] of truck.pile.entries()) {
    bundle.visible = i < truck.shown;
    if (bundle.visible) { bundle.position.copy(slotWorld(i)); showKind(bundle, truck.pileKinds[i]); }
  }
}
const campGroup = new THREE.Group();
scene.add(campGroup);
// Tents, gear, the site preview and the arrival skip live in camp-ui.js.
let campUI;
function drawCamp(lag) {
  if (campUI.update(performance.now(),lag)) requestSceneRender();
}
const border = new THREE.LineLoop(
  new THREE.BufferGeometry().setFromPoints(
    [
      [CELL_MIN + 1.5, CELL_MIN + 1.5],
      [CELL_MAX - 2.5, CELL_MIN + 1.5],
      [CELL_MAX - 2.5, CELL_MAX - 2.5],
      [CELL_MIN + 1.5, CELL_MAX - 2.5],
    ].map(([x, z]) => world(x, z).setY(0.025)),
  ),
  new THREE.LineBasicMaterial({ color: "#e0dfad" }),
);
scene.add(border);
const diagnostics=createDiagnostics();
addEventListener('error',event=>diagnostics.error('error',event.error??event.message));
addEventListener('unhandledrejection',event=>diagnostics.error('unhandledrejection',event.reason));
function makeActor(r,index){
  const root = mergeRigColours(paintVillageModel(createResident(r.id)));
  root.userData.residentId = r.id;
  // Offset the leading foot without changing the distance travelled per step.
  root.rig.stride=(.23+index*.43)%1;
  sizeActor(root,r);
  scene.add(root);
  return root;
}
// Children are drawn at the height of their age. They grow a little every day.
function sizeActor(root,r){
  const age=ageOf(s,r);
  if(root.userData.age===age)return;
  root.userData.age=age;
  sizeResident(root,isChild(s,r)?heightAt(age):null);
}
const actors=s.people.map(makeActor);
const visitors = createVisitors(scene, { world, finish: paintVillageModel,
  extra: s => [...stayingGuests(s), ...s.projects.flatMap(p => p.swap ? swapVisitors(s, p, footprint(p), MATERIALS) : [])] });
const utilityLights = [], emitters = new Map();
scene.add(lampGlints);
// Connection diagrams belong to the Water and Power lenses, not the world.
function updateUtilityLighting() {
  const sys = s.infrastructure;
  if (!sys) return;
  const night = atmosphere.lamps;
  for (const [id, {houseLighting,root}] of emitters) {
    const node=sys.nodes[id];
    const powered=root.visible && (dreamPreview || (node?.enabled && node.power && node.lightKW>0));
    if(updateHouseLighting(houseLighting,powered ? night : 0,
      !dreamPreview && !!node && exteriorOnly(node)))staticBatches.relight(root);
  }
  updateGroundLights(emitters,night);
  // Fade the point contribution near the ninth emitter so crossing the
  // boundary never pops an entire wall from dark to bright.
  const lit=night ? selectBuildingLights(sys.nodes,emitters,walk.resident ? walk.camera.position : controls.target,9,dreamPreview) : [];
  const boundary=lit[8]?.distance;
  for (let index = 0; index < 8; index++) {
    let light = utilityLights[index];
    if (!light) {
      light = new THREE.PointLight("#ffcb76", 0, 10, 2);
      scene.add(light);
      utilityLights.push(light);
    }
    const source = lit[index];
    if (!source) {
      light.intensity = 0;
      continue;
    }
    light.position.copy(source.worldPosition);
    light.distance=source.range;
    const fade=boundary==null ? 1 : THREE.MathUtils.smoothstep(boundary-source.distance,0,4);
    light.intensity=night*fade*source.intensity;
  }
}
const buildings = new Map();
function discardBuilding(id, {root}) {
  staticBatches.discard(root);
  root.removeFromParent();
  disposeModel(root);
  buildings.delete(id);
}
const selectionOutline = new THREE.BoxHelper(new THREE.Object3D(), '#3b6545');
selectionOutline.material.depthTest = false;
selectionOutline.renderOrder = 20;
selectionOutline.frustumCulled = false;
selectionOutline.visible = false;
scene.add(selectionOutline);
const assets = new Set(ASSETS.map((a) => a.id));
let terrainRevision = 0;
let terrainPadCount = s.terrainPads?.length || 0, terrainLayer = s.terrainPads;
function syncTerrain() {
  if (terrainLayer === s.terrainPads && terrainPadCount === (s.terrainPads?.length || 0) && accessRoadRevision === s.mainRoad.revision) return;
  terrainRevision++;
  natureSignature=null;
  terrainLayer = s.terrainPads;
  terrainPadCount = s.terrainPads.length;
  updateTerrain(ground, s.elevationSeed, s.terrainPads);
  staticBatches.discard(accessRoad);
  scene.remove(accessRoad);
  disposeModel(accessRoad);
  accessRoad = finishStatic(createAccessRoad(s));
  accessRoadRevision = s.mainRoad.revision;
  scene.add(accessRoad);
  staticBatches.place(accessRoad);
  syncTrackSurface(true);
  for (const p of s.projects.filter((p) => p.key === "road")) {
    const entry = buildings.get(p.id);
    if (entry) discardBuilding(p.id, entry);
  }
  const points = grid.geometry.attributes.position;
  for (let i = 0; i < points.count; i++)
    points.setY(
      i,
      elevationAt(
        points.getX(i) + 1,
        points.getZ(i) + 1,
        s.elevationSeed,
        s.terrainPads,
      ),
    );
  points.needsUpdate = true;
  grid.geometry.computeBoundingSphere();
  for (const child of scenery.children)
    child.position.y = elevationAt(
      child.position.x,
      child.position.z,
      s.elevationSeed,
      s.terrainPads,
    );
  scene.remove(sceneryMesh);
  sceneryMesh.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
  });
  sceneryMesh = compactModel(scenery);
  scene.add(sceneryMesh);
  if (s.camp) {
    const c = campLocation(s);
    campGroup.position.copy(world(c.x, c.z));
  }
}
// Deposits and stumps are built per site, resting each piece on the ground.
function natureModel(p, def, depositKind) {
  const [w, d] = footprint(p), centre = world(p.x + (w - 1) / 2, p.z + (d - 1) / 2);
  const ground = (x, z) => elevationAt(centre.x + x, centre.z + z, s.elevationSeed, s.terrainPads) - centre.y;
  const raw = depositKind ? depositModel(depositKind, s.landSeed, p, depositStep(s.landSeed, p, PROCESSES[depositKind]), ground) : stumpModel(s, p, def.asset);
  const seedling = depositKind ? null : seedlingStep(s, p);
  if (seedling !== null) raw.add(seedlingModel(def.asset, seedling));
  const root = finishStatic(raw);
  scene.add(root);
  return root;
}
function firstMealTable(){
  return s.projects.find(p => p.key==="gathering" && p.work>=PROJECTS.gathering.work);
}
let lastBuildingTime, lastBuildingState, connections, coveredRoads, standing = 0, shadedDay;
const layoutMoved = watchLayout(PROJECTS);
function syncBuildings() {
  lastBuildingTime=s.time;
  emitters.clear();
  lastBuildingState=s;
  entrance.visible=s.mode==='sandbox'||Object.values(receivingStock(s,PROJECTS)).some(n=>n>0);
  const moved = layoutMoved(s), terrain = terrainRevision;
  if (moved) {
    connections = roadConnections(s.projects, PROJECTS.road.work, (x, z) => trackAt(s, x, z));
    coveredRoads = coveredRoadCells(s.projects, footprint);
    const ids = new Set(s.projects.map(p => p.id));
    for (const [id, entry] of buildings) if (!ids.has(id)) discardBuilding(id, entry);
  }
  syncTerrain();
  // Finished roads and stumps stay as they are until the layout or the land under them changes.
  if (moved || terrain !== terrainRevision) standing++;
  // Trees grow by the day, and their shade on the ground with them.
  const day = calendar(s.time).absoluteDay;
  if (moved || day !== shadedDay) {
    shadedDay = day;
    ground.userData.surface.update(s.projects, PROJECTS, footprint, natureLook,
      p => treeLook(s, PROJECTS, p), p => heightShare(treeGrowth(p, day)));
  }
  if (moved) groundWear?.settle(s.projects,PROJECTS,footprint);
  syncNatureScatter(moved);
  autoConnectUtilities(s, PROJECTS);
  const mealTable = s.meal && firstMealTable();
  for (const p of s.projects) {
    const def = PROJECTS[p.key];
    let entry = buildings.get(p.id);
    // A standing wild tree never moves. Re-seat it when terrain changes,
    // and use the normal replacement path as soon as it becomes a stump.
    if(def.kind==='wild-tree' && !p.felled && !p.young && entry?.standingTree===p && !entry.growing &&
       entry.terrainRevision===terrainRevision)continue;
    if(entry?.standing===standing && (!p.felled || entry.fresh===stumpIsFresh(s,p) && entry.seedling===seedlingStep(s,p)))continue;
    const fraction = p.work / def.work;
    const cultivation=fraction>=1&&ensureCultivation(s,p);
    const everyday=fraction>=1&&everydaySignature(p,s);
    const harvest=fraction>=1&&(!!everyday||p.key==='quintal'||p.key==='solar-dryer');
    const stand=fraction>=1?standSize(s,p):1;
    const drying=fraction>=1&&dryingSignature(s,p);
    const farmSignature=drying||(stand<1?`stand:${stand}`:harvest?everyday||harvestSignature(p,s):cultivation&&cultivationSignature(p,s));
    let id = def.asset;
    if(GATHERING[p.key]&&(p.readyAt>s.time||(GATHERING[p.key].gatherLimit&&(p.extracted||0)>=GATHERING[p.key].gatherLimit)))id+='-gathered';
    if (p.key === "goat-pasture-empty" && p.stocked) id = "goat_pasture";
    // A finished orchard shows the native fruit tree of its land.
    if (id === "orchard" && fraction >= 1 && orchardPlanting(s)) id = `orchard-${orchardPlanting(s).species}`;
    // Organic look: deposits show how far they have been worked, and a felled
    // tree leaves its stump unless something has since been built over it.
    const depositKind = natureLook && p.natural ? {'supply-2':'earth','supply-3':'stone'}[p.key] : null;
    const stump = natureLook && p.felled && def.kind === 'wild-tree';
    if (depositKind) id += `@${depositStep(s.landSeed, p, PROCESSES[depositKind])}`;
    if (stump) id += (stumpIsFresh(s, p) ? '@fresh-stump' : '@stump') + (seedlingStep(s, p) ?? '');
    if (def.kind === 'wild-tree' && looksYoung(s, p)) id = youngAsset(id);
    if (
      fraction < 1 &&
      assets.has(`${id}-construction-${fraction < 0.5 ? 0 : 1}`)
    )
      id += `-construction-${fraction < 0.5 ? 0 : 1}`;
    const finishedRoad = p.key === "road" && fraction >= 1;
    const finish = finishedRoad ? roadFinish(p) : null;
    const mask = finishedRoad ? connections(p.x,p.z) : null;
    const groundKey = p.key === "road" ? `${p.x},${p.z},${p.rotation || 0},${mask},${finish}` :
      p.key==='hydro'||p.key==='fishing-pier' ? `${p.x},${p.z},${p.rotation||0},${fraction>=1}` : null;
    if (
      !entry ||
      entry.asset !== id ||
      entry.desalination !== p.desalination ||
      entry.solar !== p.solarUpgrade ||
      entry.farmSignature !== farmSignature ||
      entry.groundKey !== groundKey
    ) {
      if (entry) discardBuilding(p.id, entry);
      const root = finishedRoad ? villageRoad(world(p.x,p.z),mask,s.elevationSeed,s.terrainPads,finish)
        : cultivation ? createCultivationModel(p,s) : depositKind || stump ? natureModel(p, def, depositKind) : prop(
        id,
        p.x + (footprint(p)[0] - 1) / 2,
        p.z + (footprint(p)[1] - 1) / 2,
        0, {finishes:p.localDesign&&def.kind==="home"?p.billOfMaterials:null, desalination:p.desalination, solar:fraction>=1 && p.solarUpgrade, production:harvest||drying?farmSignature:undefined, stand:stand<1?{key:p.key,size:stand}:null, young:!!p.young,
          tidalStage:isTidalGenerator(s,p) ? (fraction>=1?2:fraction<.5?0:1) : null},
      );
      if (p.key === "road" && !finishedRoad) {
        root.traverse((o) => {
          if (!o.geometry) return;
          const previous = o.geometry;
          o.geometry = drapeRoadGeometry(previous, root.position,
            ((p.rotation || 0) * Math.PI) / 2, s.elevationSeed, s.terrainPads);
          previous.dispose();
        });
      }
      if(cultivation)scene.add(paintVillageModel(root));
      // Nothing ever joins a standing tree or a finished road, so the scene can do without those
      // the shared meshes draw whole.
      if(def.kind==='wild-tree' && !p.felled && staticBatches.takesAll(root))root.removeFromParent();
      if(finishedRoad && !staticBatches.takesAll(root))scene.add(root);
      root.userData.projectId = p.id;
      entry = {
        root,
        asset: id,
        desalination: p.desalination,
        solar: p.solarUpgrade,
        farmSignature,
        animals: collectAnimals(root),
        wheel: id === "hydro" && root.getObjectByName("waterwheel"),
        groundKey,
      };
      if (fraction >= 1 && !def.natural && p.key!=="road")
        entry.houseLighting = prepareHouseLighting(root);
      buildings.set(p.id, entry);
    }
    if(entry.houseLighting?.panes.length)emitters.set(p.id,entry);
    if(entry.animals.length){entry.pen=p;if(HERD_SIZE[entry.asset])showHerd(entry,p,entry.asset);}
    entry.root.position.copy(
      world(p.x + (footprint(p)[0] - 1) / 2, p.z + (footprint(p)[1] - 1) / 2),
    );
    entry.root.scale.z = bridgeWidthScale(p);
    if(p.key==='clothesline'){
      const laundry=entry.root.getObjectByName('washing');
      if(laundry)laundry.visible=p.hungAt!=null;
    }
    entry.root.rotation.y = finishedRoad ? 0 : ((p.rotation || 0) * Math.PI) / 2;
    entry.root.visible=!p.felled&&!plannedSites.hidesModel(p,def) &&
      !(finishedRoad && coveredRoads.has(p.x+","+p.z));
    if(def.kind==='wild-tree'){
      entry.standingTree=p.felled?null:p;
      entry.terrainRevision=terrainRevision;
    }
    if (natureLook && def.kind === 'wild-tree') {
      const look = treeLook(s, PROJECTS, p);
      applyTreeLook(entry.root, look, (x, z) => elevationAt(x, z, s.elevationSeed, s.terrainPads));
      entry.growing = !!p.young;
      if (p.young) entry.root.scale.multiplyScalar(youngScale(s, p, def.asset));
      if (menuPreview && !p.felled) entry.root.scale.multiplyScalar(1.7);
      if (!p.felled && !entry.shaped) { shapeTree(entry.root, look); entry.shaped = true; }
      if (p.felled) {
        // A stump is scenery: it is not selectable and gives way to buildings.
        entry.root.userData.projectId = undefined;
        entry.root.rotation.set(0, look.yaw, 0);
        entry.root.visible = !s.projects.some(q => q !== p && !q.felled && p.x >= q.x && p.z >= q.z && p.x < q.x + footprint(q)[0] && p.z < q.z + footprint(q)[1]);
      }
    }

    if (def.asset === "fire-circle") {
      if (fraction >= 1 && !entry.fire) {
        entry.fire = createFire();
        entry.root.add(entry.fire.root);
      }
      if (entry.fire) entry.fire.root.visible = fraction >= 1;
    }
    if (p === mealTable && !entry.meal) {
      for (let i = 0; i < 5; i++) {
        const plate = new THREE.Mesh(
          new THREE.CylinderGeometry(0.14, 0.14, 0.025, 10),
          mat("#e7d5ad"),
        );
        plate.position.set(((i % 3) - 1) * 0.65, 0.86, i < 3 ? 0.25 : -0.25);
        entry.root.add(plate);
        const food = new THREE.Mesh(
          new THREE.IcosahedronGeometry(0.09, 0),
          mat("#c7924c"),
        );
        food.position.copy(plate.position).add(new THREE.Vector3(0, 0.06, 0));
        entry.root.add(food);
      }
      entry.meal = true;
    }
    if(fraction>=1 && p.key==='fishing-pier' && !entry.marine){
      // Selection bounds should stay on the deck as the boat departs.
      entry.deck=new THREE.Group();
      entry.deck.add(...entry.root.children);
      entry.root.add(entry.deck);
      entry.marine=equipPier(entry.root,p.id);
    }
    if(fraction>=1 && p.key==='hydro' && isTidalGenerator(s,p) && !entry.marine)
      entry.marine=equipGenerator(entry.root,p,s.landSeed);
    staticBatches.place(entry.root,entry.deck);
    if(stump){entry.fresh=stumpIsFresh(s,p);entry.seedling=seedlingStep(s,p);}
    if(finishedRoad||stump)entry.standing=standing;
  }
  plannedSites.sync(s, atmosphere.lamps);
}
// Stakes, string, lime lines and a pale outline mark every site not yet built.
const plannedSites = createPlannedSites({
  world, footprint, definitions: PROJECTS, loads: requiredLoads, widthScale: bridgeWidthScale,
  hasStages: (asset) => assets.has(`${asset}-construction-0`),
  model: (asset) => compactModel(createAsset(asset)),
});
scene.add(plannedSites.group);
const ghost = new THREE.Mesh(
  new THREE.PlaneGeometry(4, 4),
  new THREE.MeshBasicMaterial({
    color: "#d9eda5",
    transparent: true,
    opacity: 0.5,
    side: THREE.DoubleSide,
  }),
);
ghost.rotation.x = -Math.PI / 2;
ghost.visible = false;
scene.add(ghost);
const accessPreview=new THREE.Group();scene.add(accessPreview);
let accessPreviewKey=null,placementPreviewPending=false;
function previewAccess(key,x,z,rotation){
  if(key!==accessPreviewKey){
    for(const child of [...accessPreview.children]){child.geometry.dispose();child.material.dispose();accessPreview.remove(child);}
    accessPreviewKey=key;
  }
  if(!key||['road','bridge'].includes(key))return;
  const p={key,x,z,rotation,work:PROJECTS[key].work};
  const geometry=accessGeometry(p,PROJECTS[key],footprint(p));
  let index=0;
  for(const [points,color,radius] of [[geometry.work,'#55b9d8',.24],[geometry.entrances,'#f3be55',.38]])for(const point of points){
    const marker=accessPreview.children[index++]||new THREE.Mesh(new THREE.RingGeometry(radius,radius+.08,24),new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide,depthTest:false}));
    marker.rotation.x=-Math.PI/2;marker.position.copy(world(point.x,point.z));marker.position.y+=.12;marker.renderOrder=10;if(marker.parent!==accessPreview)accessPreview.add(marker);
  }
}

let followingFauna=null;
const obstructing=new Set(),sightline=new THREE.Ray(),towardsCamera=new THREE.Vector3();
function restoreWatchTrees(){
  for(const model of obstructing)model.visible=true;
  obstructing.clear();
}
function releaseAnimal(){
  if(!followingFauna)return;
  followingFauna=null;
  $('wild-watch').hidden=true;
  restoreWatchTrees();
  requestSceneRender();
}
function trackAnimal(){
  if(!followingFauna)return;
  const point=wildlifeSurvey.position(followingFauna.id);
  if(!point||s.nature.slot!==followingFauna.slot){releaseAnimal();return;}
  const offset=towardsCamera.subVectors(camera.position,controls.target);
  camera.position.copy(point).add(offset);controls.target.copy(point);
  camera.updateMatrixWorld();
  restoreWatchTrees();
  sightline.set(point,offset.normalize());
  // Only suppress intervening tree crowns, and only while observing.
  // The visitor can move underneath new branches during the observation.
  for(const entry of buildings.values()){
    const model=entry.root;
    if(!entry.standingTree||!model.visible||model.position.distanceToSquared(point)>260)continue;
    const height=point.y-model.position.y;
    if(height>12)continue;
    const box=entry.sightBounds??=new THREE.Box3().setFromObject(model);
    if(sightline.intersectsBox(box)){
      obstructing.add(model);model.visible=false;
    }
  }
}
controls.addEventListener('start',releaseAnimal);
$('wild-watch').onclick=releaseAnimal;

let followingCanoe=null;
function stopFollowingCanoe(){
  followingCanoe=null;
  $('follow-canoe').textContent='Follow canoe';
}
controls.addEventListener('start',stopFollowingCanoe);
function watchCanoe(r){
  releaseAnimal();
  followingCanoe=r.id;
  $('follow-canoe').textContent='Stop following';
  const point=world(r.x,r.z);
  camera.position.sub(controls.target).add(point);
  controls.target.copy(point);
  camera.zoom=Math.min(3.8,3.22*innerWidth/innerHeight);
  camera.updateProjectionMatrix();
  controls.update();
  requestSceneRender();
}
function trackCanoe(visual,dt){
  const index=s.people.findIndex(r=>r.id===followingCanoe);
  const r=s.people[index];
  // The first rendered frame can precede the first tick. The preview
  // follows the walk down the deck as well as the voyage itself.
  const approaching=harborPreview && r?.operation && s.operations.some(o=>
    o.id===r.operation && !o.done && (o.phase==='pickup'||o.phase==='process'));
  if(!r?.canoe && !approaching){
    stopFollowingCanoe();return;
  }
  const location=visual.people[index];
  const delta=world(location.x,location.z).sub(controls.target);
  // Bias gently toward open water to leave space for a long cast.
  if(r.canoe)delta.z+=1.05;
  delta.multiplyScalar(1-Math.exp(-dt*5.6));
  controls.target.add(delta);
  camera.position.add(delta);
}
// A request is owed at least one frame, however late that frame arrives: a
// throttled or busy page can let the time window pass without drawing, which
// left a cancelled placement grid on screen for as long as the pause lasted.
let renderUntil = 0, renderOwed = true;
const requestSceneRender = () => { renderUntil = performance.now() + 300; renderOwed = true; };
function focus(c) {
  releaseAnimal();stopFollowingCanoe();
  const target = c ? world(c.x, c.z) : world(s.stock.x, s.stock.z + 2);
  controls.target.copy(target);
  camera.position.copy(target).add(new THREE.Vector3(32, 35, 32));
  camera.zoom = 1;
  camera.updateProjectionMatrix();
  // This update takes the change, so the next frame would not see the camera move.
  controls.update();
  requestSceneRender();
}
focus(natureFocus ? previewLook || natureFocus[naturePreviewFocus] || natureFocus.deposits : truckPreview ? s.stock : scalePreview ? (previewLook||(previewCollection==="farm"?{x:53,z:54}:query.get("scale-preview")==="new-homes"?{x:62,z:53}:query.get("scale-preview")==="homes"?{x:63,z:52}:{x:56,z:57})) : s.arrivalAnimating ? s.stock : campLocation(s));
if(previewCollection==='quintal'){
  focus(previewLook||{x:41.5,z:14.5});
  camera.zoom=Math.min(1.32,1.25*innerWidth/innerHeight);
  camera.updateProjectionMatrix();
}
if(previewCollection==='leisure'){
  focus(previewLook||{x:41,z:14});
  camera.zoom=Math.min(1.93,1.75*innerWidth/innerHeight);
  camera.updateProjectionMatrix();
}
if (previewCollection==='homestead'){
  focus(previewLook||{x:42,z:15});
  camera.zoom=1.03;
  camera.updateProjectionMatrix();
}
if(artStudy){
  camera.zoom*=artStudy.zoom;
  camera.updateProjectionMatrix();
}
if (savedView) {
  camera.position.fromArray(savedView.position);
  controls.target.fromArray(savedView.target);
  camera.zoom = savedView.zoom;
  camera.updateProjectionMatrix();
  controls.update();
}

function resize() {
  const a = innerWidth / innerHeight;
  if (menuPreview) camera.aspect = a;
  else {
    camera.left = -23 * a;
    camera.right = 23 * a;
    camera.top = 23;
    camera.bottom = -23;
  }
  camera.updateProjectionMatrix();
  if (menuPreview) renderer.setPixelRatio(Math.min(1, 1440 / innerWidth));
  renderer.setSize(innerWidth, innerHeight);
  // Match shadow detail to the actual drawing buffer. A 4096 map is still used
  // on large/retina displays; ordinary desktop windows avoid four times the texels.
  const shadowSize = menuPreview ? 1024 : THREE.MathUtils.clamp(THREE.MathUtils.ceilPowerOfTwo(
    Math.max(renderer.domElement.width, renderer.domElement.height)), 1024, 4096);
  if (sun.shadow.mapSize.x !== shadowSize) {
    sun.shadow.mapSize.set(shadowSize, shadowSize);
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
    sun.shadow.needsUpdate = true;
  }
}
addEventListener("resize", resize);
resize();
let messageTimer;
function message(t) {
  clearTimeout(messageTimer);
  t ||= '';
  if ($("message").textContent !== t) $("message").textContent = t;
  $("message").hidden = !t;
  $("management-message").textContent = t;
  $("people-message").textContent = t; // The residents window covers the message bar.
  if (t && !placing && s.stage !== 'arrival' && !s.arrivalAnimating)
    messageTimer = setTimeout(() => { $("message").textContent = $("people-message").textContent = ''; $("message").hidden = true; }, 6000);
}
let activeSaveSlot;
try { activeSaveSlot=villageSaves.active(s.mode||"story"); } catch {}
// Screens that pause the village share one count, so a screen opened while another
// is still closing cannot leave the village paused or running by mistake.
let pauseHolds = 0;
function holdPause() {
  const resume = pauseHolds++ ? pauseResume : paused;
  pauseResume = resume; paused = true; updatePauseButton();
  return resume;
}
function releasePause(resume) {
  pauseHolds = Math.max(0, pauseHolds - 1);
  pauseResume = resume; paused = pauseHolds ? true : resume; updatePauseButton();
}
let pauseResume = false;
const photograph=installAlbum(()=>s,holdPause,releasePause);
function viewPauseState() {
  if (document.querySelector('.village-saves[open]')) return savesWasPaused;
  if (document.querySelector('.building-decision[open], #accessibility-dialog[open], #village-alerts[open]')) return pauseResume;
  if ($('controls-dialog').open) return controlsWasPaused;
  if (management?.isOpen) return management.resumePaused;
  if (openPanel) return openPanel === 'people' ? residentsWasPaused : trayWasPaused;
  if (pauseHolds && farmingUI.placingField()) return pauseResume;
  return roadWasPaused ?? paused;
}
function saveWithView(pauseState = viewPauseState(), state = s) {
  return save({...state, view: {speed, paused: pauseState, position: camera.position.toArray(), target: controls.target.toArray(), zoom: camera.zoom, alerts: alerts.snapshot()}});
}
let leavingForSave = false;
function autosaveBlocked(reason) {
  const warning = $("autosave-warning");
  if (warning.hidden) message(reason);
  warning.title = reason;
  warning.hidden = false;
  describeSave();
  return false;
}
function persist() {
  if (arrivalPreview || leavingForSave) return;
  try {
    if (villageSaves.autosave(s.mode || "story", saveWithView(), activeSaveSlot)) {
      $("autosave-warning").hidden = true;
      describeSave();
      return true;
    }
    return autosaveBlocked("Autosave blocked. Keep this tab open. Use Save & load to save a separate copy or export your progress.");
  } catch {
    return autosaveBlocked("Autosave blocked. Check browser storage or export your progress in Save & load before leaving.");
  }
}
let lastRoad = null,
  shiftPlacement = false;
let newRoadFinish = "earth", erasingPath = false;
const showRoadOptions = roadPicker($("road-options"), id => {
  newRoadFinish = id;
  setPathBrush(false);
});
function setPathBrush(erase) {
  if (painting) return;
  if (erase!==erasingPath) lastRoad=null;
  erasingPath=erase;
  $("erase-road").setAttribute("aria-pressed",String(erase));
  showRoadOptions(erase ? null : newRoadFinish);
  roadPreview.visible=false;
  $("placement-quote").hidden=true;
  placementInfo=null;
  cell=null;
}
$("erase-road").onclick=()=>{
  setPathBrush(!erasingPath);
  message(erasingPath ? "Drag over paths to erase · Plans are cancelled and residents lift paving." : "Drag to paint · Shift-click to extend");
};
$("path-erase").onclick=()=>{
  selected=null;
  setPanel(null);
  startPlacement("road");
  $("erase-road").click();
};
const showRoadEdit = roadPicker($("road-edit-options"), id => {
  const tile = s.projects.find(p => p.id === selected && p.key === "road");
  if (!tile || tile.removal || placing || roadFinish(tile) === id) return;
  const count = resurface(s.projects,tile,$("road-scope").value,id);
  syncBuildings();
  refreshUI();
  message(`${ROAD_FINISHES[id]} · ${count} road ${count === 1 ? "tile" : "tiles"} updated`);
  persist();
});
let roadWasPaused = null, roadHistory = [], painting = null;
let placementRotation = 0,
  wireframe = null;
const entranceMarker = new THREE.Mesh(new THREE.RingGeometry(.5,.9,32), new THREE.MeshBasicMaterial({color: '#d83b23', side: THREE.DoubleSide, depthTest:false}));
entranceMarker.rotation.x = -Math.PI/2;
entranceMarker.renderOrder = 100;
entranceMarker.visible = false;
scene.add(entranceMarker);
const rotateButton = $("rotate-placement");
function rotatePlacement(direction = 1) {
  if (farmingUI.placingField()) return farmingUI.rotate();
  if (!placing || placing==='road' || placing==='fishing-pier') return;
  placementRotation = (placementRotation + direction + 4) % 4;
  rotateButton.textContent = `Rotate · ${placementRotation * 90}°`;
  updatePlacementPreview();
}
rotateButton.onclick = () => rotatePlacement();
function cancel() {
  $("placement-quote").hidden=true;
  placementInfo=null;
  painting = null;
  const wasRoad = placing === 'road';
  placing = null;
  moving = null;
  lastRoad = null;
  roadPreview.visible = false;
  if (wireframe) wireframe.visible = false;
  rotateButton.hidden = true;
  ghost.visible = false;
  $("cancel").hidden = true;
  $("road-planning").hidden = true;
  $("undo-road").hidden = true;
  roadHistory = [];
  if (roadWasPaused !== null) { paused = roadWasPaused; roadWasPaused = null; updatePauseButton(); }
  grid.visible = false;
  if(intakeGuide)intakeGuide.visible=false;
  if(tidalGuide)tidalGuide.visible=false;
  message(wasRoad ? 'Path planning finished. Routes kept.' : '');
  renderUI();
}
function placementModel(key,id,tidal=false) {
  if (wireframe) {
    scene.remove(wireframe);
    wireframe.traverse((o) => {
      o.geometry?.dispose();
      o.material?.dispose();
    });
  }
  if(key==="road"){wireframe=null;return;}
  wireframe = new THREE.Group();
  wireframe.userData.tidal=tidal;
  const model = compactModel(tidal?createTidalStation():createAsset(PROJECTS[key].asset));
  model.scale.z = bridgeWidthScale(s.projects.find(p => p.id === id) || {key});
  model.updateMatrixWorld(true);
  model.traverse((o) => {
    if (!o.isMesh) return;
    const edges = new THREE.EdgesGeometry(o.geometry, 18);
    edges.applyMatrix4(o.matrixWorld);
    wireframe.add(
      new THREE.LineSegments(
        edges,
        new THREE.LineBasicMaterial({
          color: "#d9eda5",
          transparent: true,
          opacity: 0.85,
          depthTest: false,
        }),
      ),
    );
  });
  disposeModel(model);
  scene.add(wireframe);
  wireframe.visible = false;
}
function startPlacement(key, id = null) {
  if(key==='field' && id===null) return farmingUI.start();
  if(farmingUI.placingField()) $("close-farm").click();
  if (placing) cancel();
  if (openPanel === "terrain-panel") setPanel(null);
  lastRoad = null;
  roadPreview.visible = false;
  placing = key;
  if(ocean && key==='fishing-pier')focus({x:32,z:pierRow(31,s.landSeed)+2});
  if(ocean && key==='hydro'){
    if(!tidalGuide){tidalGuide=createIntakeGuide(s.landSeed,world,true);scene.add(tidalGuide);}
    tidalGuide.visible=true;
  }
  if(ocean && key==='water-pump'){
    if(!intakeGuide){intakeGuide=createIntakeGuide(s.landSeed,world);scene.add(intakeGuide);}
    intakeGuide.visible=true;
  }
  moving = id;
  if (key === 'road' && !id) { roadWasPaused = paused; paused = true; updatePauseButton(); }
  placementRotation = s.projects.find((p) => p.id === id)?.rotation || 0;
  placementModel(key,id);
  rotateButton.hidden = key === "road" || key==='fishing-pier';
  rotateButton.textContent = `Rotate · ${placementRotation * 90}°`;
  ghost.visible = false;
  $("cancel").hidden = false;
  $("cancel").textContent = key === 'road' ? 'Finish planning' : 'Cancel placement';
  $("road-planning").hidden = key !== 'road' || !!id;
  if (!$("road-planning").hidden) setPathBrush(false);
  $("undo-road").hidden = key !== 'road' || !!id;
  $("undo-road").disabled = true;
  grid.visible = true;
  message(
    key==='fishing-pier' ? 'Move along the beach. The pier snaps to the shoreline. Place it clear of shellfish beds.'
      : ocean && key==='hydro' ? 'Use the highlighted strip for tidal power or the riverbank for hydroelectric power.'
      : ocean && key==='water-pump' ? 'Highlighted squares reach the sea (10–18 m inland). Fit a filter here, or place a standard pump by fresh water.'
      : key === "bridge"
      ? `Span the river with both ends on dry land. ${keyLabel('rotate')} rotates. ${keyLabel('back')} cancels.`
      : key === "road"
        ? `Drag to paint a path · Shift-click or ${keyLabel('activate-repeat')} extends · Undo removes the last stroke · ${keyLabel('back')} keeps the plan.`
        : `Choose a building site. ${keyLabel('rotate')} rotates. Shift-click or ${keyLabel('activate-repeat')} repeats. Ground levels automatically. ${keyLabel('back')} cancels.`,
  );
  renderUI();
  if (PROJECTS[key].fixedSite) {
    const parking=parkingSite(s);
    focus(parking);
    cell={x:parking.x,z:parking.z};
    placementRotation=parking.rotation;
    updatePlacementPreview();
    const resume=holdPause();
    const issue=placementError(s,key,cell.x,cell.z,null,placementRotation);
    let result='';
    reviewParking(s,key,blueprintQuote(s,key),issue,()=>{
      result=plan(s,key,cell.x,cell.z,placementRotation) || s.log[0];
    },()=>{
      releasePause(resume);
      cancel();
      if(result){syncBuildings();persist();refreshUI();message(result);}
    });
    return;
  }
  // Chosen from the keyboard: aim at the middle of the view straight away, so
  // the site is previewed before Enter commits to it.
  if (keyboardInput) aimAtReticle();
}

const buildMaterialTooltip = materialTooltip();
// Cards follow the category list, so "All" reads in the same order as the sidebar.
const buildOrder = definition => { const i = BUILD_CATEGORIES.indexOf(buildingCategory(definition)); return i < 0 ? BUILD_CATEGORIES.length : i; };
for (const [key, d] of Object.entries(PROJECTS).sort(([, a], [, b]) => buildOrder(a) - buildOrder(b))) {
  if (!isBuildOption(key, d) || (key==='fishing-pier' && !ocean)) continue;
  const b = document.createElement("button");
  b.id = `build-${key}`;
  const count = Object.values(d.materials).reduce((a, b) => a + b, 0);
  b.innerHTML = `<span class="material-warning" aria-hidden="true">!</span><img class="build-art" alt=""/><strong>${d.name}</strong><span class="build-cost">${s.mode === "sandbox" ? "Free" : `${count} materials`} <i>· ${d.size.join("×")}</i></span>`;
  const buildName=ocean && key==='hydro'?'River or tidal generator':d.name;
  b.querySelector('strong').textContent=buildName;
  b.setAttribute("aria-label", `${buildName}. ${recipeText(key,s)}`);
  b.title = `${d.description} ${constructionSpecText(d)}`;
  if(ocean && key==='water-pump')b.title+=' On the coast, install a seawater filter to desalinate up to 24 L/h.';
  buildMaterialTooltip.attach(b);
  b.dataset.category = d.category;
  b.onclick = () => {
    setPanel(null);
    $("world").focus({preventScroll: true});
    startPlacement(key);
  };
  $("build-list").append(b);
}
const ray = new THREE.Raycaster(),
  mouse = new THREE.Vector2();
const reticle = $("map-reticle");
let terrainStroke = null;
function setKeyboardAim(active) {
  reticle.hidden = !active;
}
const aimPoint = shiftKey => ({clientX: innerWidth / 2, clientY: innerHeight / 2, shiftKey});
// True while the player is driving with keys rather than the pointer.
let keyboardInput = false;
for (const type of ['pointerdown', 'pointermove', 'wheel'])
  addEventListener(type, () => { keyboardInput = false; }, {capture: true, passive: true});
function aimAtReticle() {
  setKeyboardAim(true);
  cell = null;
  const point = aimPoint(shiftPlacement);
  if (farmingUI.placingField()) farmingUI.previewCorner(point);
  else previewMapAction(point);
}
let down = null,
  cell = null;
const roadPreview = new THREE.InstancedMesh(
  new THREE.PlaneGeometry(1.94,1.94).rotateX(-Math.PI/2),
  new THREE.MeshBasicMaterial({color:"#ffe8a4",transparent:true,opacity:.49,depthWrite:false,depthTest:false}),
  128,
);
roadPreview.frustumCulled=false;
roadPreview.renderOrder=10;
roadPreview.visible = false;
scene.add(roadPreview);
// Flat infrastructure lenses need a one-to-one map under their canvas.
function mirroredView(){
  return atmosphere.artStyle==="kaleidoscope" && !document.body.dataset.lens;
}
const mirrorPointer=new THREE.Vector2();
function hit(e) {
  mouse.set(
    (e.clientX / innerWidth) * 2 - 1,
    1 - (e.clientY / innerHeight) * 2,
  );
  if(mirroredView()){
    mirrorPointer.copy(mouse);
    unfoldPointer(mouse,innerWidth/innerHeight);
  }
  ray.setFromCamera(mouse, camera);
  return ray.intersectObject(ground)[0]?.point;
}
let fieldGridPrevious=null;
let farmingUI=installFarmingUI({state:()=>s,selected:()=>selected,scene,hit,
  openRoda:()=>management.open('neighbours',{section:'roda'}),
  placementGrid:active=>{if(active){fieldGridPrevious??={visible:grid.visible,opacity:grid.material.opacity,transparent:grid.material.transparent};grid.visible=true;grid.material.transparent=true;grid.material.opacity=.35;}else if(fieldGridPrevious!==null){grid.visible=fieldGridPrevious.visible;grid.material.opacity=fieldGridPrevious.opacity;grid.material.transparent=fieldGridPrevious.transparent;fieldGridPrevious=null;}},
  select:id=>{selected=id;syncBuildings();persist();renderUI();},
  changed:()=>{syncBuildings();persist();renderUI();},message,
  confirmClear:(beds,clear)=>{const resume=holdPause();reviewClearing(beds,clear,()=>releasePause(resume));},
  begin:()=>{
    setPanel(null);
    selected=null;
    ghost.visible=false;
    message('');
    const resume=holdPause();
    return ()=>releasePause(resume);
  },
});
const trackUI = installTrackUI({
  state: () => s, scene, hit, message, persist, elevationAt,
  busy: () => !!placing || !!openPanel || farmingUI.placingField() || s.stage !== 'playing',
  buyStone: () => management.open('resources'),
  refresh: () => { syncBuildings(); syncTrackSurface(); refreshUI(); requestSceneRender(); },
  clearSelection: () => { selected = null; setPanel(null); },
  focus,
});
$("open-track").onclick = () => { $("systems-menu").open = false; trackUI.open(true); };
campUI = installCampUI({state:()=>s,scene,campGroup,actors,world,hit,camera,message,persist,
  finish: finishStatic,
  placing:()=>!!placing||!!openPanel||farmingUI.placingField(),
  refresh:()=>{refreshUI();},
});
// Claim primary drags before OrbitControls. A reversal retraces the
// unfinished stroke, and sparse pointer samples still leave no gaps.
function tracePath(e) {
  const point=hit(e);
  if(!point)return;
  const end=placementCell(point);
  const cells=painting.cells;
  const segment=roadLine(cells.at(-1),end);
  if(!segment){painting.tooLong=true;return;}
  for(const c of segment.slice(1)){
    const index=cells.findIndex(a=>a.x===c.x && a.z===c.z);
    if(index>=0)cells.length=index+1;
    else if(cells.length<128)cells.push(c);
    else {painting.tooLong=true;return;}
  }
  painting.tooLong=false;
}
$("world").addEventListener("pointerdown", e=>{
  if(placing!=="road" || e.button!==0 || painting)return;
  e.stopImmediatePropagation();
  down=null;
  const point=hit(e);
  if(!point)return;
  const anchor=e.shiftKey && lastRoad;
  painting={pointer:e.pointerId,cells:[anchor || placementCell(point)],extend:!!anchor};
  e.currentTarget.setPointerCapture(e.pointerId);
  tracePath(e);
  cell=null;
  previewMapAction(e);
},true);
$("world").addEventListener("pointermove",e=>{
  if(painting?.pointer===e.pointerId)tracePath(e);
},true);
$("world").addEventListener("pointerup",e=>{
  if(painting?.pointer!==e.pointerId)return;
  e.stopImmediatePropagation();
  tracePath(e);
  if(painting.tooLong)message("Path too long. Paint up to 128 cells per stroke.");
  else activateMap(e);
  painting=null;
  roadPreview.visible=false;
  $("placement-quote").hidden=true;
  placementInfo=null;
  cell=null;
},true);
for(const event of ["pointercancel","lostpointercapture"])$("world").addEventListener(event,e=>{
  if(painting?.pointer!==e.pointerId)return;
  painting=null;
  roadPreview.visible=false;
  $("placement-quote").hidden=true;
  placementInfo=null;
  cell=null;
});
$("world").addEventListener("pointerdown", (e) => {
  down = { x: e.clientX, y: e.clientY };
});
$("world").addEventListener("pointermove", (e) => {
  terrainStroke = null;
  setKeyboardAim(false);
  if (!walk.resident && !farmingUI.placingField()) previewMapAction(e);
}, true);
function previewMapAction(e) {
  if (openPanel === "terrain-panel") {
    const point = hit(e);
    terrainBrush.visible = !!point;
    if (point) {
      const radius = Number($("terrain-radius").value);
      const points = Array.from({length:65},(_,i)=>{
        const x = point.x + Math.cos(i/64*Math.PI*2)*radius;
        const z = point.z + Math.sin(i/64*Math.PI*2)*radius;
        return new THREE.Vector3(x,elevationAt(x,z,s.elevationSeed,s.terrainPads)+.08,z);
      });
      terrainBrush.geometry.dispose();
      terrainBrush.geometry = new THREE.BufferGeometry().setFromPoints(points);
      const tool = $("terrain-tool").value;
      const quote = strokeQuote(s,point.x,point.z,tool,radius,tool==="flatten" ? flattenLevel ?? point.y : null);
      $("terrain-cost").textContent = !quote ? "This ground is protected or already in shape."
        : quote.cost ? `This stroke: ${Math.max(1,Math.round(quote.volume))} m³ · ${brl(quote.cost)}` : "This stroke is free.";
    }
    return;
  }
  if (campUI.hover(e) || PROJECTS[placing]?.fixedSite) return;
  const pitching = false;
  if (!placing && !pitching) return;
  const p = hit(e);
  if (!p) {
    ghost.visible = false;
    $("placement-quote").hidden=true;
    entranceMarker.visible = false;
    if (wireframe) wireframe.visible = false;
    roadPreview.visible = false;
    return;
  }
  const nextCell=placementCell(p);
  if(cell?.x===nextCell.x&&cell?.z===nextCell.z&&shiftPlacement===e.shiftKey&&(ghost.visible||wireframe?.visible||roadPreview.visible))return;
  shiftPlacement = e.shiftKey;
  cell = nextCell;
  if(!placementPreviewPending){placementPreviewPending=true;requestAnimationFrame(()=>{placementPreviewPending=false;updatePlacementPreview();});}
}
function placementCell(point){
  const x=Math.round(point.x/2+32),z=Math.round(point.z/2+32);
  if(placing==='fishing-pier'){
    const row=pierRow(x-1,s.landSeed);
    return {x:x-1,z:Math.abs(z-row-2)<=5?row:z-2};
  }
  return {x,z};
}
let placementInfo;
function refreshQuote() {
  if (!placementInfo || placementInfo.key !== placing) return;
  const {name,issue,count} = placementInfo;
  const quote = blueprintQuote(s,placing,count);
  let levelling = placementInfo.grading;
  if (levelling?.cost > Math.max(0,quote.remaining)) levelling = byHand(levelling);
  if (levelling?.cost) {
    quote.total = Math.round((quote.total + levelling.cost)*100)/100;
    quote.remaining = Math.round((quote.remaining - levelling.cost)*100)/100;
  }
  quote.levelling = levelling ? gradingText(levelling) : '';
  const caution=issue||quote.error?'':purchaseWarning(s,quote.total,PROJECTS,PROCESSES,MATERIALS);
  const signature=JSON.stringify([name,issue,quote,caution]);
  if (placementInfo.signature!==signature) {
    placementInfo.signature=signature;
    showPlacementQuote($("placement-quote"),name,quote,issue,s.mode==="sandbox",caution);
    ghost.material.color.set(issue || quote.error ? "#c26847" : "#d9eda5");
  }
  positionQuote();
}
function positionQuote() {
  const card=$("placement-quote");
  if (card.hidden) return;
  const point=ghost.position.clone().project(camera);
  if(mirroredView() && !foldLabel(point,innerWidth/innerHeight,mirrorPointer))point.set(mirrorPointer.x,mirrorPointer.y,0);
  const x=(point.x+1)*innerWidth/2, y=(1-point.y)*innerHeight/2;
  const left=x+card.offsetWidth+90<innerWidth?x+76:x-76-card.offsetWidth;
  card.style.left=Math.max(12,Math.min(left,innerWidth-card.offsetWidth-12))+"px";
  card.style.top=Math.max(115,Math.min(y-card.offsetHeight/2,innerHeight-card.offsetHeight-160))+"px";
}
function showPathPreview(cells,color){
  roadPreview.count=cells.length;
  const matrix=new THREE.Matrix4();
  cells.forEach((c,i)=>roadPreview.setMatrixAt(i,matrix.makeTranslation(world(c.x,c.z))));
  roadPreview.instanceMatrix.needsUpdate=true;
  roadPreview.material.color.set(color);
  roadPreview.visible=true;
}
function updatePlacementPreview() {
  if (!cell) return;
  const pitching = false;
  if (!placing && !pitching) return;
  const size = pitching
    ? [5, 4]
    : footprint({ ...s.projects.find(p => p.id === moving), key: placing, rotation: placementRotation });
  ghost.scale.set(size[0] / 2, size[1] / 2, 1);
  ghost.position.copy(
    world(
      cell.x + (pitching ? 1 : (size[0] - 1) / 2),
      cell.z + (pitching ? -1.5 : (size[1] - 1) / 2),
    ),
  );
  if (pitching) {
    const pad = foundationPad(cell.x-1,cell.z-3,5,4,s.elevationSeed,s.terrainPads);
    if (pad) ghost.position.y = pad.height;
  }
  ghost.position.y += coastAt(cell.x,cell.z,BEACH,s.landSeed) ? .12 : .04;
  ghost.visible = placing!=="road";
  const placementDetails = {};
  previewAccess(placing,cell.x,cell.z,placementRotation);
  const error = pitching
    ? campPlacementError(s, cell.x, cell.z)
    : placementError(s, placing, cell.x, cell.z, moving, placementRotation, placementDetails);
  entranceMarker.visible = !!placementDetails.entrance;
  if (placementDetails.entrance) entranceMarker.position.copy(world(placementDetails.entrance.x, placementDetails.entrance.z)).add(new THREE.Vector3(0,.15,0));
  roadPreview.visible = false;
  let hint = error;
  if (placing) {
    let quoteCount=1;
    let quoteName = PROJECTS[placing].name;
    let siteIssue = error;
    if(!error && placing==='fishing-pier')hint='Fishing pier · Snapped to the waterline. '+hint;
    if(!error && placing==='hydro' && isTidalGenerator(s,{...cell,key:placing}))
      hint='Tidal generator · Up to 1.2 kW between high and low tide. '+hint;
    else if(!error && placing==='hydro')hint=riverPowerPreview(s,cell,moving);
    if(!error && placing==='water-pump' && seaIntake(cell.x,cell.z,s.landSeed))
      hint='Sea intake · Fit the seawater filter after construction. '+hint;
    if(!error && placing!=='road'){
      const line=placementHint(s,placing,cell,moving);
      if(line)hint=facts(hint,PROJECTS[placing].name+' · '+line);
    }
    if (placing === "road") {
      entranceMarker.visible=false;
      const line = painting ? (painting.tooLong ? null : painting.cells)
        : shiftPlacement && lastRoad ? roadLine(lastRoad, cell) : [cell];
      if (!line) siteIssue = hint = "Choose a shorter path (up to 128 cells).";
      else if(erasingPath){
        const {targets,label,issue}=pathErasePreview(s,line);
        showPathPreview(targets.length ? targets : [cell],targets.length ? "#ff5036" : "#c1c0af");
        hint=issue || (label ? label+(painting?" · Release to erase · Trace back to shorten":" · Drag to erase") : "Drag over a visible village path.");
      } else {
        const existing=new Set(s.projects.filter(p=>p.key==="road").map(p=>p.x+","+p.z));
        const fresh=line.filter(c=>!existing.has(c.x+","+c.z));
        siteIssue=fresh.length ? "" : "This path is already here.";
        for(const c of fresh){
          siteIssue=placementError(s,"road",c.x,c.z);
          if(siteIssue)break;
        }
        showPathPreview(line,siteIssue?"#ff7557":"#ffe8a4");
        quoteCount=fresh.length;
        quoteName=quoteCount*2+" m of path";
        hint=siteIssue || quoteName+(painting?" · Release to plan · Trace back to shorten":" · Drag to paint · Shift-click to extend");
      }
    }
    if (placing==="road" && erasingPath) $("placement-quote").hidden=true;
    else if (!moving && !PROJECTS[placing].fixedSite) {
      placementInfo={name:quoteName,key:placing,issue:siteIssue,count:quoteCount,
        grading:!error && placing!=="road" ? siteGrading(s,placing,cell.x,cell.z,placementRotation) : null};
      refreshQuote();
    }
    if (!error && moving) {
      const grading=gradingText(siteGrading(s,placing,cell.x,cell.z,placementRotation));
      if (grading) hint = hint ? `${grading}. ${hint}` : grading;
    }
    message(
      hint ||
        `${PROJECTS[placing].name} · Site ${siteDimensions(size)} · ${placementRotation * 90}° · ${placing === "road" ? "Shift-click extends roads" : `${keyLabel('rotate')} rotates · Shift-click repeats · Gold: entrance · Blue: work access`}`,
    );
  } else if (hint) message(hint);
  ghost.material.color.set(error || (!$("placement-quote").hidden && $("placement-quote").classList.contains("blocked")) ? "#c26847" : "#d9eda5");
  if (!pitching && wireframe) {
    if(ocean && placing==='hydro'){
      const tidal=isTidalGenerator(s,{...cell,key:placing});
      if(wireframe.userData.tidal!==tidal)placementModel(placing,moving,tidal);
    }
    // Keep the reservation visible beneath the physical object wireframe.
    ghost.visible = true;
    wireframe.visible = true;
    wireframe.position.copy(ghost.position);
    const pad = !usesPaving(s,placing,cell.x,cell.z,size) && foundationPad(
      cell.x,
      cell.z,
      size[0],
      size[1],
      s.elevationSeed,
      s.terrainPads,
    );
    if (pad && !["road", "bridge", "fishing-pier"].includes(placing))
      wireframe.position.y = pad.height + 0.025;
    wireframe.rotation.y = (placementRotation * Math.PI) / 2;
    wireframe.traverse((o) =>
      o.material?.color.set(error ? "#e88767" : "#d9eda5"),
    );
  }
}
// Handle selection on click so opening a dialog cannot receive the same click.
$("world").addEventListener("click", (e) => {
  if (
    !down ||
    e.button !== 0 ||
    Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6
  )
    return;
  activateMap(e);
});
function activateMap(e) {
  if (campUI.click(e) || trackUI.click(e)) return;
  if (!placing && openPanel !== 'terrain-panel' && !farmingUI.placingField() && lenses.pick(e.clientX,e.clientY)) return;
  const p = hit(e);
  if (!p) return;
  const {x,z}=placementCell(p);
  if (openPanel === "terrain-panel") {
    if (terrainStroke) terrainStroke.point = p;
    const tool = $("terrain-tool").value;
    if (tool === "flatten" && flattenLevel === null) flattenLevel = p.y;
    const shaped = shapeLand(s,p.x,p.z,tool,Number($("terrain-radius").value),flattenLevel);
    if (!shaped.error) {
      terrainHistory.push(shaped.undo);
      if (terrainHistory.length>20) terrainHistory.shift();
      $("terrain-undo").disabled = false;
      syncTerrain(); syncBuildings(); persist();
      message(shaped.cost ? `Moved ${Math.max(1,Math.round(shaped.volume))} m³ of earth for ${brl(shaped.cost)}.` : "Terrain updated.");
      refreshUI();
    } else message(shaped.error);
    $("terrain-level").textContent = flattenLevel === null ? "Flatten uses the height of your first click." : `Flatten height: ${flattenLevel.toFixed(1)} m`;
    updateFlattenPick();
    return;
  }
  if (placing) {
    const roadBefore = placing === 'road' && !moving ? {before: structuredClone(s), lastRoad, erasingPath} : null;
    const erase=roadBefore && erasingPath;
    const error = erase
      ? erasePathStroke(s,painting?.cells ?? (e.shiftKey && lastRoad ? roadLine(lastRoad,{x,z}) : [{x,z}]))
      : moving
      ? moveProject(s, moving, x, z, placementRotation)
      : painting ? planRoadStroke(s,painting.cells,painting.extend)
      : placing === "road" && e.shiftKey && lastRoad
        ? planRoadLine(s, lastRoad, { x, z })
        : plan(s, placing, x, z, placementRotation);
    if (error) {
      message(error);
      return;
    }
    if (roadBefore) {
      if(!erase)finishStroke(s.projects,roadBefore.before.nextId,newRoadFinish);
      lastRoad = { x, z };
    }
    const repeat =
      e.shiftKey && (s.mode === "sandbox" || PROJECTS[placing].repeatable);
    if (moving || (placing !== "road" && !repeat)) cancel();
    roadPreview.visible = false;
    syncBuildings();
    persist();
    renderUI();
    message(s.log[0]);
    if (roadBefore) {
      roadHistory.push({...roadBefore, after: JSON.stringify(s)});
      $("undo-road").disabled = false;
    }
  } else {
    // Pick the nearest visible character or building; hidden props and residents
    // inside homes must not intercept clicks on the village behind them.
    const roots=[...actors,...[...buildings.values()].map(b=>b.root)];
    if(s.gear)roots.push(campGroup);
    const modelHit=ray.intersectObjects(roots,true).find(hit=>hit.object.isMesh&&isShown(hit.object));
    let picked=modelHit?.object;
    while(picked && picked.parent!==campGroup && picked.userData.residentId===undefined && !picked.userData.projectId)picked=picked.parent;
    if(picked?.parent===campGroup&&Number.isInteger(picked.userData.load)){
      selected=null;
      setPanel(null);
      campUI.inspectGear(picked.userData.load);
      return;
    }
    if(picked?.userData.residentId!==undefined){
      expandedResident=picked.userData.residentId;
      residentTab='Overview';
      setPanel('people');
      return;
    }
    inspectionOrigin=null;
    // The ground under a blueprint can be the first mesh hit. Prefer the
    // object on that tile, while still letting a direct model hit win.
    const hitId = picked?.userData.projectId;
    const hitRoad = hitId && s.projects.find(p=>p.id===hitId)?.key==="road";
    selected = (!hitRoad && hitId) ||
      s.projects.find(
        (p) =>
          !p.felled && p.key !== "road" && x >= p.x &&
          x < p.x + footprint(p)[0] &&
          z >= p.z &&
          z < p.z + footprint(p)[1],
      )?.id || hitId || s.projects.find(p=>p.key==="road" && p.x===x && p.z===z)?.id ||
      s.projects.find(p=>p.felled && p.x===x && p.z===z)?.id || null;
    openedStump = s.projects.find(p=>p.id===selected)?.felled ? selected : null;
    if (!selected && !picked && trackAt(s,x,z)) return trackUI.open();
    if (!selected && coastAt(x,z,0,s.landSeed))message(tideText(s.time)+' · Click the tide beside the clock to visit the shore.');
    if (selected && lenses.active && openPanel) setPanel(null);
    renderUI();
  }
}
$("cancel-project").onclick = () => {
  const error = cancelProject(s, selected);
  if (!error) { selected = null; syncBuildings(); persist(); }
  message(error || s.log[0]);
  refreshUI();
};
let controlsWasPaused = false;
$("copy-diagnostics").onclick = async () => {
  const button=$("copy-diagnostics"),status=$("diagnostics-status");
  button.disabled=true;
  try{
    const report=diagnostics.report(JSON.parse(saveWithView()),{
      url:location.origin+location.pathname,mode:s.mode,paused,hidden:document.hidden,
      selectedSpeed:speed,effectiveSpeed:simulationSpeed(s,speed),accumulator,paceRatio:pace.ratio,paceDebt:pace.debt,
      selectedProject:selected,selectedResident:expandedResident,openPanel,placing,
      browser:navigator.userAgent,viewport:{width:innerWidth,height:innerHeight,pixelRatio:devicePixelRatio},
    });
    if(await copyDiagnostics(report))status.textContent='Bug report copied. Paste it into your message.';
    else{
      status.textContent='Automatic copying was blocked. Copy the report from the dialog.';
      $("diagnostics-text").value=report;$("diagnostics-copy").showModal();
      $("diagnostics-text").focus();$("diagnostics-text").select();
    }
  }catch(error){status.textContent='Could not prepare the bug report. Please try again.';diagnostics.error('diagnostic-export',error);}
  finally{button.disabled=false;}
};
renderShortcutHelp($("controls-list"));
$("show-controls").onclick = () => {
  if ($("controls-dialog").open) return;
  controlsWasPaused = holdPause();
  $("controls-dialog").showModal();
};
$("close-controls").onclick = () => $("controls-dialog").close();
$("controls-dialog").addEventListener('close', () => releasePause(controlsWasPaused));
$("priority").onclick = () => {
  const p=s.projects.find(p=>p.id===selected);
  if(p) changeQueue(p.prioritized ? 'release' : 'first', p);
};
$("remove-building").onclick = () => {
  const p = s.projects.find(p=>p.id===selected);
  if (!p) return;
  const resume=holdPause();
  reviewRemoval(s,p,message,()=>{
    releasePause(resume);persist();refreshUI();
    if(p.removal)$("undo-removal").focus({preventScroll:true});
  });
};
$("undo-removal").onclick = () => {
  const move=s.projects.find(p=>p.id===selected)?.removal?.mode==="move";
  message(undoRemoval(s,selected)||(move?"Move cancelled. Building stays where it is.":"Removal cancelled. Building kept."));
  persist();refreshUI();
  if (!$("remove-building").hidden) $("remove-building").focus({preventScroll:true});
};
$("move").onclick = () => {
  const p = s.projects.find((p) => p.id === selected);
  if (p) startPlacement(p.key, p.id);
};
$("copy-building").onclick = () => {
  const p = s.projects.find((p) => p.id === selected);
  if (p) {
    const rotation = p.rotation || 0;
    selected = null;
    setPanel(null);
    if (p.key === "road") newRoadFinish = roadFinish(p);
    startPlacement(p.key);
    placementRotation = rotation;
    rotateButton.textContent = `Rotate · ${rotation * 90}°`;
  }
};
$("focus-selection").onclick = () => {
  const p = s.projects.find((p) => p.id === selected);
  if (p)
    focus({
      x: p.x + (footprint(p)[0] - 1) / 2,
      z: p.z + (footprint(p)[1] - 1) / 2,
    });
};
let inspectionOrigin=null;
function closeInspection() {
  const origin=inspectionOrigin?.site===selected ? inspectionOrigin : null;
  selected=null;
  inspectionOrigin=null;
  if (origin?.view==="projects-panel" && openPanel==="projects-panel") {
    refreshUI();
    $("projects-panel").scrollTop=origin.scroll;
    const opener=$("projects-panel").querySelector('[data-project="'+origin.site+'"]');
    (opener || $("open-directory")).focus({preventScroll:true});
    return;
  }
  if (openPanel) setPanel(null); else refreshUI();
  if (origin?.view==="directory") management.open("directory");
  else if (origin?.view==="lens" && lenses.active) {
    const opener=origin.opener;
    (opener.isConnected && opener.checkVisibility() ? opener : $("lens-toggle")).focus();
  } else focusWorld();
}
$("close-selection").onclick = closeInspection;
$("back-to-list").onclick = closeInspection;
$("open-directory").onclick = () => management.open("directory");
$("cancel").onclick = cancel;
$("undo-road").onclick = () => {
  const entry = roadHistory.at(-1);
  if (!undoRoadPlan(s, entry)) {
    message("The village changed since this stroke. Finish planning to keep the current plan.");
    return;
  }
  roadHistory.pop();
  lastRoad = entry.erasingPath===erasingPath ? entry.lastRoad : null;
  syncBuildings();
  refreshUI();
  persist();
  if (roadHistory.length) roadHistory.at(-1).after = JSON.stringify(s);
  $("undo-road").disabled = !roadHistory.length;
  message("Last road stroke undone.");
};
addEventListener("keyup", (e) => {
  if (binding('activate').code.includes(e.code)) terrainStroke = null;
  if (e.key === "Shift") {
    shiftPlacement = false;
    roadPreview.visible = false;
  }
});
addEventListener("blur", () => { terrainStroke = null; });
const typingTarget = 'input,textarea,select,[contenteditable]:not([contenteditable="false"])';
const focusWorld = () => $("world").focus({preventScroll: true});
const viewMenu = document.querySelector('.view-menu');
function describeSave(){
  if(!viewMenu.open)return;
  const mode=s.mode||'story', label=mode==='story'?'Story':'Sandbox';
  const status=$('save-link-status');
  try{
    const stored=villageSaves.current(mode);
    if(villageSaves.changed(mode)||villageSaves.active(mode)!==activeSaveSlot||!$('autosave-warning').hidden){
      status.textContent=label+' · Autosave blocked. Keep this tab open. Save a separate copy or export in Save & load.';
      return;
    }
    status.textContent=label+' · '+(stored?.name||'Unnamed autosave')+
      (stored?.updated?' · Last saved '+savedAt(stored.updated):' · Not saved yet');
  }catch{status.textContent=label+' · Storage unavailable. Export in Save & load before leaving.';}
}
viewMenu.addEventListener('toggle',describeSave);
window.addEventListener('storage',describeSave);
// Esc unwinds exactly one visible layer per press, topmost first.
function stepBack(e) {
  const field = e.target.closest?.(typingTarget);
  if (field?.type === 'search' && field.value) {
    field.value = '';
    field.dispatchEvent(new Event('input', {bubbles: true}));
    return;
  }
  if (trackUI.isOpen && !field) return trackUI.close();
  const popup = document.querySelector('#systems-menu[open], #almanac-menu[open], .weather-forecast[open]');
  if (popup) {
    popup.open = false;
    popup.querySelector("summary").focus();
    return;
  }
  if (viewMenu.open) {
    const inside = viewMenu.contains(document.activeElement);
    viewMenu.open = false;
    if (inside) viewMenu.querySelector('summary').focus({preventScroll: true});
    return;
  }
  if (lenses.menuOpen) { lenses.closeMenu(); return; }
  if (farmingUI.placingField()) { $("close-farm").click(); focusWorld(); }
  else if (placing) { cancel(); focusWorld(); }
  else if (openPanel && !selected) setPanel(null);
  else if (selected) closeInspection();
  else if (lenses.active) lenses.clear();
  else focusWorld();
}
function activateAtReticle(e) {
  focusWorld();
  setKeyboardAim(true);
  const point = aimPoint(e.shiftKey);
  if (openPanel === "terrain-panel") {
    terrainStroke = {point: null};
    previewMapAction(point);
  }
  const before = selected;
  if (!farmingUI.markCorner(point)) activateMap(point);
  // Hand the new selection to the keyboard; Esc returns to the map.
  if (selected && selected !== before && !$("selection").hidden) $("selection").focus({preventScroll: true});
}
function togglePanel(panel) {
  if (s.stage !== 'playing') return;
  // Escape closes a native dialog before its queued close event runs.
  const open = panel === 'people' ? $("people").open : openPanel === panel;
  setPanel(open ? null : panel);
}
function toggleScreen(screen) {
  if (s.stage !== 'playing') return;
  if (management.isOpen && management.view === screen) $("management").close();
  else management.open(screen);
}
// One entry per discrete binding in keyboard-shortcuts.js; the table decides
// which key reaches which entry.
const shortcutActions = {
  back: stepBack,
  activate: activateAtReticle,
  'activate-repeat': activateAtReticle,
  rotate: () => rotatePlacement(1),
  'rotate-back': () => rotatePlacement(-1),
  find: () => { if (selected) $("focus-selection").click(); else focus(campLocation(s)); },
  grid: () => $("grid").click(),
  lenses: () => {
    if ($("village-actions").hidden) return;
    $("systems-menu").open = $("almanac-menu").open = viewMenu.open = false;
    lenses.toggleMenu();
  },
  pause: () => $("pause").click(),
  speed: e => setSpeed(binding('speed').values[e.code]),
  'advance-days': () => $("time-skip").click(),
  build: () => togglePanel('build'),
  projects: () => togglePanel('projects-panel'),
  residents: () => togglePanel('people'),
  alerts: () => alerts.toggle(),
  terrain: () => togglePanel('terrain-panel'),
  search: () => {
    if (!management.isOpen) {
      if (s.stage !== 'playing') return;
      setPanel('build');
    }
    const input = management.isOpen
      ? [...$('management').querySelectorAll('input[type="search"]')].find(el => el.getClientRects().length) || $('almanac-search')
      : $('build-search');
    if (input) { input.focus(); input.select(); }
  },
  overview: () => toggleScreen('overview'),
  directory: () => toggleScreen('directory'),
  finances: () => toggleScreen('finances'),
  journal: () => toggleScreen('journal'),
  neighbours: () => toggleScreen('neighbours'),
  items: () => toggleScreen('items'),
  crafting: () => toggleScreen('crafting'),
  food: () => toggleScreen('food'),
  resources: () => toggleScreen('resources'),
  water: () => toggleScreen('water'),
  power: () => toggleScreen('power'),
  'view-options': () => {
    if ($("village-actions").hidden) return;
    $("systems-menu").open = $("almanac-menu").open = false;
    if (lenses.menuOpen) lenses.closeMenu();
    viewMenu.open = !viewMenu.open;
    if (viewMenu.open) $("show-controls").focus();
    else focusWorld();
  },
  help: () => { const dialog = $("controls-dialog"); if (dialog.open) dialog.close(); else $("show-controls").click(); },
};
addEventListener("keydown", (e) => {
  const dialog = document.querySelector('dialog[open]');
  const editing = e.target.closest?.(typingTarget);
  if (!['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) keyboardInput = true;
  if (e.key === "Shift" && !editing && !dialog) {
    shiftPlacement = true;
    updatePlacementPreview();
  }
  const bound = bindingFor(e);
  if (!bound || e.defaultPrevented) return;
  // Escape belongs to the topmost dialog, including saves and confirmations.
  if (bound.id === 'back') {
    if (dialog && !(editing?.type === 'search' && editing.value)) return;
    e.preventDefault();
    stepBack(e);
    return;
  }
  // Never while typing, composing, auto-repeating or holding Ctrl/Cmd/Alt.
  if (ignoreGameShortcut(e)) return;
  // A modal isolates the game, except for the key that opened it (or one of its screens).
  if (dialog && bound.modal !== dialog.id) return;
  // Enter and Space keep their native meaning on a focused control.
  if (['activate', 'activate-repeat', 'pause'].includes(bound.id) && e.target.closest?.('button,summary,a,[role="button"]')) return;
  if (['rotate', 'rotate-back'].includes(bound.id) && !placing && !farmingUI.placingField()) return;
  e.preventDefault();
  shortcutActions[bound.id](e);
});
// From either search field, Down or Enter steps into the results.
for (const [field, results] of [['build-search', '#build-list button:not([hidden])'], ['resource-search', '#resource-grid .stock-card:not(:disabled), #production-sites button:not(:disabled)']])
  $(field).addEventListener('keydown', e => {
    if (!['ArrowDown', 'Enter'].includes(e.key) || e.isComposing) return;
    e.preventDefault();
    const first = [...document.querySelectorAll(results)].find(el => !el.disabled && el.getClientRects().length);
    first?.focus();
  });

$("town").onclick = () => {
  const material = $("purchase").value;
  if (supplyRun(s, material, null, false, true)) {
    message(s.log[0]);
    persist();
    renderUI();
  } else if (s.commons?.queue.some(p=>p.type==='purchase'&&p.args[0]===material)) {
    message('Review this purchase in Neighbours → Weekly roda.');
    persist();
  } else if (!s.deliveryOnly && !returnPickup(s) && !["food","meals"].includes(material) &&
             s.people.every(r => r.needs?.hunger <= 25)) {
    message("Everyone is too hungry to drive for this order. A driver needs over 25% fullness. Only Ingredients and Prepared meals pickups waive this requirement.");
  } else {
    message("Town pickups depart between 07:00 and 18:00. A rested resident with no urgent needs and an available car are required. Check storage space and savings, then try again.");
  }
};
$("boards").onclick = () => {
  if (resolveRain(s, "boards")) {
    message(s.log[0]);
    renderUI();
  }
};
$("uphill").onclick = () => {
  resolveRain(s, "move");
  message(s.log[0]);
  renderUI();
};
const stormUI = createStormUI({
  defs: PROJECTS,
  count: id => materialCount(s, id),
  order(choice) {
    setStandingOrder(s, choice);
    // A storm already on its way is prepared for at once.
    if (choice && !chooseStorm(s, choice)) message({secure:"Roofs, panels and tanks are tied down.",crops:"The crop beds are covered."}[choice]);
    persist();
    refreshUI();
  },
});
let catchUpSeconds = 0;
const pace = createPace();
function updatePauseButton() {
  $("pause").textContent = paused ? "▶" : "Ⅱ";
  document.body.dataset.paused = String(paused);
  $("pause").setAttribute(
    "aria-label",
    paused ? "Resume simulation" : "Pause simulation",
  );
}
updatePauseButton();
$("pause").onclick = () => {
  if (farmingUI.placingField()) {
    message('Place the field or press Esc to leave the planner.');
    return;
  }
  if (roadWasPaused !== null) { cancel(); return; }
  paused = !paused;
  if (paused) { catchUpSeconds = 0; resetPace(pace); }
  updatePauseButton();
};
function setSpeed(value) {
  speed = value;
  updateSpeedButton();
}
function updateSpeedButton() {
  const effective = paused ? speed : simulationSpeed(s, speed);
  const automatic = effective !== speed;
  // Show the rate the village really runs at when this computer cannot hold the selected speed.
  const lagging = paused ? null : laggingSpeed(pace, effective);
  const actual = lagging === null ? '' : `${lagging < 10 ? lagging.toFixed(1) : Math.round(lagging)}×`;
  const label = !paused && catchUpSeconds >= 1 ? `Catching up · ${Math.ceil(catchUpSeconds)}s` : lagging !== null ? `${actual} of ${effective}×` : automatic ? '64× Auto' : `${speed}×`;
  const description = !paused && catchUpSeconds >= 1
    ? 'Catching up on time spent in a hidden tab. Pause to stop here.'
    : lagging !== null
    ? `Running at about ${actual}. This computer cannot keep up with ${effective}×. Selected speed ${speed}×. Keys 1 to 4 select speed.`
    : automatic
    ? `Automatic speed 64× while everyone is asleep or away. Selected speed ${speed}×. Keys ${keyLabel('speed')} select speed.`
    : `Simulation speed ${speed}×. Keys ${keyLabel('speed')} select speed.`;
  if ($("speed").textContent !== label) $("speed").textContent = label;
  if ($("speed").getAttribute('aria-label') !== description) $("speed").setAttribute('aria-label', description);
}
setSpeed(speed);
$("speed").onclick = () => setSpeed([1,4,8,16][([1,4,8,16].indexOf(speed)+1)%4]);
let skippingTime = false, skipWasPaused = false;
const skipDialog = $("time-skip-dialog");
const stops=installStops(s,PROJECTS,$('advance-watch'),$('skip-start'),readTroubles);
function renderSkipMilestones() {
  const days = Number($("skip-days").value) * (skippingTime ? 1 - $("skip-progress").value : 1);
  const events = upcomingMilestones(s, Number.isFinite(days) && days > 0 ? days : 0, {projects: PROJECTS, materials: MATERIALS});
  const list = $("skip-milestones");
  list.replaceChildren();
  for (const event of events.slice(0, 8)) {
    const row = document.createElement('li');
    const heading = document.createElement('strong');
    heading.textContent = `${milestoneTime(event)} · ${event.title}`;
    const detail = document.createElement('span');
    detail.textContent = `${event.blocked ? 'Production waiting' : event.withinSkip ? 'During this skip' : 'Beyond this skip'} · ${event.detail}`;
    row.append(heading, detail);
    list.append(row);
  }
  $("skip-milestone-empty").hidden = events.length > 0;
  $("skip-milestone-note").textContent = `${events.length > 8 ? `Showing the next 8 of ${events.length} milestones. ` : ''}Harvest and animal-production estimates change with weather, soil, feed, and water. Ready produce still needs resident collection.`;
}
$("skip-days").addEventListener('input', renderSkipMilestones);
$("time-skip").onclick = () => {
  if (s.stage === 'arrival' || s.arrivalAnimating) { message('Choose your camp and finish arriving before advancing days.'); return; }
  if (placing) cancel();
  setPanel(null);
  skipWasPaused = holdPause();
  $("skip-status").textContent = 'Life continues while you wait: residents, supplies, bills, weather, and construction.';
  $("skip-progress").hidden = true;
  renderSkipMilestones();
  stops.preview();
  skipDialog.showModal();
};
$('skip-outlook').onclick=()=>{
  if(skippingTime)return;
  skipDialog.addEventListener('close',()=>management.open('overview',{section:'week'}),{once:true});
  skipDialog.close();
};
skipDialog.addEventListener('cancel', event => { if (skippingTime) event.preventDefault(); });
skipDialog.addEventListener('close', () => releasePause(skipWasPaused));
$("skip-close").onclick = () => skipDialog.close();
const skipSummaryDialog = $("skip-summary-dialog");
$("skip-summary-close").onclick = () => skipSummaryDialog.close();
skipSummaryDialog.addEventListener('close', () => {
  // The recap leaves the village paused, and Space presses whatever control
  // holds focus: land on the play button so Space resumes, instead of on
  // Advance days where it would reopen the dialog.
  if (skipSummaryDialog.returnValue !== 'screen') $("pause").focus({preventScroll: true});
});
$("skip-form").onsubmit = async event => {
  event.preventDefault();
  if (skippingTime || !$("skip-form").reportValidity()) return;
  skippingTime = true;
  whistle.environment(Infinity);
  $("skip-start").disabled = true;
  $("skip-days").disabled = true;
  $("skip-fast").disabled = true;
  $("skip-close").textContent = 'Stop here';
  let stopped = false;
  let nextProgressUpdate = 0;
  $("skip-close").onclick = () => { stopped = true; };
  $("skip-progress").hidden = false;
  const skipBefore = snapshotVillage(s), skipRequested = Number($("skip-days").value);
  s.advanceStops=stops.read();
  $('advance-watch').disabled=true;
  $('skip-outlook').disabled=true;
  let skipCompleted = false, reasons;
  try {
    ({completed: skipCompleted,reasons} = await skipDays(s, skipRequested, {
      watch:advanceWatch(s,s.advanceStops,PROJECTS,readTroubles),
      fast: $("skip-fast").checked,
      cancelled: () => stopped,
      progress: fraction => {
        const now = performance.now();
        if (fraction > 0 && fraction < 1 && now < nextProgressUpdate) return;
        nextProgressUpdate = now + 100;
        $("skip-progress").value = fraction;
        renderSkipMilestones();
        $("skip-status").textContent = `Advancing days… ${Math.floor(fraction * 100)}%`;
      },
    }));
    message('');
  } catch (error) {
    console.error(error);
    message('Time advance interrupted. Your village is paused at the last simulated moment.');
  } finally {
    skippingTime = false;
    $('advance-watch').disabled=false;
    $('skip-outlook').disabled=false;
    skipWasPaused = true;
    accumulator = 0;
    resetPace(pace);
    previousMotion = captureMotion(s);
    previous = performance.now();
    refreshUI();
    persist();
    $("skip-start").disabled = false;
    $("skip-days").disabled = false;
    $("skip-fast").disabled = false;
    $("skip-close").textContent = 'Cancel';
    $("skip-close").onclick = () => skipDialog.close();
    requestSceneRender();
    skipDialog.close();
    renderSkipSummary(skipSummaryDialog, summarizeSkip(skipBefore, s, {
      projects: PROJECTS, materials: MATERIALS, recipes: PROCESSES,
      requestedDays: skipRequested, completed: skipCompleted, alerts: recapAlerts(s),
    }), {openScreen: screen => management.open(screen), visit: visitAlert});
    if(reasons){
      const line=$('skip-summary-stopped');
      line.hidden=false;
      line.textContent=[line.textContent,...reasons].filter(Boolean).join(' · ');
    }
    skipSummaryDialog.returnValue = '';
    skipSummaryDialog.showModal();
  }
};

$("home").onclick = () => focus(campLocation(s));
$("river-view").onclick = () => focus(riverAccess(s.landSeed));
$('ocean-view').hidden=$('coast-view').hidden=!ocean;
function visitCoast() {
  viewMenu.open=false;
  focus(estuary());
  requestSceneRender();
}
$('ocean-view').onclick=()=>{if(!$('coast-info').matches(':popover-open'))visitCoast();};
$('coast-view').onclick=()=>$('ocean-view').click();
$('locate-bed').onclick=()=>{
  $('coast-info').hidePopover();
  const side=p=>Math.sign((p.x-32)*2-riverCenter((p.z-32)*2,s.landSeed));
  const beds=s.projects.filter(p=>p.key==='wild-shellfish');
  const score=p=>Math.hypot(p.x-s.stock.x,p.z-s.stock.z)+(side(p)===side(s.stock)?0:1000)+
    (p.readyAt>s.time || s.operations?.some(o=>o.site===p.id&&!o.done)?500:0);
  const bed=beds.sort((a,b)=>score(a)-score(b))[0];
  if(!bed)return;
  if(placing)cancel();
  setPanel(null);
  selected=bed.id;
  focus(bed);
  requestSceneRender();
  refreshUI();
};
for(const [id,key] of [['site-pump','water-pump'],['site-pier','fishing-pier'],['site-tidal','hydro']]){
  $(id).onclick=()=>{
    $('coast-info').hidePopover();
    setPanel(null);
    startPlacement(key);
    if(key==='hydro')focus({x:32,z:pierRow(31,s.landSeed)-5});
  };
}
$('locate-pier').onclick=()=>{
  const piers=s.projects.filter(p=>p.key==='fishing-pier');
  if(!piers.length)return;
  const p=piers[(piers.findIndex(p=>p.id===selected)+1)%piers.length];
  $('coast-info').hidePopover();
  if(placing)cancel();
  setPanel(null);
  selected=p.id;
  focus({x:p.x+1,z:p.z+2});
  requestSceneRender();
  refreshUI();
};
$("rotate-left").onclick = () => navigation.rotate(-Math.PI / 2);
$("rotate-right").onclick = () => navigation.rotate(Math.PI / 2);
$("zoom-in").onclick = () => navigation.zoom(1.2);
$("zoom-out").onclick = () => navigation.zoom(1 / 1.2);
$("grid").onclick = () => {
  grid.visible = !grid.visible;
  $("grid").setAttribute("aria-pressed", String(grid.visible));
};
function askReset() {
  $("reset-dialog").showModal();
  $("keep").focus(); // Enter must not be the destructive choice.
}
let savesWasPaused=false;
installSaveDialog($("saved-villages"), {
  slots: villageSaves,
  onSaved: slot => { activeSaveSlot = slot.id; $("autosave-warning").hidden = true; },
  current: () => ({mode:s.mode||'story',data:saveWithView(savesWasPaused)}),
  beforeNavigate: () => { leavingForSave = true; },
  beforeOpen: () => {
    const saved = persist();
    if (placing) cancel();
    savesWasPaused = holdPause();
    return saved;
  },
  afterClose: () => releasePause(savesWasPaused),
});
$("main-menu").onclick = () => {
  if (persist() === false) { $("saved-villages").click(); return; }
  location.href = "./menu.html";
};
$("auto-buy").onclick=()=>{
  management.open("resources");
  $("village-purchases")?.querySelector("button,select,input")?.focus();
};
$("sandbox-instant").onclick = () => {
  s.instantBuild = s.instantBuild === false;
  refreshUI();
  persist();
};
$("restart").onclick = askReset;
$("keep").onclick = () => $("reset-dialog").close();
$("confirm-reset").onclick = () => {
  if (arrivalPreview) return location.reload();
  const mode = s.mode || "story";
  const {coast='ocean',oceanReach=OCEAN_REACH.default}=s.worldSettings||{};
  const seed = freshLandSeed();
  const fresh = mode === "sandbox" ? createSandbox(seed) : createWeekend(seed);
  layFarmTrack(applySettings(fresh,{...DEFAULT_SETTINGS,coast,oceanReach}));
  try {
    if (!villageSaves.restart(mode, saveWithView(), saveWithView(viewPauseState(), fresh), activeSaveSlot)) {
      $("reset-dialog").close();
      $("saved-villages").click();
      return;
    }
  } catch {
    $("reset-dialog").close();
    message("Could not save the new village. Your current village is still open.");
    return;
  }
  // The old game stays in memory until reload. Do not save it on pagehide.
  leavingForSave = true;
  location.reload();
};
const actionText = {
  idle: "Taking in the land",
  unpack: "Carrying the camp over from the cars",
  collect: "Collecting materials",
  carry: "Carrying supplies",
  walk: "Walking to the project",
  build: "Building",
  produce: "Preparing supplies",
  install: "Installing utilities",
  "fetch-water": "Fetching water",
  blocked: "Check route, supplies or utilities",
  rest: "Resting in the tent",
  relax: "Enjoying the clearing",
  look: "Taking in the surroundings",
  stretch: "Stretching their legs",
  chat: "Having a chat",
  stroll: "Taking a little walk",
  breathe: "Taking a quiet moment",
  town: "Supply run in town",
  meal: "Sharing our first evening",
  wash: "Washing up",
  toilet: "Using the toilet",
};
const resourceTrends = createResourceTrends();
let lastResourceTrends = null;
let uiSignature = "", expandedResident = null, residentTab = "Overview";
// Redraw the HUD now, even if nothing in its signature changed.
function refreshUI() { uiSignature = ""; renderUI(); }
let management;
function refillSelect(id, options) {
  const el = $(id),
    value = el.value,
    html = options
      .map(([key, label]) => `<option value="${key}">${label}</option>`)
      .join("");
  if (el.dataset.options !== html) {
    el.innerHTML = html;
    el.dataset.options = html;
    if (options.some(([key]) => String(key) === value)) el.value = value;
  }
}
function renderUtilityNetwork(sys) {
  const nodes = Object.values(sys.nodes);
  const projects = new Map(s.projects.map(p=>[p.id,p]));
  const labels = nodes.map((n) => [
    n.id,
    n.id === -1
      ? "River intake"
      : n.id === 0
        ? "Camp stores"
        : projectLabel(projects.get(n.id), PROJECTS,s),
  ]);
  const kind = $("utility-kind").value;
  const liquidIndex = liquidSlot(kind);
  const compatible = labels.filter(
    ([id]) => liquidIndex < 0 || sys.nodes[id].capacity[liquidIndex] > 0,
  );
  refillSelect("utility-from", compatible);
  refillSelect(
    "utility-to",
    compatible.filter(([id]) => id !== -1),
  );
  const names = new Map(labels);
  $("utility-links").replaceChildren();
  for (const l of sys.links.filter(
    (l) => (management?.view === "power") === (l.kind === "power"),
  )) {
    const b = document.createElement("button");
    b.textContent = `${{ power: "Power", fresh: "Clean water", greywater: "Greywater", sewage: "Sewage" }[l.kind]} · ${names.get(l.from)} → ${names.get(l.to)}: ${l.work < l.required ? Math.floor((l.work / l.required) * 100) + "% installed" : l.enabled ? "on" : "off"}`;
    b.dataset.linkId = l.id;
    b.setAttribute("aria-pressed", String(l.enabled));
    b.title = l.enabled
      ? "Switch this connection off"
      : "Switch this connection on";
    b.onclick = () => {
      const pending=changeConnection(s,l.id,l.enabled?'off':'on');
      if(pending)message(pending);
      if (lenses.active === 'power') lenses.update(performance.now(), true);
      persist();
      renderUI();
    };
    $("utility-links").append(b);
    if (l.automatic) continue;
    const remove = document.createElement("button");
    remove.dataset.linkId = l.id;
    remove.textContent = "Remove connection";
    remove.onclick = () => {
      const pending=changeConnection(s,l.id,'remove');
      if(pending)message(pending);
      persist();
      renderUI();
    };
    $("utility-links").append(remove);
  }
  if (!$("utility-links").children.length)
    $("utility-links").textContent =
      "Compatible buildings connect automatically when construction finishes.";
}
function batchOptions(state,p){
  return Object.entries(PROCESSES)
    .filter(([id,d])=>d.kind===PROJECTS[p.key].kind && !d.muck && !d.bedAction &&
      (d.kind!=='wild-tree' || isReplant(id)===!!p.felled) &&
      (id!=='desalination'||seaIntake(p.x,p.z,state.landSeed)) &&
      !(p.cultivation&&['baby_greens','vegetables','greenhouse'].includes(id)))
    .map(([id,d])=>[id,d.name]);
}
function renderUtilityUI() {
  const sys = syncInfrastructure(s, PROJECTS);
  if (management?.isOpen && ["power","water"].includes(management.view)) renderUtilityNetwork(sys);
  const p = s.projects.find((p) => p.id === selected),
    node = p && sys.nodes[p.id];
  refillSelect("production",p ? batchOptions(s,p) : []);
  if(!p)delete $("production").dataset.site;
  else if($("production").dataset.site!==String(p.id)){
    $("production").dataset.site=p.id;
    if(p.replenish)$("production").value=p.replenish.recipe;
  }
  const op = p && (s.operations || []).find((o) => o.site === p.id && !o.done && !o.water);
  const fishingNow=p?.key==='fishing-pier' && !!op;
  const crew=fishingNow && s.people.find(r=>r.canoe?.site===p.id);
  $('follow-canoe').hidden=!crew;
  $('follow-canoe').textContent=crew && followingCanoe===crew.id?'Stop following':'Follow canoe';
  const fixedJob=fishingNow||!!op&&['seed-house','solar-dryer'].includes(p.key);
  $('production').disabled=fixedJob;
  if(fixedJob)$('production').value=op.recipe;
  const activity = p && productionActivity(s, p, PROCESSES);
  $("production-progress").hidden = !activity;
  $("production-progress").value = activity?.progress || 0;
  $("production-activity").textContent = activity?.detail || "";
  $("production-activity").hidden = !activity;
  $("production-controls").hidden = !$("production").value;
  const upgrade = p && $("production").value === "solar_upgrade" ? upgradeAction(p, s.operations || []) : null;
  $("queue-production").textContent = p?.felled ? 'Plant a tree' : p && PROJECTS[p.key].kind==='wild-tree' ? 'Cut this tree' : p && PROJECTS[p.key].natural ? 'Gather resources' : 'Start batch';
  if(p?.key==='fishing-pier')$('queue-production').textContent=fishingAction($('production').value,s.time);
  if(p?.key==='wild-shellfish')$('queue-production').textContent=tideAt(s.time).low?'Gather shellfish':'Queue for low tide';
  if($('production').value==='desalination')$('queue-production').textContent=p.desalination?'Filter installed':'Fit seawater filter';
  if (activity) $("queue-production").textContent = activity.label;
  if (upgrade) $("queue-production").textContent = upgrade.label;
  const action = productionAction(s, selected, $("production").value), batchBlocker = action.reason;
  if (action.label) $("queue-production").textContent = action.label;
  $("queue-production").disabled = action.disabled || !node || (!action.switchOn && (!!activity || !!upgrade?.disabled));
  disabledReason($("queue-production"), action.reason);
  $("toggle-building").hidden = !canSwitchBuilding(sys,node) || (action.switchOn && !$("production-controls").hidden);
  disabledReason($("toggle-building"), "This structure has no switchable service.");
  $("toggle-building").disabled = !canSwitchBuilding(sys,node);
  $("toggle-building").textContent = node?.enabled ? "Switch power off" : "Switch power on";
  const showPower=node && hasPowerService(sys,node) && !(node.kind==='water-pump' && !node.demand);
  const lightingStatus=showPower && node.enabled && node.power && atmosphere.lamps && node.lightKW!=null
    ? !node.lightKW ? ' · Lights off' : exteriorOnly(node) ? ' · Outdoor lights only' : ' · Lights on'
    : '';
  // A site on its own with nothing to draw or give power has no service to report yet.
  const unlinked = showPower && !node.demand && !node.generation && !node.charge && lineOffer(s, p.id, 'power')?.alone;
  $("building-service").textContent = node ? facts(
    showPower && (node.enabled === false ? "Switched off" : unlinked ? "Not connected to power" : node.power >= .995 ? "Powered" : `Getting ${(node.power * 100).toFixed(0)}% of the power it needs`) + lightingStatus,
    node.battery && `Battery ${outOf(node.charge, node.battery, "kWh")}`,
    ...LIQUIDS.map(k => [k, liquidSlot(k)]).map(([k, i]) => node.capacity[i] &&
      `${{ fresh: "Clean water", greywater: "Greywater", sewage: "Sewage" }[k]} ${outOf(node.water[i], node.capacity[i], "L")}`),
    op ? op.status || "Resident job queued" : p.productionStatus || (p.readyAt > s.time ? `Growing: about ${Math.ceil((p.readyAt - s.time) * .45)} game minutes left` : ""),
  ) : "";
  if(p && PROJECTS[p.key].kind==='wild-tree' && !op && !p.felled){
    const z=(p.z-32)*2;
    const metres=Math.abs((p.x-32)*2-riverCenter(z,s.landSeed))-riverWidth(z,s.landSeed);
    $("building-service").textContent=BIOMES[settingsFor(s.landSeed).biome].name+' · '+Math.max(0,Math.round(metres))+' m from the riverbank. Felling removes the canopy. You can replant the stump with a native seedling.';
  }else if(p?.felled){$("building-service").textContent=op?.status||'';
  }else if(p){const status=buildingOperatingStatus(s,p),rest=$("building-service").textContent;$("building-service").textContent=facts(`${status.state}: ${status.reason}`,rest);}
  const recipe=PROCESSES[$("production").value];
  if(p?.key==='fishing-pier')$('building-service').textContent=fishSummary(s)+(batchBlocker&&!activity?' · '+batchBlocker:'');
  if(p?.key==='wild-shellfish')$('building-service').textContent=p.readyAt>s.time ?
    gatheringStatus(s,p) : op ? '' : tideText(s.time);
  else if(p&&recipe?.gathering)$("building-service").textContent+=` · ${gatheringStatus(s,p)}`;
  if(p && recipe?.deposit) $("building-service").textContent+=` · Deposit: ${Math.max(0,depositCapacity(s.landSeed,p,recipe)-(p.extracted||0))} remaining`;
  $("building-service").hidden = !$("building-service").textContent.trim();
}
$("connect-utility").onclick = () => {
  message(
    connectUtility(
      s,
      $("utility-kind").value,
      $("utility-from").value,
      $("utility-to").value,
    ) || "Connection planned. Residents will install it.",
  );
  persist();
  renderUI();
};
$("haul-water").onclick = () => {
  message(
    queueWater(
      s,
      $("utility-from").value,
      $("utility-to").value,
      $("utility-kind").value,
    ) || "Water carrying job queued.",
  );
  persist();
  renderUI();
};
$('follow-canoe').onclick=()=>{
  const crew=s.people.find(r=>r.canoe?.site===selected);
  if(crew && followingCanoe!==crew.id)watchCanoe(crew);
  else stopFollowingCanoe();
};
$("production").onchange = () => refreshUI();
$("queue-production").onclick = () => {
  message(runProductionAction(s,selected,$("production").value));
  persist();
  renderUI();
};
$("toggle-building").onclick = () => {
  if (!switchBuilding(s.infrastructure,selected)) return;
  message(s.infrastructure.nodes[selected].enabled ? "Power switched on." : "Power switched off. This building stops working until you switch it on again.");
  if (lenses.active === 'power') lenses.update(performance.now(), true);
  persist();
  renderUI();
};
$("sell").onclick = () => {
  message(
    sellMaterial(s, $("purchase").value)
      ? "Sale queued. A resident will take the reserved goods to town; payment is received there."
      : tradeQuote(s,$("purchase").value,MATERIALS,materialCount).error || "Sale unavailable.",
  );
  persist();
  renderUI();
};
const categories = BUILD_CATEGORIES;
refillSelect(
  "build-category",
  categories.map((c) => [c, c]),
);
if (s.mode === "sandbox") $("build-category").value = "Homes & shelter";
for (const category of categories) {
  const button=document.createElement("button");
  button.textContent=category;
  button.onclick=()=>{ $("build-category").value=category; $("build-search").value=""; filterBuildings(); };
  button.dataset.category=category;
  $("build-categories").append(button);
}
function filterBuildings() {
  const query=$("build-search").value.trim();
  const category=$("build-category").value;
  const count = searchBuildings({
    query, category, ocean, PROJECTS, PROCESSES, MATERIALS,
    illustrate, buildingCategory, inBuildCategory, productionSearchText
  });
  for(const button of $("build-categories").children) {
    button.setAttribute("aria-pressed",String(!query && button.dataset.category===category));
  }
  $("build-count").textContent=`${query ? "Search results" : category} · ${count} building${count===1?"":"s"}`;
  $("build-empty").hidden=count>0 || !$("coast-required").hidden;
  $("build-list").scrollTop=0;
}
$("build-category").onchange = filterBuildings;
$("build-search").oninput = filterBuildings;
let openPanel = null, flattenLevel = null, residentsWasPaused = false, trayWasPaused = false;
const terrainHistory = [];
const terrainBrush = new THREE.Line(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:0xffe1a0,depthTest:false}));
terrainBrush.visible = false; terrainBrush.renderOrder = 10; scene.add(terrainBrush);
function resetFlatten() {
  flattenLevel = null;
  $("terrain-level").textContent = "Flatten uses the height of your first click.";
  updateFlattenPick();
}
function updateFlattenPick() {
  const button = $("terrain-pick");
  button.hidden = $("terrain-tool").value !== "flatten";
  button.disabled = flattenLevel === null;
  button.textContent = flattenLevel === null ? "Next click sets the height" : "Pick a new flatten height";
}
$("terrain-tool").onchange = $("terrain-pick").onclick = resetFlatten;
updateFlattenPick();
$("terrain-undo").onclick = () => {
  const {result, refund} = undoShaping(s, terrainHistory);
  if (result === 'empty') return;
  // A pending path-cancellation notice must not replace this newer result.
  latestMessage = s.log[0];
  if (result === 'blocked') {
    message("Undo paused. The remaining ground is protected. Retry when clear, before reloading.");
    return;
  }
  syncTerrain(); syncBuildings(); persist();
  disabledReason($("terrain-undo"), "There are no terrain edits to undo in this session.");
  $("terrain-undo").disabled = !terrainHistory.length;
  message(result === 'partial'
    ? "Open ground restored. Protected ground is pending. Retry when clear, before reloading."
    : refund ? `Terrain edit undone. ${brl(refund)} returned.` : "Terrain edit undone.");
  refreshUI();
};
// Where focus lands when a panel opens, and where it returns when it closes.
let panelOpener = null;
function focusPanel(panel) {
  const target = panel === 'build' ? document.querySelector('#build-categories [aria-pressed="true"]') || $("build-search")
    : panel === 'projects-panel' ? document.querySelector('#tasks button:not(:disabled)') || document.querySelector('#projects-panel .panel-close')
    : panel === 'people' ? document.querySelector('#roster .resident-picker[aria-pressed="true"]')
    : $("world"); // Terrain tools act on the map, so the map keeps the keys.
  target?.focus({preventScroll: panel !== "build"});
}
function setPanel(panel) {
  if(panel && farmingUI.placingField()) $("close-farm").click();
  const previousPanel = openPanel;
  if (panel && !previousPanel) panelOpener = document.activeElement;
  if(openPanel && openPanel!=='people')releasePause(trayWasPaused);
  if (placing) cancel();
  if (panel) { $("systems-menu").open = $("almanac-menu").open = false; viewMenu.open = false; if (lenses.menuOpen) lenses.closeMenu(); }
  if(panel && panel!=='people')trayWasPaused=holdPause();
  if(panel==='people') {
    expandedResident??=s.people[0].id;
    if(!$("people").open){
      $("community-view").querySelector('input').value='';
      $("community-view").querySelector('select').value='all';
      $("people-message").textContent='';
      residentsWasPaused=holdPause();$("people").showModal();}
  } else if($("people").open) $("people").close();
  openPanel = panel;
  terrainBrush.visible = false;
  $("terrain-panel").hidden = panel !== "terrain-panel";
  if (panel) { selected = null; inspectionOrigin=null; }
  document.body.dataset.tray = panel === "build" ? "open" : "closed";
  refreshUI();
  if (panel && panel !== previousPanel) focusPanel(panel);
  else if (!panel && previousPanel && previousPanel !== 'people') {
    // The dialog restores focus itself; trays hand it back to their opener.
    const active = document.activeElement;
    if (!active || active === document.body || !active.checkVisibility())
      (panelOpener?.isConnected && panelOpener.checkVisibility() ? panelOpener : $("world")).focus({preventScroll: true});
  }
}
document.querySelectorAll("[data-panel-toggle]").forEach((button) => {
  button.onclick = () =>
    setPanel(
      openPanel === button.dataset.panelToggle
        ? null
        : button.dataset.panelToggle,
    );
});
document
  .querySelectorAll("[data-close-panel]")
  .forEach((button) => (button.onclick = () => setPanel(null)));
$("people").addEventListener('close',()=>{
  releasePause(residentsWasPaused);
  if(openPanel==='people' && !$('people').open)openPanel=null;
  refreshUI();
});
$("toggle-build-list").onclick = () => setPanel(null);
filterBuildings();
let arrivalMessageShown = false, openedStump = null;
function renderUI() {
  // Felled trees stay in the land history, but their work controls and
  // outline must disappear before rendering the next selection.
  // A stump clicked on afterwards opens again, to replant it.
  if (selected !== null && selected !== openedStump && s.projects.find(p => p.id === selected)?.felled) {
    selected = null;
    inspectionOrigin = null;
  }
  farmingUI?.refresh();
  const needs = basicNeeds(s);
  const signature = JSON.stringify([
    needs,
    openPanel,
    farmingUI?.placingField(),
    s.stage,
    s.opening,
    s.autoBuy, s.industry, s.unpack?.delivered.length,
    s.instantBuild,
    s.arrivalElapsed < ARRIVAL_DURATION,
    s.camp,
    Math.floor(s.money * 100),
    s.wood,
    s.materials,
    s.infrastructure && [
      Object.values(s.infrastructure.nodes).map((n) => [
        n.id,
        n.enabled,
        Math.round(n.charge * 10),
        n.water.map((v) => Math.floor(v)),
        Math.round(n.power * 10),
      ]),
      s.infrastructure.links.map((l) => [l.id, Math.floor(l.work), l.enabled]),
      s.infrastructure.lines?.map((l) => [l.id, Math.floor(l.work)]),
    ],
    s.operations?.map((o) => [o.id, o.done, Math.floor(o.work), o.status]),
    $("purchase").value,
    Math.floor(s.time * 0.45),
    ...activeTrips(s).map(t=>[t.vehicle,t.person,Math.ceil(t.left),t.phase,t.toCar,t.barrow,t.remaining,t.spaceNeeded]),
    s.rain,
    s.rainSeen,
    s.rainResolved,
    s.ties?.hour, s.ties?.asked.length,
    s.storms,
    s.nature?.seeds.length,
    selected,
    placing,
    s.log,
    s.events,
    s.people.map((r) => [r.home, r.action, r.unpack?.load, r.unpack?.phase, r.canoe?.stage, r.job, r.cargo, r.stockRun, r.haulLoads, r.tentPhase, r.needTask?.label, r.needBlocked, Math.floor(r.work/10), JSON.stringify(r.friendships), JSON.stringify(r.mind), downtimeLabel(r), r.needTask?.elapsed>0, ...needMeters(r).map(([,value])=>Math.round(value))]),
    s.projects.map((p) => [
      p.id, p.delivered, p.staged, p.pendingMaterials, p.localSupply, p.stores, p.storagePaused,
      p.removal && [p.removal.status,!!p.removal.work,Math.floor(100*p.removal.work/p.removal.required)],
      Math.floor((p.work / PROJECTS[p.key].work) * 100),
    ]),
  ]);
  if (signature === uiSignature) return;
  uiSignature = signature;
  // The HUD, top to bottom. A new HUD area gets its own render function, called here.
  renderArrivalMessages();
  renderVillageControls();
  renderCampProgress();
  renderVillageGoals();
  renderSupplyCounters(needs);
  alerts.render(needs, uiActive() && !arrivalPreview && s.stage === "playing");
  renderClockAndWeather();
  renderProjectLists();
  if (openPanel === 'people') renderResidents();
  renderTownAndTrade();
  renderLog();
  if (openPanel === "build") renderBuildCatalog();
  if (placing && ghost.visible && !moving && !PROJECTS[placing].fixedSite) refreshQuote();
  renderScreens();
  renderSelection();
}

function uiActive() { return s.stage !== "arrival" && !s.arrivalAnimating; }

// Arrival prompts while the friends arrive and choose a camp.
function renderArrivalMessages() {
  const active = uiActive();
  if (active && arrivalMessageShown) message("");
  arrivalMessageShown = !active;
  if(s.arrivalAnimating) message("Our friends are arriving…");
  else if(s.stage === "arrival") message(s.gear?"Pitch camp: click dry ground to place each item, or let Auto-layout do it. R turns the preview.":"Move over the land to try a camp site. R turns it; click to pitch the tents.");
}

// Auto-buy and sandbox toggles, dock buttons and which side panel is open.
let campDismissed = false;
$("hide-camp").onclick=()=>{campDismissed=true;$("camp-progress").hidden=true;};
// The goals name the first builds and why they matter. Without them, open the catalog.
$("camp-essentials").onclick=()=>{
  if(s.mode!=='sandbox'&&!s.goals?.hidden){
    campDismissed=true;
    refreshUI();
    $("village-goals").querySelector('.goal-list li:not(.reached) button')?.focus({preventScroll:true});
    return;
  }
  $("build-category").value="Camp essentials";
  $("build-search").value="";
  filterBuildings();
  setPanel("build");
};
function renderCampProgress() {
  const panel = $("camp-progress");
  panel.hidden = !s.unpack || campDismissed || !!(selected || openPanel || placing) || !uiActive();
  if (panel.hidden) return;
  const crew = s.people.filter(r=>r.unpack&&["unpack","idle"].includes(r.action)&&!r.needTask).length;
  const latrine=s.gear?.find(g=>g.id==='latrine'&&!g.packed&&!g.dismantle);
  const unplaced=s.gear?.filter(g=>!g.site&&!g.packed).length;
  $("camp-guidance").textContent=latrine&&!latrine.site
    ? "A screened latrine is included. Place it in Camp gear or use Auto-layout."
    : latrine&&!s.unpack.delivered.includes(s.gear.indexOf(latrine))
      ? "Unpacking takes about half an hour, latrine included. You can already plan what to build first."
      : unplaced ? "Choose Camp gear to place the remaining items." : "Residents start building once the camp is unpacked.";
  $("camp-loads").textContent=`${outOf(s.unpack.delivered.length, campLoads(s).length)} loads delivered · ${crew ? crew+" unpacking" : unplaced?unplaced+" still to place":"More to unload"}`;
}
// What to aim for next. The camp card has this corner until everything is unpacked.
function runGoal(action) {
  if (action.unhide) { delete s.goals.hidden; persist(); refreshUI(); return; }
  if (action.hide) { s.goals.hidden=true; message('Goals hidden. Find them again in Almanac → Overview.'); persist(); refreshUI(); $("world").focus({preventScroll:true}); }
  else if (action.prioritize) changeQueue('first',{id:action.prioritize});
  else if (action.release) changeQueue('release',{id:action.release});
  else if (action.build) { setPanel(null); startPlacement(action.build); }
  else if (action.category) { $("build-category").value=action.category; $("build-search").value=""; filterBuildings(); setPanel("build"); }
  else if (action.roster) {
    management.open('finances',{section:'cash'});
    document.querySelector('.shift-roster')?.scrollIntoView({block:'start'});
    document.querySelector('.shift-roster button:enabled')?.focus({preventScroll:true});
  }
  else management.open(action.screen,action.options);
}
function renderVillageGoals() {
  const free=uiActive()&&!arrivalPreview&&s.stage==='playing'&&s.mode!=='sandbox'&&$("camp-progress").hidden;
  renderGoals($("village-goals"),s,free&&!selected&&!openPanel&&!placing&&!farmingUI?.placingField()&&(!s.unpack||campDismissed),runGoal);
}
function renderVillageControls() {
  const active = uiActive();
  $("auto-buy").hidden=s.mode==='sandbox';
  $("auto-buy").textContent=`Village auto-buy: ${s.autoBuy===false?'off':'on'} ↗`;
  $("sandbox-instant").hidden = s.mode !== "sandbox";
  $("sandbox-instant").textContent =
    `Instant build: ${s.instantBuild === false ? "off" : "on"}`;
  $("sandbox-instant").title = "Roads always require resident construction.";
  $("sandbox-instant").setAttribute(
    "aria-pressed",
    String(s.instantBuild !== false),
  );
  $("village-actions").hidden = !active;
  document.querySelectorAll("[data-panel-toggle]").forEach((button) => {
    const opened = openPanel === button.dataset.panelToggle && !selected;
    button.setAttribute("aria-expanded", String(opened));
    button.classList.toggle("active", opened);
  });
  $("projects-panel").hidden =
    !active || openPanel !== "projects-panel" || !!selected;

  $("build").hidden =
    !active || s.stage === "evening" || openPanel !== "build" || !!selected;
}

// Savings stays beside the clock. Systems reads the same service status as alerts.
function renderSupplyCounters(needs) {
  const active = uiActive();
  const snapshot=resourceSnapshot(s);
  const trends=resourceTrends(s.time,snapshot);
  lastResourceTrends=trends;
  const supplies=$("supplies"), savings=$("savings");
  const sandbox=s.mode==='sandbox';
  const counters=[
    [savings, sandbox?'∞':brl(s.money)],
    [supplies.querySelector('[data-panel="food"]'), sandbox?'∞':foodReserve(s)],
    [supplies.querySelector('[data-panel="power"]'), amount(snapshot.power)],
    [supplies.querySelector('[data-panel="water"]'), amount(snapshot.water)+' L'],
  ];
  for (const [button,value] of counters) {
    button.querySelector("b").textContent=value;
    disabledReason(button, "Wait for the residents to arrive and choose a campsite to manage village supplies.");
    button.disabled = !active;
  }
  const flow=sandbox?null:lastDay(s);
  const signed=n=>(n<0?'−':n>0?'+':'')+brl(Math.abs(n));
  const trend=savings.querySelector('.resource-trend');
  trend.textContent=sandbox?'Unlimited':flow.everyday?signed(flow.everyday)+' in 24 h':'';
  trend.dataset.direction=flow?.everyday>0?'up':flow?.everyday<0?'down':'flat';
  savings.title='Open finances. '+(sandbox?'Unlimited in sandbox.':`Last 24 hours: ${signed(flow.everyday)||brl(0)} from everyday life, such as wages, food and bills`+
    (flow.building?`, and ${signed(flow.building)} on building.`:'. Nothing spent on building.')+` ${brl(buildingMoney(s))} is free for building.`);
  applyShortcutHints(document);
  renderBasicNeeds(supplies,s,needs);
  if ($("systems-menu").open) renderSystemsSummary();
}

// Clock, calendar, forecast, weather and temperature.
function renderClockAndWeather() {
  const minutes = 9 * 60 + Math.floor(s.time * 0.45);
  $("clock").textContent =
    s.stage === "evening"
      ? "Saturday · Evening"
      : `Day ${Math.floor(minutes / 1440) + 1} · ${String(Math.floor(minutes / 60) % 24).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
  if(ocean){
    const tide=tideAt(s.time);
    $('tide-label').textContent=tide.phase;
    $('ocean-view').title='Visit the coast · '+tideText(s.time);
    $('tide-window').textContent=tideText(s.time);
    $('net-window').textContent=netWindow(s.time);
    $('tide-marker').setAttribute('cy',String(29-22*tide.level));
    $('tide-marker').setAttribute('cx',String(6+248*tide.progress));
    const reach=settingsFor(s.landSeed).oceanReach;
    $('coast-extent').textContent='Ocean reach · '+reach+'% of map depth · '+reachMetres(reach)+' m';
    const fish=fishStock(s);
    $('fish-meter').max=fish.capacity;
    $('fish-meter').value=fish.stock;
    $('fish-stock').textContent=fishSummary(s,fish);
    $('tidal-output').textContent=tidalPower(s.time).toFixed(2)+' kW now · Up to 1.2 kW between tides';
    $('locate-pier').hidden=!s.projects.some(p=>p.key==='fishing-pier');
    for(const id of ['locate-bed','site-pump','site-tidal','site-pier','locate-pier'])$(id).disabled=!uiActive();
  }
  $("weather-forecast").textContent=outlookText(s);
  stormUI.render(s);
  const environment=environmentInfo(s);
  $("calendar-date").textContent=environment.date;
  $("calendar-date").title=`Year ${environment.year} · ${environment.season} · 365-day game calendar`;
  $("weather").textContent=`${environment.icon} ${environment.weather}`;
  $("temperature").textContent=`${environment.temperature}°C`;
  $("temperature").setAttribute('aria-label',`Simulated temperature ${environment.temperature} degrees Celsius`);
}

// Projects panel: planned work and the buildings around the village.
const inspectFromProjects = p => {
  inspectionOrigin={view:"projects-panel", site:p.id,scroll:$("projects-panel").scrollTop};
  selected = p.id;
  renderUI();
  $("selection").scrollTop=0;
  $("selection").focus({preventScroll:true});
};
// Every change to the build queue, from any panel.
function changeQueue(kind,p,by) {
  if (kind==='first') prioritize(s,p.id);
  else if (kind==='move') { if(!moveInQueue(s,p.id,by)) return; }
  else releaseFromQueue(s,p?.id);
  message(s.log[0]);
  persist();
  refreshUI();
}
function renderProjectLists() {
  renderBuildQueue($("tasks"),s,{illustrate,select:inspectFromProjects,act:changeQueue});
  $("completed-tasks").replaceChildren();
  const built = s.projects.filter(p => !p.natural && p.key!=="road" && p.work >= PROJECTS[p.key].work);
  $("completed-panel").hidden = built.length === 0;
  $("completed-title").textContent = `Around the village · ${built.length} built`;
  for (const p of built) {
    const d = PROJECTS[p.key], div = document.createElement("div");
    div.className = "task complete";
    const b = document.createElement("button");
    b.innerHTML = `<img alt=""/><span>${projectLabel(p, PROJECTS,s)}</span><em>✓</em>`;
    illustrate(b.querySelector("img"), d.asset);
    b.dataset.project=p.id;
    b.onclick = () => inspectFromProjects(p);
    div.append(b);
    $("completed-tasks").append(div);
  }
}

// Residents panel: the roster and the selected resident's tabs.
function renderResidents() {
  if(!s.people.some(r=>r.id===expandedResident))expandedResident=s.people[0].id;
  $("roster").replaceChildren();
  $("resident-detail").replaceChildren();
  for (const r of s.people) {
    const div = document.createElement("div");
    div.className = "person";
    const portrait = document.createElement("img");
    portrait.className = "portrait";
    illustrate(portrait, isBaby(s,r)?r.id+'-baby':r.id);
    div.dataset.resident = r.id;
    const name = document.createElement("strong");
    name.textContent = r.name;
    name.title = roleLine(s,r,profileFor(r).role);
    const energy = document.createElement("span");
    const meters=needMeters(r), lowest=[...meters].sort((a,b)=>a[1]-b[1])[0];
    energy.textContent = `${lowest[0]} ${Math.round(lowest[1])}%`;
    const status = document.createElement("span");
    status.textContent = r.canoe ? voyageLabel(r.canoe) : r.needTask
      ? (r.needTask.elapsed>0 ? r.needTask.label : {gather:"Walking to the gathering",hydration:"Walking to drinking water",hunger:"Getting something to eat",bladder:"Heading for a toilet break",bowels:"Heading for a toilet break",hygiene:r.needTask.river?"Walking to the river to wash":"Heading to wash up",social:"Meeting a friend",fun:"Taking a recreation break"}[r.needTask.kind])
      : r.tentPhase === "exit"
        ? "Leaving " +
          (r.restSite
            ? PROJECTS[s.projects.find((p) => p.id === r.restSite).key].name
            : "the tent")
        : r.action === "rest" && !r.tentPhase
          ? "Heading to " +
            (r.restSite
              ? PROJECTS[s.projects.find((p) => p.id === r.restSite).key].name
              : "the tent")
          : r.action === "rest" && r.restSite
            ? "Resting in " +
              PROJECTS[s.projects.find((p) => p.id === r.restSite).key].name
            : r.action === "produce"
              ? PROCESSES[
                  s.operations.find((o) => o.id === r.operation)?.recipe
                ]?.name || "Preparing supplies"
              : downtimeLabel(r) ||
                actionText[r.action] ||
                "Settling in";
    if(r.unpack&&!r.needTask&&!r.tentPhase&&['idle','unpack'].includes(r.action)){
      const gear=campLoads(s)[r.unpack.load];
      status.textContent=(r.unpack.phase==='carry'?'Carrying ':gear.dismantle?'Taking down ':'Fetching ')+gear.name;
    }
    if(s.gear&&r.action==='rest'&&!r.restSite&&!r.tentPhase&&!r.walk.length)status.textContent='Resting outside · no free tent bed';
    if(r.tentPhase==='inside'&&r.restTent!=null)status.textContent='Resting in '+s.gear[r.restTent].name.toLowerCase();
    if(r.job && r.cargo && r.haulLoads) status.textContent = `Carrying ${r.haulLoads} load${r.haulLoads===1?'':'s'} to ${r.haulStage==='storage'?'nearby storage':PROJECTS[s.projects.find(p=>p.id===r.job)?.key]?.name || 'the building site'}`;
    if(r.stockRun&&!r.needTask){
      const job=r.stockRun,site=s.projects.find(p=>p.id===(job.picked?job.to:job.from));
      const place=site?projectLabel(site,PROJECTS):'receiving crates';
      status.textContent=job.picked?'Delivering '+materialText(job.id,job.n)+' to '+place:'Collecting '+materialText(job.id,job.n)+' from '+place;
    }
    const care=residentCareJob(s,r);
    if(care)status.textContent=care.status||'Caring for animals';
    else if(r.action==='service')status.textContent='Servicing village equipment';
    if (r.action==='town') {
      const trip=activeTrips(s).find(t=>t.person===r.id);
      status.textContent=marketJourney(s,trip,MATERIALS)||status.textContent;
    }
    if (r.outsideWork) status.textContent = {
      outbound: 'Leaving for work in town',
      away: 'Working in town',
      inbound: 'Returning from work',
    }[r.outsideWork.phase];
    const basket=marketJourney(s,r.outsideWork,MATERIALS,true);
    if(basket)status.textContent=r.outsideWork.tradeSettled?status.textContent+' · '+basket:basket;
    const jobProject = residentProject(s, r);
    if (jobProject) status.textContent += ` · ${projectLabel(jobProject, PROJECTS,s)}`;
    if(r.needBlocked && !r.needTask) status.textContent += ` · ${r.needBlocked}`;
    if(r.farewell)status.textContent='Saying goodbye';
    const kinStatus=familyStatus(s,r);
    if(kinStatus)status.textContent=kinStatus;
    if(r.welcome)status.textContent=r.id===r.welcome.guest?'Settling in':'Showing a neighbour home';
    status.className = "resident-status";
    const needs=document.createElement('div');
    needs.className='resident-needs';
    for(const [label,value] of meters) {
      const item=document.createElement('label');
      item.className=value<25?'need-low':value<50?'need-warn':'need-good';
      const text=document.createElement('span');text.textContent=`${label} ${Math.round(value)}%`;
      const progress=document.createElement('progress');progress.max=100;progress.value=value;
      progress.setAttribute('aria-label',`${r.name}: ${label}`);
      item.append(text,progress);needs.append(item);
    }
    const profile=profileFor(r), chosen=expandedResident===r.id;
    const pick=document.createElement('button');pick.className='resident-picker';
    pick.setAttribute('aria-pressed',String(chosen));pick.setAttribute('aria-label',`View ${r.name}`);
    pick.append(portrait,name,status,energy);
    const plan=residentPlan(s,r,PROJECTS,PROCESSES,requiredLoads);
    const why=document.createElement('span');why.className='resident-why';why.textContent=plan.why;
    if(!r.farewell&&!r.welcome)pick.append(why);
    pick.onclick=()=>{expandedResident=r.id;refreshUI();$("resident-detail").scrollTop=0;$("roster").querySelector(`[data-resident="${r.id}"] button`)?.focus();};
    div.append(pick);
    if(chosen){
      const detail=document.createElement('section');detail.className='resident-profile';
      const heading=document.createElement('div');heading.className='resident-heading';
      const face=document.createElement('img');illustrate(face,isBaby(s,r)?r.id+'-baby':r.id);face.alt='';
      const identity=document.createElement('div');
      const title=document.createElement('h2');title.textContent=r.name;
      const role=document.createElement('p');role.textContent=roleLine(s,r,profile.role);
      const traits=document.createElement('p');traits.className='resident-traits';traits.textContent=profile.traits.join(' · ');
      identity.append(title,role,traits);heading.append(face,identity);detail.append(heading);
      const locate=document.createElement('button');
      locate.textContent='Find on map';
      locate.setAttribute('aria-label',`Find ${r.name} in village`);
      if (isAway(r)) {
        locate.disabled = true;
        disabledReason(locate, `${r.name} is ${r.away ? r.away.why === 'school' ? 'at school' : 'at the maternity ward' : 'working'} in town.`);
      }
      locate.onclick=()=>{
        setPanel(null);
        focus(r);
        message(`${r.name} · ${status.textContent}`);
      };
      const actions=document.createElement("div");
      actions.className="resident-actions";
      const start=document.createElement("button");
      start.id="start-walk";
      start.textContent="First person";
      start.setAttribute("aria-label","Explore as "+r.name+" in first person");
      const unavailable=walkUnavailable(s,r);
      if(unavailable){start.disabled=true;disabledReason(start,unavailable);}
      start.onclick=()=>explore(r);
      actions.append(start,locate);
      heading.append(actions);
      if (jobProject) {
        const viewJob = document.createElement('button');
        viewJob.textContent = `View project · ${projectLabel(jobProject, PROJECTS,s)}`;
        viewJob.onclick = () => { setPanel(null); selected = jobProject.id; focus(jobProject); refreshUI(); };
        detail.append(viewJob);
      }
      if(isChild(s,r)&&(residentTab==='Skills'||isBaby(s,r)&&residentTab!=='Story'))residentTab='Overview';
      const tabs=document.createElement('nav');tabs.className='resident-tabs';tabs.setAttribute('aria-label','Profile sections');
      for(const label of isBaby(s,r)?['Overview','Story']:isChild(s,r)?['Overview','Work & home','Story','Relationships']:['Overview','Work & home','Story','Skills','Relationships']){
        const tab=document.createElement('button');tab.textContent=label;tab.setAttribute('aria-pressed',String(residentTab===label));
        tab.onclick=()=>{
          const changed=residentTab!==label;
          residentTab=label;
          refreshUI();
          const pane=$("resident-detail");
          if(changed) pane.scrollTop=0;
          pane.querySelector('.resident-tabs [aria-pressed="true"]')?.focus();
        };
        tabs.append(tab);
      }
      detail.append(tabs);
      const paragraph=(text,kind='p',hint)=>{const el=document.createElement(kind);el.textContent=text;if(hint)el.dataset.hint=hint;detail.append(el);};
      if(residentTab==='Overview'){
        const activity=document.createElement('div');activity.className='resident-activity';activity.textContent=status.textContent;detail.append(activity);
        paragraph(`Lowest need · ${lowest[0]} ${Math.round(lowest[1])}%`,'h3','needs');
        paragraph('Full bars mean needs are met.','small');
        detail.append(needs);
        const choices=document.createElement('dl');
        choices.className='resident-plan';
        for(const [label,text] of [['Why',plan.why],['Up next',plan.next],['Suggestion',plan.suggestion]]){
          const term=document.createElement('dt'),value=document.createElement('dd');
          term.textContent=label;
          value.textContent=text;
          choices.append(term,value);
        }
        const follow=document.createElement('button');
        follow.textContent='Open '+({food:'Food',water:'Water',finances:'Finances',resources:'Resources',directory:'Buildings'})[plan.screen];
        follow.onclick=()=>{setPanel(null);management.open(plan.screen);};
        choices.lastElementChild.append(document.createElement('br'),follow);
        detail.append(choices);
        const wellbeing=wellbeingLines(s,r);
        if(wellbeing.length){paragraph('How life here is going','h3','mood');wellbeing.forEach(line=>paragraph(line));}
        paragraph('Family','h3','families');
        familyLines(s,r).forEach(line=>paragraph(line));
        if(isSmall(s,r)||s.people.some(c=>isSmall(s,c)&&(c.minder===r.id||c.parents?.includes(r.id)||RELATIVES[c.id]?.with===r.id)))
          detail.append(mindingChoice(s,()=>{uiSignature='';persist();renderUI();}));
        if(!isChild(s,r)){paragraph('On my mind','h3');paragraph(currentThought(s,r,PROJECTS));}
        else paragraph('Lately','h3');
        for(const e of (s.fieldNotes?.entries||[]).filter(e=>e.people.includes(r.id)).slice(0,3))paragraph(e.text);
        if(!isChild(s,r))renderDream(detail,s,r,PROJECTS);
        paragraph('About '+r.name,'h3');paragraph(profile.bio);
        paragraph(profile.effect);paragraph(`Enjoys ${profile.hobby.toLowerCase()}.`);
        const hobby=hobbyFor(r);
        if(hobby){
          paragraph('For fun','h3');
          const pages=r.mind?.album?.pages||0;
          paragraph(hobby.title[0].toUpperCase()+hobby.title.slice(1)+(pages?' · '+pages+(pages===1?' page':' pages'):''));
        }
        const traditions=r.rituals?.filter(v=>v.count>=2).slice(0,3);
        if(traditions?.length){
          paragraph('Little traditions','h3');
          for(const v of traditions)paragraph(v.label+' with '+s.people.find(p=>p.id===v.friend)?.name+' · '+v.count+' days together');
        }
        paragraph('Recent memories','h3');
        if(!r.mind?.memories.length)paragraph('Memories will appear after conversations, personal time, and meaningful village milestones.');
        else for(const memory of r.mind.memories.slice(0,3))paragraph(memory.text);
      } else if(residentTab==='Work & home'){
        if (isChild(s,r)) paragraph(noTownWork(s,r));
        else if (s.mode !== 'sandbox' && !townWorker(s,r)) {
          paragraph('Work','h3','families');
          paragraph(notForTown(s,r)+(lightWork(s,r)&&!r.expecting?' In the village they cook, craft and sort, and leave the heavy work to others.':''));
          paragraph('Own money','h3','own-money');
          for (const text of ownMoneyLines(s, r, homeCost(s, r))) paragraph(text);
        } else if (s.mode !== 'sandbox') {
          const refreshWork = () => { uiSignature = ''; persist(); renderUI(); };
          const work = dayShiftControls(s, r, refreshWork);
          const schedule = document.createElement('label');
          const repeat = document.createElement('input');
          repeat.type = 'checkbox';
          repeat.checked = !!r.outsideJobEnabled;
          repeat.onchange = () => {
            setShift(s,r,repeat.checked ? (r.outsideFullDay ? FULL_DAY_HOURS : job.hours) : 0);
            refreshWork();
            $('resident-detail').querySelector('.day-shift input')?.focus();
          };
          const job = OUTSIDE_JOBS[r.id];
          schedule.append(repeat, `Repeat a ${job.hours}-hour shift on weekdays (${brl(job.pay)} gross)`);
          work.append(schedule);
          const longer = document.createElement('label');
          const full = document.createElement('input');
          full.type = 'checkbox';
          full.dataset.fullDay = '';
          full.checked = !!r.outsideFullDay;
          full.disabled = !r.outsideJobEnabled;
          full.onchange = () => {
            setShift(s, r, full.checked ? FULL_DAY_HOURS : job.hours);
            refreshWork();
            $('resident-detail').querySelector('[data-full-day]')?.focus();
          };
          longer.append(full, `Make it ${FULL_DAY_HOURS} hours (${brl(job.pay * FULL_DAY_HOURS / job.hours)} gross)`);
          work.append(longer);
          detail.append(work);
          paragraph('Own money','h3','own-money');
          for (const text of ownMoneyLines(s, r, homeCost(s, r))) paragraph(text);
        }
        if(s.gear?.some(g=>g.packed)){
          const stored=document.createElement('button');
          stored.textContent='Reuse stored camp equipment';
          stored.onclick=()=>{setPanel(null);campUI.inspectGear(s.gear.findIndex(g=>g.packed));};
          detail.append(stored);
        }
        paragraph('Home','h3','housing');
        const homePicker=document.createElement('select');
        homePicker.setAttribute('aria-label',`Assign home for ${r.name}`);
        const campOption=document.createElement('option');campOption.value='';campOption.textContent='Unassigned · use available shelter';homePicker.append(campOption);
        for(const home of availableHomes(s)) {
          const option=document.createElement('option'), occupants=homeResidents(s,home.id).filter(needsBed), beds=PROJECTS[home.key].beds||2;
          option.value=String(home.id);option.textContent=`${PROJECTS[home.key].name} · (${home.x}, ${home.z}) · ${outOf(occupants.length, beds)} beds`;
          const accessible=homeReachable(s,home,r);
          if(!accessible)option.textContent+=' · No walking route';
          option.disabled=home.id!==r.home && (needsBed(r) && occupants.length>=beds || !accessible);
          homePicker.append(option);
        }
        homePicker.value=r.home==null?'':String(r.home);homePicker.disabled=s.stage!=='playing';
        homePicker.onchange=()=>{const error=assignHome(s,r.id,homePicker.value===''?null:Number(homePicker.value));message(error||'Home assignment updated. Applies at the next rest.');uiSignature='';persist();renderUI();};
        detail.append(homePicker);
        suggestBed(s,r,detail,homePicker);
        const housemates=homeResidents(s,r.home).filter(other=>other!==r);
        if(r.home!=null)paragraph(housemates.length?`Lives with ${housemates.map(other=>other.name).join(', ')}.`:'Lives here alone.');
        else if(!availableHomes(s).length)paragraph('Complete a house to assign a permanent home.');
      } else if(residentTab==='Story'){
        paragraph('Before the village','h3');paragraph(profile.backstory);
        for(const [label,text] of [
          ['What I want',profile.desire],['What drives me',profile.motivation],
          ['What I fear',profile.fear],['Where I struggle',profile.flaw],
          ['What I need from others',profile.boundary],['Room to grow',profile.growth],
        ]){paragraph(label,'h3');paragraph(text);}

      } else if(residentTab==='Skills'){
        paragraph('Specialties · 25% faster','h3');
        const list=document.createElement('div');list.className='resident-specialties';
        for(const key of profile.strengths){if(!PROJECTS[key])continue;const chip=document.createElement('span');chip.textContent=PROJECTS[key].name;list.append(chip);}
        detail.append(list);
        const bonus=experienceBonus(r)*100;
        paragraph('Learning by doing','h3');paragraph(`+${Math.floor(bonus)}% speed on all work`);
        const progress=document.createElement('progress');progress.max=15;progress.value=bonus;progress.setAttribute('aria-label','Experience bonus');detail.append(progress);
        paragraph('Hands-on work gradually improves efficiency, up to a 15% bonus after a year of full-time work.');
        paragraph('Practical skills','h3','skills');
        paragraph(`The basics of a skill take ${SKILL_HOURS[1]} hours of practice, a trade course ${SKILL_HOURS[2]} and mastery ${SKILL_HOURS[5].toLocaleString('en')}.`);
        paragraph('Trading helps decide who drives to town. Each level in other skills adds 2% work speed. Building alongside a more experienced friend speeds up learning.');
        const skills=document.createElement('div');
        skills.className='resident-practice';
        for(const [field,title] of Object.entries(disciplines)){
          const row=document.createElement('label'),meter=document.createElement('progress');
          row.textContent=`${title} · ${level(r,field)}/5 · ${Math.floor((r.practice?.[field]||0)/HOUR)} h`;
          meter.max=1;meter.value=levelProgress(r,field);meter.setAttribute('aria-label',title+' practice');
          row.append(meter);skills.append(row);
        }
        detail.append(skills);
      } else {
        renderRelationships(detail,s,r,{illustrate,changed:text=>{message(text);uiSignature='';persist();renderUI();}});
      }
      $("resident-detail").append(detail);
    }
    $("roster").append(div);
  }
  renderCommunity(s,$("community-view"),()=>{setPanel(null);management.open('neighbours',{section:'roda'});});
}

// Town trips, purchases, sales and journeys under way.
function renderTownAndTrade() {
  const purchase = MATERIALS[$("purchase").value];
  const riding = returnPickup(s) || openTrip(s,$("purchase").value,MATERIALS), fare = riding ? 0 : pickupFare(s);
  $("town").textContent =
    `${s.deliveryOnly?"Order delivery:":"Fetch"} ${materialText($("purchase").value, purchase.quantity)} · ${brl(purchase.price + fare)} ${riding?"· existing trip, no extra fuel":"incl. transport"}`;
  const townHour=((540+s.time*.45)/60)%24;
  const supplierIssue=(townHour<7||townHour>=18) ? "Town opens at 07:00; pickups stop departing at 18:00. Planned construction and food pickups retry automatically." : supplierError(s,{[$("purchase").value]:purchase.quantity},MATERIALS);
  const missingSpace = Math.ceil(storedMaterials(s) + inboundStock(s) + purchase.quantity - storageCapacity(s));
  const storageIssue = missingSpace > 0 ? `Free ${missingSpace} storage ${missingSpace===1?'space':'spaces'} for this order. Incoming supplies already have space reserved.` : '';
  disabledReason($("town"), supplierIssue || storageIssue || (s.stage !== "playing" ? "Choose a campsite first." : "Wait for an available vehicle or delivery and enough uncommitted savings for supplies and transport."));
  $("town").disabled =
    !!supplierIssue || !!storageIssue || (s.deliveryOnly?!!s.delivery:(!!s.trip&&!!s.secondTrip&&!riding)) || spendableMoney(s) < purchase.price + fare || s.stage !== "playing";
  $("inventory").textContent = Object.keys(MATERIALS)
    .map((id) => materialText(id, materialCount(s, id)))
    .join(" · ");
  const id=$("purchase").value, protectedCount=protectedEquipment(s,id);
  const sale=tradeQuote(s,id,MATERIALS,materialCount,protectedCount);
  const reason=protectedCount>0 && materialCount(s,id)-protectedCount<1
    ? "Return borrowed equipment or repair worn equipment before selling it." : sale.error;
  const sell=$("sell");
  sell.disabled=!!reason;
  sell.title=reason || "Payment arrives after the trade. Combine batches to share transport costs.";
  sell.textContent=reason ? "Sale unavailable · "+reason
    : `Queue sale · ${materialText(id,sale.quantity)} · ${brl(sale.cents/100)} gross · ${brl(sale.cents/100-transportCost({...s,deliveryOnly:false}))} after dedicated fuel`;
  disabledReason(sell,sell.title);
  const journeys=activeTrips(s).map(trip=>{
    const person=s.people.find(r=>r.id===trip.person);
    if(!person)return `Car ${trip.vehicle+1} parked · ${trip.spaceNeeded ? 'Free '+trip.spaceNeeded+' storage '+(trip.spaceNeeded===1?'space':'spaces')+' to unload' : 'Waiting for a carrier'}`;
    const market=marketJourney(s,trip,MATERIALS);
    if(market)return person.name+' · '+market;
    const unloading=trip.toCar?'returning for the next load':trip.barrow?'unloading by wheelbarrow':'unloading supplies';
    return `${person.name} · ${{boarding:"walking to the car",outbound:"driving to town",away:"trading in town",inbound:"driving home",unloading}[trip.phase]}`;
  });
  for(const r of s.people){
    if(!r.outsideWork?.exports||r.outsideWork.tradeSettled)continue;
    const basket=marketJourney(s,r.outsideWork,MATERIALS,true);
    if(basket)journeys.push(r.name+' · '+basket);
  }
  if(s.delivery)journeys.push(s.delivery.gate&&!s.delivery.gate.done?'Delivery left at the gate: residents are carrying it in':s.delivery.left>0?`Supplier delivery: ${Math.ceil(s.delivery.left*.45)} game minutes remaining`:`Supplier truck: ${s.delivery.status||'unloading'}`);
  $("trip").textContent = journeys.length?journeys.join(' · '):s.mode==='sandbox'?'Unlimited storage':`Storage: ${outOf(Math.round(storedMaterials(s)),storageCapacity(s),'spaces')}. ${pendingExports(s).length?`Sale batches waiting: ${pendingExports(s).length}. `:''}Available to spend: ${brl(spendableMoney(s))}. ${s.deliveryOnly?'Delivery':'Car trip'}: ${brl(transportCost(s))}.`;
  $("rain").hidden = !s.rainSeen || s.rainResolved;
  disabledReason($("boards"), `You need 2 timber pieces to protect the supplies; ${s.wood} are available.`);
  $("boards").disabled = s.wood < 2;
}

// The village message log.
function renderLog() {
  $("log").replaceChildren(
    ...eventHistory(s).map((event) => {
      const li = document.createElement("li");
      const time = document.createElement("small");
      time.textContent = `${eventTime(event.time)}${event.count > 1 ? ` · ×${event.count}` : ""}`;
      li.append(time, document.createTextNode(event.text));
      return li;
    }),
  );
}

// Build catalog buttons: prices, blockers and the plan being placed.
function renderBuildCatalog() {
  for (const key of Object.keys(PROJECTS)) {
    const b = $(`build-${key}`);
    if(!b)continue;
    disabledReason(b, "This project is already planned or built. Select the existing project to manage it.");
    b.disabled =
      s.mode !== "sandbox" &&
      !PROJECTS[key].repeatable &&
      s.projects.some((p) => p.key === key);
    if(key==='road'){
      b.querySelector('.build-cost').textContent='Drag to paint · 2 m per cell';
      b.title='Drag a path. Residents lay it in order using '+recipeText(key,s)+' per cell.';
      b.setAttribute('aria-label',PROJECTS.road.name+'. '+b.title);
      continue;
    }
    if (key==='field') {
      b.querySelector('.build-cost').textContent='Draw size · Choose crops';
      b.title='Mark two corners and choose the crops. Residents prepare the ground and tend the field.';
      b.setAttribute('aria-label',PROJECTS.field.name+'. '+b.title);
      continue;
    }
    const missing = missingMaterials(s, key);
    const purchase = blueprintQuote(s, key);
    b.title = `${["coop","goat_pasture"].includes(key) ? "Animals require daily fodder and drinking water; purchase feed before they arrive. " : ""}${PROJECTS[key].description} ${constructionSpecText(PROJECTS[key],s.industry?.key===key?planMaterials(s,key):null)} Materials: ${recipeText(key,s)}. ${missing.length ? quoteText(purchase) : "All materials available."}`;
    // The badge marks only plans that cannot start yet; an affordable purchase is just a price.
    const blocked = s.mode !== "sandbox" && missing.length > 0 && !!purchase.error;
    const footprint = PROJECTS[key].size.join("×");
    const total = purchase.total;
    const shortfall = -purchase.remaining;
    b.querySelector(".build-cost").textContent = s.mode === "sandbox" ? `Free · ${footprint}`
      : !missing.length ? `Materials in stock · ${footprint}`
      : s.autoBuy === false ? `Missing materials · auto-buy off · ${footprint}`
      : !purchase.cost && Object.keys(purchase.make||{}).length ? `Materials made here · ${footprint}`
      : !purchase.cost ? `Needs local materials · ${footprint}`
      : blocked && shortfall > 0 ? `${brl(total)} · ${brl(shortfall)} short · ${footprint}`
      : blocked ? `${brl(total)} · supplies unavailable · ${footprint}`
      : `${brl(total)} total · ${purchase.method} · ${footprint}`;
    b.setAttribute('aria-label',`${b.querySelector('strong').textContent}. ${b.querySelector('.build-cost').textContent}. ${recipeText(key,s)}`);
    buildMaterialTooltip.update(b, missing, blocked ? purchase.error : "");
    b.classList.toggle("active", placing === key);
    b.classList.toggle("needs-materials", blocked);
  }
}

// Utility controls for the selected building and the open management screen.
function renderScreens() {
  renderUtilityUI();
  management?.render();
}

// The selected building panel.
function renderPath(p){
  const path=pathRoutes(s.projects,PROJECTS.road.work).get(pathId(p));
  $("selected-name").textContent="Village path";$("selected-name").dataset.hint='';
  $("selected-state").textContent=p.removal ? "Lifting surface · "+p.removal.status
    : path.head ? path.laid*2+" / "+path.count*2+" m laid · "+constructionProgress(s,path.head,PROJECTS.road,requiredLoads(path.head)).phase
    : path.count*2+" m · Open for walking";
  if ($("road-edit").dataset.tile !== String(p.id)) $("road-scope").value = "tile";
  $("road-edit").dataset.tile = p.id;
  showRoadEdit(roadFinish(p));
  $("path-surface").hidden=!!p.removal;
  $("path-priority").hidden=!!p.removal || !path?.head;
  $("path-priority").textContent=path?.head?.prioritized?"✓ Doing this next · Undo":"Do this next";
  $("path-priority").setAttribute("aria-pressed",String(!!path?.head?.prioritized));
  $("path-cancel").hidden=!!p.removal || !path?.head || path.count-path.laid===1 && path.head.work>0;
  $("path-erase").hidden=!!p.removal;
  $("path-lift").hidden=p.removal ? p.removal.work>0 : p.work<PROJECTS.road.work;
  $("path-lift").textContent=p.removal?"Keep this section":"Lift this section";
  $("path-priority").onclick=()=>changeQueue(path.head.prioritized?"release":"first",path.head);
  $("path-cancel").onclick=()=>{
    const error=cancelPath(s,p);
    if(error)return message(error);
    selected=null;
    message(s.log[0]);syncBuildings();persist();refreshUI();
  };
  $("path-lift").onclick=()=>{
    const error=p.removal?undoRemoval(s,p.id):removeProject(s,p.id,"salvage");
    message(error || (p.removal?"Residents will lift this section.":"Section kept."));
    persist();refreshUI();
  };
}
const inspectBuilding=createInspector();
function renderSelection() {
  trackUI.render(!!selected || !!openPanel);
  const p = s.projects.find((p) => p.id === selected);
  $("selection").hidden = !p || s.stage === "evening";
  if(!p || p.key==='road')inspectBuilding(s,p);
  if (p) {
    $("back-to-list").hidden = inspectionOrigin?.site!==p.id;
    $("back-to-list").textContent = inspectionOrigin?.view==="directory" ? "← Buildings" : inspectionOrigin?.view==="lens" ? "← Locations" : "← Projects";
    $("selection").classList.toggle("path-mode",p.key==="road");
    $("road-edit").hidden=p.key!=="road" || !!placing;
    if(p.key==="road")return renderPath(p);
    $("selected-name").textContent = projectLabel(p, PROJECTS,s);
    $("selected-name").dataset.hint = p.work >= PROJECTS[p.key].work ? BUILDING_HINTS[PROJECTS[p.key].kind] || '' : '';
    const changed=text=>{message(text);persist();refreshUI();};
    renderEveryday($('everyday-place'),s,p,PROJECTS[p.key],changed);
    renderQuintal($('quintal-controls'),s,p,PROJECTS[p.key],$('production').value,changed);
    renderSeedHouse($('seed-house'),s,p,PROJECTS[p.key],changed);
    renderLeisure($('leisure'),s,p,PROJECTS[p.key],changed,(screen,options)=>management.open(screen,options));
    renderHusbandry($('husbandry'),s,p,PROJECTS[p.key].kind,changed);
    renderShelves(p,PROJECTS,MATERIALS,()=>{s.nextShelfCheck=0;persist();refreshUI();});
    $("move").hidden=!!PROJECTS[p.key].natural||!!PROJECTS[p.key].fixedSite;
    $("remove-building").hidden = !!PROJECTS[p.key].natural || !!p.removal || p.work===0;
    $("undo-removal").hidden = !canUndoRemoval(p);
    $("undo-removal").textContent = p.removal?.mode==="move" ? "Undo move" : "Undo removal";
    $("move").disabled=!!p.removal;
    $("copy-building").hidden = PROJECTS[p.key].natural || PROJECTS[p.key].fixedSite ||
      s.mode !== "sandbox" && !PROJECTS[p.key].repeatable;
    illustrate($("selected-art"), PROJECTS[p.key].asset);
    const construction = constructionProgress(s, p, PROJECTS[p.key], requiredLoads(p));
    $("selected-state").textContent = p.removal ? `${p.removal.status} · ${Math.floor(p.removal.work/p.removal.required*100)}%`
      : p.work < PROJECTS[p.key].work ? construction.phase
      : GATHERING[p.key] ? buildingOperatingStatus(s,p).state
      : operationalStatus(p, s.infrastructure?.nodes[p.id], productionActivity(s,p,PROCESSES));
    $("selected-benefit").textContent = buildingBenefit(PROJECTS[p.key], PROCESSES, COMMUNITY);
    if(p.key==='wetland')$('selected-benefit').textContent='Reed beds reclaim greywater for nearby crops. This water is reserved for irrigation.';
    if(PROJECTS[p.key].kind==='apiary')$('selected-benefit').textContent='Nearby blossoms support honey production. Bees help orchards and pumpkins within 12 cells.'+(p.forage==null?'':' Local forage '+Math.round(100*p.forage)+'%.');
    if(PROJECTS[p.key].kind==='kitchen'&&p.condition<70)$('selected-benefit').textContent+=' Worn equipment slows cooking. Service restores full speed.';
    if(isTidalGenerator(s,p))$('selected-benefit').textContent='Tidal current · '+tidalPower(s.time).toFixed(2)+' kW available now. Peaks at 1.2 kW between tides. The built-in battery covers slack water.';
    if(p.key==='fishing-pier')$('selected-benefit').textContent='Residents take this canoe offshore and bring the catch home. Line fishing yields 2 kg anytime. Nets yield 5 kg around high tide.';
    if(p.felled){
      $('selected-benefit').textContent=stumpText(s,p);
      $('selected-state').textContent=seedlingAt(s,p.id)?'Young tree':'Cleared tree';
    }
    if(PROJECTS[p.key].kind==='wild-tree'&&!p.felled){
      $('selected-benefit').textContent=[treeAgeText(s,p),fieldNote(s,p,PROJECTS)].filter(Boolean).join(' ');
      if(!productionActivity(s,p,PROCESSES))$('selected-state').textContent=p.young?'Young tree':'Wild tree';
    }
    if(p.key==='wild-shellfish')$('selected-benefit').textContent=PROJECTS[p.key].description;
    if(p.key==='water-pump')$('selected-benefit').textContent=seaIntake(p.x,p.z,s.landSeed)
      ? p.desalination?'Sea intake · Up to 24 L/h of fresh water at 0.18 kW.':'Sea intake · Needs a filter before use. Supply 1 pump, 2 plumbing packs and 1 electrical pack.'
      : 'Freshwater intake · Up to 600 L/h from the river or a nearby well.';
    if(PROJECTS[p.key].kind==='home'&&!p.removal)$('selected-benefit').textContent=[$('selected-benefit').textContent,comfortText(s,p,PROJECTS[p.key])].filter(Boolean).join(' ');
    $("selected-benefit").hidden = !$("selected-benefit").textContent;
    $("construction-summary").hidden = p.work >= PROJECTS[p.key].work;
    $("construction-detail").textContent = construction.detail;
    $("construction-workers").textContent = construction.workers;
    $("construction-reason").textContent = p.work < PROJECTS[p.key].work && s.mode !== "sandbox" ? constructionReason(s,p) : "";
    renderLocalParts($("local-parts"),s,p,changed);
    if (p.work < PROJECTS[p.key].work)
      constructionMeters(p, PROJECTS[p.key], requiredLoads(p), $("construction-summary").querySelector(".construction-meters"));
    const livestock =
      p.key === "coop"
        ? ` Housing: ${headCount(p,"coop")} hens / ${HERD_SIZE.coop*2} places.`
        : p.key === "goat_pasture" ||
            (p.key === "goat-pasture-empty" && p.stocked)
          ? ` Housing: ${headCount(p,"goat_pasture")} goats / ${HERD_SIZE.goat_pasture*2} places.`
          : p.key === "goat-pasture-empty"
            ? " Housing: 0 goats / 4 places."
            : "";
    const plannedMinutes=p.localDesign?assemblyHours(PROJECTS[p.key],p.billOfMaterials)*60:PROJECTS[p.key].work*.45;
    $("selected-desc").textContent =
      `${projectDescription(PROJECTS[p.key], p)} ${constructionSpecText(PROJECTS[p.key],p.localDesign?p.billOfMaterials:null)}${p.work >= PROJECTS[p.key].work ? livestock : ""} ${p.pendingMaterials ? (s.delivery?.shipments?.some(part => part.project === p.id) ? "Purchased materials arriving by supplier truck." : "Purchased materials awaiting pickup.") : p.localSupply ? "Residents are making the rest of the materials." : "Materials reserved."} ${p.localSupply ? "Full bill" : "Reserved bill"}: ${Object.entries(p.billOfMaterials||PROJECTS[p.key].materials).map(([id,n])=>materialText(id,n)).join(" · ")}. Delivered ${p.delivered}/${requiredLoads(p)} loads. Labor ${Math.round(p.work/(PROJECTS[p.key].work||1)*plannedMinutes)}/${Math.round(plannedMinutes)} person-minutes.`;
    const building = p.work < PROJECTS[p.key].work && !p.removal;
    $("queue-place").textContent = building ? queuePlace(s,p) : "";
    $("priority").hidden = !building;
    $("priority").setAttribute("aria-pressed", String(!!p.prioritized));
    $("priority").textContent = p.prioritized ? "✓ Doing this next · Undo" : "Do this next";
    $("priority").title = p.prioritized ? "You put this first. Press to let residents decide again." : "Put this first in the build queue.";
    $("cancel-project").hidden = !!PROJECTS[p.key].natural || p.work > 0;
    const cancelError = cancelProjectError(s, p.id);
    $("cancel-project").disabled = !!cancelError;
    $("cancel-project").title = cancelError || 'Remove this unstarted plan and return reserved supplies.';
    $("cancel-project-note").textContent = p.work === 0 && !PROJECTS[p.key].natural ? cancelError : '';
    $("cancel-project-note").hidden = !$("cancel-project-note").textContent;
    inspectBuilding(s,p,changed);
  }
}
for (const group of RESOURCE_GROUPS) {
  const options = document.createElement("optgroup");
  options.label = group.name;
  for (const id of group.ids) {
    const item = MATERIALS[id];
    if (!item.quantity) continue;
    const option = document.createElement("option");
    option.value = id;
    option.textContent = `${materialText(id, item.quantity)} · ${brl(item.price)}`;
    options.append(option);
  }
  if (options.children.length) $("purchase").append(options);
}
const villageScreens=createVillageScreens({
  panel:$("village-screen"),illustrate,batchOptions,
  goal:action=>{
    if (action.build||action.category) $("management").close();
    runGoal(action);
    if (action.prioritize||action.release) management.open('overview');
  },
  changed:text=>{persist();refreshUI();message(text);},
  open:(screen,options)=>management.open(screen,options),
  inspect:id=>{
    const dialog=$("management");
    dialog.addEventListener('close',()=>{
      setPanel(null);
      const p=s.projects.find(p=>p.id===id);
      if (!p) return;
      inspectionOrigin={view:"directory",site:id};
      selected=id;
      $("focus-selection").click();
      refreshUI();
      $("selection").scrollTop=0;
      $("selection").focus({preventScroll:true});
    },{once:true});
    dialog.close();
  }
});
management = createManagement({
  persist,
  build: (key) => { setPanel(null); document.querySelector(".view-menu").open = false; startPlacement(key); },
  beforeOpen: () => { releaseAnimal();if(farmingUI.placingField()) $("close-farm").click(); if (placing) cancel(); $("systems-menu").open = $("almanac-menu").open = false; viewMenu.open = false; if (lenses.menuOpen) lenses.closeMenu(); },
  watchWildlife(visit,live){
    if(live&&confirmSighting(s,visit.id))persist();
    setPanel(null);selected=null;
    focus(visit);
    if(live){
      wildlifeSurvey.update(0);
      followingFauna={id:visit.id,slot:s.nature.slot};
      $('wild-watch').textContent=fauna[visit.id].name+' · Stop watching ×';
      $('wild-watch').hidden=false;
      trackAnimal();
    }
    camera.zoom=live?6:2.4;camera.updateProjectionMatrix();controls.update();
    requestSceneRender();
    refreshUI();
  },
  answerFieldQuestion(id,right){
    if(recordAnswer(s,id,right))persist();
  },
  // Up to a dozen stumps at a time, as many as there are seedlings for.
  replanting: {
    plan(){
      const stock=materialCount(s,'tree_starts'),open=replantSites(s,PROJECTS,footprint).length;
      return {stock,sites:Math.min(12,open,s.mode==='sandbox'?12:stock),error:!s.nature?'Wait for the first survey of the land.':!open?'No cleared places need trees now.':!stock&&s.mode!=='sandbox'?'No native seedlings in store. Gather them from grove seedlings or order them in town.':''};
    },
    run(){
      let planted=0,error='';
      for(const p of replantSites(s,PROJECTS,footprint,this.plan().sites)){
        error=queueProduction(s,p.id,REPLANT);
        if(error)break;
        planted++;
      }
      persist();refreshUI();
      return planted?`${planted} ${planted===1?'seedling':'seedlings'} queued. Residents will plant them.`:error;
    },
  },
  trends: () => lastResourceTrends,
  directoryState: villageScreens.directoryState,
  renderVillageScreen: (view,options) => villageScreens.render(view,s,options),
  state: () => s,
  refresh: () => {
    if (lenses.active === 'power') lenses.update(performance.now(), true);
    refreshUI();
    persist();
  },
  inspect: (id) => {
    setPanel(null);
    if (id === -1 || id === 0) {
      selected = null;
      focus(id === 0 ? campLocation(s) : riverAccess(s.landSeed));
      refreshUI();
      return;
    }
    selected = id;
    const p = s.projects.find((p) => p.id === id);
    if (p) focus(p);
    if(p?.cultivation)farmingUI.open();
    refreshUI();
  },
  notify: message,
  isPaused: () => paused,
  setPaused: (value) => {
    paused = value;
    updatePauseButton();
  },
  holdPause,
  releasePause,
});
$("tank-attention").onclick = event => {
  event.stopPropagation();
  const tank = Object.values(s.infrastructure.nodes).find(n => wasteWarnings(n).length);
  management.open("water", tank ? {siteId:tank.id, filter:"attention"} : {});
};
$("savings").onclick = () => management.open("finances");
$("purchase").onchange = () => {
  refreshUI();
};
// A paused lighting study may only draw the HUD once, so all shortcut
// targets must exist before the first render.
const lenses = installLenses({
  state:()=>s,camera,world,focus,
  showLocations:()=>{if(openPanel==="build")setPanel(null);},
  inspect:(id,opener)=>{
    setPanel(null);
    inspectionOrigin=opener?{view:"lens",site:id,opener}:null;
    selected=id;
    refreshUI();
    if(opener)$("selection").focus({preventScroll:true});
  }
});
function visitAlert({screen,options}) {
  if (screen === 'track') return trackUI.open(true);
  if (screen !== 'inspect') return management.open(screen,options);
  const site = s.projects.find(p => p.id === options.siteId);
  if (!site) return;
  if (farmingUI.placingField()) $("close-farm").click();
  setPanel(null);
  inspectionOrigin = null;
  selected = site.id;
  $("focus-selection").click();
  if (site.cultivation) farmingUI.open(options.bedId);
  refreshUI();
  $("selection").scrollTop = 0;
  ($("cultivation-panel").hidden ? $("selection") : $("close-farm")).focus({preventScroll:true});
}
const alerts = installAlerts({
  state: () => s, holdPause, releasePause,
  beforeOpen: () => {
    $("systems-menu").open = $("almanac-menu").open = viewMenu.open = false;
    if (lenses.menuOpen) lenses.closeMenu();
    refreshUI();
  },
  visit: visitAlert,
});
const drawBubbles=installBubbles(actors,PROJECTS,()=>requestSceneRender());
const updateWalkingSky=walkingSky(scene);
let gridBeforeWalk=false;
const walk=firstPerson({
  state:()=>s, ground:residentGround, reducedMotion,
  mapPin:()=>({x:32+controls.target.x/METRES_PER_CELL,z:32+controls.target.z/METRES_PER_CELL}),
  // The first HUD draw precedes the Residents dialog releasing its pause.
  paused:()=>openPanel==="people" ? residentsWasPaused : paused, togglePause:()=>$("pause").click(),
  urgent:()=>alerts.urgent, showAlerts:()=>alerts.toggle(),
  wildlife:()=>wildlifeSurvey,
  identify:id=>management.open("journal",{species:id}),
  profile:id=>{expandedResident=id;residentTab="Overview";setPanel("people");},
  inspect:p=>{
    selected=p.id;
    focus(p);
    refreshUI();
    if(p.cultivation)farmingUI.open();
  },
  onExit(r,reason){
    controls.enabled=true;
    horizon.mesh.visible=false;
    grid.visible=gridBeforeWalk;
    previousMotion=captureMotion(s);
    focusWorld();
    requestSceneRender();
    refreshUI();
    if(reason)message(reason);
  },
});
$("walk-picker").onclick=()=>{
  const available=s.people.find(r=>!walkUnavailable(s,r));
  expandedResident=available?.id ?? s.people[0]?.id;
  setPanel("people");
  $("start-walk")?.focus();
};
function explore(r){
  if(!walk.enter(r))return;
  campUI.cancelMove();
  horizon.show();
  setPanel(null);
  releaseAnimal();
  stopFollowingCanoe();
  lenses.clear();
  setKeyboardAim(false);
  gridBeforeWalk=grid.visible;
  grid.visible=false;
  controls.enabled=false;
  down=null;
  focusWorld();
  requestSceneRender();
}

function residentGround({x,z}){
  const target=world(x,z);
  if(ocean && coastAt(x,z,BEACH,s.landSeed)){
    const pier=s.projects.find(p=>p.key==='fishing-pier' && p.work>=PROJECTS[p.key].work &&
      Math.abs(x-p.x-1)<.5 && z>=p.z-1 && z<=p.z+4.5);
    if(pier)target.y+=.25*THREE.MathUtils.smoothstep(z-pier.z,-.85,0);
  }
  const crossing = crossingAt(s, x, z);
  if (crossing)
    target.y =
      world(
        crossing.x + (footprint(crossing)[0] - 1) / 2,
        crossing.z + (footprint(crossing)[1] - 1) / 2,
      ).y +
      bridgeDeckHeight(crossing, x, z);
  return target;
}
installDock({viewMenu, lenses, open: key=>management.open(key)});
const renderSystemsSummary=installSystemsSummary({
  state:()=>s,
  showStorage:()=>management.open('resources',{storage:true}),
  showResident:(id,tab)=>{
    expandedResident=id;
    residentTab=tab;
    setPanel('people');
    const pane=$('resident-detail');
    pane.scrollTop=0;
    if(tab==='Work & home')pane.querySelector('select[aria-label^="Assign home"]')?.focus();
  },
});
renderUI();
// The land takes the keys from the first press; panels take focus when opened.
if (!menuPreview) $("world").focus({preventScroll: true});
if (s.stage !== "arrival") message(s.log[0] || "Welcome back to your camp.");
const recordPerformance = performanceReadout(renderer);
const wildlifeSurvey=fieldWildlife(scene,s,buildings,plants,PROJECTS);
const wildlife = createWildlife(scene,s,wildlifePreview ? {random:()=>.75} : {nearbyFlower:plants?.nearbyFlower});
if(wildlifePreview) for(let i=0;i<270;i++) wildlife.update(.1);
let animalTime = 0;
let previous = performance.now(),
  accumulator = 0,
  latestMessage = s.log[0];
let previousMotion = captureMotion(s);
// Paused scenes are stable. Keep UI/camera work responsive without resubmitting
// the same terrain, shadows and buildings until an interaction changes the view.
let lastVisualTime = s.time;
installAccessibility({holdPause,releasePause,onChange:requestSceneRender});
// Art preferences belong to this browser, independently of the village save.
const artStyleKey = "solar-friends-art-style";
try {
  const saved = localStorage.getItem(artStyleKey);
  if (Object.hasOwn(ART_STYLES, saved)) atmosphere.artStyle = saved;
} catch { /* Storage can be unavailable in private browsing. */ }
const stylePickers = [$("art-style")];
if (dreamPreview) stylePickers.push($("dream-art-style"));
for (const picker of stylePickers) {
  for (const [value, label] of Object.entries(ART_STYLES)) picker.add(new Option(label, value));
  picker.value = atmosphere.artStyle;
  picker.onchange = () => {
    atmosphere.artStyle = picker.value;
    for (const other of stylePickers) other.value = atmosphere.artStyle;
    try { localStorage.setItem(artStyleKey, atmosphere.artStyle); } catch { /* Session only. */ }
    requestSceneRender();
  };
}

for (const event of ['pointermove','pointerdown','pointerup','wheel','keydown','keyup','resize'])
  // Capture: map tools such as the field planner stop these events at the canvas.
  addEventListener(event, requestSceneRender, {passive:true,capture:true});
renderer.domElement.addEventListener('webglcontextrestored', requestSceneRender);
addEventListener('pageshow', requestSceneRender);
let hiddenSince = document.hidden && !paused && s.stage === 'playing' ? Date.now() : null;
document.addEventListener('visibilitychange', () => {
  if (menuPreview) { previous = performance.now(); return; }
  if (document.hidden) {
    if (!paused && !skippingTime && s.stage === 'playing') hiddenSince ??= Date.now();
  } else {
    if (hiddenSince !== null && !paused && !skippingTime)
      catchUpSeconds += Math.max(0, Date.now() - hiddenSince) / 1000;
    hiddenSince = null;
    previous = performance.now();
    requestSceneRender();
  }
});
if (dreamPreview) {
  syncBuildings();
  const frameBuildings = () => {
    const bounds = new THREE.Box3();
    for (const p of s.projects) {
      const entry = buildings.get(p.id);
      if (entry && isBuildOption(p.key, PROJECTS[p.key]) && (previewCollection !== 'lived' || p.key !== 'bridge')) bounds.expandByObject(entry.root);
    }
    const center = bounds.getCenter(new THREE.Vector3());
    controls.target.copy(center);
    camera.position.copy(center).add(new THREE.Vector3(32, 48, 32));
    const radius = bounds.getBoundingSphere(new THREE.Sphere()).radius;
    camera.zoom = .86 * Math.min(camera.right, camera.top) / radius;
    controls.minZoom = Math.min(.18, camera.zoom);
    camera.updateProjectionMatrix();
    controls.update();
    requestSceneRender();
  };
  $("dream-frame").onclick = frameBuildings;
  frameBuildings();
  const picker = $("dream-light");
  for (const [key, preset] of Object.entries(DREAM_LIGHTS))
    picker.add(new Option(preset.label, key));
  picker.add(new Option("Play day cycle", "cycle"));
  picker.value = livedLook ? "clear" : "opal";
  $("dream-lived").checked = livedLook;
  $("dream-lived").onchange = event => {
    const url = new URL(location.href);
    url.searchParams.set("look", event.target.checked ? "lived" : "plain");
    location.replace(url);
  };
  function applyPreset() {
    fixedLighting = DREAM_LIGHTS[picker.value] ?? null;
    previewCycle = picker.value === "cycle";
    if (fixedLighting) s.time = ((fixedLighting.hour + 24 - 9) * 60) / .45;
    previousMotion = captureMotion(s);
    s.rain = false;
    renderUI();
    requestSceneRender();
  }
  picker.addEventListener("change", applyPreset);
  $("dream-light-panel").hidden = false;
  applyPreset();
}
if (harborPreview && s.operations?.some(o=>o.recipe==='tide_net'||o.recipe==='line_fish')){
  const r=s.people[0],trip=s.operations.at(-1);
  r.operation=trip.id;
  watchCanoe(r);
  const replay=document.createElement('button');
  replay.id='replay-canoe';
  replay.textContent='Replay canoe trip';
  replay.title='Restart this unsaved fishing preview';
  replay.onclick=()=>location.reload();
  $('village-actions').prepend(replay);
}
requestSceneRender();
// A slow orbit around the commons. Keep the menu at most 30 fps and
// discard time spent behind a dialog or in another tab.
let orbitAngle = .38;
let stakedPlans;
function frame(now) {
  if (menuPreview) {
    if (document.hidden || (window.frameElement?.hasAttribute("data-still") && !renderOwed)) {
      previous = now;
      requestAnimationFrame(frame);
      return;
    }
    if (now - previous < 32) {
      requestAnimationFrame(frame);
      return;
    }
    orbitAngle += Math.min(100, now - previous) * .000036;
    controls.target.copy(world(s.stock.x, s.stock.z + 1));
    controls.target.y += 2;
    camera.position.set(43 * Math.sin(orbitAngle), 23, 43 * Math.cos(orbitAngle)).add(controls.target);
  }
  if (skippingTime) { previous = now; requestAnimationFrame(frame); return; }
  // Camera and effects use a clamped step. The simulation is owed the whole interval.
  const wall = Math.max(0, (now - previous) / 1000);
  const dt = Math.min(wall, 0.1);
  previous = now;
  if (previewCycle && !document.hidden) {
    // Run a full visual cycle in 48 real seconds without simulating this fixture.
    s.time += dt * (3200 / 48);
    requestSceneRender();
  }
  if (!previewCycle && !paused && !document.hidden) {
    // Only reads of the village come between the ticks of one frame, which tick() can make use of.
    let frameTicks = 0;
    if (catchUpSeconds > 0) {
      const result = catchUpFrame(catchUpSeconds, accumulator, () => simulationSpeed(s,speed), step => tick(s, step, step, frameTicks++ > 0));
      catchUpSeconds = result.seconds;
      accumulator = result.accumulator;
      previousMotion = captureMotion(s);
    }
    accumulator = simulationFrame(accumulator, wall, () => walk.resident ? walk.pace : simulationSpeed(s, speed), step => {
      previousMotion = captureMotion(s);
      tick(s, step, step, frameTicks++ > 0);
    }, undefined, pace);
  } else resetPace(pace);
  diagnostics.observe(s);
  updateSpeedButton();
  const walkingViewChanged=walk.update(dt);
  const keyboardMoved = !walk.resident && navigation.update(dt);
  const cameraChanged = walk.resident ? walkingViewChanged : controls.update();
  if (cameraChanged && placing) positionQuote();
  if (keyboardMoved) {
    releaseAnimal();stopFollowingCanoe();
    setKeyboardAim(true);
    const point = aimPoint(shiftPlacement);
    if (farmingUI.placingField()) farmingUI.previewCorner(point);
    else previewMapAction(point);
    if (terrainStroke && openPanel === "terrain-panel") {
      const next = hit(point);
      const last = terrainStroke.point;
      const spacing = Math.max(.5, Number($("terrain-radius").value) / 2);
      if (next && (!last || next.distanceTo(last) >= spacing)) activateMap(point);
    }
  }
  if (paused && !s.rain && !cameraChanged && now >= renderUntil && !renderOwed && !livedPreview) {
    // The interface and autosave remain live; unchanged scene transforms do not
    // need rebuilding while the player reads or plans in a paused village.
    if (now - lastUI > 450) { renderUI(); lastUI = now; }
    if (!document.hidden && now - lastSave > 3000) { persist(); lastSave = now; }
    recordPerformance(now, lastVisualTime, false);
    requestAnimationFrame(frame);
    return;
  }
  // Most frames interpolate between two simulation ticks. Pointer and
  // keyboard edits also request a sync, including when the game is paused.
  if(renderOwed || lastBuildingState!==s || lastBuildingTime!==s.time)syncBuildings();
  // The first survey frame caches perch heights from the standing tree models.
  if(s.nature)wildlifeSurvey.update(!paused&&!document.hidden?dt:0);
  else wildlife.update(!paused&&!document.hidden?dt:0);
  const visual = interpolateMotion(previousMotion, s, previewCycle ? 1 : accumulator / 0.1);
  if(followingCanoe!==null && !paused)trackCanoe(visual,dt);
  if(followingFauna)trackAnimal();
  const arrivalTime=visual.arrivalElapsed;
  syncActors();
  drawCamp(Math.max(0,s.time-visual.time));
  if (!placing) entranceMarker.visible = false;
  const selectedModel = buildings.get(selected)?.root;
  selectionOutline.visible = !!selectedModel && !placing && !selectedModel.userData.cultivatedField;
  if (selectionOutline.visible) { selectedModel.updateWorldMatrix(true, true); selectionOutline.setFromObject(buildings.get(selected).deck||selectedModel); }
  animateBuildings(dt,visual);
  (stakedPlans ??= createStakedPlans(scene, key => PROJECTS[key]?.size)).sync(s);
  placeVehicles(dt, visual, arrivalTime);
  const residentSeconds=paused || document.hidden ? 0
    : s.arrivalAnimating ? dt*speed : THREE.MathUtils.clamp(visual.time-lastVisualTime,0,1);
  animateResidents(residentSeconds, visual, arrivalTime);
  if(!scalePreview&&!menuPreview)whistle.environment(now,s,walk.resident?walk.camera.position:controls.target,walk.resident?1:camera.zoom,paused,PROCESSES,METRES_PER_CELL,PROJECTS);
  if(!scalePreview&&!menuPreview){
    const view=walk.resident?walk.camera:camera,side=view.matrixWorld.elements;
    whistle.village({s,actors,paused,defs:PROJECTS,metres:METRES_PER_CELL,focus:walk.resident?view.position:controls.target,
      right:{x:side[0],z:side[2]},zoom:walk.resident?1:camera.zoom},dt);
  }
  if(!scalePreview && !menuPreview)streetLife(s,actors,visual,residentSeconds,whistle,walk.resident?walk.camera.position:controls.target);
  visitors.update(s, visual.time, residentSeconds);
  const ambientMotion = !paused && !document.hidden && !reducedMotion();
  foliageWind.update(ambientMotion ? dt : 0);
  riverTime += ambientMotion ? dt : 0;
  river.update(riverTime);
  if(ocean)ocean.update(riverTime,tideAt(visual.time).level);
  rain.update(s.rain && !reducedMotion(), dt, walk.resident ? 1 : camera.zoom, lightingAt(visual.time).sun.daylight);
  updateSunlight(visual.time, dt);
  if (!menuPreview && now - lastUI > 450) {
    if (s.log[0] !== latestMessage) {
      latestMessage = s.log[0];
      if (!placing) message(latestMessage);
    }
    renderUI();
    lastUI = now;
  }
  if (!document.hidden && now - lastSave > 3000) {
    persist();
    lastSave = now;
  }
  if(artStudy)atmosphere.artStyle=artStudy.style;
  updateSkyAndShadows(now, dt, visual);
  lenses.update(now);
  accessPreview.visible=!!placing&&(ghost.visible||!!wireframe?.visible);
  const rendered = artStudy || !paused || s.rain || cameraChanged || now < renderUntil || renderOwed || livedPreview;
  if (rendered) {
    updateUtilityLighting();
    const view=walk.resident ? walk.camera : camera;
    plants?.frame(view);
    staticBatches.sync();
    if (menuPreview) renderer.render(scene, camera);
    else {
      const flatLens=atmosphere.artStyle==="kaleidoscope" && !mirroredView();
      renderPaintedView(scene, view, flatLens ? {...atmosphere,artStyle:"cordel"} : atmosphere);
      if(!artStudy&&!scalePreview&&!naturePreview)photograph(renderer,scene,actors,visual.time,wildlifeSurvey,buildings);
      if(artStudy&&artStudy.capture(renderer.domElement))return;
      drawBubbles(s,view,!!(placing || scalePreview || dreamPreview || naturePreview || document.body.dataset.lens),!paused && !walk.resident && speed>1,mirroredView()?foldLabel:null);
    }
    if (menuPreview && window.frameElement && !window.frameElement.hasAttribute("data-ready"))
      window.frameElement.setAttribute("data-ready", "");
    keepNewShaders();
    $("world-loading")?.remove();
    renderOwed = false;
  }
  lastVisualTime = visual.time;
  recordPerformance(now, visual.time, rendered);
  requestAnimationFrame(frame);
}

// Residents' animals, fires and power equipment share the pause state.
function animateBuildings(dt,visual) {
  const elapsed = !paused && !document.hidden ? dt : 0;
  animalTime += elapsed * speed;
  for (const [id, entry] of buildings){
    if(entry.asset==='cineclube')projectShort(entry,id,s,visual.time);
    if (entry.animals.length && !showStrays(entry, animalTime + id * 2.73, elapsed * speed, world))
      animateAnimals(entry.animals, animalTime + id * 2.73, entry.pen.animalCare, rationFor(entry.pen,entry.asset), PASTURE_CAPACITY);
    if(entry.asset==='hammock'){
      const fabric=entry.root.getObjectByName('rede');
      if(fabric){fabric.rotation.x=0;fabric.position.set(0,0,0);}
    }
    if (entry.fire) animateFire(entry.fire, animalTime + id * 2.73);
    if (entry.wheel) turnWaterwheel(entry.wheel, s.infrastructure?.nodes[id], elapsed);
    if (entry.marine) entry.marine(s,riverTime,elapsed,visual);
  }
  entrance.position.copy(world(s.stock.x, s.stock.z));
  staticBatches.place(entrance);
}

// Cars at the camp or on the road, and the supplier truck.
function placeVehicles(dt, visual, arrivalTime) {
  if(transport){
    if(s.arrivalAnimating)placeVehicle(transport,shuttlePose(arrivalTime,roadOf(s)),2,1.07,.45);
    else shuttle.visible=false;
  }
  for (const [index, vehicle] of vehicles.entries()) {
      const current=activeTrips(s).find(t=>t.vehicle===index);
      const trip=current&&{...current,left:current.left+(s.time-visual.time)};
      const pose = s.arrivalAnimating ? {...vehiclePose(arrivalTime,index,roadOf(s)),visible:true} : townCarPose(trip, index, roadOf(s));
      placeVehicle(vehicle, pose, 1.4, .8, .41);
    }
  if (truckPreview && !s.delivery && !s.truckLeaving) s.delivery = { material: "stone", quantity: MATERIALS.stone.quantity, left: TRUCK_DRIVE, duration: 800 };
  updateTruck(s.time - visual.time, dt);
}

// Use the displayed path length in metres, after positioning at the door,
// bridge or work surface. The actor may have just reappeared from town.
function moveResident(g,action,yaw,seconds,clock,time,fromX,fromZ,initial) {
  const look=turnResident(g,yaw,seconds,initial);
  g.rig.rollDistance=0;
  if(g.rig.carryTool==='wheelbarrow'){
    const x=g.position.x+1.52*Math.sin(g.rotation.y), z=g.position.z+1.52*Math.cos(g.rotation.y);
    g.rig.axleRise=THREE.MathUtils.clamp(elevationAt(x,z,s.elevationSeed,s.terrainPads)-g.position.y,-.34,.34);
  }
  if(action==='walk'||action==='trayWalk'||action==='washWalk'||action==='carry-walk'||action==='duck-walk') {
    const distance=Math.hypot(g.position.x-fromX,g.position.z-fromZ)/g.scale.y;
    const rise=g.position.y-(g.rig.pathHeight ?? g.position.y);
    const jump=initial || distance>Math.max(.6,seconds*4);
    if(jump)g.rig.grade=0;
    if(g.rig.carryTool==='wheelbarrow' && !jump)g.rig.rollDistance=Math.hypot(distance,rise);
    time=strideTime(g.rig,action,jump?0:distance,rise);
  } else g.rig.grade=0;
  g.rig.pathHeight=g.position.y;
  animateResident(g.rig,action,time,initial ? 1 : seconds,look,clock);
}

// Figures stay in the residents' order, so one who leaves is taken out in place.
function syncActors() {
  for(let i=actors.length-1;i>=0;i--)if(!s.people.some(r=>r.id===actors[i].userData.residentId))scene.remove(actors.splice(i,1)[0]);
  while(actors.length<s.people.length)actors.push(makeActor(s.people[actors.length],actors.length));
}

// A baby rides in a sling on whoever looks after them.
function holdBaby(g,id){
  if(g.userData.baby===id)return;
  g.userData.sling?.removeFromParent();
  g.userData.baby=id;
  g.userData.sling=id?paintVillageModel(babyInArms(id)):null;
  if(id)g.rig.hips.add(g.userData.sling);
}

// Residents: position, pose, carried items and labels, from the interpolated state.
function animateResidents(seconds, visual, arrivalTime) {
  const lag=Math.max(0,s.time-visual.time);
  const carried=new Map(s.people.filter(r=>r.action==='carried').map(r=>[r.minder||r.parents?.[0]||RELATIVES[r.id]?.with,r.id]));
  for (const [i, r] of s.people.entries()) {
    const g=actors[i], fromX=g.position.x, fromZ=g.position.z;
    if(r===walk.resident){g.visible=false;continue;}
    sizeActor(g,r);
    const baby=carried.get(r.id);
    if(baby||g.userData.baby)holdBaby(g,baby);
    if(r.action==='carried'){g.visible=false;continue;}
    const initial=!g.rig.motion || !g.visible;
    const clock=visual.time+i*.7;
    const trip=r.action==='town' && activeTrips(s).find(t=>t.person===r.id);
    g.rig.carryTool=trip?.barrow ? 'wheelbarrow' : r.cargo ? s.equipment?.loans[r.id]?.item : null;
    g.rig.emptyBarrow=!!trip?.toCar;
    if(s.arrivalAnimating) {
      const pose=arrivalPose(arrivalTime,i,roadOf(s));
      g.visible=pose.visible;
      if(!g.visible)continue;
      g.position.set(pose.x,pose.y+elevationAt(pose.x,pose.z,s.elevationSeed,s.terrainPads),pose.z);
      moveResident(g,pose.walking?'walk':'idle',pose.yaw,seconds,arrivalTime+i*.7,arrivalTime+i*.7,fromX,fromZ,initial);
      continue;
    }
    const visit=r.needTask;
    g.rig.plate=!!visit?.plated;
    g.rig.dining=visit?.plated&&!r.walk.length&&visit.elapsed>0?(visit.lunch.seat?'sit':'ground-relax'):null;
    const visitTime=Math.max(0,(visit?.elapsed||0)-lag);
    g.visible = !isAway(r) &&
      (r.action !== "town" ||
        ["boarding", "unloading"].includes(trip?.phase)) &&
      r.tentPhase !== "inside" &&
      !(visit?.private && visitTime>1 && visitTime<visit.duration-1);
    if(!g.visible)continue;
    if(visit?.latrine!=null&&!r.walk.length){
      const facing=campFacing(visit.target);
      const leaving=visitTime>visit.duration/2;
      const inward=THREE.MathUtils.smoothstep(Math.min(visitTime,visit.duration-visitTime),0,1);
      g.position.copy(world(visit.target.x-Math.sin(facing)*inward,visit.target.z-Math.cos(facing)*inward));
      moveResident(g,'walk',facing+(leaving?0:Math.PI),seconds,clock,clock,fromX,fromZ,initial);
      continue;
    }
    if (r.tentPhase) {
      const door=restingDoor(s,i);
      const t=THREE.MathUtils.smoothstep(visual.time-r.tentAt,0,1.5);
      const inward=r.tentPhase==='exit' ? 1-t : t;
      const home=s.projects.find(p=>p.id===r.restSite);
      const isHome=home && PROJECTS[home.key].kind==='home';
      const travel=isHome ? (/veranda|courtyard/.test(home.key)?1.15:.75) : 1.35;
      g.visible=inward<(isHome ? .82 : .64);
      if(!g.visible)continue;
      const facing=home ? (home.rotation||0)*Math.PI/2 : campFacing(door.rotation==null?campLocation(s):door);
      g.position.copy(world(door.x-Math.sin(facing)*inward*travel,door.z-Math.cos(facing)*inward*travel));
      const heading=facing+(r.tentPhase==='exit'?0:Math.PI);
      moveResident(g,isHome?'walk':'duck-walk',heading,seconds,clock,clock,fromX,fromZ,initial);
      continue;
    }
    if(r.canoe) {
      const attach=buildings.get(r.canoe.site)?.marine?.seatResident;
      if(attach){
        animateResident(g.rig,'idle',clock,initial ? 1 : seconds);
        attach(g);
        continue;
      }
    }
    const target = residentGround(visual.people[i]),
      dx = target.x - g.position.x,
      dz = target.z - g.position.z;
    let desiredYaw=g.rotation.y;
    if(r.walk.length) {
      // Look into the next segment as the current waypoint approaches.
      const here=visual.people[i], next=r.walk[0], after=r.walk[1];
      let aheadX=next.x-here.x,aheadZ=next.z-here.z;
      if(after) {
        const lead=.28*(1-THREE.MathUtils.smoothstep(Math.hypot(aheadX,aheadZ),0,.4));
        const x=after.x-next.x,z=after.z-next.z;
        const weight=lead/Math.max(.001,Math.hypot(x,z));
        aheadX+=x*weight;
        aheadZ+=z*weight;
      }
      if(Math.hypot(aheadX,aheadZ)>.001)desiredYaw=Math.atan2(aheadX,aheadZ);
      else if(Math.hypot(dx,dz)>.001)desiredYaw=Math.atan2(dx,dz);
    } else if (r.lookAt) {
      const friend=s.people.find(p=>p.id===r.lookAt);
      if(friend)desiredYaw=Math.atan2(friend.x-r.x,friend.z-r.z);
    }
    const downtime=downtimeMotion(r);
    const facing=r.handling?.facing || (downtime ? r.downtime.facing : visitTime>0 && !r.walk.length ? visit?.facing : null);
    if(facing)desiredYaw=Math.atan2(facing.x-r.x,facing.z-r.z);
    const gathering=i<6 && r.action==='meal' && !r.walk.length && firstMealTable();
    const offset=new THREE.Vector3();
    if(g.rig.dining&&visit.lunch.seat){
      const {seat,facing}=visit.lunch;
      offset.copy(world(seat.x,seat.z)).sub(target);
      desiredYaw=Math.atan2(facing.x-seat.x,facing.z-seat.z);
    }
    if(gathering) {
      const table=buildings.get(gathering.id).root;
      offset.set(((i%3)-1)*.65,0,i<3 ? .85 : -.85);
      table.localToWorld(offset).sub(target);
      desiredYaw=table.rotation.y+(i<3 ? Math.PI : 0);
    }
    const upkeep=r.action==='service' && s.upkeep?.jobs.find(j=>!j.done && j.person===r.id);
    const batch=r.action==='produce' && s.operations.find(o=>o.id===r.operation);
    if ((upkeep || ["build", "produce", "install", "wash"].includes(r.action)) && !r.walk.length) {
      const site =
        r.action === "build"
          ? r.removalJob ?? r.job
          : r.action === "wash"
            ? r.washSite
            : r.action === "install"
              ? findInstallation(s.infrastructure, r.linkJob)?.from
              : upkeep ? upkeep.target : batch?.site;
      const p = s.projects.find((p) => p.id === site);
      if (p && !r.handling) {
        // Turn toward the actual row, including on rotated and very long fields.
        const bed=batch?.farm && p.cultivation?.beds[batch.farm.bed];
        const faceCenter=upkeep || batch || ANIMAL_RATIONS[PROJECTS[p.key].kind];
        const point=bed ? bedWorld(p,bed,footprint(p)) : faceCenter ?
          {x:p.x+(footprint(p)[0]-1)/2,z:p.z+(footprint(p)[1]-1)/2} : {x:p.x+.5,z:p.z+.5};
        desiredYaw=p.key==='fishing-pier' && batch?0:Math.atan2(point.x-r.x,point.z-r.z);
      }
    }
    const stall=batch?.water?.service&&s.gear?.[batch.latrine];
    if(stall?.site&&!r.walk.length)desiredYaw=campFacing(stall.site)+Math.PI;
    const serviceId =
      r.action === "wash"
        ? r.washSite
        : batch?.site;
    const service = serviceId!=null && s.projects.find((p) => p.id === serviceId);
    // Portable work surfaces need clearance outside the doorway.
    const anchor =
      service && !siteMotion(PROCESSES[batch?.recipe],batch?.recipe) &&
      {
        workshop: [-0.2, 1.87],
        kitchen: [-1.55, 1.87],
        "wash-station": [0, 0.52],
      }[PROJECTS[service.key].kind];
    if (
      anchor && !r.handling && !gathering &&
      !r.walk.length &&
      Math.hypot(
        r.x - buildingFront(service).x,
        r.z - buildingFront(service).z,
      ) < 0.6
    ) {
      const center = world(
        service.x + (footprint(service)[0] - 1) / 2,
        service.z + (footprint(service)[1] - 1) / 2,
      );
      offset
        .copy(center)
        .add(
          new THREE.Vector3(anchor[0], 0, anchor[1]).applyAxisAngle(
            new THREE.Vector3(0, 1, 0),
            ((service.rotation || 0) * Math.PI) / 2,
          ),
        )
        .sub(target);
    }
    if(visit?.animation==='rede' && visit?.slot==null && visitTime>0 && !r.walk.length)
      desiredYaw=activityOffset({...visit,kind:'rede'},buildings.get(visit.site),offset,target,lag,desiredYaw);
    if((visit||r.downtime)?.slot!=null && (visitTime||r.downtime?.elapsed)>0 && !r.walk.length && (visit||r.downtime).animation==='rede')
      offset.y=.43+.026*Math.sin((visitTime||r.downtime.elapsed)*1.8);
    if(downtime && r.downtime.local)
      desiredYaw=activityOffset(r.downtime,buildings.get(r.downtime.site),offset,target,lag,desiredYaw);
    g.userData.serviceOffset ??= new THREE.Vector3();
    g.userData.serviceOffset.lerp(offset,initial ? 1 : 1-Math.exp(-seconds*5));
    g.position.copy(target).add(g.userData.serviceOffset);
    if(['peteca','charades','rope'].includes(r.downtime?.kind))
      g.position.y=elevationAt(g.position.x,g.position.z,s.elevationSeed,s.terrainPads);
    if(walk.resident && Math.hypot(g.position.x-walk.camera.position.x,g.position.z-walk.camera.position.z)<.49)g.visible=false;
    const seated=gathering && g.userData.serviceOffset.distanceTo(offset)<.15;
    const production = batch && PROCESSES[batch.recipe];
    const accepting=r.coffeeUntil>visual.time && !r.walk.length && !r.needTask && !r.cargo &&
      ['build','produce','install'].includes(r.action);
    const motion=accepting?'cafe':trip?.barrow ? (r.walk.length?'carry-walk':'carry')
      : s.gear&&r.action==='rest'&&!r.restSite&&!r.walk.length?'ground-relax'
      : residentAction(r,upkeep,batch,production,downtime,seated);
    const time=accepting?visual.time+5-r.coffeeUntil:motion==='water' && batch ? Math.max(0,batch.work-lag)
      : gestureTime(r,motion,visual.time,lag,i);
    moveResident(g,motion,desiredYaw,seconds,clock,time,fromX,fromZ,initial);
    if(motion==='walk' && r.downtime?.kind==='walk'){
      for(const arm of g.rig.arms){
        arm.shoulder.rotation.x=.48;arm.elbow.rotation.x=-.65;
      }
    }
    // Caught out in the rain: chin down, and a hand over the head for anyone without a hat.
    const wet=g.userData.wet=THREE.MathUtils.damp(g.userData.wet||0,s.rain && motion==='walk' && !g.rig.plate ? 1 : 0,4,seconds);
    if(wet>.01){
      const arm=g.rig.arms[i%2];
      g.rig.head.rotation.x+=.2*wet;
      if(!g.rig.hat){
        arm.shoulder.rotation.x=THREE.MathUtils.lerp(arm.shoulder.rotation.x,-2.35,wet);
        arm.elbow.rotation.x=THREE.MathUtils.lerp(arm.elbow.rotation.x,-1.25,wet);
      }
    }
    if(motion==='work' && r.needs?.fun>80 && r.energy>55)
      g.rig.head.rotation.z+=.07*Math.sin(visual.time*4+i);
    if(['look','idle','listen'].includes(motion) && s.people.some(p=>p!==r &&
      p.downtime?.animation==='laugh' && Math.hypot(p.x-r.x,p.z-r.z)<3))
      g.rig.expression('grin',time,clock);
  }
}

// Fog, clouds and the sun's shadow volume follow the camera.
function updateSkyAndShadows(now, dt, visual) {
  if (!menuPreview) fitTerrainCamera(camera, controls.target, scene.fog);
  scene.fog.near -= 62;
  scene.fog.far = scene.fog.near + 155;
  if (livedLook) {
    // Distance thins into haze far beyond the plot instead of veiling the village.
    scene.fog.near += 40;
    scene.fog.far = scene.fog.near + 330;
    villageClouds.offset.value.x += dt * 2.4;
    villageClouds.offset.value.y += dt * 1.1;
    // Cloud shadows need a sun to cast them: none at night or under overcast.
    villageClouds.strength.value = .32 * lightingAt(visual.time).sun.daylight * (1 - cloudCover);
    // Paths change slowly; redrawing them once a second is plenty.
    if (now - wearPainted > 1000) { wearPainted = now; groundWear.paint(s.footfall, s.landSeed); syncTrackSurface(); }
  }
  // These styles use clear air. Keep the fog object so switching styles
  // never needs to recompile every material in the village.
  if (atmosphere.artStyle === "miniature" || atmosphere.artStyle === "gouache") {
    scene.fog.near = camera.far;
    scene.fog.far = camera.far + 1;
  }
  if (menuPreview) { scene.fog.near = 34; scene.fog.far = 108; }
  if(walk.resident){scene.fog.near=42;scene.fog.far=158;}
  atmosphere.focusDistance = camera.position.distanceTo(controls.target);
  // Keep the shadow volume over the viewed land, not the world origin.
  // Moving light and target together preserves the time-of-day sun direction.
  const shadowExtent = walk.resident ? 34 : menuPreview ? 42 : Math.max(16, Math.hypot(camera.right - camera.left, camera.top - camera.bottom) / (2 * camera.zoom) + 12);
  // Keep the sun's soft edge close to 11 cm over the usual desktop zooms.
  // Cap the filter at close range so its individual samples stay invisible.
  const shadowTexel = 2 * shadowExtent / sun.shadow.mapSize.x;
  sun.shadow.radius = THREE.MathUtils.clamp(.11 / shadowTexel, 1.2, 2.6);
  sun.shadow.normalBias = THREE.MathUtils.clamp(shadowTexel * 1.1, .018, .12);
  sun.position.sub(sun.target.position).normalize().multiplyScalar(400);
  sun.target.position.copy(walk.resident ? walk.camera.position : controls.target);
  sun.position.add(sun.target.position);
  Object.assign(sun.shadow.camera, { left: -shadowExtent, right: shadowExtent,
    top: shadowExtent, bottom: -shadowExtent, near: 1, far: 900 });
  sun.shadow.camera.updateProjectionMatrix();
}
$("selection").tabIndex = -1;
$("selection").setAttribute('aria-labelledby', 'selected-name');
addEventListener("pagehide", persist);
requestAnimationFrame(frame);

const whistle=installAudio();
const streetLife=createStreetLife(scene,world);

installDisabledInfo();
installHints(() => s);
