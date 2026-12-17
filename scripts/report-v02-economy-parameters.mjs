import fs from 'node:fs';
import { MATERIALS, PROJECTS, PROCESSES } from '../web/v02/weekend/simulation.js';
import { physicalUnit, materialMeasure } from '../web/v02/weekend/material-measures.js';
import { BIOLOGY, CROP_CARE } from '../web/v02/weekend/biological-production.js';
import { ANIMAL_CARE } from '../web/v02/weekend/asset-upkeep.js';
import { ECONOMY_REFERENCE, STARTING_CAPITAL, STARTING_ENDOWMENT } from '../web/v02/weekend/economy-reference.js';
import { references, recipeEvidence } from '../web/v02/weekend/evidence.js';
import { shell, kiln, recovery } from '../web/v02/library/physical-calibration.js';
import { recipeBalance } from '../web/v02/weekend/production-accounting.js';

function describeRecipe(id, r) {
  if (r.bedAction)
    return {
      name: r.name,
      kind: r.kind,
      action: r.bedAction,
      basis: 'Dynamic quantities from the selected bed, crop and soil state. See cultivation.js.',
    };
  return {
    name: r.name,
    kind: r.kind,
    input: r.input,
    output: r.output,
    waterL: r.water ?? 0,
    nominalResidentHours: (r.work * 0.45) / 60,
    referenceDays: BIOLOGY[id]?.days ?? 0,
    stage: BIOLOGY[id]?.stage,
    massBalance: recipeBalance(id, r),
    firing: r.heat,
    biogasUnits: r.gasYield,
    ...recipeEvidence(id, r),
  };
}
import {OUTSIDE_JOBS,COMMUTE_FARE} from '../web/v02/weekend/outside-work.js';
import {GRID_POWER} from '../web/v02/weekend/infrastructure.js';
import {FOOD_OFFERS,buyerQuote} from '../web/v02/weekend/local-market.js';
import {TRUCK_LIMITS,TRADE_RULES} from '../web/v02/weekend/physical-trade.js';
const referenced={
 ...Object.fromEntries([...Object.keys(FOOD_OFFERS),'fodder'].map(id=>[id,'2026 retail estimate and pack assumptions in economy-food.md'])),
 compost:'Small-bag vermicompost retail proxy in economy-calibration.md',
 roofing:'São Paulo SINAPI 7213 and retail roofing comparison for 2 m²',
 wood:'Campinas 2026 procurement plan and treated-rafter retail volume comparison',tank:'Telhanorte 500 L retail listing',panels:'Minha Casa Solar 600 W retail listing',batteries:'Buyers Solar lithium battery retail listings'};
const report = {
  economicReferenceDate: '2026-12-17',
  standard: 'physical-calibration.md',
  sources: references,
  constructionModel: {
    shell,
    sources: ['sinapi', 'caixa'],
    basis: 'Conventional masonry labour proxy. Other rates, thicknesses and densities estimated.',
  },
  kilnModel: {
    kiln,
    sources: ['ipcc'],
    basis: 'Default wood heating value. Equipment and moisture assumptions estimated.',
  },
  salvage: { recovery, defaultFraction: 0.5, basis: 'Estimated at full condition. See recoveryRate for wear.' },
  reference: ECONOMY_REFERENCE,
 shifts:{fourHours:OUTSIDE_JOBS,roundTripBusFare:COMMUTE_FARE,source:'economy-work.md'},
 grid:{...GRID_POWER,source:'economy-power.md'},
 cargo:{car:TRADE_RULES,truck:TRUCK_LIMITS},
 buyerTerms:Object.fromEntries(Object.entries(MATERIALS).filter(([,item])=>item.quantity&&item.price).map(([id,item])=>{
   const quote=buyerQuote(id,item);
   return [id,{buyer:quote.buyerName,dailyUnits:quote.capacity,regularPackReais:quote.cents/100,bulkPackReais:buyerQuote(id,item,quote.capacity-item.quantity).cents/100}];
 })),

  startingCapital: STARTING_CAPITAL,
  startingEndowment: STARTING_ENDOWMENT,
  sourceDetails: 'economy-calibration.md',
  quantitiesAreNotCertifiedConstructionDesigns: true,
  materials: Object.fromEntries(
    Object.entries(MATERIALS).map(([id, m]) => [
      id,
      {
        name: m.name,
        canonicalUnit: physicalUnit(id).unit,
        canonicalPerSavedUnit: physicalUnit(id).factor,
        retailPackSavedUnits: m.quantity || null,
        retailPackPriceReais: m.price || 0,
        ...materialMeasure(id),
        priceBasis: referenced[id] || 'Authored engineering/scenario estimate; no matching local quote verified',
        physicalBasis: 'Engineering pack estimate; equipment specifications vary',
      },
    ]),
  ),
  biology: {
    parameters: BIOLOGY,
    carePerGrowingArea: CROP_CARE,
    animalCare: ANIMAL_CARE,
    basis:
      'Mixed published cycle/yield references and engineering assumptions, documented in economy-biology.md; not species-specific yield forecasts',
  },
  recipes: Object.fromEntries(Object.entries(PROCESSES).map(([id, r]) => [id, describeRecipe(id, r)])),
  buildings: Object.fromEntries(
    Object.entries(PROJECTS)
      .filter(([, d]) => !d.natural)
      .map(([id, d]) => [
        id,
        {
          footprint: d.size,
          materials: d.materials,
          residentHours: (d.work * 0.45) / 60,
          economicSpec: d.construction || null,
        },
      ]),
  ),
};
fs.writeFileSync('docs/economy-parameter-register.json', JSON.stringify(report, null, 2) + '\n');
console.log(
  `Recorded ${Object.keys(report.materials).length} materials, ${Object.keys(report.recipes).length} processes and ${Object.keys(report.buildings).length} buildings with explicit units and provenance categories`,
);
