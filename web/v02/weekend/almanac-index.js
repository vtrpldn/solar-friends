import {inventoryGroups} from './resource-groups.js';
import {buildingRows, normalizeSearch} from './village-report.js';
import {financeTime} from './finances.js';

// Small ink drawings for the index and its matching dock menu.
const marks = {
  journal:'M12 21C1 21 2 13 7 12Q12 6 17 12C22 13 23 21 12 21M4 6a2 3 0 1 0 .1 0M11 2a2 3 0 1 0 .1 0M18 4a2 3 0 1 0 .1 0',
  overview: 'M2 16h20M4 12h2m12 0h2M12 3v3M5 5l2 2m12-2-2 2M8 16a4 4 0 1 1 8 0M5 20q3-2 7 0t7 0',
  directory: 'M2 10l8-7 8 7M5 8v12h10V8M9 20v-6h3v6M16 12h4l2 3h-7m5 0v5h-5',
  finances: 'M4 17v-5m14 5v-5M4 12a7 3 0 1 0 14 0 7 3 0 1 0-14 0M4 17a7 3 0 0 0 14 0M7 8V6a7 3 0 1 1 14 0v5l-1 1M7 6q6 6 14 0',
  neighbours: 'M3 20v-2a6 6 0 0 1 12 0v2M5 7a4 4 0 1 0 8 0 4 4 0 1 0-8 0M16 5a3 3 0 0 1 0 6m1 3q5 1 4 6',
  items: 'M2 7l10-4 10 4-10 4zM3 8v9l9 4 9-4V8m-9 3v10M7 5l10 4v4',
  crafting: 'M3 19L15 7l2 2L5 21zM10 5l3-3 8 8-3 3zM5 3l5 5M3 5l5 5m6 6 5 5 2-2-5-5',
  food: 'M2 12h20q-1 7-10 8-9-1-10-8zM8 21h8M12 12C10 7 12 3 20 2c0 6-3 8-8 8M10 10Q4 10 4 5q6-1 6 5',
  resources: 'M11 21V11C5 12 2 9 2 4c5 0 9 2 9 7zm0 5c0-8 3-12 11-13q-1 11-11 13M5 21q6-3 13 0',
  sanitation: 'M4 3h5v8H4zM4 11h16c0 4-3 7-7 7l1 3H6l1-5Q4 14 4 11M6 6h1',
  water: 'M12 2C9 7 5 11 5 14a7 7 0 0 0 14 0c0-3-4-7-7-12zM9 14q0 3 3 3',
  power: 'M14 2L4 14h7l-1 8 10-13h-7z',
  pin: 'M6 3h12v18l-6-5-6 5z',
  back: 'M20 12H4m6-6-6 6 6 6',
  search: 'M17 17l5 5M3 10a7 7 0 1 0 14 0 7 7 0 1 0-14 0'
};
export function icon(id) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('aria-hidden','true');
  svg.setAttribute('viewBox','0 0 24 24');
  svg.classList.add('almanac-mark');
  const pen = document.createElementNS(svg.namespaceURI,'path');
  pen.setAttribute('d',marks[id]);
  svg.append(pen);
  return svg;
}

// Topics point at the same controls a player can reach by hand. The index
// never presses a button that can spend, schedule or switch anything.
const topics = [
  ['finances','Spending limits & upkeep','budget reserve automatic maintenance repair feed shopping car','budgets'],
  ['finances','Own money, shares & loans','wages contribution purse personal savings ownership borrow lend bank cooperative credit joining','shares'],
  ['finances','Transactions','payments ledger history expenses income money','ledger'],
  ['finances','Paid work in town','job bus wages book day shift income','cash'],
  ['finances','Seven-day outlook','forecast savings cash flow','cash'],
  ['overview','This week','outlook forecast harvest arrivals coming up','week'],
  ['overview','Village goals','next steps chapter progress','goals'],
  ['overview','Village records','diary history observations statistics','records'],
  ['finances','Assets & store movements','ledger inventory stock investment costs','assets'],
  ['neighbours','Mutirão','work party help construction volunteer builders','mutirao'],
  ['neighbours','Weekend course','teach lessons income class','course'],
  ['neighbours','Festa','party dancing bonfire festival celebration','festa'],
  ['neighbours','Weekend guests','rent home tent beds stay overnight visitors reviews income','guests'],
  ['neighbours','Weekly roda','meeting worries circle','roda'],
  ['crafting','Repair tools','broken workshop equipment','repair'],
  ['crafting','Crafting jobs','queue progress change workspace','jobs'],
  ['crafting','Make an item','recipes materials workbench requirements','make'],
  ['power','Power connections','electricity cable network lines','connections'],
  ['water','Water connections','pipes network supply','connections']
];
const keywords = {
  journal:'nature animal wildlife fauna habitats biodiversity naturalist journal population pollination birds fish ecology sightings migration',
  overview:'shortages alerts needs attention warnings problems trends',
  directory:'compare buildings construction locate find on map residents',
  finances:'money spend funds savings costs',
  neighbours:'community calendar events farms days owed favours guests visitors stay overnight lodging booking rent',
  food:'pantry meals recipes reserves policy spoilage kitchen eat',
  resources:'storage warehouse supplies materials orders purchase buy sell trade delivery town wood',
  items:'tools buy store equipment shop bicycle',
  crafting:'workshop craft workbench skills',
  water:'waste toilet drinking irrigation cistern tank treatment pump greywater sewage',
  power:'electricity solar generation charge batteries grid backup'
};
function entries(s,screens,materials) {
  const list = Object.entries(screens).map(([screen,{title}])=>({screen,title,keywords:keywords[screen]}));
  for (const [screen,title,words,section] of topics) {
    if (s.mode==='sandbox' && title==='Paid work in town') continue;
    list.push({screen,title,keywords:words,section});
  }
  const seen = new Set();
  for (const screen of ['items','food','resources']) {
    for (const {ids} of inventoryGroups(screen)) for (const id of ids) {
      if (seen.has(id)) continue;
      seen.add(id);
      const stock=materials[id].name, title=stock.charAt(0).toUpperCase()+stock.slice(1);
      list.push({screen,title,keywords:id.replaceAll('_',' '),stock});
    }
  }
  for (const {name,category} of buildingRows(s)) list.push({screen:'directory',title:name,keywords:category,query:name});
  return list.map(entry=>({...entry, name:normalizeSearch(entry.title),
    search:normalizeSearch([entry.title,entry.keywords,screens[entry.screen].title].join(' '))}));
}

