import {LENSES, COLORS, FAR_SUPPLIES, FAR_FROM_HOME, lensData} from './lens-data.js';
import {MATERIALS} from './simulation.js';
import {CELL_MIN,CELL_MAX} from './map-size.js';
import {walkViews} from './walk-views.js';

const filters={
  water:[['fresh','Clean water'],['greywater','Greywater'],['sewage','Sewage']],
  work:[['jobs','All jobs'],['blocked','Blocked jobs'],['active','Active jobs'],['queued','Queued jobs'],['idle','Idle workplaces']],
  food:[['all','Stock & production'],['stock','Stored & in transit'],['production','Production sites']],
  chains:Object.entries(MATERIALS).map(([k,v])=>[k,v.name]),
};
// Consumers can be outnumbered by hundreds of direct producers (e.g. trees
// for logs). Keep both ahead of shared stock and indirect inputs in the list.
const chainListRank=m=>m.tone==='warn'?0:m.tone==='good'?1:m.projectId==null?2:3;
const wasteKey=[['good','Space available'],['bad','Full'],['warn','Nearly full / pipe unfinished'],['muted','Off']];
const keys={
  work:[['bad','Blocked'],['good','Active'],['info','Queued'],['muted','Idle']],
  food:[['bad','Blocked'],['good','Active'],['info','Stock / queued'],['muted','No batch']],
  land:[['good','Gentle < 10°'],['warn','Slope 10–25°'],['bad','Steep > 25°']],
  chains:[['good','Producer'],['warn','Consumer'],['info','Inputs / shared stock']],
  ecology:[['bad','Impaired intake / full pit'],['info','River / covered pit'],['good','Natural resources / cultivated land'],['warn','Runoff / felling queued'],['muted','Cleared']],
  access:[['info',`Up to ${FAR_SUPPLIES} m on foot`],['warn',`Over ${FAR_SUPPLIES} m`],['bad','No way through / urgent need'],['good','Resident']],
  comfort:[['good','Everything near'],['warn',`Over ${FAR_FROM_HOME} m / no leisure / unfinished`],['bad','Something missing / urgent need']],
  power:[['good','Available / no demand'],['bad','Unmet demand'],['warn','Line unfinished'],['muted','Off']],
  sanitation:wasteKey,
  water:[['good','Water stored'],['warn','Empty / pipe unfinished'],['muted','Off']],
  default:[['good','Ready / active'],['warn','Waiting / limited'],['bad','Needs attention'],['info','Location'],['muted','Inactive']],
};

// Shown as an ⓘ beside the title: data-hint="walk-access", data-hint="walk-comfort".
const hints={access:'walk-access',comfort:'walk-comfort'};

// Bucket screen positions so overlapping locations share one count badge.
// The highest-priority colour survives, and every member remains selectable.
const severity={bad:4,warn:3,good:2,info:1,muted:0};
export function clusterMarkers(points){
  const buckets=new Map(),groups=[],diameter=22;
  for(const point of points){
    const x=Math.floor(point.x/diameter),y=Math.floor(point.y/diameter);
    let group;
    for(let i=x-1;i<=x+1&&!group;i++)for(let j=y-1;j<=y+1;j++){
      const other=buckets.get(i*65536+j);
      group=other?.find(p=>(p.x-point.x)**2+(p.y-point.y)**2<diameter**2);
      if(group)break;
    }
    if(group){
      group.members.push(point.mark);
      if(severity[point.mark.tone]>severity[group.mark.tone])group.mark=point.mark;
    }else{
      const key=x*65536+y;
      if(!buckets.has(key))buckets.set(key,[]);
      group={...point,members:[point.mark]};
      buckets.get(key).push(group);groups.push(group);
    }
  }
  return groups;
}

