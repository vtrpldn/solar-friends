import assert from 'node:assert/strict';
import {installAudio,CHORDS,VILLAGE_VOLUME} from '../web/v02/weekend/audio.js';
const events={},inputs={},storage=new Map();let context,timers=0,notes=0;
const param=()=>({value:0,setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){},setTargetAtTime(v){this.value=v;}});
const node=()=>({gain:param(),frequency:param(),Q:param(),playbackRate:param(),pan:param(),connect(){},disconnect(){},start(){notes++;},stop(){}});
class AudioContext{
 constructor(){context=this;this.currentTime=0;this.sampleRate=44100;this.state='suspended';}
 createGain(){return node();}createDynamicsCompressor(){return node();}createStereoPanner(){return node();}createOscillator(){return node();}createBiquadFilter(){return node();}createBufferSource(){return node();}
 createBuffer(c,n){return {getChannelData:()=>new Float32Array(n)};}
 async resume(){this.state='running';}async suspend(){this.state='suspended';}
}
globalThis.window={AudioContext};globalThis.document={hidden:false,addEventListener:(k,fn)=>events[k]=fn,querySelector:id=>inputs[id]??=( {addEventListener(k,fn){this[k]=fn;}})};
globalThis.localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
globalThis.setInterval=()=>++timers;globalThis.clearInterval=()=>timers--;
storage.set('solar-friends-audio',JSON.stringify({music:.85,effects:.27,ambience:0}));
const whistle=installAudio();
assert.equal(context,undefined,'audio waits for user gesture');
assert.equal(CHORDS.length,16);
const music=inputs['#audio-music'],effects=inputs['#audio-effects'];
assert.equal(music.value,'0','even an old nonzero volume starts silent');
assert.equal(effects.value,'27');
assert.equal(inputs['#audio-ambience'].value,'0','a saved silence is kept');
const click=()=>events.click({target:{closest:()=>({matches:()=>false})}});
click();await Promise.resolve();await Promise.resolve();
assert.equal(notes,1,'only the interaction sound plays');
whistle.forro('one',1,1,3);
assert.equal(notes,1,'nearby forró also respects muted music');
assert.equal(timers,0,'no background synthesis');
music.value='30';music.input();await Promise.resolve();
assert(notes>1);assert.equal(timers,1);
const beforeBand=notes;
whistle.forro('one',1,1,3);
assert(notes>beforeBand);
const sounded=notes;
whistle.forro('one',1.02,1,3);
assert.equal(notes,sounded,'one phrase per beat across multiple frames');
click();music.input();await Promise.resolve();assert.equal(timers,1,'no duplicate timers');
document.hidden=true;events.visibilitychange();assert.equal(context.state,'suspended');assert.equal(timers,0);
document.hidden=false;events.visibilitychange();await Promise.resolve();assert.equal(timers,1);
music.value='0';music.input();assert.equal(timers,0);
effects.value='0';effects.input();
assert.equal(JSON.parse(storage.get('solar-friends-audio')).effects,0);
const muted=notes;
click();await Promise.resolve();assert.equal(notes,muted);
document.hidden=true;events.visibilitychange();
document.hidden=false;events.visibilitychange();await Promise.resolve();assert.equal(timers,0);
{
 // A player who never touched the slider hears the village, but only after their first action.
 storage.clear();context=undefined;notes=0;
 const sounds=installAudio(),village=inputs['#audio-ambience'];
 assert.equal(village.value,String(VILLAGE_VOLUME*100));
 const s={time:0,people:[],operations:[],projects:[],weather:{rainMmPerHour:0}};
 const scene={s,actors:[],paused:false,defs:{},metres:2,focus:{x:0,z:0},right:{x:1,z:0},zoom:1};
 sounds.environment(1000,s,{x:0,z:0},1,false,{},2,{});sounds.village(scene,.016);
 assert.equal(context,undefined,'no audio device before the first action');
 events.keydown();await Promise.resolve();await Promise.resolve();
 assert.equal(notes,1,'only the wind on a dry, empty plot');
 s.weather.rainMmPerHour=6;sounds.environment(2000,s,{x:0,z:0},1,false,{},2,{});
 assert.equal(notes,3,'rain and downpour join when it rains');
 assert.equal(storage.size,0,'hearing the default does not save it as a choice');
 village.value='0';village.input();
 assert.equal(JSON.parse(storage.get('solar-friends-audio')).ambience,0);
}
console.log('PASS silent startup, independent effects, opt-in music, single timer, mute, tab suspension and audible village by default.');