export function almanacIndex(dialog,screens,state,materials,open,directoryState) {
  const $ = id=>document.getElementById(id);
  const field=$('almanac-search'), results=$('almanac-results'), back=$('almanac-back');
  const pin=$('almanac-pin'), dock=$('dock-pin'), main=dialog.querySelector('.management-main');
  const history=[];
  let current, choices=[], rows, cursor=0;
  for (const button of document.querySelectorAll('[data-manage]:not([data-panel])')) button.prepend(icon(button.dataset.manage));
  field.before(icon('search'));
  back.append(icon('back'));
  pin.append(icon('pin'));
  function updatePin() {
    const pinned=dock.hasPin?.(current);
    const label=screens[current].title;
    pin.setAttribute('aria-pressed',String(pinned));
    pin.title=pinned?'Unpin '+label+' from dock':'Pin '+label+' to dock';
    pin.setAttribute('aria-label',pin.title);
  }
  pin.onclick=()=>{
    if(!dock.togglePin(current)){
      $('management-message').textContent='Three pins already in use. Remove one from the dock menu first.';
      return;
    }
    updatePin();
    $('management-message').textContent=screens[current].title+(dock.hasPin(current)?' pinned to the village dock.':' removed from the village dock.');
  };
  back.onclick=()=>{
    const previous=history.pop();
    if (previous) open(previous.screen,{...previous,returning:true});
  };
  function dismiss() {
    field.value='';
    field.setAttribute('aria-expanded','false');
    field.removeAttribute('aria-activedescendant');
    results.hidden=true;
    results.replaceChildren();
    rows=undefined;
    choices=[];
  }
  function choose(entry) {
    const {screen,section,stock,query}=entry;
    dismiss();
    open(screen,{section,stock,query,filter:section==='connections'?'connections':undefined});
  }
  function highlight(next) {
    if(!choices.length)return;
    cursor=(next+choices.length)%choices.length;
    for(const [i,row] of [...results.children].entries())row.setAttribute('aria-selected',String(i===cursor));
    const active=results.children[cursor];
    active.scrollIntoView({block:'nearest'});
    field.setAttribute('aria-activedescendant',active.id);
  }
  function suggest() {
    rows??=entries(state(),screens,materials);
    const term=normalizeSearch(field.value), parts=term.split(/\s+/);
    const rank=row=>row.name===term?0:row.name.startsWith(term)?1:row.name.includes(term)?2:3;
    choices=term?rows.filter(row=>parts.every(word=>row.search.includes(word))).sort((a,b)=>rank(a)-rank(b)):rows.slice(0,Object.keys(screens).length);
    results.hidden=false;
    results.replaceChildren();
    field.setAttribute('aria-expanded','true');
    field.removeAttribute('aria-activedescendant');
    if(!choices.length) {
      const empty=document.createElement('p');
      empty.setAttribute('role','status');
      empty.textContent='No matches. Try “budget”, “timber” or a building name.';
      results.append(empty);
    }
    choices.forEach((entry,i)=>{
      const row=document.createElement('div');
      row.setAttribute('role','option');
      row.id='almanac-hit-'+i;
      row.append(icon(entry.screen),entry.title);
      const title=screens[entry.screen].title;
      if(entry.title!==title) {
        const small=document.createElement('small');
        small.textContent=title;
        row.append(small);
      }
      row.onclick=()=>choose(entry);
      results.append(row);
    });
    highlight(0);
  }
  // Scrolling a long index via its scrollbar should keep the input focused.
  results.onmousedown=e=>e.preventDefault();
  field.oninput=field.onfocus=suggest;
  field.onclick=()=>{if(results.hidden)suggest();};
  field.onblur=dismiss;
  field.onkeydown=e=>{
    if(e.isComposing || e.altKey || e.ctrlKey || e.metaKey)return;
    if(e.key==='Escape') {
      e.preventDefault();
      dismiss();
      dialog.querySelector('.management-tabs .active')?.focus();
    } else if(e.key==='ArrowDown'||e.key==='ArrowUp') {
      e.preventDefault();
      highlight(cursor+(e.key==='ArrowDown'?1:-1));
    } else if(e.key==='Enter') {
      e.preventDefault();
      if(choices[cursor])choose(choices[cursor]);
    }
  };
  return {
    visit(from,next,options,opening) {
      if(opening)history.length=0;
      else if(from!==next && !options.returning) {
        const inventory=['items','resources','food'].includes(from);
        const stock=inventory?$('resource-search').value:'';
        const stockFilter=inventory?$('stock-filter').value:'';
        const ledgerScroll=inventory?$('stock-ledger').scrollTop:0;
        const section=main.querySelector('section:not([hidden]) > .almanac-sections [data-page-section][aria-pressed=true]')?.dataset.pageSection;
        const utility=from==='power'||from==='water';
        const filter=utility?main.querySelector('[data-network-filter][aria-pressed=true]')?.dataset.networkFilter:undefined;
        const siteId=utility?Number(main.querySelector('.network-entry[aria-pressed=true]')?.dataset.siteId):undefined;
        const networkSearch=utility?$('network-search').value:'';
        const directory=from==='directory'?directoryState():undefined;
        const source=main.contains(document.activeElement)||document.activeElement?.id==='view-outlook'?document.activeElement:null;
        const focus=source?.id?'#'+CSS.escape(source.id):['data-craft-focus','data-neighbour','data-page-section','data-site','data-record'].map(key=>{
          const value=source?.getAttribute(key);
          return value?'['+key+'="'+CSS.escape(value)+'"]':null;
        }).find(Boolean);
        const craft=from==='crafting'?{
          section:$('crafting-screen').dataset.section,
          entry:main.querySelector('.craft-entry[aria-pressed=true]')?.dataset.craftFocus,
          list:main.querySelector('.craft-list')?.scrollTop,
          body:main.querySelector('.craft-detail-body')?.scrollTop
        }:null;
        history.push({screen:from,focus,craft,directory,scroll:main.scrollTop,stock,stockFilter,ledgerScroll,section,filter,siteId,networkSearch});
        if(history.length>32)history.shift();
      }
      current=next;
      dismiss();
      back.hidden=!history.length;
      back.title=history.length?'Back to '+screens[history.at(-1).screen].title:'Back';
      back.setAttribute('aria-label',back.title);
      updatePin();
      dialog.querySelector('.almanac-date time').textContent=financeTime(state().time);
    },
    land(next,options) {
      const active=dialog.querySelector('.management-tabs .active');
      active?.scrollIntoView({block:'nearest'});
      if(options.stock || options.stockFilter) {
        $('stock-filter').value=options.stockFilter||'';
        const input=$('resource-search');
        input.value=options.stock;
        input.dispatchEvent(new Event('input'));
        if(!options.returning)input.focus();
      }
      if(options.section && ['crafting','finances','neighbours','overview'].includes(next)) {
        const section=next==='crafting'
          ? $('crafting-screen').querySelector('[data-craft-focus="section-'+options.section+'"]')
          : main.querySelector('#'+({finances:'finance',overview:'village'}[next]||next)+'-screen [data-page-section="'+options.section+'"]');
        if(section) {
          section.click();
          if(!options.returning)main.querySelector('[data-page-section="'+options.section+'"],[data-craft-focus="section-'+options.section+'"]')?.focus();
        }
      }
      if(options.returning) {
        if(next==='crafting'&&options.craft){
          const {section,entry,list,body}=options.craft;
          const root=$('crafting-screen');
          if(section!==root.dataset.section)root.querySelector('[data-craft-focus="section-'+section+'"]')?.click();
          const row=entry&&root.querySelector('[data-craft-focus="'+CSS.escape(entry)+'"]');
          if(row&&row.getAttribute('aria-pressed')!=='true')row.click();
          if(entry&&!row){
            options.focus=null;
            root.querySelector('.craft-entry')?.focus();
            $('management-message').textContent='That job is no longer active. Check the workshop records for recent deliveries.';
          }
          root.querySelector('.craft-list').scrollTop=list||0;
          root.querySelector('.craft-detail-body').scrollTop=body||0;
        }
        if(options.networkSearch) {
          $('network-search').value=options.networkSearch;
          $('network-search').dispatchEvent(new Event('input'));
        }
        main.scrollTop=options.scroll;
        if(options.focus){
          const target=dialog.querySelector(options.focus);
          if(target?.getClientRects().length&&!target.disabled)target.focus({preventScroll:true});
          else {
            active?.focus({preventScroll:true});
            $('management-message').textContent='That control is no longer available. Showing the current list.';
          }
        }
        if(options.ledgerScroll)$('stock-ledger').scrollTop=options.ledgerScroll;
      }
      if(document.activeElement===field)active?.focus();
    }
  };
}
