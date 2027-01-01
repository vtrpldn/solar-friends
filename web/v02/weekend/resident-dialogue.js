import {newcomers as writers} from '../residents/newcomers.js';
import {ELDERS} from '../residents/kin.js';
import {connections,rhythm} from '../residents/roster.js';
import {profileFor} from './resident-personality.js';
const newcomers={...writers,...ELDERS};
// What children say when nobody has asked them anything.
const small={
  hunger:['Is it ready yet?','I’m hungry!','Can I have the crunchy bit?'],hydration:['I’m thirsty.','Water, please!'],
  tired:['I’m not sleepy.','Carry me?'],hygiene:['I’m not dirty. That’s mud.','Do I have to wash?'],company:['Who wants to play?','Come and see!'],
  fun:['What can we do now?','I’m bored.'],rain:['Puddles!','Can I go out in it?'],evening:['One more game.','Tell me the one with the jaguar.'],
  free:['Why is the sky higher here?','I found a snail.','Watch this!'],pantry:['Are there any bananas?'],
  festa:['Watch me dance!','Can I stay up?'],wish:['When I’m big I’ll drive the car.'],built:['Can we play on it?'],
};

// The first person in each key opens the scene. Four beats fit the existing
// greeting, alternating gestures and short goodbye of an 18-second visit.
export const scenes = {
  iara_bento: [
    ['seed drawers', 'Can you make a drawer that smells like nothing?', 'For seeds?', 'How did you know?', 'You shook your pocket.'],
    ['a shady seat', 'Where would you put a bench?', 'Where you keep squatting to look at ants.', 'That obvious?', 'There’s a little dent.'],
    ['taking a day off', 'I checked the same leaf three times today.', 'I once sanded right through a stool.', 'What did you do?', 'Sat on the floor. Took the afternoon off.'],
  ],
  iara_luz: [
    ['their first supper', 'Remember the herbs I brought to the kitchen?', 'You called it a handful.', 'It was!', 'Iara, I used a pillowcase to carry them home.'],
    ['sharing the harvest', 'Who gets the first ripe goiaba?', 'The person with the knife.', 'And the second?', 'Also the person with the knife. Cut faster.'],
    ['a family recipe', 'Vó used to save the tender squash tips.', 'With garlic?', 'Garlic and a little cornmeal.', 'Show me the texture. I always make it too thick.'],
  ],
  iara_caua: [
    ['watching the rain', 'See where the ants built up the entrance?', 'Higher than last time?', 'A whole finger higher.', 'Let’s mark it and check after the next rain.'],
    ['watering seedlings', 'I want a drip as soft as dew.', 'Tiny hole in a bottle cap?', 'Would it clog?', 'Almost certainly. Let’s try two caps.'],
    ['learning to notice', 'Can you tell when a tree is thirsty?', 'I’d reach for a meter.', 'Try the soil under the leaves first.', 'Ah. My cheapest instrument yet.'],
  ],
  iara_nina: [
    ['leaf litter', 'Can I keep a messy corner?', 'Define messy.', 'Leaves, twigs, a very busy beetle.', 'Fine. I’ll mark it occupied.'],
    ['saving seeds', 'Vó named beans after whoever gave them to her.', 'Did she write the names down?', 'No. We had to visit people.', 'That might be my favourite filing system.'],
    ['a small experiment', 'What if we leave one strip uncut?', 'And count who visits each side?', 'Will you sit with me?', 'Yes. You count wings. I’ll count legs.'],
  ],
  bento_luz: [
    ['quiet company', 'Mind if I sit here without talking?', 'Do you want me to stop too?', 'No. I like the sound.', 'Good. I’m halfway through a very long story.'],
    ['a proper table', 'How wide should a dinner table be?', 'Can I steal a potato from your plate?', 'If you lean over.', 'Perfect.'],
    ['resting together', 'When did you last eat sitting down?', 'Does leaning on a counter count?', 'I’ll pull up two chairs.', 'Only if you stay in yours too.'],
  ],
  bento_caua: [
    ['the old fan', 'Remember that fan on my workbench?', 'Three speeds. All backwards.', 'You drew a whole wiring diagram.', 'And you turned the blades around.'],
    ['repairing tools', 'Can I borrow a screwdriver?', 'Which size?', 'The one you use to stir paint.', 'I was hoping you hadn’t noticed.'],
    ['teaching a repair', 'Dad made me fix the shop door first.', 'So you could learn hinges?', 'So customers could get in.', 'Excellent feedback loop.'],
  ],
  bento_nina: [
    ['the repair group', 'You invited me to that workshop six times.', 'Seven. You missed a note.', 'I kept the last one.', 'I wondered why you finally came.'],
    ['useful scraps', 'How short is too short to keep?', 'For timber? Two fingers.', 'Even the good stuff?', 'Oh, give it here. I need a doorstop.'],
    ['building together', 'I’d like to try your way this time.', 'I was about to ask you the same thing.', 'Flip a coin?', 'Two small samples. Then we pick.'],
  ],
  luz_caua: [
    ['kitchen inventions', 'Can we run a blender on a bicycle?', 'How thick is the vitamina?', 'Banana. Oats. Possibly peanuts.', 'We’ll need a lower gear.'],
    ['a familiar sound', 'What noise means home to you?', 'A pump switching off.', 'Really?', 'Full tank. Everyone’s back. I can sleep.'],
    ['a dance lesson', 'You count steps when you dance, don’t you?', 'Only until I find the beat.', 'And then?', 'I count how often you step on my foot.'],
  ],
  luz_nina: [
    ['a night off', 'What if I came to dinner as a guest?', 'I’d put your name on a chair.', 'Far from the stove, please.', 'Right beside mine.'],
    ['using the whole fruit', 'Pineapple peel. What do you see?', 'Compost. Unless you have a better offer?', 'Tea with ginger.', 'Tea first. Compost after.'],
    ['making plans', 'What’s on your list after supper?', 'I left a blank space.', 'For me?', 'For whoever convinces me to go dancing.'],
  ],
  caua_nina: [
    ['following water', 'When you look at a slope, what do you see?', 'Where the water ends up. You?', 'How far I’d have to pump it back.', 'Let’s draw those on the same map.'],
    ['a maintenance rota', 'What if I colour-code the valves?', 'What if I can’t tell the colours apart?', 'Different shaped handles?', 'Now I could do it in the dark.'],
    ['sharing skills', 'I keep fixing things before anyone sees.', 'Next time, give me the wrench.', 'Even if it takes twice as long?', 'Especially then.'],
  ],
};

