import { references, topics } from './evidence.js';
import { CLIMATE_PROFILES } from './climate-profiles.js';
import { ECONOMY_REFERENCE, GRID_TARIFF, tripEstimate } from './economy-reference.js';
import { growthRate, BIOLOGY } from './biological-production.js';
import { kiln, shell, masonryHours, recoveryRate } from '../library/physical-calibration.js';
import { materialMass } from './material-measures.js';

function item(parent, tag, text, style) {
  const node = document.createElement(tag);
  if (style) node.className = style;
  node.textContent = text;
  parent.append(node);
  return node;
}
const fmt = (n) => Number(n.toFixed(2));
export function renderSources(root, s, recipes) {
  const station = CLIMATE_PROFILES[s.worldSettings?.biome] || CLIMATE_PROFILES['mata-atlantica'];
  const choice = root.querySelector('select');
  const selected = choice?.value || 'kiln';
  root.replaceChildren();
  item(root, 'summary', 'Sources & methods');
  const body = item(root, 'div', '', 'field-notes');
  const select = item(body, 'select', '');
  select.setAttribute('aria-label', 'Reference topic');
  for (const [key, t] of Object.entries(topics)) select.add(new Option(t.name, key));
  select.value = selected;
  const article = item(body, 'article', '');
  function draw() {
    article.replaceChildren();
    const line = (text) => item(article, 'p', text);
    const fact = (text) => item(article, 'strong', text, 'field-fact');
    const topic = select.value;
    if (topic === 'kiln') {
      fact('Why does a full kiln save fuel?');
      line('Each firing heats the lining as well as the clay. Compare these two loads of roof tiles.');
      const table = item(article, 'table', '');
      const head = item(table, 'tr', '');
      for (const label of ['Tile packs', 'Dry blanks', 'Fuel', 'Energy per kg of tiles']) item(head, 'th', label);
      for (const r of [recipes.tile_pair, recipes.tile_load]) {
        const row = item(table, 'tr', '');
        for (const v of [
          r.output.tiles,
          r.heat.loadKg + ' kg',
          materialMass({ fuel: r.input.fuel }) + ' kg',
          fmt(r.heat.suppliedMJ / materialMass({ tiles: r.output.tiles })) + ' MJ/kg',
        ])
          item(row, 'td', v);
      }
      const h = recipes.tile_load.heat;
      line(
        'Full load · ' +
          fmt(h.sensibleMJ) +
          ' MJ to heat clay and lining + ' +
          fmt(h.moistureMJ) +
          ' MJ for water. At ' +
          kiln.efficiency * 100 +
          '% efficiency that requires ' +
          fmt(h.requiredMJ) +
          ' MJ of fuel. Whole bundles supply ' +
          fmt(h.suppliedMJ) +
          ' MJ.',
      );
      line(
        'Model assumptions · ' +
          kiln.liningKg +
          ' kg equivalent lining, ' +
          kiln.moisture * 100 +
          '% residual water, ' +
          kiln.ambientC +
          ' to ' +
          kiln.peakC +
          ' °C, ' +
          kiln.heatHours +
          ' hours firing and ' +
          kiln.coolHours +
          ' cooling. The fuel reference below supplies only the heating value.',
      );
    } else if (topic === 'earth') {
      fact('How much wall can one person build?');
      line(
        'Conventional masonry uses ' +
          masonryHours +
          ' person-hours per m². A 10 m² wall takes ' +
          fmt(10 * masonryHours) +
          ' hours of combined work before travel, breaks and skill adjustments.',
      );
      const [d, rho] = shell.walls.adobe_bricks;
      line(
        'Adobe estimate · ' +
          d * 100 +
          ' cm thick × ' +
          rho +
          ' kg/m³ gives ' +
          fmt(d * rho) +
          ' kg per m². The model deducts ' +
          fmt(shell.openingFraction * 100) +
          '% for openings. Volume and dry density determine how many packs to order.',
      );
      line(
        'A pressed batch uses 6 kg cement for 120 kg dry soil and cures for ' +
          BIOLOGY.compress.days +
          ' days. Binder content, curing and assembly rates are assumptions. Real soil needs testing.',
      );
      line(
        'Salvage estimate · 100 timber pieces return ' +
          Math.floor(100 * recoveryRate('wood')) +
          ' in perfect condition or ' +
          Math.floor(100 * recoveryRate('wood', 50)) +
          ' at half condition. Whole pieces round down.',
      );
    } else if (topic === 'air') {
      fact('What slows drying here?');
      line(
        station.name +
          ' · INMET ' +
          station.station +
          ' · ' +
          station.period +
          ' · ' +
          fmt(station.rainMm.reduce((a, b) => a + b, 0)) +
          ' mm of rain in a typical year.',
      );
      line(
        'Current drying rates · open yard ' +
          fmt(growthRate(s, 'sun_adobe')) +
          '× · covered rack ' +
          fmt(growthRate(s, 'roof_adobe')) +
          '×. Clear weather at 25 °C sets the reference pace. Rain stops exposed work and slows covered drying.',
      );
      line(
        'Reference waits are estimates. Adobe takes ' +
          BIOLOGY.sun_adobe.days +
          ' dry days outdoors or ' +
          BIOLOGY.roof_adobe.days +
          ' under cover. Bamboo soaks for ' +
          BIOLOGY.preserve_poles.days +
          ' days and seasons for ' +
          BIOLOGY.season.days +
          ' equivalent dry days. These timers cannot certify strength or moisture content.',
      );
    } else if (topic === 'land') {
      fact('How does a hectare become a village plot?');
      line(
        'A hectare covers 10,000 m². A stand of 36 m² growing at 27.6 m³/ha/year for six years would add about 0.60 m³. At an assumed 500 kg/m³ that gives 298 kg before losses. The game yields ' +
          materialMass(recipes.wood.output) +
          ' kg at full health.',
      );
      line(
        'Growth estimates describe managed production. Weather, water, soil and harvest delays affect the actual return.',
      );
    } else if (topic === 'village') {
      fact('How much rain reaches the cistern?');
      line(
        'One millimetre over one square metre equals one litre. A 200 m² catchment receives 60,000 L in 300 mm of rain. Filling a 52,000 L cistern implies about 87% collection efficiency.',
      );
    } else {
      const trip = tripEstimate(s.worldSettings?.town);
      fact('Where does the price come from?');
      line(
        'Campinas price scenario · ' +
          trip.km +
          ' km at ' +
          ECONOMY_REFERENCE.transport.kmPerLiter +
          ' km/L uses ' +
          fmt(trip.liters) +
          ' L. At R$ ' +
          ECONOMY_REFERENCE.transport.gasolineReaisPerLiter +
          '/L, fuel costs R$ ' +
          trip.cost.toFixed(2) +
          '. Vehicle efficiency is estimated.',
      );
      line(
        'The grid tariff is R$ ' +
          GRID_TARIFF.toFixed(2) +
          '/kWh after an assumed tax allowance. Workshop material prices and resale margins are scenario estimates.',
      );
    }
    for (const key of topics[topic].links) {
      const ref = references[key],
        card = item(article, 'div', '', 'source-entry');
      item(card, 'small', ref.kind);
      const a = item(card, 'a', ref.name + ' ↗');
      a.href = ref.url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      item(card, 'p', ref.note);
    }
    item(
      article,
      'small',
      'Links open external publications. Examples use simulation assumptions and do not certify real structures.',
    );
  }
  select.onchange = draw;
  draw();
}
