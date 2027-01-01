// Reference links are opened only by a player. The simulation works offline.
export const references = {
  inmet: {
    name: 'INMET · Climate normals, 1991–2020',
    url: 'https://portal.inmet.gov.br/normais',
    note: 'Monthly rain, rainy days and temperature come from three Brazilian stations. Each represents one location in its biome. Hourly rain and cloud cover are simulated.',
    kind: 'Recorded source',
  },
  fao: {
    name: 'FAO · Irrigation and Drainage Paper 56',
    url: 'https://www.fao.org/4/X0490E/x0490e07.htm',
    note: 'Chapter 3, equation 11 gives saturation vapour pressure from air temperature. The game uses a relative drying index. It lacks local humidity and wind measurements.',
    kind: 'Equation reference',
  },
  ipcc: {
    name: 'IPCC · 2006 Guidelines, Energy',
    url: 'https://www.ipcc-nggip.iges.or.jp/public/2006gl/pdf/2_Volume2/V2_1_Ch1_Introduction.pdf',
    note: 'Volume 2, chapter 1, table 1.2 gives a default net calorific value for wood and wood waste of 15.6 TJ/Gg, equivalent to 15.6 MJ/kg. Applying it to crop fuel is a proxy.',
    kind: 'Fuel proxy',
  },
  sinapi: {
    name: 'SINAPI · Masonry, composition 103329',
    url: 'https://www.trf2.jus.br/system/files/2026/06/valor-estimado.pdf',
    note: 'TRF2 public estimate, page 55. One square metre takes 1.610 mason hours plus 0.805 helper hours. Solar Friends uses their sum for conventional masonry. Local earth techniques have separate estimated rates.',
    kind: 'Recorded source',
  },
  caixa: {
    name: 'CAIXA · SINAPI methodology',
    url: 'https://www.caixa.gov.br/Downloads/sinapi-metodologia/Livro_SINAPI_Metodologias_Conceitos.pdf',
    note: 'Explains how task quantities and labour coefficients are defined. Other assembly rates and local prices remain estimates.',
    kind: 'Method',
  },
  adobe: {
    name: 'NMSU · Adobe bricks, Guide G-521',
    url: 'https://pubs.nmsu.edu/_g/G521/index.html',
    note: 'Bricks stay flat for at least three days, then dry on edge in loose, covered stacks for three to four weeks. The village uses four and seventeen dry days.',
    kind: 'Recorded source',
  },
  blocks: {
    name: 'Auroville Earth Institute · Pressed blocks',
    url: 'https://earth-auroville.com/compressed_stabilised_earth_block_en.php',
    note: 'Pressed blocks cure for four weeks in stacks, so the press is free for the next batch. Wall units from the workshop follow the same rule.',
    kind: 'Recorded source',
  },
  bricks: {
    name: 'FAO · Small-scale brickmaking',
    url: 'https://www.fao.org/4/s1250e/S1250E07.htm',
    note: 'Moulded clay dries for about three days where it was made and at least a week in stacks. Large wood-fired kilns burn for days. The small village kiln is an estimate.',
    kind: 'Recorded source',
  },
  digging: {
    name: 'SINAPI · Manual digging, composition 93358',
    url: 'https://orcamentor.com/composicao/93358/',
    note: 'Digging one cubic metre by hand takes 3.96 hours. Earth extraction uses this rate.',
    kind: 'Recorded source',
  },
  roofs: {
    name: 'SINAPI · Tiled roofs, composition 94201',
    url: 'https://orcamentor.com/composicao/94201/',
    note: 'Laying tiles takes 0.70 hours per square metre. Rafters and battens, composition 92541, add 0.80.',
    kind: 'Recorded source',
  },
  wells: {
    name: 'Peace Corps · Hand-dug wells, manual M0009',
    url: 'https://files.peacecorps.gov/documents/M0009_Wells-Construction-Hand-Dug-And-Hand-Drilled.pdf',
    note: 'Five workers dig and line about one metre a day in loose soil. The four-metre depth in the village is an assumption.',
    kind: 'Recorded source',
  },
  trees: {
    name: 'Embrapa · Managed forestry',
    url: 'https://www.embrapa.br/en/web/florestas/busca-de-noticias/-/noticia/149106379/expedicao-silvicultura-revela-produtividade-florestal-e-concentracao-da-expansao-em-mato-grosso-do-sul',
    note: 'Eucalyptus increment of 27.6 m³ per hectare per year at a seven-year reference age informs the six-year timber rotation. Native forest regeneration is a separate question.',
    kind: 'Recorded source',
  },
  diet: {
    name: 'World Food Programme · Food Consumption Score',
    url: 'https://monitoringhandbook.manuals.wfp.org/wfp-indicator-compendium/docs/1-food-consumption-score',
    note: 'Counts the days of the last week on which each food group was eaten. Staples weigh 2, beans 3, vegetables 1, fruit 1, meat, fish and eggs 4 and milk 4. The village uses these weights and the limits of 21 and 35. A helping of 80 g is an assumption.',
    kind: 'Method',
  },
  deficiency: {
    name: 'MSD Manual · Vitamin C deficiency',
    url: 'https://www.msdmanuals.com/professional/nutritional-disorders/vitamin-deficiency-dependency-and-toxicity/vitamin-c-deficiency',
    note: 'Tiredness and weakness come after weeks to months without vitamin C, and usually clear in one to two weeks of treatment. The village says 30 days for tiredness and 60 for illness, and applies this to any very narrow diet.',
    kind: 'Recorded source',
  },
  basket: {
    name: 'DIEESE · Basic basket methodology',
    url: 'https://pagliacci.dieese.org.br/metodologia/metodologiaCestaBasica2016.pdf',
    note: 'Monthly food for one adult in the south-east: 16.5 kg of staples and potatoes, 9 kg of tomatoes, 90 bananas, 4.5 kg of beans, 6 kg of meat and 7.5 L of milk. Groceries in the game hold these shares by weight.',
    kind: 'Recorded source',
  },
  lettuce: {
    name: 'Embrapa · Circular Técnica 56, 2007',
    url: 'https://www.infoteca.cnptia.embrapa.br/infoteca/bitstream/doc/780841/1/alface-organico-CT56-2007.pdf',
    note: 'São Paulo lettuce production of 129,077 tonnes over 6,570 ha gives 1.96 kg/m². The generic vegetable harvest uses 2 kg/m². Individual bed crops use separate estimates.',
    kind: 'Recorded source',
  },
  cycle: {
    name: 'Embrapa · Lettuce production',
    url: 'https://www.infoteca.cnptia.embrapa.br/infoteca/bitstream/doc/1009227/1/DOC142.pdf',
    note: 'A 45–60 day production cycle informs the generic 45-day vegetable crop.',
    kind: 'Recorded source',
  },
  hens: {
    name: 'SENAR · Laying hens',
    url: 'https://ead.senar.org.br/storage/senar-play/temp_zzpgvweijbxllsyjskspgunrvgglwrztcdgm/Cartilha-Completa-147.pdf',
    note: 'Context for hen care and egg production. The village uses simplified rations and flock output.',
    kind: 'Background',
  },
  pullets: {
    name: 'Oregon State University · Why did my chickens stop laying?',
    url: 'https://extension.oregonstate.edu/catalog/pnw-565-why-did-my-chickens-stop-laying',
    note: 'Pullets begin to lay at 18 to 20 weeks, and a broody hen stops. A chick hatched in the village lays 154 days after its egg was set: 21 under the hen and 19 weeks of growth.',
    kind: 'Recorded source',
  },
  kidding: {
    name: 'Embrapa · Goat and sheep reproduction',
    url: 'https://www.alice.cnptia.embrapa.br/bitstream/doc/917146/1/16Manejoreprodutivo.pdf18122011.pdf',
    note: 'Gestation is about 150 days. A 12-month interval between births gives ten months of milk and two dry months. Mating young goats at eight months is an assumption within the seven to ten months Penn State Extension advises.',
    kind: 'Recorded source',
  },
  stingless: {
    name: 'Embrapa · Stingless beekeeping',
    url: 'https://www.infoteca.cnptia.embrapa.br/infoteca/bitstream/doc/1079116/1/CriacaoAbelhaSemFerrao.pdf',
    note: 'Colonies make 1 to 10 kg of honey a year, depending on species and region. The village apiary gives 3 kg once a year.',
    kind: 'Recorded source',
  },
  reefs: {
    name: 'Nature Communications · Sustainable reef fish yields, 2023',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10477311',
    note: 'A median sustainable yield of 5.8 t per km² a year. Applied to an assumed 250 m half circle around a pier, that is about 1.5 kg a day.',
    kind: 'Proxy',
  },
  canoes: {
    name: 'ICMBio CEPENE · Small canoe fishery',
    url: 'https://www.icmbio.gov.br/cepene/images/stories/publicacoes/btc/vol19/art06-v19.pdf',
    note: 'Small-mesh nets stay down for under two hours. Line and gillnet trips of 7 to 10 hours rarely land more than 20 kg. The village lands 2 kg by line or 5 kg by net on much shorter trips.',
    kind: 'Recorded source',
  },
  keeping: {
    name: 'Clemson Extension · Drying vegetables',
    url: 'https://hgic.clemson.edu/factsheet/drying-vegetables/',
    note: 'Dried vegetables keep about three months at 27 °C. The village uses 90 days for all dry provisions, farinha included.',
    kind: 'Recorded source',
  },
  cooked: {
    name: 'ANVISA · RDC 216/2004',
    url: 'https://www.legisweb.com.br/legislacao/?id=100899',
    note: 'Cooked food keeps at most five days at 4 °C. The village allows one day on the shelf and four in a powered fridge. This is a game rule, not food-safety advice.',
    kind: 'Recorded source',
  },
  goats: {
    name: 'Embrapa · Goat husbandry',
    url: 'https://www.infoteca.cnptia.embrapa.br/bitstream/doc/54342/1/Doc85.pdf',
    note: 'Context for goat care. Daily village milk and feed amounts depend on assumed herd conditions.',
    kind: 'Background',
  },
  water: {
    name: 'ASA Brasil · Uma Terra e Duas Águas',
    url: 'https://asabrasil.org.br/projeto/p12/',
    note: 'A 200 m² catchment can fill a 52,000 L farm cistern after 300 mm of rain. An effective collection factor accounts for runoff losses.',
    kind: 'Recorded source',
  },
  seeds: {
    name: 'ASA Brasil · Sementes do Semiárido',
    url: 'https://asabrasil.org.br/projeto/sementes-do-semiarido/',
    note: 'Community seed houses organize seed sharing. The repayment ratio in the village is an assumption.',
    kind: 'Practice',
  },
  forest: {
    name: 'Brazilian Forest Service · Agroforestry',
    url: 'https://www.gov.br/florestal/pt-br/centrais-de-conteudo/publicacoes/publicacoes-diversas/Restauraoecolgicacomsistemasagroflorestais.pdf#page=146',
    note: 'Page 146 describes Ecovila Aldeia do Altiplano in Brasília. The mixed backyard plot adapts this example.',
    kind: 'Practice',
  },
  dryer: {
    name: 'Embrapa Pantanal · Solar drying',
    url: 'https://www.infoteca.cnptia.embrapa.br/infoteca/bitstream/doc/1037117/1/COT98.pdf',
    note: 'Fruit preservation in Antônio Maria Coelho inspired solar food drying. Construction drying times are independent estimates.',
    kind: 'Practice',
  },
  power: {
    name: 'ARSESP · CPFL Paulista tariff',
    url: 'https://www.arsesp.sp.gov.br/Documentosgerais/Cartilha%20Tarifas%20de%20Fornecimento%20de%20Energia%20El%C3%A9trica%2021-09-26.pdf',
    note: 'June 2026 tariff guide, page 22. The village adds an estimated tax allowance to the base tariff. Fixed charges and tariff flags are omitted.',
    kind: 'Recorded source',
  },
  petrol: {
    name: 'ANP · Campinas fuel prices',
    url: 'https://www.gov.br/anp/pt-br/assuntos/precos-e-defesa-da-concorrencia/precos/arquivos-lpc/2026/resumo_semanal_lpc_2026_11_08-2026_11_14.xlsx',
    note: '8–14 November 2026, municipal workbook row 877, columns D–K. Mean gasoline price from 25 stations. The simulation uses one regional price across biomes.',
    kind: 'Recorded source',
  },
};

