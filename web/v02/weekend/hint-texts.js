// What each system does, in two or three short sentences. hints.js shows these behind the ⓘ buttons.
//
// Say what the screen does not already say: causes, limits and what to do about them. Take every
// number from the constant the simulation uses, so a hint cannot fall behind a rule. `text` gets the
// village state. `story` marks rules that Sandbox leaves out. A finished building shows the hint
// BUILDING_HINTS gives for its kind. scripts/verify-v02-hints.mjs checks the ids and the length.
import {amount} from './amounts.js';
import {brl} from './money.js';
import {DAY, HOUR} from './weather.js';
import {REACH, LINE_KINDS, metres} from './utility-lines.js';
import {SERVICE_AT} from './sanitation.js';
import {CALCADAO, GRID_POWER, WELL_RECOVERY, SEWAGE_TREATED, BATTERY_RATE} from './infrastructure.js';
import {CREDIT_VALUE, GRID_TARIFF} from './economy-reference.js';
import {COLD_STORAGE, FOOD_SAFE} from './food-preservation.js';
import {FOOD_DAYS} from './food-storage.js';
import {SITTINGS} from './food-policy.js';
import {OVERHAUL_BELOW, BREAKS_BELOW, serviceRule} from './asset-upkeep.js';
import {LEAKS_BELOW} from './wear-effects.js';
import {HUNGRY_HOURS} from './goat-escapes.js';
import {OPENS, CLOSES, IN_RAIN} from './honesty-stall.js';
import {SWAP_OPENS, SPARE_SEEDS} from './swap-corner.js';
import {LABEL_DAYS} from './shared-fridge.js';
import {SEEDS_NEEDED, KEEP_SEEDS} from './own-plots.js';
import {FARMS, SEED_FARM, FENCE_DAYS} from './neighbours.js';
import {LAST_CHECK_IN, REVIEWS_KEPT, LETTER_DAYS as GUEST_LETTER_DAYS} from './guest-stays.js';
import {LETTER_DAYS, HELPER_PACE, RAIN_PACE, COURSE_GAP_DAYS} from './village-life.js';
import {FRIEND_HOURS, CLOSE_HOURS} from './friction.js';
import {SPEAK_UP, ILL_PACE, LOW_PACE, TENT_DAYS, QUIET_DAYS} from './wellbeing.js';
import {QUESTIONS, noticeDays} from './roda.js';
import {TIRED_AFTER, ILL_AFTER_LACK} from './diet.js';
import {RISK, REDRESS, STITCH_WITHIN, HERBS_READY} from './health.js';
import {DREAM_GAP} from './dreams.js';
import {WORKDAY_START, WORKDAY_END, WORKDAY_HOURS, MOVING_DAYS} from './simulation.js';
import {SKILL_HOURS} from './resident-decisions.js';
import {ANIMAL_RATIONS, PASTURE_CAPACITY, RAISING, RANGING, HERD_SIZE, MANURE_CAPACITY, raisingDays} from './animal-care.js';
import {CLUTCH} from './herds.js';
import {LEGUME_CREDIT} from './cultivation.js';
import {BIOLOGY} from './biological-production.js';
import {POLLINATION, FRUIT_SET, PEST_CONTROL} from './nature-benefits.js';
import {RIVER_DECLINE, RIVER_RECOVERY} from './ecology.js';
import {EARTH_RATE, HAND_LIMIT} from './earthworks.js';
import {STEEPEST} from './slope.js';
import {REPAIR_AT} from './craft-needs.js';
import {BORROW, RETURN} from './seed-house.js';
import {INVITE_HOURS} from './venue-feel.js';
import {FISHING} from './marine.js';
import {TRADE_RULES} from './physical-trade.js';
import {BOGS} from './track-works.js';
import {BANK, CUSHION, LEND_DAYS, PARTS} from './resident-money.js';

const percent = share => Math.round(share * 100) + '%';
const hour = h => String(h).padStart(2, '0') + ':00';
const years = days => amount(days / 365);
const firstCrop = id => years(BIOLOGY[id].establish + BIOLOGY[id].days);