// Each row follows the cast order below. Responses are written for the
// listener, so a change of partner changes the advice as well as the voice.
export const cast=['iara','bento','luz','caua','nina'];
export const voices={
  company:['I’ve been telling things to plants again.','Got a minute to sit with me?','I miss a good long table full of voices.','I could use a second pair of ears.','Could we talk about something off my list?'],
  answer:['I’m all ears. A little earth on them, mind.','I’m here. No hurry.','Come closer. I’ve been saving you a story.','Sure. I can put the puzzle down.','Of course. The list can wait.'],
  relief:['I needed a voice that wasn’t mine.','Took me a while to ask.','It’s nice when someone stays.','I forget how good this feels.','I nearly scheduled this for tomorrow.'],
  tired:['Even my roots feel tired.','I’ve said yes to one thing too many.','I could fall asleep in a noisy kitchen.','Running on the last little bit of charge.','Rest belongs on today’s list.'],
  hunger:['I’m imagining warm beans and farofa.','Time for a proper plate of rice.','I’d eat the crispy rice at the bottom first.','I forgot the fuel for me.','I need lunch before I decide anything.'],
  hydration:['The gardener needs watering too.','A cool cup of water would do.','Water first. Then I can finish my story.','Dry mouth. Message received.','I ought to stop for water.'],
  hygiene:['How did soil get behind my ears?','I could wring the dust out of this shirt.','I need to wash up before I touch a pan.','Time to rinse the grit off.','Clean hands would be a fine start.'],
  fun:['I’d like to watch bees for a bit.','One chapter. Maybe two.','Who’s up for a little forró?','I need a good stretch outside.','I could disappear into a book.'],
  wish:['One day, fruit trees all along a path…','A home with a door that closes softly.','A kitchen where I get to sit down too.','Imagine our own panels catching the sun.','I want a planted bed to treat our wastewater.'],
  built:['Our orchard! I want to learn every tree.','We built a house. I can finally exhale.','We have a kitchen! Who wants the first turn?','Our own solar panels. Worth every bolt.','That treatment bed was worth planning for.'],
  rain:['That smell when the first drops hit soil…','A good day to spot a leaky joint.','Rain always makes me want bolinhos.','Listen. Every roof has a different pitch.','I can trace the runoff without a map today.'],
  pantry:['Can we stretch the stores until harvest?','What can we spare from the pantry?','I need to count portions before I invite anyone.','How many meals do we have left?','Let’s check what food is left first.'],
  free:['What grows in the shade here?','I like the grain in old wood.','Who taught everyone their first recipe?','How far does the river bend?','What could we use twice today?'],
  evening:['I wonder which flowers open at dusk.','A lamp, a book and some quiet…','Supper tastes better with a little gossip.','I like the moment the first lights come on.','Tomorrow can have the rest of my list.'],
  carry:['Careful. Steady as a basket of eggs.','Keep the weight close. Easy.','Who packed this, a giant?','I should design a better cart.','Next time, two smaller loads.'],
  festa:['Save me a turn when the music starts!','All right. Just one dance.','Ó, make some room for the next pair!','I can feel the bass in my heels!','I am officially off the rota!'],
  roda:['Can we share the watering this week?','I’d like help saying when enough is enough.','Who hasn’t had a chance to speak?','Can I show everyone how the pump works?','What should we change about the plan?'],
  course:['Feel the soil under the mulch.','Listen for the change as the joint seats.','Taste it before you reach for the salt.','Follow the cable back to its source.','Start by finding the high ground.'],
  mutirao:['That’s a lot of helping hands!','Two people on the long end, please.','Who’s coming for lunch after the mutirão?','Let’s show the neighbours how this fits.','Has everyone got a job they’re happy with?'],
  play:['I’m getting the hang of this!','Quiet now. A tricky move.','You saw that, right?','Aha. I’ve found your pattern.','One more round?'],
  close:['I trust you with the last seed.','You’re easy to be quiet with.','You know when I need a seat.','You always ask the useful question.','I like that you change my mind.'],
  help:['Want to walk through it with me?','Shall we take it one bit at a time?','Do you want ideas or just company?','Can we try figuring it out together?','What would make today a little easier?'],
  work:['Where would the shade fall by the {site}?','I’d like a closer look at the {site}.','Who else is helping with the {site}?','How could we improve the {site}?','What comes after the {site}?'],
};
export function voice(r,key){
  const n=newcomers[r.id];
  if(n){
    const special={wish:n.wish,built:'We did it! '+n.wish,free:n.question,
      course:n.question,roda:n.wish,fun:'I could use some time at the '+n.favorite.replaceAll('-',' ')+'.'};
    return n.voice[key]??special[key]??voices[key][rhythm(r.id)];
  }
  const own=cast.indexOf(r.id),said=small[key];
  return own>=0?voices[key][own]:said?.[(rhythm(r.id)+(r.idleCycle||0))%said.length];
}