// Read-only presentation. No lens preferences or derived data enter the save.
export function installLenses({state,camera,world,focus,inspect,showLocations}) {
  const root=document.createElement('section');root.id='map-lenses';root.setAttribute('aria-label','Map lenses');
  root.innerHTML=`<button id="lens-toggle" aria-expanded="false" aria-controls="lens-panel"><span id="lens-toggle-label">Map lenses</span></button>
    <div id="lens-panel" hidden><div class="lens-heading"><div><small>READ THE LAND</small><h2>Map lenses</h2></div><button id="lens-close" aria-label="Close lens menu">×</button></div>
    <div class="lens-choices" role="group" aria-label="Choose a map lens"></div></div>
    <section id="lens-legend" hidden aria-label="Active lens"><div class="lens-heading"><div><strong id="lens-title"></strong> <span id="lens-hint"></span></div><button id="lens-off" aria-label="Return to normal view">×</button></div><p id="lens-description"></p>
    <label id="lens-filter-label" hidden>Show <select id="lens-filter"></select></label>
    <div id="lens-key"></div><p id="lens-count" role="status"></p><details id="lens-results"><summary>Find on map</summary><button id="lens-all" hidden>Show all locations</button><div id="lens-list"></div></details></section>`;
  document.body.append(root);
  const canvas=document.createElement('canvas');canvas.id='lens-overlay';canvas.setAttribute('aria-hidden','true');document.body.append(canvas);
  const tooltip=document.createElement('div');tooltip.id='lens-tooltip';tooltip.hidden=true;tooltip.setAttribute('role','tooltip');document.body.append(tooltip);
  // Milliseconds a frame may spend on measuring walks.
  const MEASURE=5,walks=walkViews();
  let measuring=false,visited=null;
  const $=id=>document.getElementById(id),ctx=canvas.getContext('2d');
  let active='',last=-Infinity,data={marks:[],lines:[]},terrain=[],pointer=null,projected=[],groupKeys=null;
  const selectedFilters={water:'fresh',chains:'wood',work:'jobs',food:'all'};
  const glyph={good:'●',warn:'▲',bad:'!',info:'◆',muted:'−'};
  const choices=root.querySelector('.lens-choices');
  for(const lens of LENSES){const b=document.createElement('button');b.textContent=lens.name;b.dataset.lens=lens.id;b.setAttribute('aria-pressed','false');b.onclick=()=>choose(active===lens.id?'':lens.id);choices.append(b);}
  // Opening moves focus to the current choice; closing hands it back to the toggle.
  function menu(open){
    const inside=$('lens-panel').contains(document.activeElement);
    $('lens-panel').hidden=!open;$('lens-toggle').setAttribute('aria-expanded',String(open));
    if(open)(choices.querySelector('[aria-pressed="true"]')||choices.firstElementChild).focus({preventScroll:true});
    else if(inside)$('lens-toggle').focus({preventScroll:true});
  }
  // Turning the lens off hides its legend; keep focus if it was in there.
  function clear(){const inside=$('lens-legend').contains(document.activeElement);choose('');if(inside)$('lens-toggle').focus({preventScroll:true});}
  let resetChainScroll=false;
  function choose(id){
    resetChainScroll=id==='chains';
    active=id;groupKeys=null;visited=null;last=-Infinity;terrain=[];projected=[];tooltip.hidden=true;$('lens-list').replaceChildren();$('lens-results').open=false;$('lens-results').hidden=id==='land';
    $('lens-results').querySelector('summary').textContent='Find on map';
    document.body.dataset.lens=id;canvas.hidden=!id;$('lens-legend').hidden=!id;
    for(const b of choices.children)b.setAttribute('aria-pressed',String(b.dataset.lens===id));
    const lens=LENSES.find(l=>l.id===id);$('lens-title').textContent=lens?.name||'';$('lens-description').textContent=lens?.description||'';
    $('lens-hint').dataset.hint=hints[id]||'';
    const toggle=$('lens-toggle');
    toggle.classList.toggle('active',!!id);
    toggle.setAttribute('aria-label',lens?`Map lenses, ${lens.name} active`:'Map lenses');
    $('lens-filter-label').hidden=!filters[id];
    const filter=$('lens-filter');
    filter.replaceChildren();
    for(const [value,name] of filters[id]||[])filter.add(new Option(name[0].toUpperCase()+name.slice(1),value));
    if(filters[id])filter.value=selectedFilters[id];
    $('lens-key').replaceChildren();
    const key=id==='water'&&selectedFilters.water!=='fresh'?wasteKey:keys[id]||keys.default;
    for(const [tone,name] of key){const item=document.createElement('span');item.style.setProperty('--lens-color',COLORS[tone]);item.textContent=`${glyph[tone]} ${name}`;$('lens-key').append(item);}
    menu(false);
    // Native selects can finish after a paused scene has stopped repainting.
    // The overlay must reflect a filter change even without a simulation frame.
    if(active)update(performance.now());
  }
  $('lens-filter').onchange=e=>{
    selectedFilters[active]=e.target.value;
    const expanded=$('lens-results').open;
    choose(active);
    $('lens-results').open=expanded;
  };
  document.addEventListener('pointerdown',e=>{
    if(!$('lens-panel').hidden&&!e.target.closest('#lens-toggle, #lens-panel'))menu(false);
  });
  $('lens-toggle').onclick=()=>menu($('lens-panel').hidden);$('lens-close').onclick=()=>menu(false);$('lens-off').onclick=clear;
  document.getElementById('world').addEventListener('pointermove',e=>{pointer={x:e.clientX,y:e.clientY};});
  document.getElementById('world').addEventListener('pointerleave',()=>{pointer=null;tooltip.hidden=true;});
  function project(p,offset=.3){const v=p.position?.clone()||world(p.x,p.z);v.y+=offset;v.project(camera);return {x:(v.x+1)*innerWidth/2,y:(1-v.y)*innerHeight/2,visible:v.z>=-1&&v.z<=1};}
  function insideTile(points,p){
    let inside=false;
    for(let i=0,j=points.length-1;i<points.length;j=i++){
      const a=points[i],b=points[j];
      if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)inside=!inside;
    }
    return inside;
  }
  // A way with a point every metre or so, so that the line lies on the hills it crosses. Where the
  // points stand is worked out once: reshaping the land measures every way again.
  const grounded=new WeakMap();
  function onGround(way){
    let points=grounded.get(way);
    if(!points){
      points=way.flatMap((b,i)=>{
        const a=way[Math.max(0,i-1)],steps=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)*2));
        return Array.from({length:steps},(_,k)=>{const t=(k+1)/steps;return {position:world(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t)};});
      });
      grounded.set(way,points);
    }
    return points;
  }
  const walked=()=>active==='access'||active==='comfort';
  // A paused village stops drawing, so measuring keeps its own time and shows what it found.
  function measure(){
    measuring=walked()&&walks.work(MEASURE);
    if(measuring)requestAnimationFrame(()=>{
      measure();
      if(!measuring&&walked()){refreshData();if($('lens-results').open)renderList();update(last);}
    });
  }
  function refreshData(){
    const {water:liquid,chains:material,work,food}=selectedFilters;
    data=lensData(state(),active,{liquid,material,work,food,walks});
  }
  function refresh(now){
    last=now;
    if(walked()){walks.begin(state(),active);if(!measuring)measure();}
    refreshData();
    if(active==='land'){
      terrain=[];
      for(let x=CELL_MIN;x<CELL_MAX;x+=4)for(let z=CELL_MIN;z<CELL_MAX;z+=4){
        const corners=[{x,z},{x:x+4,z},{x:x+4,z:z+4},{x,z:z+4}],heights=corners.map(p=>{p.position=world(p.x,p.z);return p.position.y;}),height=heights.reduce((a,b)=>a+b,0)/4;
        const slope=Math.atan((Math.max(...heights)-Math.min(...heights))/8)*180/Math.PI;
        const tone=slope>25?'bad':slope>10?'warn':'good';
        const mark={x:x+2,z:z+2,label:'Land & slope',detail:`Elevation ${height.toFixed(1)} world units · sampled slope ${slope.toFixed(1)}°`,tone,terrain:true};
        terrain.push({corners,tone,mark});data.marks.push(mark);
      }
    }
    const count=data.marks.length,connections=data.lines.length;
    let summary=`${count} location${count===1?'':'s'}${connections?` · ${connections} ${connections===1?'connection / path':'connections / paths'}`:''}`;
    if(!count)summary='Nothing to show yet. This lens updates as your village grows.';
    if(active==='work'){
      const {active:running,queued,blocked,idle}=data.workCounts;
      const warning=blocked?`${blocked} blocked job${blocked===1?'':'s'}`:'No blocked jobs';
      summary=`${warning} · ${running} active · ${queued} queued · ${idle} idle workplaces`;
    }else if(active==='food'&&!count&&selectedFilters.food==='stock'){
      summary='No food stored or in transit.';
    }else if(active==='land')summary='4-cell terrain samples';
    if($('lens-count').textContent!==summary)$('lens-count').textContent=summary;
    $('lens-results').hidden=active==='land'||!count;
    if($('lens-results').open)renderList();
  }
  function visit(mark,opener){
    visited=mark.key;
    focus(mark);
    if(mark.projectId!=null)inspect(mark.projectId,opener);
  }
  function nearest(x,y){
    let best=null,distance=14;
    for(const p of projected){
      const d=Math.hypot(x-p.x,y-p.y);
      if(d<distance){best=p;distance=d;}
    }
    return best;
  }
  function pick(x,y){
    if(!active||!$('lens-panel').hidden)return false;
    const hit=nearest(x,y);
    if(!hit)return false;
    if(hit.members.length===1)visit(hit.mark);
    else{
      // A numbered badge opens a list of just those overlapping locations.
      showLocations();
      groupKeys=new Set(hit.members.map(m=>m.key));
      $('lens-results').open=true;
      renderList();
      $('lens-list').firstElementChild?.focus();
    }
    return true;
  }
  function renderList(){
    const list=$('lens-list');
    if(active==='land')return;
    let marks=groupKeys?data.marks.filter(m=>groupKeys.has(m.key)):data.marks;
    if(!marks.length){groupKeys=null;marks=data.marks;}
    // Keep map clustering in its original order and retain scroll on live refreshes.
    if(active==='chains')marks=[...marks].sort((a,b)=>chainListRank(a)-chainListRank(b));
    $('lens-all').hidden=!groupKeys;
    $('lens-results').querySelector('summary').textContent=groupKeys?`Choose location (${marks.length})`:'Find on map';
    const existing=new Map([...list.children].map(b=>[b.lensMark.key,b]));
    for(const [i,m] of marks.entries()){
      let b=existing.get(m.key);
      if(!b){b=document.createElement('button');b.onclick=()=>visit(b.lensMark,b);}
      if(b!==list.children[i])list.insertBefore(b,list.children[i]||null);
      existing.delete(m.key);
      b.lensMark=m;
      const text=`${glyph[m.tone]} ${m.label} — ${m.detail}`;
      if(b.textContent!==text)b.textContent=text;
    }
    for(const stale of existing.values())stale.remove();
    if(resetChainScroll){list.scrollTop=0;resetChainScroll=false;}
  }
  $('lens-all').onclick=()=>{
    groupKeys=null;
    renderList();
    $('lens-results').querySelector('summary').focus();
  };
  $('lens-results').ontoggle=()=>{if($('lens-results').open)renderList();};
  choose('');
  function update(now, force=false){
    if(!active)return;
    if(force || now-last>750)refresh(now);
    const ratio=Math.min(devicePixelRatio||1,2),w=innerWidth,h=innerHeight;
    if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);}
    ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h);
    let terrainHit=null;
    for(const cell of terrain){const points=cell.corners.map(p=>project(p));if(points.some(p=>!p.visible))continue;if(pointer&&insideTile(points,pointer))terrainHit={mark:cell.mark};ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.globalAlpha=.27;ctx.fillStyle=COLORS[cell.tone];ctx.fill();ctx.globalAlpha=1;}
    const trace=line=>{
      ctx.beginPath();let started=false;
      for(const point of line){const p=project(point);if(!p.visible){started=false;continue;}if(started)ctx.lineTo(p.x,p.y);else ctx.moveTo(p.x,p.y);started=true;}
      ctx.stroke();
    };
    for(const line of data.lines){ctx.strokeStyle=COLORS[line.tone];ctx.lineWidth=2;ctx.setLineDash(active==='chains'||line.tone==='warn'?[5,5]:[]);trace(line.points);}ctx.setLineDash([]);
    const signs=[];
    if(walked()){
      // The ways to the place under the pointer, or to the one last chosen. Where the pointer is
      // goes by the markers of the frame before, which are drawn over the lines.
      const at=pointer&&nearest(pointer.x,pointer.y),shown=at?at.members:data.marks.filter(m=>m.key===visited);
      ctx.lineJoin=ctx.lineCap='round';
      const ways=shown.flatMap(mark=>(mark.routes||[]).map(way=>({...way,color:COLORS[mark.tone]})));
      for(const [edge,width] of [['#23372ecc',7],[null,3.5]])for(const way of ways){
        ctx.strokeStyle=edge||way.color;ctx.lineWidth=width;trace(onGround(way.points));
      }
      for(const way of ways)signs.push({...way,...project(onGround(way.points).at(-1))});
    }
    const points=[];
    for(const m of data.marks){
      if(m.terrain)continue;
      const p=project(m,2.5);
      if(p.visible&&p.x>=-12&&p.x<=w+12&&p.y>=-12&&p.y<=h+12)points.push({...p,mark:m});
    }
    projected=clusterMarkers(points);
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 12px Outfit, sans-serif';
    for(const p of projected){
      const {tone}=p.mark,group=p.members.length>1;
      ctx.beginPath();ctx.arc(p.x,p.y,group?11:10,0,Math.PI*2);
      ctx.fillStyle='#23372ee8';ctx.fill();ctx.strokeStyle=COLORS[tone];ctx.lineWidth=2;ctx.stroke();
      ctx.fillStyle=COLORS[tone];ctx.fillText(group?String(p.members.length):glyph[tone],p.x,p.y,18);
    }
    // Where each way leads, just under its end. Several may end at one building, so they stack.
    ctx.font='600 13px Outfit, sans-serif';
    const written=[];
    for(const sign of signs)if(sign.visible){
      const wide=ctx.measureText(sign.label).width+16;let y=sign.y+16;
      while(written.some(o=>Math.abs(o.x-sign.x)<(o.wide+wide)/2&&Math.abs(o.y-y)<22))y+=22;
      written.push({x:sign.x,y,wide});
      ctx.beginPath();ctx.roundRect(sign.x-wide/2,y-10,wide,20,10);
      ctx.fillStyle='#23372ef2';ctx.fill();ctx.strokeStyle=sign.color;ctx.lineWidth=1.5;ctx.stroke();
      ctx.fillStyle='#fff9e7';ctx.fillText(sign.label,sign.x,y+.5);
    }
    const hit=active==='land'?terrainHit:pointer?nearest(pointer.x,pointer.y):null;
    tooltip.hidden=!hit;
    if(hit){
      const {mark,members}=hit;
      tooltip.textContent=members?.length>1
        ? `${members.length} locations · ${members.slice(0,3).map(m=>m.label).join(', ')}${members.length>3?'…':''} · Click to choose`
        : `${mark.label} · ${mark.detail}${members?' · Click to focus':''}`;
      tooltip.style.left=`${Math.max(8,Math.min(w-340,pointer.x+16))}px`;
      tooltip.style.top=`${Math.max(8,Math.min(h-tooltip.offsetHeight-8,pointer.y+18))}px`;
    }
  }
  return {
    pick,update,clear,
    get active(){return active;},
    get menuOpen(){return !$('lens-panel').hidden;},
    toggleMenu(){menu($('lens-panel').hidden);},
    closeMenu(){menu(false);},
  };
}