export const HINTS = {
  // Almanac and Systems pages
  overview: {title: 'Village overview', text: () => [
    'Everything here is read from the village as it stands. Goals unlock nothing and can be met in any order.',
    'The seven-day outlook counts rostered shifts, groceries, crops about to ripen, agreed sales and bills. It leaves out new building, so check it before you start one.']},
  directory: {title: 'Buildings', text: () => [
    'A building works when residents can walk to it, it has the supplies, power or water it needs, and it is switched on.',
    'Shelves close to where people live and work save them walking.']},
  finances: {title: 'Money', story: true, text: () => [
    'Money comes in from work in town, courses, weekend guests, surplus sales and shared energy credits. It goes out on groceries, materials, transport and grid power.',
    'Residents build without pay. Growing food and making parts here saves cash but takes their time.']},
  food: {title: 'Food', story: true, text: s => [
    `Each resident eats three portions a day, so this village needs ${s.people.length * 3}. Crops, eggs and milk become meals in a kitchen.`,
    `Food spoils: ingredients keep ${FOOD_DAYS.food} days and cooked meals ${FOOD_DAYS.meals}. Dried provisions last for months.`]},
  power: {title: 'Power', text: () => [
    'Solar works by day and fades under cloud. River power follows the flow of water. Whatever is left over charges batteries, then goes to the grid if connected.',
    `Finished buildings within ${metres(REACH.power)} m join up by themselves and pass power along. Farther ones need a cable or their own generation.`]},
  water: {title: 'Water and sanitation', text: () => [
    'Clean water comes from rain, wells and the river. A cistern or tank keeps it close, so residents walk less.',
    `Used water has to go somewhere too. Reed beds take greywater; banana beds and biodigesters take sewage. A full tank closes the toilet or washbasin. Pipes join buildings within ${metres(REACH.pipe)} m.`]},
  resources: {title: 'Resources', text: () => [
    'Supplies arrive at the receiving crates. Residents carry them to shelves, workshops and building sites in their free time.',
    'Stock marked for a project or a sale is reserved, so available can be lower than what you see on the shelves.']},
  items: {title: 'Items and equipment', story: true, text: () => [
    'Tools are shared. A resident takes one when a job needs it and puts it back afterwards.',
    `Use wears tools out. Residents repair them at ${percent(REPAIR_AT)} wear if crafting is automatic and the parts are in store.`]},
  crafting: {title: 'Crafting', text: () => [
    'A batch needs its materials, a free workplace and a resident with time. Missing parts can be made first or bought.',
    'With automatic crafting on, residents make what planned work needs. They buy missing supplies only within the daily amount you set.']},
  neighbours: {title: 'Neighbours', text: () => [
    'Three farms share your road and count days of work lent and returned. Each lends its people once, twice after you return a day or feed them at a festa.',
    `In their busy weeks, or for ${FENCE_DAYS} days after a storm, they ask for hands. If you ignore a call for days you owe, they stop lending.`]},
  journal: {title: 'Naturalist’s Journal', text: () => [
    'Animals are surveyed every game hour. Which ones come depends on trees, water, season and time of day.',
    `Wildlife gives back. Pollinators can add up to ${percent(POLLINATION.pumpkin)} to pumpkins and ripen orchards up to ${percent(FRUIT_SET.fruit)} faster. Insect hunters add up to ${percent(PEST_CONTROL)} to open beds.`]},

  // Village needs and time
  'village-needs': {title: 'Village needs', text: () => [
    'The big number is what the village can use now. The small one beside it is the change per hour, measured over the last game hour.',
    'Select a reading to see what feeds it and what drains it.']},
  time: {title: 'Time', text: s => [
    `One game day takes about ${Math.round(DAY / 60)} minutes at 1×.`,
    `Residents start new jobs between ${hour(WORKDAY_START)} and ${hour(WORKDAY_END)}, up to ${WORKDAY_HOURS} hours a day. Rain stops routine outdoor work.`,
    ...(s.mode === 'sandbox' ? [] : ['Nobody has fixed days off. After a week or two of full days, residents take a day for themselves.'])]},
  weather: {title: 'Weather', text: () => [
    'Rain fills cisterns, waters open beds and tops up the river and groundwater. It also pauses building. Cloud cuts solar power.',
    'Strong storms can damage buildings and crops and cut the grid. The forecast warns a day ahead. Choose there how the village prepares for every storm. Nearby trees break the wind.']},
  'advance-days': {title: 'Advance days', text: () => [
    'Residents carry on with their work and needs while the days pass. Nothing is paused or protected.',
    'Before a long skip, check food, water and money, and choose what should stop it early.']},

  // Food
  cooking: {title: 'Kitchen policy', story: true, text: () => [
    'Residents cook until the fresh target is met, then make dried provisions. They use what spoils today first, then vary the pot.',
    `Without a powered fridge a kitchen cooks at most ${amount(SITTINGS)} days ahead, whatever the target says, so meals are eaten before they spoil.`]},
  diet: {title: 'What people eat', story: true, text: () => [
    `A day counts for a food group once someone has a helping of it. Groceries hold a bit of everything; your own harvest is only what you grow.`,
    `Eating the same for days sours the mood. After ${TIRED_AFTER} days people tire, and after ${ILL_AFTER_LACK} they fall ill. Mostly vegetables also leaves them hungry sooner.`]},
  health: {title: 'Health and care', story: true, text: () => [
    `Most accidents happen in work people are new to (${RISK.new} times likelier), when they are worn out, or in the rain. Colds come home from town.`,
    `A cut needs a clean dressing every ${REDRESS / DAY} days. A deep one needs stitches within ${STITCH_WITHIN / HOUR} hours, free at the health post in town.`]},
  'cold-storage': {title: 'Refrigeration', story: true, text: () => [
    `A fridge in the kitchen holds ${COLD_STORAGE.litres} L. Food inside ages at ${percent(COLD_STORAGE.agingRate)} of the usual speed while it has power.`,
    `A food safe needs no power. It slows ageing to ${percent(FOOD_SAFE.agingRate)}.`]},
  spoilage: {title: 'Spoilage', story: true, text: () => [
    'Every batch has its own date. Residents eat food in its last hours first, then what they have not had lately. Spoiled food becomes organic waste for compost.',
    'If a batch is about to expire, cook it, dry it or sell it.']},

  // Power and water
  grid: {title: 'Electricity from town', story: true, text: () => [
    `The village uses its own power first and buys the rest at ${brl(GRID_TARIFF)} per kWh. Staying connected costs a monthly minimum even if you use nothing.`,
    'The grid can fail, more often in storms. Solar and batteries keep working during a cut.']},
  credits: {title: 'Energy credits', story: true, text: () => [
    `Power you send out becomes credits. When the bill closes, each kWh takes ${brl(CREDIT_VALUE)} off what you bought above the ${GRID_POWER.minimumKwh} kWh minimum.`,
    'Unused credits stay banked, or neighbours pay for them if you share.']},
  'power-priority': {title: 'Who gets power first', text: () => [
    'Each building can be essential, normal or spare power only. Set it on the building itself.',
    `Essential ones are served first and may use the backup. Spare ones never drain batteries. A battery gives at most ${percent(BATTERY_RATE)} of its capacity an hour.`]},
  watershed: {title: 'River and groundwater', text: () => [
    'Rain feeds both. Part of it soaks in and returns to the river slowly, which is why the river keeps flowing in the dry season.',
    'All wells share one groundwater reserve. If you draw it faster than rain refills it, every well slows down.']},

  // Money and work
  spendable: {title: 'Available for building', story: true, text: () => [
    'This is savings minus fuel for trips already set aside and minus your cash reserve, which food and bills may still use.',
    'One drive brings back everything on order that fits in the car, except food, so the fare is paid once.']},
  'town-shifts': {title: 'Weekday shifts', story: true, text: () => [
    'Wages are the steadiest income, but someone in town cannot build, cook or farm that day. They come home tired.',
    'Residents take paid days by themselves when they need money for their contribution or for food. You can cancel one, or untick it here.']},
  sharing: {title: 'Sharing what we earn', story: true, text: () => [
    'Wages start out as each person’s own. Whoever cannot pay their contribution by Sunday evening goes to town to earn it, so a higher one leaves fewer hands here. The ill and new arrivals are excused.',
    'With one purse the village gets every wage, but nobody has money to lend or to buy their share with.']},
  'own-money': {title: 'What each of us has', story: true, text: () => [
    `The founders put in the first savings in equal shares. Newcomers pay the same sum bit by bit, from what they have over ${brl(CUSHION / 100)}. After that they pay for the home they live in.`,
    `Whoever leaves gets back what they put in, over ${PARTS} months. Own money also buys small treats in town.`]},
  loans: {title: 'Borrowing', story: true, text: () => [
    `Residents lend without interest and wait at least ${LEND_DAYS} days. If food money runs out, they lend for that by themselves.`,
    `The credit cooperative wants ${BANK.records} days of accounts, and instalments of at most ${percent(BANK.incomeShare)} of what the village earns. Late ones cost a fine and more interest.`]},
  budgets: {title: 'Spending limits', story: true, text: () => [
    'These limits hold back what residents buy and use on their own, so one bad day cannot empty your savings.',
    'If a limit is too low, repairs wait. A job that costs more than a whole day’s limit never starts.']},
  upkeep: {title: 'Upkeep', story: true, text: () => [
    'Buildings and machines wear with time. Worn pumps, panels and kitchens do less work.',
    `Roofs leak below ${LEAKS_BELOW}% condition, an overhaul is needed below ${OVERHAUL_BELOW}%, and pumps and generators stop below ${BREAKS_BELOW}%.`]},
  'work-priorities': {title: 'Work priorities', text: () => [
    'These decide which kind of job is picked first when several are waiting. Hunger, thirst and tiredness always come before work.',
    'Reserved workers stay on that kind of job as long as there is any.']},
  'farm-track': {title: 'The farm track', text: () => [
    `Rain turns bare earth to mud, and each passing wheel deepens the ruts. Cars sink in where ruts pass ${BOGS.rut / 10} cm on wet ground. A loaded truck gives up sooner.`,
    `Drains dry the ground faster. Gravel spreads the load. Earth is packed only when dry. Grass takes back a track nobody drives on.`]},
  selling: {title: 'Selling surplus', story: true, text: () => [
    `Goods travel to town and are paid for on arrival. A car carries up to ${TRADE_RULES.cargoKg} kg, so full trips waste less fuel.`,
    'Each buyer takes a limited amount a day and pays less for every extra batch. Spreading sales over several days earns more.']},

  // Neighbours
  mutirao: {title: 'How a mutirão works', text: () => [
    `Each neighbour works at ${percent(HELPER_PACE)} of a resident’s pace, and rain cuts that to ${percent(RAIN_PACE)}. They cannot work without materials.`,
    'Every neighbour who comes is a day of work you owe their farm, even if materials were missing or lunch ran out. A farm in its own harvest sends nobody.']},
  course: {title: 'How courses work', text: () => [
    'Each course taught well brings more people to the next. They pay after the class, and more if lunch is served.',
    `If the teacher misses too much of the class, the fees go back. The region fills one course every ${COURSE_GAP_DAYS} days.`]},
  festa: {title: 'How festas work', text: () => [
    'An evening of company and fun for everyone who comes. A farm that has eaten at your table lends more hands afterwards.',
    `Guests who go home hungry remember it. A festa with neighbours also brings one more letter a week for ${LETTER_DAYS} days.`]},
  guests: {title: 'How weekend guests work', text: () => [
    `They book midweek, walk in from the road, use your water and toilets, and pay when they leave. Beds not made by ${hour(LAST_CHECK_IN)} on Friday send them home.`,
    `Bookings follow the last ${REVIEWS_KEPT} reviews. Guests are fed only when a plate is left for every resident. A guest who enjoyed it may write to join within ${GUEST_LETTER_DAYS / 7} weeks.`]},
  roda: {title: 'How the roda works', story: true, text: s => s.commons ? [
    'A new resident, a home someone lives in, one expense above your limit, a field the tanks cannot water or a change to the agreement goes to the friends. The rest happens at once.',
    'They sit down at 18:00 that evening, or at Sunday’s roda. More than half must come. If nobody objects, it goes ahead by itself.'] : [
    'Adopt an agreement to decide the weightiest things together.',
    `Anyone who has lived with a problem for ${SPEAK_UP} hours can raise it on Sunday. Up to ${QUESTIONS} questions come to you.`,
    `If a need stays unmet and unanswered for weeks, someone may give notice: ${noticeDays('food')} days for food or water, ${noticeDays('rest')} for other needs.`]},
  invitations: {title: 'New residents', text: () => [
    'People who write look around before they accept. They want a free bed, food, water, a working toilet and residents who are content.',
    `In Story they move in ${MOVING_DAYS} days later. Each one eats three more portions a day and brings skills of their own.`]},

  // Nature
  population: {title: 'Population index', text: () => [
    'This estimates how well the land suits this animal now. It moves slowly: planting trees or cleaning a pen shows over weeks.',
    `River life falls within about ${RIVER_DECLINE} days of pollution and needs around ${RIVER_RECOVERY} to come back.`]},

  // Residents
  residents: {title: 'Residents', text: () => [
    'Residents choose their own jobs. They weigh your priorities, what they are good at and enjoy, how tired they are and how far it is.',
    'You steer them by planning buildings, setting priorities and keeping their needs met.']},
  needs: {title: 'Needs', text: () => [
    'Needs fall through the day, some faster while working. Residents stop to eat, drink, wash or rest when one gets low.',
    'If a bar stays low, look for what is missing: food in store, water nearby, a free toilet, a bed or company.']},
  mood: {title: 'Mood', story: true, text: () => [
    `Mood drops when a problem lasts for hours, not from one missed meal. Having no leisure place starts to wear on people after day ${QUIET_DAYS}, living in a tent after day ${TENT_DAYS}, and eating the same things within days.`,
    `Very unhappy residents work at ${percent(LOW_PACE)} pace. Long hunger, thirst or exhaustion can make someone ill, at ${percent(ILL_PACE)} pace.`]},
  dreams: {title: 'Personal hopes', text: () => [
    'Each resident hopes for something, such as a building, a friend or a skill. It comes true when the village really has it.',
    `It brings a happy day and a memory. The next hope comes at least ${DREAM_GAP} days later.`]},
  housing: {title: 'Homes', text: () => [
    'Give each resident a permanent bed when you can. Friends and people with similar bedtimes share a home best.',
    'Housemates grow closer. If one often comes in late, the others wake up and may fall out with them.']},
  skills: {title: 'Practical skills', text: () => [
    `Skills grow with hours of hands-on work: the first level takes ${SKILL_HOURS[1]}, the second ${SKILL_HOURS[2]} in all. Each level makes that work a little faster.`,
    'Working on the same job as someone more experienced speeds up learning.']},
  friendship: {title: 'Friendship', text: () => [
    `Friendship is time spent together: about ${FRIEND_HOURS} hours to become friends and ${CLOSE_HOURS} to be close. It never fades and does not change how fast people work.`,
    'Shared meals, evenings and venues give people that time.']},

  // Map lenses
  'walk-access': {title: 'The way from the supplies', text: () => [
    'This is the way residents walk, measured in metres. They choose the quickest one: paved paths first, then worn tracks, and around steep ground, buildings and water.',
    'Building in the way, a new path or mud on the farm track can change it. A closer shelf saves more walking than a shortcut.']},
  'walk-comfort': {title: 'The ways from home', text: () => [
    'Residents wash, use the toilet and relax at the nearest open place they can walk to. Full tanks send them further.',
    'For meals they weigh the walk against what is on the shelf: food about to spoil, or something they have not had lately.',
    'The distance is the way they walk from the front door, not a straight line.']},

  // Building and land
  building: {title: 'How building works', text: s => [
    ...(s.commons ? ['A costly building is pegged out until the evening meeting.'] : []),
    'Placing a building makes a plan. Residents carry every load to the site, then put it up. Missing materials are bought if village auto-buy is on.',
    'Sites close to the stores need less walking. Think of power and water too: far from both, it needs its own line.']},
  goals: {title: 'Goals', text: () => [
    'Goals are suggestions. They unlock nothing, and any order works.',
    '“Do this next” puts a building at the front of the build queue, the same as pressing it there. “Undo” hands the choice back to the residents.']},
  alerts: {title: 'Alerts', text: () => [
    'Small problems often sort themselves out, so most alerts wait until one has lasted a while for the same people or place.',
    'When it ends, a banner says “Resolved” and the alert moves to that tab.']},
  'build-queue': {title: 'What gets built first', text: () => [
    'Your own order always wins. After that come shortages of water, food, beds, toilets and power, then missing basics, then everything else. Wilting crops count as a water shortage.',
    'A building that another one depends on goes just before it. Between similar jobs, residents pick by taste and skill. If a site waits for materials, builders start the next one.']},
  construction: {title: 'Deliveries and assembly', text: () => [
    'Deliveries counts loads carried to the site. Assembly is the building work, and it starts once every load has arrived.',
    'If a site stands still, look for missing supplies, a blocked path, rain or residents who are busy elsewhere.']},
  terrain: {title: 'Shaping the land', text: () => [
    `Building on a slope needs levelling. Residents dig up to ${HAND_LIMIT} m³ by hand; more than that takes a backhoe at ${brl(EARTH_RATE)} per m³.`,
    `Walking over steep ground takes ${amount(STEEPEST)} times as long, so gentle routes save time every day.`]},
  'stock-target': {title: 'Automatic batches', text: () => [
    'Set how much to keep, and residents start a new batch whenever stock falls below it.',
    'The building keeps to this one recipe while the target is on. Recipes that use ready food leave a day of meals in store.']},
  shelves: {title: 'Local shelves', text: () => [
    'Residents stock these from the receiving crates when they have time, so supplies wait where they are used.',
    'Pausing stops new stock. What is already here can still be taken.']},

  // Farming and animals
  soil: {title: 'Soil', text: () => [
    'Dry or poor soil slows growth, and a long drought lowers the harvest for good. Leaving residues as cover keeps moisture in.',
    `Compost restores fertility. So do beans and cowpeas, up to ${percent(LEGUME_CREDIT)} for the next crop if it is not a legume.`]},
  'crop-care': {title: 'Planting and care', text: () => [
    'Residents prepare, sow, water and harvest on their own. These settings decide what they plant and which supplies they use.',
    'Dense planting needs more seed and water, and the plants compete with each other.']},
  troughs: {title: 'Troughs', story: true, text: () => [
    'Animals eat and drink only what is in the troughs. Residents refill them from the pen’s water tank and stored fodder.',
    'Health falls when a trough runs empty, and animals in poor health give less.']},
  pasture: {title: 'Pasture', story: true, text: () => [
    `The paddock holds up to ${PASTURE_CAPACITY} kg of grass. A bare one needs about a month of rest, longer in dry weather.`,
    'Grazing saves stored fodder but slows regrowth, so take turns between grazing and rest.']},
  ranging: {title: 'Hens outdoors', story: true, text: () => [
    `Ranging hens find ${percent(1 - RANGING.feed)} of their own feed and enrich the soil under nearby fruit trees.`,
    `They hide some eggs in the grass, so you collect ${percent(1 - RANGING.eggs)} fewer, and less manure stays in the pen.`]},
  herd: {title: 'A bigger herd', story: true, text: () => [
    'Twice the animals give twice the produce and need twice the feed and water.',
    `Raising your own is slow. ${CLUTCH} eggs hatch in ${RAISING.coop.unborn} days and the hens lay ${raisingDays('coop')} days after setting. Goat kids give milk after ${raisingDays('goat_pasture')} days.`]},
  collection: {title: 'Collection', story: true, text: () => [
    'Residents collect milk and eggs and bring them to the stores. Produce left too long spoils in the pen.',
    `Manure collects up to ${MANURE_CAPACITY} kg and turns into compost. Left in the pen, rain can wash it into the river.`]},

  // Finished buildings, by kind
  solar: {title: 'How solar power works', text: () => [
    'Panels follow the sun: most around noon, little under heavy cloud, nothing at night. The built-in battery carries some of it into the evening.',
    'Dust lowers output, so service matters.']},
  battery: {title: 'How batteries work', text: () => [
    `They store what generators have left over and lose about a tenth of it on the way in. They fill or empty at most ${percent(BATTERY_RATE)} an hour.`,
    'Choose how much to hold back for power cuts on the Power page.']},
  hydro: {title: 'How river power works', text: () => [
    'Output follows the flow of water, day and night. A river runs strongest in the rainy season and weakest at the end of the dry one.',
    'It needs servicing more often than panels.']},
  pump: {title: 'How pumps work', text: () => [
    'A pump lifts water from the riverbank or from a well right beside it, and sends it to connected tanks. Without power it stops.',
    'Its own tank is small. Build a cistern to store what it lifts.']},
  well: {title: 'How wells work', text: () => [
    `A well refills by about ${WELL_RECOVERY} L an hour from the groundwater all wells share, and less in dry regions.`,
    'Residents can carry water from it. A powered pump beside it sends the water on by pipe.']},
  cistern: {title: 'How rainwater tanks work', text: () => [
    'It catches rain from its own cover and from one roof within a few steps. A bigger roof beside it fills it faster.',
    'Size the store for the dry season, when weeks can pass without rain.']},
  calcadao: {title: 'How a cisterna-calçadão works', text: () => [
    `Its ${CALCADAO.area} m² apron catches rain for crops within ${CALCADAO.radius} cells. This water is not for drinking.`,
    'Keep a reserve during the rains so the beds still have water late in the dry season.']},
  greywater: {title: 'How reed beds work', text: () => [
    'Water from kitchens and washing drains here. Plants and gravel clean it enough for nearby crops, not for drinking.',
    'Without somewhere to drain, washbasins and kitchens stop when their tanks fill up.']},
  sewage: {title: 'How sewage treatment works', text: () => [
    `It takes about ${Math.round(SEWAGE_TREATED * 24)} L a day. Toilets close when their tank is full, so more people need more treatment.`,
    'Connected toilets drain by pipe. Residents empty the others by hand. A biodigester also gives cooking gas after some weeks.']},
  toilet: {title: 'How toilets work', text: () => [
    'Solids stay in the tank and urine soaks away. A pipe to a biodigester or banana bed takes both. Nobody can use a toilet with a full tank.',
    `Residents empty a tank once it is ${percent(SERVICE_AT)} full and bury the waste in a covered pit away from water, paths and beds.`]},
  kitchen: {title: 'How kitchens work', text: () => [
    'Residents bring ingredients, water and fuel or power, then cook a batch. With automatic food management they choose the recipe and the moment.',
    `Cooked meals keep ${FOOD_DAYS.meals} day. Dry the surplus or cook smaller batches.`]},
  dryer: {title: 'How the dryer works', text: () => [
    'Sun does the work, so a load takes about two bright days. Cloud and rain slow it, and food can spoil on the trays if it takes too long.',
    'Load it when the forecast is clear.']},
  home: {title: 'How homes work', text: () => [
    'A home has permanent beds and a small pantry, so meals are close at hand. Assign beds in Residents → Work & home.',
    'In a home you design, the walls, roof, openings and furniture change how well people rest. Good rest means slightly faster work the next day.']},
  store: {title: 'How stores work', text: () => [
    'Storage space is shared by the whole village. When it is full, harvests and deliveries have to wait.',
    'Put stores between the entrance and where people work to shorten every trip.']},
  workshop: {title: 'How workshops work', text: () => [
    'One resident makes one batch at a time here. The right tools speed it up, and worn equipment slows it down.',
    'Set a stock target to keep parts coming without ordering each batch.']},
  orchard: {title: 'How orchards work', text: () => [
    `Trees need patience: the first fruit comes about ${firstCrop('fruit')} years after planting, then a harvest roughly every ${BIOLOGY.fruit.days} days.`,
    'Water them in dry spells. Bees nearby help the fruit ripen sooner.']},
  bananas: {title: 'How banana groves work', text: () => [
    `The first bunch takes about ${firstCrop('bananas')} year${firstCrop('bananas') === '1' ? '' : 's'}, then one roughly every ${BIOLOGY.bananas.days} days.`,
    'Bananas are thirsty, so keep water close.']},
  coffee: {title: 'How coffee works', text: () => [
    `A crop to sell, not to eat. It takes about ${firstCrop('coffee')} years to the first harvest, then gives about one a year.`,
    'The town café buys it dried. Bees help it ripen sooner.']},
  quintal: {title: 'How a quintal works', text: () => [
    'Cowpeas grow under fruit trees, sharing shade, soil and water. Mulch from prunings feeds the soil and keeps it moist.',
    'Water from a cisterna-calçadão nearby sees it through dry months.']},
  greenhouse: {title: 'How greenhouses work', text: () => [
    'Crops grow at the same pace all year, away from storms and wild visitors. Rain cannot reach them, so they always need watering.',
    'Good soil and compost matter here as much as outside.']},
  garden: {title: 'How beds and fields work', text: () => [
    'Residents look after the whole cycle, from soil to harvest. Crops grow faster in moist, fertile soil and in the right season.',
    'Ripe crops wait a few days in the bed. Residents pick what the kitchen can use, and groceries wait while there is a harvest to cook.']},
  goats: {title: 'How goats work', story: true, text: () => [
    `${HERD_SIZE.goat_pasture} goats eat ${ANIMAL_RATIONS.goat_pasture.fodder} kg of fodder and drink ${ANIMAL_RATIONS.goat_pasture.water} L a day, and give up to ${ANIMAL_RATIONS.goat_pasture.dailyOutput} L of milk.`,
    'Someone has to feed them every day. A water tank and fodder nearby make that much easier.']},
  gate: {title: 'How goats get out', story: true, text: () => [
    `Goats push through the fence after ${HUNGRY_HOURS} hours with an empty trough. They also slip out if whoever fed them was too tired to latch the gate.`,
    'They eat the nearest beds until someone walks them home. A spring latch closes the gate by itself, and feeding on time does the rest.']},
  hens: {title: 'How hens work', story: true, text: () => [
    `${HERD_SIZE.coop} hens lay about ${ANIMAL_RATIONS.coop.dailyOutput} eggs a day on ${ANIMAL_RATIONS.coop.fodder} kg of feed every ${ANIMAL_RATIONS.coop.days} days.`,
    `Eggs keep ${FOOD_DAYS.eggs} days, far longer than cooked food, which makes them a steady reserve.`]},
  bees: {title: 'How bees work', text: () => [
    'Native bees feed on blossoms around the hive and help orchards, coffee and pumpkins nearby.',
    'Honey comes about once a year, so think of them as helpers first. Flowering trees close by keep them strong.']},
  compost: {title: 'How composting works', text: () => [
    `Manure, crop residues and spoiled food become compost in about ${BIOLOGY.compost.days} days.`,
    'Residents spread it on poor soil. Start early, so it is ready when the first beds run low.']},
  'seed-house': {title: 'How the seed house works', story: true, text: () => [
    'Dry seeds from your own beans, cowpeas, corn and pumpkins instead of buying new packets.',
    `${FARMS[SEED_FARM].name} lends ${BORROW} packets per crop and walks them over the next morning. Give back ${RETURN} after the harvest, or ${BORROW} once you have returned a loan.`]},
  stall: {title: 'How the honesty stall works', story: true, text: () => [
    `People driving past buy from ${hour(OPENS)} to ${hour(CLOSES)}. More stop near the road gate, on weekends, and for fresh food in some variety. Rain keeps ${percent(1 - IN_RAIN)} of them away.`,
    'Nobody minds the box, so some pay short. Residents carry over spare food and bring back the money.']},
  swap: {title: 'How the swap corner works', story: true, text: () => [
    `On Friday afternoon residents set aside spare food, and seeds beyond ${SPARE_SEEDS} packets of a crop. From ${hour(SWAP_OPENS)} on Saturday one of them sits at the table.`,
    'Farms along the road swap for about the same value in town prices, unless there is too much work on their own land. What is left comes home.']},
  'care-room': {title: 'How the care room works', story: true, text: () => [
    'Whoever is hurt or ill rests here instead of at home. Friends bring food, water and clean dressings from the cabinet.',
    'A cold spreads mostly between people who share a room at night, so this also keeps it out of a full house.']},
  herbs: {title: 'How the herb bed works', story: true, text: () => [
    `Guaco can be picked after about ${HERBS_READY} good growing days, then keeps growing back. Rain is enough for it, though it slows when dry.`,
    'A day of tea eases a cough, so work goes better. It does not end the cold any sooner.']},
  fridge: {title: 'How the community fridge works', story: true, text: () => [
    `With power, food keeps ${amount(1 / COLD_STORAGE.agingRate)} times longer, up to ${COLD_STORAGE.litres} L.`,
    `Tidy residents label a portion for up to ${LABEL_DAYS} days. If nothing else is ready somebody may eat it, and that strains things between them. Cook enough and it rarely happens.`]},
  plots: {title: 'How personal plots work', story: true, text: () => [
    `Residents take a plot, choose the crop and tend it only in their free time. They use ${SEEDS_NEEDED} seed packets when at least ${KEEP_SEEDS} are in store, or plant flowers.`,
    'Watering needs a tank with water to spare within 40 m. Harvests go to everyone.']},
  venue: {title: 'How leisure places work', text: () => [
    'Residents come in their free time for fun, company or rest. Each place gives a different mix, and places are limited.',
    `An invitation lasts ${INVITE_HOURS} hours. Friends say no if they are tired, busy or at odds with someone there.`]},
  gathering: {title: 'How gathering places work', text: () => [
    'Residents eat and talk here, and village meetings and the Sunday roda are held here. Company at meals lifts everyone’s social need.',
    'It can also host a festa with the neighbours.']},
  hall: {title: 'How the community hall works', text: () => [
    'It hosts weekend courses, festas and the Sunday roda. Its roof keeps guests coming when it rains.',
    'Plan events in Almanac → Neighbours.']},
  classroom: {title: 'How the classroom works', story: true, text: () => [
    'Residents teach weekend courses here, and visitors pay to join. It is one way to earn without going to town.',
    'Plan a course in Almanac → Neighbours.']},
  pier: {title: 'How fishing works', text: () => [
    'All piers share one stock of fish. It recovers slowly, and more slowly off a polluted river, so extra piers do not mean more fish.',
    `Fish keeps ${FISHING.line_fish.keepDays.food} day, so catch what the village can eat.`]},
};