export function needVoice(r){
  if(r.energy<35)return 'tired';
  const needs=r.needs||{};
  return ['hydration','hunger','hygiene','social','fun'].find(k=>needs[k]<35)?.replace('social','company');
}

const issues={food:'pantry',water:'hydration',wash:'hygiene',rest:'tired',social:'company'};
function support(s,r,other,about){
  const issue=needVoice(r) || issues[about] || 'fun';
  if(issue==='company')return [voice(r,issue),voice(other,'answer'),voice(r,'relief'),
    other.friendships?.[r.id]>=64?voice(other,'close'):'Stay a little longer, '+r.name+'.'];
  const reply={
    tired:['Could you take the next bit?','Let’s see what can wait.'],
    hunger:['Let’s make time for a meal.','I’ll sit with you.'],
    hydration:['A water break would help.','Let’s find a drink.'],
    hygiene:['A wash and a minute to myself, I think.','I’ll give you some space.'],
    pantry:['Can we check the stores together?','Yes. Let’s see what will keep.'],
    fun:['A little time to play, I think.','You’ve got my vote.'],
  };
  return [voice(r,issue),voice(other,'help'),...reply[issue]];
}

// These subjects become available once the relevant project exists.
const hopes={
  iara:['the orchard','Which fruit would you reach for first?','Something I can eat straight off the branch.','I vote jabuticaba. Purple fingers for days.','That settles it. We wear old shirts.'],
  bento:['the house','I keep thinking about the front step.','What about it?','Wide enough for two people to sit on.','I’d sit there with you.'],
  luz:['the kitchen','I have one kitchen rule.','Wash as you go?','Whoever cooks gets the first seat.','I’ll save yours.'],
  caua:['solar power','Could you read a solar meter with me?','What am I looking for?','How the numbers change under one cloud.','Let me guess before you tell me.'],
  nina:['the treatment bed','Everyone asks about the banana plants.','What should I ask about?','Where the water goes underneath.','Pencil and paper? Draw it for me.'],
};
for(const [id,n] of Object.entries(newcomers)){
  hopes[id]=[n.course.toLowerCase(),n.question,'What would you look for?',n.reply,'Can I try it with you?'];
}
const weatherTalk=[
  ['rain on the roof','What would you do with a rainy afternoon?','Give myself permission to do nothing.','Are you any good at that?','Terrible. I need the practice.'],
  ['rainwater','How much rain could we catch off one roof?','Depends. How big is your roof?','Big enough for all of us.','I like how you measure things.'],
];
const eventTalk={
  mutirao:['the mutirão','What do you like about a mutirão?','The bit where everyone learns a new trick.','Even the old hands?','Especially the old hands.'],
  festa:['the festa','Will you dance at the festa?','Depends who asks.','I’m asking.','Then yes!'],
  roda:['the roda','Could you sit beside me at the roda?','Something on your mind?','I want to ask for a lighter week.','I’ll be there when you do.'],
  course:['the course','If you took a class here, what would you ask?','Can I try it with my own hands?','Even if it goes wrong?','That’s when I learn the most.'],
};
function localScene(s,a,b,count){
  const event=s.community?.events.find(e=>e.phase==='running' || e.phase==='planned');
  if(event && eventTalk[event.kind] && count%4<2)return [a,eventTalk[event.kind]];
  for(const r of [a,b]){
    const key=profileFor(r).aspiration.key;
    if(hopes[r.id] && s.projects.some(p=>p.key===key && !p.removal) && (count+rhythm(r.id))%5===0)
      return [r,hopes[r.id]];
  }
  if(s.rain && count%5===2)return [a,weatherTalk[count%2]];
}

