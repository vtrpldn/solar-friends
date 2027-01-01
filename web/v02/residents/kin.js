// How old everyone is, and the relatives who come with them. Authored characters; the rules
// about what age means are in weekend/family.js, the reasons in docs/families.md.
import {CAST,KIN} from './roster.js';

// Whole years on the village's first day.
const AGES={
  iara:34,bento:41,luz:36,caua:29,nina:31,joana:47,davi:38,marina:33,rafael:30,teresa:61,
  miguel:58,camila:34,antonio:67,yara:45,gabriel:27,helena:52,pedro:55,rosa:49,mateus:39,beatriz:31,
  clara:7,tomas:4,ravi:9,nair:82,alcides:76,
};
// Birthdays are spread over the year. A baby's age is given in days.
const dayOfYear=id=>((CAST.includes(id)?CAST.indexOf(id):CAST.length+KIN.indexOf(id))*53+12)%365;
// The day each was born, counted from the village's first day, so nearly always negative.
export const BORN={...Object.fromEntries(Object.entries(AGES).map(([id,age])=>[id,dayOfYear(id)-365*(age+1)])),lia:-270};
// Who can carry a child. Everyone else can be a parent to one.
export const CARRIES=['iara','luz','nina','marina','camila','beatriz'];
export const MEN=['bento','caua','davi','rafael','gabriel','mateus','miguel','pedro','antonio'];

// Each comes with the person they belong to. `to` is what the newcomer calls them.
export const RELATIVES={
  clara:{with:'davi',to:'daughter',role:'Schoolgirl',likes:'the goats',
    bio:'Asks every animal its name and answers for it. Collects feathers in a biscuit tin.'},
  tomas:{with:'camila',to:'son',role:'Four years old',likes:'puddles',
    bio:'Runs everywhere. Keeps one pocket for stones and the other for snails.'},
  lia:{with:'beatriz',to:'daughter',role:'Baby',likes:'singing',
    bio:'Nine months old when the village began. Stops crying for a drum.'},
  ravi:{with:'teresa',to:'grandson',role:'Schoolboy',likes:'riddles',
    bio:'Lives with his grandmother. Draws maps of places that do not exist yet.'},
  nair:{with:'rosa',to:'mother',role:'Retired seamstress',likes:'company at the table',
    bio:'Sewed for half of São Luís. Walks slowly, hears everything and knows when the beans are done.'},
  alcides:{with:'pedro',to:'father',role:'Retired railwayman',likes:'a game of dominoes',
    bio:'Worked thirty-eight years on the railway. Still wakes for the early train.'},
};
export const familyOf=id=>Object.keys(RELATIVES).filter(k=>RELATIVES[k].with===id);
// Names for children born in the village, in turn.
export const BABY_NAMES=KIN.filter(id=>!RELATIVES[id]);

// The two older relatives are full characters, with the same fields a newcomer has.
export const ELDERS={
  nair:{origin:'Maranhão',role:RELATIVES.nair.role,traits:['Warm','Observant','Traditional'],strengths:['kitchen','weaving'],
    interests:['stories','food','community'],favorite:'picnic-table',course:'Mending clothes',craft:'basketry',
    letter:RELATIVES.nair.bio,history:'Nair raised four children on a sewing machine by the window. When the last house got too quiet she told Rosa she would go wherever the pot was biggest.',
    wish:'A table long enough for everybody who turns up.',flaw:'I say I am fine when I need an arm to hold.',
    question:'Who taught you to cook?',reply:'I burnt rice until I was thirty.',
    motivation:'A house with people in it keeps me young.',fear:'Becoming a chore for the people who love her.',
    voice:{company:'Sit down, I won’t bite.',tired:'These legs have done enough for today.',rain:'My knees knew before the clouds did.',hunger:'Is there any caldo left?'}},
  alcides:{origin:'Rio Grande do Sul',role:RELATIVES.alcides.role,traits:['Steady','Humorous','Early riser'],strengths:['workshop','shed'],
    interests:['stories','making','community'],favorite:'domino-pavilion',course:'Sharpening tools',craft:'repair',
    letter:RELATIVES.alcides.bio,history:'Alcides kept the line between Pelotas and Bagé running until it closed. Pedro learnt to fix things by holding the lamp for him.',
    wish:'A covered bench where I can beat my son at dominoes.',flaw:'I do a job the old way even after I have seen the new one.',
    question:'Do you hear that hinge?',reply:'A drop of oil and it will keep a secret.',
    motivation:'I like to see a day start on time.',fear:'Sitting in a chair facing a wall.',
    voice:{company:'I’ll deal. You can lose first.',tired:'End of the line for me today.',rain:'Good weather for trains.',hunger:'A piece of bread and some cheese, tchê.'}},
};
