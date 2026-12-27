// Habitat and activity are simplified encounter rules for this miniature plot.
// Notes describe real animals. A guide entry can represent a group of species.
export const habitatNames={
 crown:'Tree canopy',wood:'Connected woodland',plain:'Open ground',bank:'River margin',
 river:'Fresh water',sea:'Ocean shore',flower:'Flowers',air:'Open sky',nest:'Nesting tree',crop:'Garden edge'
};
export const periods={day:'Daylight',twilight:'Dawn and dusk',night:'Night',rain:'After rain',sun:'Dry daylight',any:'Any hour'};
const all='AMTPCD';
const ranges={amazonia:'A','mata-atlantica':'M',pantanal:'T',pampa:'P',cerrado:'C',caatinga:'D'};
export const fauna={};
function add(id,name,local,range,habitat,period,role,note,rare=false){
 fauna[id]={id,name,local,range,habitat,period,role,note,rare};
}
add('macaw','Scarlet macaw','Araracanga','A','air','day','Seed eater','A hinged upper bill helps crack hard seeds. Listen for pairs calling over the canopy.');
add('toucan','Toucan','Tucano','AMTC','crown','day','Seed disperser','A long bill reaches fruit on slender branches. Swallowed seeds can travel beyond the parent tree.');
add('sloth','Three-toed sloth','Preguiça','AM','crown','any','Leaf eater','Curved claws hook over branches. Slow movement suits a diet of leaves that take a long time to digest.',true);
add('howler','Howler monkey','Bugio','AMTC','crown','twilight','Seed disperser','A throat bone amplifies the call. A grasping tail anchors the monkey while it reaches for leaves or fruit.');
add('boto','Amazon river dolphin','Boto-cor-de-rosa','A','river','day','Fish hunter','A flexible neck helps this mammal turn among flooded trees. Watch for the back breaking the surface to breathe.',true);
add('capybara','Capybara','Capivara','AMTPC','bank','any','Grazer','Eyes, ears and nostrils sit high on the head. A swimmer can keep them above water while hiding most of its body.');
add('jabiru','Jabiru','Tuiuiú','ATC','bank','day','Wader','This stork sweeps its heavy bill through shallow water. Large trees support its enormous stick nests.');
add('caiman','Yacare caiman','Jacaré-do-pantanal','T','river','any','Aquatic predator','A muscular tail propels the animal. The ridges on its back are bony plates beneath the scales.');
add('otter','Giant otter','Ariranha','AT','river','day','Fish hunter','Family groups fish and defend river stretches together. Each otter has a distinctive pale throat patch.',true);
add('rhea','Greater rhea','Ema','PTC','plain','day','Seed disperser','This flightless bird spreads its wings to turn while running. The male incubates eggs and looks after the chicks.');
add('deer','Pampas deer','Veado-campeiro','PTC','plain','twilight','Browser','Open grasslands provide tender shoots. Replacing native grassland with dense forest can also remove habitat.',true);
add('armadillo','Six-banded armadillo','Tatu-peba','PTCD','plain','any','Soil digger','Strong front claws dig for food. Flexible bands let the body bend beneath the armour.');
add('owl','Burrowing owl','Coruja-buraqueira','PMTCD','plain','twilight','Insect hunter','Look for long legs and a low perch. This owl shelters and nests in underground burrows.');
add('tamarin','Golden lion tamarin','Mico-leão-dourado','M','crown','day','Seed disperser','Wild populations are restricted to part of Rio de Janeiro’s Atlantic Forest. Long fingers probe bark for hidden insects.',true);
add('coati','South American coati','Quati','AMTC','wood','day','Seed disperser','A flexible nose turns over leaf litter. The ringed tail helps with balance when climbing.');
add('hummer','Hummingbird','Beija-flor',all,'flower','sun','Pollinator','Wings sweep back and forth to hover. Pollen can stick to the forehead as the bill reaches nectar.');
add('wolf','Maned wolf','Lobo-guará','CT','plain','twilight','Seed disperser','Long black legs lift the body above tall grasses. The wolf eats small animals and fruit such as lobeira.',true);
add('anteater','Giant anteater','Tamanduá-bandeira','ATC','plain','twilight','Insect hunter','It opens insect nests with curved claws, then flicks a long sticky tongue through the tunnels.',true);
add('seriema','Red-legged seriema','Seriema','CPD','plain','day','Ground hunter','Listen for a carrying duet. A small crest rises over the bill, and long red legs chase insects through grass.');
add('cavy','Rock cavy','Mocó','D','plain','twilight','Browser','Rock crevices provide cool shelter. Small groups emerge to nibble leaves, bark and fruit.');
add('parakeet','Caatinga parakeet','Periquito-da-caatinga','D','air','day','Seed eater','A short hooked bill handles fruit and seeds. Tree cavities and arboreal termite nests provide nesting sites.');
add('lizard','Tegu','Teiú','MDTCP','plain','sun','Omnivore','Basking warms the muscles of this reptile. Its forked tongue carries scent particles to a sensory organ.');
add('firefly','Fireflies','Vaga-lumes',all,'bank','night','Night signalling','Flashes are chemical signals. Many fireflies use timed patterns to locate mates. Dark margins keep the signals visible.');
add('frog','Tree frog','Perereca',all,'bank','rain','Insect hunter','Rain fills breeding pools and stimulates calling in many species. Toe pads help these frogs hold onto wet leaves.');
add('fish','Freshwater fish','Lambaris',all,'river','any','Aquatic food web','Schools turn together to confuse predators. Streamside vegetation provides shade and catches soil before it enters the water.');
add('bee','Stingless bee','Abelha sem ferrão',all,'flower','sun','Pollinator','Native social bees carry pollen between flowers. Different crops need different pollinators, and wind pollinates maize.');
add('nestbird','Nesting songbird','Sabiá',all,'nest','day','Seed disperser','A fork in a tree supports a cup of fibres and twigs. Adults carry food to the nest and can disperse fruit seeds.');
add('butterfly','Butterfly','Borboleta',all,'flower','sun','Pollinator','Adults sip nectar, but caterpillars often need particular host plants. A flower bed alone may miss half the life cycle.');
add('dragonfly','Dragonfly','Libélula',all,'bank','sun','Insect hunter','The flying adult hunts above water. The juvenile lives underwater and catches prey with a hinged lower lip.');
add('ant','Leafcutter ants','Saúvas',all,'crop','day','Fungus gardener','The leaf fragments feed a fungus cultivated underground. The colony eats its fungal crop.');
add('crab','Ghost crab','Maria-farinha',all,'sea','twilight','Shore scavenger','Sideways steps carry this pale crab quickly back to its burrow. Its tunnels mix and aerate beach sand.');
add('gull','Gull','Gaivota',all,'sea','day','Coastal forager','Long wings catch rising air along the shore. Natural wrack shelters small animals that provide food.');
add('sandpiper','Sanderling','Maçarico-branco',all,'sea','day','Seasonal migrant','These small Arctic breeders follow retreating waves for invertebrates. Many travel thousands of kilometres to South America.');
export const speciesFor=(biome,coast)=>Object.values(fauna).filter(f=>f.range.includes(ranges[biome])&&(f.habitat!=='sea'||coast==='ocean'));
export const MIGRANTS=['sandpiper','nestbird'];
export function inSeason(id,month){
 if(id==='sandpiper')return month>=8||month<=3;
 if(id==='nestbird')return month>=7||month<=1;
 return true;
}