export function scriptFor(s,a,b,exchange){
  const scene=scenes[a.id+'_'+b.id];
  const pair=scene || scenes[b.id+'_'+a.id];

  const count=(a.needHistory?.social||0)+(b.needHistory?.social||0);
  const worried=exchange.worried===a.id?a:b;
  const other=worried===a?b:a;
  // Sometimes company itself is the remedy. Even a lonely friend gets to
  // talk about something they love instead of always asking for reassurance.
  if(exchange.worried && (needVoice(worried)!=='company' || count%3===0)){
    const lines=support(s,worried,other,exchange.about);
    return {...exchange,lead:worried.id,lines,reason:lines[0]};
  }
  const local=localScene(s,a,b,count);
  if(local){
    const [speaker,[subject,...lines]]=local;
    return {...exchange,lead:speaker.id,subject,topic:subject,lines};
  }
  if(!pair){
    const speaker=newcomers[b.id] && (!newcomers[a.id] || count%4>=2)?b:a;
    const listener=speaker===a?b:a,n=newcomers[speaker.id];
    const bond=connections.find(([x,y])=>[a.id,b.id].includes(x)&&[a.id,b.id].includes(y));
    const [subject,...lines]=bond && count%6===0
      ? ['old times',bond[2],'I remember! Would you do it again?','With you? Absolutely.','Let’s find a day for it.']
      : count%3===1 ? ['plans for the village','Want to know what I’d love to see here?','Go on.',n.wish,'I can picture that.']
      : count%3===2 ? ['taking a break',voice(speaker,'fun'),'Mind if I join you?',voice(speaker,'answer'),'Give me a minute to finish up.']
      : [n.course.toLowerCase(),n.question,'I’ll have to think about that.',n.reply,'You’ll have to show me!'];
    return {...exchange,lead:speaker.id,topic:subject,subject,lines};
  }
  const lead=scene?a:b;
  const listener=lead===a?b:a;
  const memory=lead.mind?.memories?.find(m=>m.other===listener.id && m.kind==='conversation');
  let index=Math.floor(count/2)%pair.length;
  if(memory?.text.includes(pair[index][1]))index=(index+1)%pair.length;
  const [subject,...lines]=pair[index];
  const topic=exchange.kind==='interest' && !count?exchange.topic:subject;
  return {...exchange,lead:lead.id,lines,subject,topic};
}
