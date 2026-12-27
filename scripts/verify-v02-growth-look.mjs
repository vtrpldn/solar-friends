// What growing plants and drying floors look like follows the village, and reading it changes nothing.
import assert from 'node:assert/strict';
import {BIOLOGY,GAME_DAY} from '../web/v02/weekend/biological-production.js';
import {PROJECTS} from '../web/v02/weekend/simulation.js';
import {createAsset} from '../web/v02/library/catalog.js';
import {dryingSignature,looksYoung,seedlingModel,seedlingStep,standSize,youngScale} from '../web/v02/weekend/growth-look.js';

const site=(key,extra={})=>({id:1,key,x:0,z:0,...extra});
const village=(operations=[],extra={})=>({mode:'story',time:4000*GAME_DAY,operations,projects:[],...extra});

// Stands start small, only ever grow, and are full-sized once they bear.
for(const [key,recipe] of [['orchard','fruit'],['grove','bananas'],['supply-1','bamboo']]){
  assert(PROJECTS[key],key);
  const establish=BIOLOGY[recipe].establish;
  const sizes=[0,.25,.5,.75,1].map(done=>standSize(village([{id:9,site:1,recipe,planted:true,phase:'growing',
    establishmentDays:establish,growthRemaining:1}]),site(key,{establishmentGrowth:done*establish*GAME_DAY})));
  assert(sizes.every((n,i)=>!i||n>sizes[i-1]),`${key} grows`);
  assert.equal(sizes.at(-1),1);
  assert.equal(standSize(village(),site(key,{orchardEstablished:true})),1);
  assert(standSize(village(),site(key))<.25,'an unplanted stand shows its starts');
  assert.equal(standSize(village([], {mode:'sandbox'}),site(key)),1);
}
const wood=left=>standSize(village([{id:9,site:1,recipe:'wood',planted:true,phase:'growing',growthRemaining:left*BIOLOGY.wood.days*GAME_DAY}]),site('supply-0'));
assert(wood(1)<wood(.5)&&wood(.5)<wood(0)&&wood(0)===1);

// Floors and stacks show what lies on them.
const batch=extra=>({id:9,site:1,recipe:'sun_adobe',planted:true,phase:'growing',load:20,...extra});
const yard=site('adobe-yard');
assert.equal(dryingSignature(village(),yard),'none:0:0');
assert.equal(dryingSignature(village([batch()]),yard),'brick:8:0');
assert.equal(dryingSignature(village([batch({stacked:true})]),yard),'none:0:2');
assert.equal(dryingSignature(village([batch({done:true}),batch({site:2})]),yard),'none:0:0');
assert.equal(dryingSignature(village(),site('house')),undefined);
const parts=production=>createAsset('adobe-yard',0,production).children.length;
assert(parts('none:0:0')<parts('brick:3:0')&&parts('brick:3:0')<parts('brick:8:0'));
assert(parts('none:0:1')<parts('none:0:6'));

// A seedling at a stump, then a young tree, then the full tree.
const day=Math.floor(4000),tree=(age,extra)=>site('wild-ipe_amarelo',{...extra,...(extra?.felled?{}:{young:{day:day-age,planted:true}})});
const s=village([],{nature:{seeds:[{site:1,day:day-365,planted:true}]}});
const before=JSON.stringify(s);
assert(seedlingStep(s,tree(0,{felled:true}))>=0);
assert.equal(seedlingStep(s,site('wild-ipe_amarelo',{id:2,felled:true})),null);
assert(looksYoung(s,tree(3400))&&!looksYoung(s,site('wild-ipe_amarelo')));
assert(youngScale(s,tree(3400),'ipe_amarelo')>youngScale(s,tree(3000),'ipe_amarelo'));
assert(seedlingModel('ipe_amarelo',9).scale.y>seedlingModel('ipe_amarelo',5).scale.y);
assert.equal(JSON.stringify(s),before,'looking never changes the village');
console.log('PASS stands, seedlings, young trees, drying floors and stacks are drawn at their real stage');