export const topics = {
  kiln: { name: 'Kilns & energy', links: ['ipcc', 'bricks'] },
  earth: { name: 'Construction & recovery', links: ['sinapi', 'caixa', 'roofs', 'digging', 'wells'] },
  air: { name: 'Climate & drying', links: ['inmet', 'fao', 'adobe', 'blocks'] },
  land: { name: 'Food & forestry', links: ['diet', 'deficiency', 'basket', 'lettuce', 'cycle', 'trees', 'hens', 'pullets', 'goats', 'kidding', 'stingless', 'reefs', 'canoes', 'keeping', 'cooked'] },
  village: { name: 'Community & water', links: ['water', 'seeds', 'forest', 'dryer'] },
  trade: { name: 'Energy bills & travel', links: ['power', 'petrol'] },
};
export function recipeEvidence(id, r) {
  const sources = [];
  if (r.heat) sources.push('ipcc');
  if (['sun_adobe', 'roof_adobe', 'season', 'fibres', 'biomass', 'air_clay', 'briquettes'].includes(id))
    sources.push('inmet', 'fao');
  if (id === 'sun_adobe' || id === 'roof_adobe') sources.push('adobe');
  if (id === 'compress' || id === 'walls') sources.push('blocks');
  if (id === 'air_clay' || id === 'tiles') sources.push('bricks');
  if (id === 'earth') sources.push('digging');
  if (id === 'wood') sources.push('trees');
  if (['vegetables', 'greenhouse'].includes(id)) sources.push('lettuce', 'cycle');
  if (id === 'quintal_harvest') sources.push('forest');
  if (id === 'eggs') sources.push('hens');
  if (id === 'milk') sources.push('goats');
  if (r.kind === 'solar-dryer') sources.push('dryer');
  if (r.kind === 'seed-house') sources.push('seeds');
  return {
    sources,
    basis: sources.length
      ? 'Published context or proxy. Batch labour, conversion factors and losses are estimates.'
      : 'Scenario estimate. No measured production rate for this recipe.',
  };
}