// One line per kind of finished building. Kinds not listed have nothing hidden to explain.
const VENUES = ['redario', 'casa-jogos', 'cineclube', 'mirante', 'coreto', 'campo-varzea', 'deck-banho', 'atelie', 'reading-room',
  'music-gazebo', 'painting-garden', 'domino-pavilion', 'dance-courtyard', 'exercise-garden', 'volleyball-court'];
export const BUILDING_HINTS = {
  solar_farm: 'solar', 'supply-6': 'battery', hydro: 'hydro', 'water-pump': 'pump', 'groundwater-well': 'well',
  well: 'cistern', 'rain-barrel': 'cistern', calcadao: 'calcadao', wetland: 'greywater',
  banana_treatment: 'sewage', biodigester: 'sewage', eco_toilet: 'toilet', kitchen: 'kitchen', 'camp-kitchen': 'kitchen',
  'solar-dryer': 'dryer', home: 'home', warehouse: 'store', 'covered-storage': 'store', workshop: 'workshop', carpentry: 'workshop', weaving: 'workshop',
  orchard: 'orchard', grove: 'bananas', coffee: 'coffee', quintal: 'quintal', greenhouse: 'greenhouse', garden: 'garden',
  goat_pasture: 'goats', coop: 'hens', apiary: 'bees', compost: 'compost', 'seed-house': 'seed-house',
  'honesty-stall': 'stall', 'swap-corner': 'swap', 'shared-fridge': 'fridge', 'own-plots': 'plots', 'care-room': 'care-room', 'herb-bed': 'herbs',
  square: 'gathering', 'fire-circle': 'gathering', 'community-hall': 'hall', 'outdoor-classroom': 'classroom', 'fishing-pier': 'pier', ...Object.fromEntries(VENUES.map(kind => [kind, 'venue'])),
};
