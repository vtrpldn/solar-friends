// Keep navigation and the catalogue independent of the simulation clock.
import {outOf} from './amounts.js';
const $ = id => document.getElementById(id);

export function installDock({viewMenu, lenses, open}) {
  const menu = $('almanac-menu'), pin = $('dock-pin'), pinned = $('pinned-view');
  viewMenu.before($('lens-toggle'));
  const menus = [menu, $('systems-menu'), viewMenu];
  const entries = [...$('village-actions').querySelectorAll('[data-manage]')];
  const titleOf = button => button.dataset.label || button.textContent;
  for (const button of entries) pin.add(new Option(titleOf(button), button.dataset.manage));
  const storageKey = 'solar-friends.dock-pin';
  const entry=id=>entries.find(b=>b.dataset.manage===id);
  let pins=[];
  try {
    const saved=JSON.parse(localStorage.getItem(storageKey+'s')||'null');
    const ids=Array.isArray(saved)?saved:[localStorage.getItem(storageKey)];
    pins=[...new Set(ids.filter(entry))].slice(0,3);
  } catch {}
  const list=document.createElement('div');
  list.className='dock-list';
  pin.parentElement.after(list);
  const extra=[1,2].map(()=>{
    const b=document.createElement('button');
    b.className='dock-extra';
    return b;
  });
  pinned.after(...extra);
  const store=()=>{
    refreshPin();
    try{
      localStorage.setItem(storageKey+'s',JSON.stringify(pins));
      localStorage.setItem(storageKey,pin.value);
    }catch{}
  };
  pin.hasPin=id=>pins.includes(id);
  pin.togglePin=id=>{
    if(!entry(id))return;
    if(pins.includes(id))pins=pins.filter(x=>x!==id);
    else if(pins.length<3)pins.push(id);
    else return false;
    store();
    return true;
  };
  function refreshPin(){
    pin.value=pins[0]||'';
    list.replaceChildren();
    [pinned,...extra].forEach((button,i)=>{
      const id=pins[i];
      button.hidden=!id;
      if(!id)return;
      const title=id==='overview'?'Overview':titleOf(entry(id));
      button.textContent=title;
      button.onclick=()=>open(id);
      const row=document.createElement('div');
      function action(label,fn){
        const b=document.createElement('button');
        b.textContent=label;b.type='button';b.onclick=fn;
        if(label!==title)b.setAttribute('aria-label',label+' · '+title);
        row.append(b);
      }
      action(title,()=>{menu.querySelector('summary').focus({preventScroll:true});menu.open=false;open(id);});
      if(i)action('Move up',()=>{[pins[i-1],pins[i]]=[id,pins[i-1]];store();pin.focus();});
      action('Remove',()=>{pin.togglePin(id);pin.focus();});
      list.append(row);
    });
  }
  refreshPin();
  pin.onchange=()=>{
    if(!pin.value)pins=[];
    else if(!pins.includes(pin.value)&&pins.length===3){
      pin.value=pins[0];list.append('Remove a pin before adding another.');
      return;
    }else pins=[pin.value,...pins.filter(id=>id!==pin.value)];
    store();
  };
  for (const current of menus) {
    current.addEventListener('toggle', () => {
      if (!current.open) return;
      for (const other of menus) if (current !== other) other.open = false;
      if (lenses.menuOpen) lenses.closeMenu();
    });
    document.addEventListener('pointerdown', e => {
      if (current.open && !current.contains(e.target)) current.open = false;
    });
  }
  // The forecast closes like the dock menus.
  const forecast = document.querySelector('.weather-forecast');
  document.addEventListener('pointerdown', e => {
    if (forecast.open && !forecast.contains(e.target)) forecast.open = false;
  });
  // Return focus to a visible control when the modal closes.
  $('village-actions').addEventListener('click', e => {
    if (e.target.closest('[data-manage], #tank-attention'))
      e.target.closest('details')?.querySelector('summary').focus({preventScroll:true});
  }, true);
}

const fold = value => value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const aliases = {
  'fishing-pier': 'canoe boat ocean offshore sea fishing',
  'dance-courtyard': 'party dance festa',
  'table-canopy': 'shade shelter lunch picnic',
  'shelter': 'shade roof',
  'rain-barrel': 'collect rainwater',
  'camp-kitchen': 'cook meals dinner',
  'tarp-stores': 'dry supplies cover storage',
  'warehouse': 'store stockpile depot',
  'wash-station': 'shower bathe hygiene',
  'toilet': 'bathroom latrine sanitation',
  'solar_farm': 'electricity panels',
  'carport': 'parking garage',
};
function rank(entry, query) {
  if (entry.name === query) return 0;
  if (entry.name.startsWith(query)) return 1;
  if (entry.name.includes(query)) return 2;
  if (entry.purpose.includes(query)) return 3;
  return entry.related.includes(query) ? 4 : Infinity;
}

export function searchBuildings({query,category,ocean,PROJECTS,PROCESSES,MATERIALS,
  illustrate,buildingCategory,inBuildCategory,productionSearchText}) {
  const list = $('build-list'), term = fold(query);
  const buttons = [...list.querySelectorAll('button')];
  list.querySelector('.related-heading')?.remove();
  const visible = [];
  for (const [index,button] of buttons.entries()) {
    const key = button.id.slice('build-'.length), d = PROJECTS[key];
    if (!button.searchEntry) {
      const outputs = Object.values(PROCESSES).filter(r => r.kind === d.kind && Object.keys(r.output).length)
        .flatMap(r => [r.name, ...Object.keys(r.output).map(id => MATERIALS[id]?.name || id)]);
      button.searchEntry = {
        index, key, name:fold(button.querySelector('strong').textContent),
        purpose:fold([aliases[key],d.activity,d.benefit, ...outputs, key==='hydro'&&ocean?'tidal ocean':''].join(' ')),
        related:fold([productionSearchText(d,PROCESSES,MATERIALS),buildingCategory(d),
          ...Object.keys(d.materials).map(id=>MATERIALS[id]?.name || id)].join(' '))
      };
    }
    const entry = button.searchEntry;
    const score = term ? rank(entry,term) : inBuildCategory(key,d,category) ? 0 : Infinity;
    button.hidden = !Number.isFinite(score);
    if (button.hidden) continue;
    illustrate(button.querySelector('img'),d.asset);
    visible.push({button, score, index:entry.index});
  }
  visible.sort((a,b)=>a.score-b.score || a.index-b.index);
  let heading = false;
  for (const {button,score} of visible) {
    if (score === 4 && !heading) {
      const h = document.createElement('strong');
      h.className = 'related-heading';
      h.textContent = 'Related buildings · upgrades, materials & descriptions';
      list.append(h);
      heading = true;
    }
    list.append(button);
  }
  $('coast-required').hidden = ocean || term.length<3 || !('fishing pier '+aliases['fishing-pier']).includes(term);
  return visible.length;
}

export function constructionMeters(p, def, loads, container) {
  if (!container) {
    container=document.createElement('div');
    container.className='construction-meters';
    container.innerHTML='<label><span></span><progress max="1"></progress></label>'.repeat(2);
  }
  const [deliveries,assembly]=container.children;
  const progress=Math.min(1,p.work/def.work);
  deliveries.firstElementChild.textContent=loads ? `Deliveries · ${outOf(p.delivered,loads)}` : 'No loads needed';
  deliveries.lastElementChild.value=loads ? p.delivered/loads : 1;
  assembly.firstElementChild.textContent=`Assembly · ${Math.floor(progress*100)}%`;
  assembly.lastElementChild.value=progress;
  return container;
}
