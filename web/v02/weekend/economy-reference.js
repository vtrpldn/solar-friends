import { brl } from "./money.js";
// Reference observations and explicit assumptions are documented separately in
// docs/economy-calibration.md. Never treat a proxy as a local supplier quote.
export const ECONOMY_REFERENCE = Object.freeze({
  region: 'Campinas, São Paulo',
  electricity: Object.freeze({baseReaisPerKwh:.739, taxAllowance:.22, capacityKw:4,
    uncompensatedReaisPerKwh:.1239, sharedDiscount:.2}),
  transport: Object.freeze({gasolineReaisPerLiter:6.42, kmPerLiter:10,
    roadKmPerHour:40, handlingMinutes:12,
    smallDrop:35, dropPerKm:.8, truckHandling:451.84, truckPerKm:3.9826}),
});
export const GRID_TARIFF = Math.round(ECONOMY_REFERENCE.electricity.baseReaisPerKwh /
  (1-ECONOMY_REFERENCE.electricity.taxAllowance)*100)/100;
// An hour of a general labourer with all charges: SINAPI 88316, national average, October 2026.
export const LABOURER_RATE = 32.18;
// What one exported kWh is worth on the bill: the tariff less the part of the distribution charge
// (60% of "Fio B" in 2026) that Lei 14.300/2022 no longer compensates.
export const CREDIT_VALUE = Math.round((GRID_TARIFF - ECONOMY_REFERENCE.electricity.uncompensatedReaisPerKwh /
  (1-ECONOMY_REFERENCE.electricity.taxAllowance))*100)/100;
// Shared-generation members usually pay about 20% less than the credit saves them.
export const SHARED_CREDIT_PRICE = Math.round(CREDIT_VALUE*(1-ECONOMY_REFERENCE.electricity.sharedDiscount)*100)/100;
export function tripEstimate(setting='drive') {
  const oneWayKm=({nearby:4,drive:6,remote:18})[setting]??6;
  const t=ECONOMY_REFERENCE.transport, km=oneWayKm*2;
  const liters=km/t.kmPerLiter;
  return {oneWayKm,km,liters,cost:Math.round(liters*t.gasolineReaisPerLiter*100)/100,
    minutes:km/t.roadKmPerHour*60+t.handlingMinutes};
}
export function tripEstimateText(setting){
 const q=tripEstimate(setting);
 return `${q.km} km round trip · about ${q.minutes} game minutes plus walking/parking · ${q.liters.toFixed(1)} L fuel · ${brl(q.cost)}. Fuel charged at departure; vehicle wear requires separate service materials and resident work.`;
}

// Scenario endowment after buying the land; not an income source or a price quote.
export const STARTING_CAPITAL=Object.freeze({tight:3_000, modest:10_000, comfortable:20_000});

// Scenario book values, not sale offers or current vehicle quotations.
export const STARTING_ENDOWMENT=Object.freeze({vehicles:2,bookValuePerVehicle:60000,landAlreadyOwned:true});
