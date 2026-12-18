import {calendar} from './weather.js';
import {CAST} from '../residents/roster.js';


// Small personal collections. Nothing here is a recipe, a saleable item or an order.
const journals={
  iara:['sketch','a botanical sketchbook','I keep drawing the same leaf. Every time I see another little vein.','Look how much is going on in one leaf.','I like the one with the bite taken out of it.'],
  bento:['sketch','impossible chairs','I drew a rocking chair for two. I haven’t worked out how you get out of it.','Which side of this chair would you sit on?','I’d rather watch you try it first.'],
  luz:['write','a family recipe book','I left in the part where you measure with the chipped cup.','I finally wrote down what “a little” means.','How much?'],
  caua:['photo','portraits in motion','My favourite pictures are the ones where nobody stops moving.','This is the one I like. A little blurry.','Leave it. You can almost hear the laugh.'],
  nina:['write','tiny mysteries','I gave the culprit away on the first page again.','Can you read this without looking at the end?','No promises.'],
  joana:['sketch','a canopy in colour','I found room for six greens on one page.','Would you call that green or blue?','Depends which way I tilt the page.'],
  davi:['photo','animal tracks and trails','I like pictures that make you wonder what just went by.','What do you think left that mark?','I was hoping you knew.'],
  marina:['photo','reflections','I turned the picture upside down. I like it better this way.','Which way up would you hang this?','Wait. Is that the sky?'],
  rafael:['sketch','houses from memory','I can still draw the whole street I grew up on.','That window was my room.','You could see the whole street from there.'],
  teresa:['write','recipes from friends','I saved a page for each person’s version.','Write yours down here beside mine?','Only if I can cross things out.'],
  miguel:['sketch','little boats','I drew a boat small enough to pull up the bank alone.','Think this would float?','How good a swimmer are you?'],
  camila:['write','riddles for a rainy day','I found a riddle with two answers I like equally.','Want to try my latest riddle?','Give me a hint first.'],
  antonio:['sketch','woodcut patterns','I drew the spaces between the lines first this time.','Follow that line with your finger.','It comes all the way back around!'],
  yara:['sketch','a book of wildflowers','I drew a flower from the back for a change.','This is the side you never see.','It looks like a tiny star.'],
  gabriel:['photo','long shadows','I fit the whole skyline in the corner of a photograph.','Can you tell what made this shadow?','Give me another look.'],
  helena:['write','stories from the neighbourhood','It took a whole page just to describe the smell of that kitchen.','Remember this part?','You’ll have to read it out loud.'],
  pedro:['sketch','odd little machines','The machine does nothing at all, but it has a very good handle.','All it needs is a name.','What does it do?'],
  rosa:['photo','colours around the table','I’m collecting all the reds I can find.','Which red do you like best?','That one. It looks good enough to eat.'],
  mateus:['write','short poems','I took out the last line. Now I can hear the rest.','Does this need another line?','Read it again. Slower.'],
  beatriz:['write','a book of melodies','I caught that little tune on paper before it got away.','Can I hum something for you?','I’ve had the last one in my head all day.'],
};
// Supplying the downtime API allows sheltered visits and staggers optional breaks.
const labels={write:'Writing',sketch:'Sketching',photo:'Taking photos'};
export function hobbyFor(r){
  const entry=journals[r.id];
  if(!entry)return;
  const [animation,title,memory,question,reply]=entry;
  return {animation,title,memory,question,reply};
}

export function personalVisit(s,r,api){
  const hobby=hobbyFor(r);
  if(!hobby || r.energy<40 || s.community?.events?.some(e=>e.phase==='running'))return;
  const {hour,absoluteDay:day}=calendar(s.time);
  const photo=hobby.animation==='photo';
  if(hour<7 || hour>=(photo?18:21) || (photo && s.rain) || (hour>=12 && hour<14))return;
  if(r.mind?.album?.day===day)return;
  // Stagger the urge to pick up a project. Quiet time is ideal, even on a busy day.
  const quiet=r.mind?.quietUntil>s.time;
  if(!quiet && api && ((r.idleCycle||0)+CAST.indexOf(r.id)+day)%5!==0)return;
  const roof=s.rain || hour>=18;
  const venue=roof && api && (api.sites||s.projects).filter(p=>
    ['community-hall','reading-room','table-canopy','rain-shelter'].includes(p.key) &&
    !p.removal && p.work>=api.catalog[p.key].work && s.infrastructure.nodes[p.id]?.enabled!==false)
    .sort((a,b)=>Math.hypot(a.x-r.x,a.z-r.z)-Math.hypot(b.x-r.x,b.z-r.z))[0];
  if(roof && !venue)return;
  return {kind:'hobby',key:'hobby',duration:38,animation:hobby.animation,
    label:labels[hobby.animation]+' · '+hobby.title+(venue?.key==='table-canopy'?' under the canopy':''),building:venue||undefined,site:venue?.id,
    sheltered:!!venue,score:quiet?9:6.4};
}
