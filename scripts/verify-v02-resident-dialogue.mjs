import assert from 'node:assert/strict';
import {village,addSite} from './fixtures.mjs';
import {PROJECTS} from '../web/v02/weekend/simulation.js';
import {scenes,voices,scriptFor} from '../web/v02/weekend/resident-dialogue.js';
import {smallTalk,speech,thought} from '../web/v02/weekend/resident-bubbles.js';
import {conversationMotion} from '../web/v02/weekend/resident-motion.js';
import {conversationFor,finishConversation} from '../web/v02/weekend/resident-mind.js';

const {s}=village({materials:{food:30}});
s.rain=false;
for(const r of s.people){
  r.needs={hunger:90,hydration:90,hygiene:90,fun:90,social:90};
  r.energy=90;
}
for(const row of Object.values(voices))assert.equal(row.length,s.people.length);
const early=village().s;
early.unpack={delivered:[]};
const aside=smallTalk(early);
assert.equal(aside.pair.length,2);
assert.match(aside.lines[0],/seed bag/);
early.time+=4;
assert.equal(smallTalk(early,aside),aside);
aside.pair[1].x+=9;
assert(!smallTalk(early,aside).pair,'do not reply across the village');
assert(!early.people[0].friendships,'small talk gives no unearned friendship');
const byId=id=>s.people.find(p=>p.id===id);
assert.equal(Object.keys(scenes).length,10);
for(const [pair,stories] of Object.entries(scenes)){
  const [a,b]=pair.split('_').map(byId);
  for(const [index,[subject,...lines]] of stories.entries()){
    a.needHistory={social:index};b.needHistory={social:index};
    const script=conversationFor(s,b,a);
    assert.equal(script.subject,subject);
    assert.equal(lines.length,4);
    assert.deepEqual(script.lines,lines);
    for(const [r,p] of [[a,b],[b,a]])r.needTask={kind:'social',partner:p.id,conversation:script,elapsed:0};
    for(let i=0;i<4;i++){
      const [speaker,listener]=i%2?[b,a]:[a,b];
      speaker.needTask.elapsed=2+i*3.5;
      if(!i)assert.equal(speech(s,speaker),undefined);
      listener.needTask.elapsed=speaker.needTask.elapsed;
      assert.equal(speech(s,speaker),lines[i]);
      assert.equal(speech(s,listener),undefined);
      assert.equal(conversationMotion(listener),'listen');
      assert.equal(speech(s,speaker,true),lines[i]);
      assert.equal(speech(s,listener,true),undefined);
    }
    a.needTask=b.needTask=null;
  }
}
const [iara,bento,luz,caua,nina]=s.people;
iara.needHistory={social:0};bento.needHistory={social:0};
iara.needs.social=10;
const script=conversationFor(s,iara,bento);
assert.match(script.lines[0],/plants/);
finishConversation(s,iara,bento,script);
for(const r of [iara,bento])assert(r.mind.memories[0].text.includes(script.lines[0]));
iara.needs.social=90;
assert.match(thought(s,iara,PROJECTS,0),/fruit trees/);
addSite(s,'orchard');
iara.needHistory.social=4; // Five visits between them brings up Iara’s project.
assert.match(thought(s,iara,PROJECTS,0),/orchard/);
assert.equal(scriptFor(s,iara,bento,{}).subject,'the orchard');
nina.energy=22;
assert.match(thought(s,nina,PROJECTS,1),/Rest/);
caua.needs.hydration=10;
assert.match(thought(s,caua,PROJECTS,1),/Dry mouth/);
s.community={events:[{id:1,kind:'roda',phase:'running'}]};
luz.needTask={kind:'gather',elapsed:1,gathering:1};
assert.match(speech(s,luz),/speak/);
console.log('PASS all ten pairs, 30 scenes, alternating gestures, fast-forward, memories, wishes, needs and gatherings');
