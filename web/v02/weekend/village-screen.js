import {buildingRows,normalizeSearch,villageReport} from './village-report.js';
import {formatTrend} from './resource-trends.js';

function el(tag,text,cls) {
  const node=document.createElement(tag);
  if(text!==undefined) node.textContent=text;
  if(cls) node.className=cls;
  return node;
}
function button(label,action,cls) {
  const node=el('button',label,cls);
  node.type='button';
  node.onclick=action;
  return node;
}
function selector(label,choices,selected,change) {
  const input=el('select');
  input.setAttribute('aria-label',label);
  for(const [value,name] of choices) input.add(new Option(name,value));
  input.value=selected;
  if(input.selectedIndex<0) input.selectedIndex=0;
  input.onchange=()=>change(input.value);
  return input;
}

function renderOverview(panel,s,trends,open) {
  const report=villageReport(s), {issues,readings,sandbox}=report;
  const reserve=el('div',undefined,'reserve-ledger');
  for(const row of readings) {
    const card=button('',()=>open(row.screen));
    const free=sandbox && ['money','meals'].includes(row.key);
    const rate=trends?.[row.key];
    const trend=free?'':rate==null?'Measuring…':formatTrend(rate,row.key==='money').replace('/h',(row.unit?' '+row.unit:'')+'/h');
    card.append(el('span',row.name+' ↗'),el('strong',row.value),el('span',row.text),el('b',trend));
    reserve.append(card);
  }
  const note=el('p',trends?'Hourly changes use up to one game hour of observations since loading.':'Hourly changes appear after five game minutes.','report-note');
  const work=el('div',undefined,'report-work');
  const priorities=el('section');
  priorities.append(el('h3',issues.length?'Needs attention · '+issues.length:'No urgent issues'));
  if(!issues.length) priorities.append(el('p','No current shortages or blocked buildings. Use the readings above to check each system.'));
  for(const issue of issues) {
    const item=el('article',undefined,issue.urgent?'urgent':'');
    const text=el('div');
    text.append(el('strong',issue.title),el('p',issue.detail));
    item.append(text,button(issue.action+' →',()=>open(issue.screen,issue.options)));
    priorities.append(item);
  }
  const around=el('section',undefined,'report-counts');
  around.append(el('h3','Around the village'));
  for(const [label,value,destination] of [
    ['Buildings',report.built+' built · '+report.building+' underway','directory'],
    ['Storage',sandbox?'Unlimited':Math.round(report.stock)+' / '+report.capacity+' spaces','resources'],
    ['Sanitation',report.sanitation.summary,'water']
  ]) {
    const link=button('',()=>open(destination));
    link.append(el('span',label+' ↗'),el('b',value));
    around.append(link);
  }
  work.append(priorities,around);
  panel.replaceChildren(reserve,note,work);
}

const order=new Intl.Collator(undefined,{numeric:true,sensitivity:'base'});
const fields=[
  ['Status',row=>row.status], ['Activity',row=>row.detail],['From receiving',row=>row.distance+' cells'],
  ['Shelves',row=>row.shelves],['Stock',row=>row.stock.join(' · ')],['Water',row=>row.allWater.join(' · ')],
  ['Stored energy',row=>row.charge],['Generation',row=>row.supply],['Demand',row=>row.load],['Residents',row=>row.residents.join(', ')]
];

export function createVillageScreens({panel,open,inspect,illustrate}) {
  const selected=new Set();
  let query='',category='',filter='',sort='name',compare=false,position=0,returnSite;
  function navigate(screen,options) {
    if(screen==='directory') {
      query=category=''; filter=options?.filter||''; compare=false; position=0;
    }
    open(screen,options);
  }
  function renderDirectory(s) {
    const rows=buildingRows(s);
    const ids=new Set(rows.map(r=>r.id));
    for(const id of selected) if(!ids.has(id)) selected.delete(id);
    if(selected.size<2) compare=false;
    const toolbar=el('div',undefined,'directory-tools');
    const queryBox=el('input');
    queryBox.id='directory-search';
    queryBox.type='search';
    queryBox.placeholder='Find a building, resident or supply…';
    queryBox.setAttribute('aria-label','Search village buildings');
    queryBox.value=query;
    const categories=Array.from(new Set(rows.map(r=>r.category))).sort();
    if (!categories.includes(category)) category='';
    const type=selector('Building category',[['','All categories'],...categories.map(c=>[c,c])],category,value=>{category=value;draw();});
    const status=selector('Building status',[['','All statuses'],['attention','Needs attention'],['building','Construction'],['working','Has jobs'],['off','Switched off']],filter,value=>{filter=value;draw();});
    const ordering=selector('Sort buildings',[['name','By name'],['distance','Nearest receiving'],['attention','Issues first']],sort,value=>{sort=value;draw();});
    toolbar.append(queryBox,type,status,ordering);
    const controls=el('div',undefined,'directory-controls'), count=el('span');
    count.setAttribute('role','status');
    const reset=button('Clear',()=>{selected.clear();compare=false;draw();queryBox.focus();});
    const toggle=button('',()=>{compare=!compare;draw();toggle.focus();},'primary-action');
    controls.append(count,reset,toggle);
    const body=el('div',undefined,'directory-body');
    panel.replaceChildren(toolbar,controls,body);
    function updateControls() {
      toggle.textContent=compare?'Back to results':'Compare · '+selected.size+'/3';
      toggle.disabled=selected.size<2;
      reset.hidden=!selected.size;
      for(const check of body.querySelectorAll('input[type=checkbox]')) check.disabled=!check.checked && selected.size>=3;
    }
    function locate(row) {
      returnSite=row.id;
      position=body.scrollTop;
      inspect(row.id);
    }
    function label(row) {
      const block=el('div',undefined,'directory-name');
      const image=el('img');
      image.alt='';
      illustrate(image,row.asset);
      const text=el('div');
      text.append(el('strong',row.name),el('span',row.category));
      block.append(image,text);
      return block;
    }
    function visit(row) {
      const find=button('Find on map',()=>locate(row),'visit-site');
      find.dataset.site=String(row.id);
      find.setAttribute('aria-label','Find '+row.name+' on map');
      return find;
    }
    function draw(scroll=0) {
      toolbar.hidden=compare;
      body.replaceChildren();
      body.classList.toggle('comparing',compare);
      if(compare) {
        const table=el('table'), head=table.createTHead().insertRow(), details=table.createTBody();
        const chosen=rows.filter(r=>selected.has(r.id));
        count.textContent='Comparing '+chosen.length+' buildings';
        head.append(el('th','Building'));
        for(const row of chosen) {
          const title=el('th'); title.scope='col';
          title.append(label(row),visit(row));
          head.append(title);
        }
        for(const [key,value] of fields) {
          if(!chosen.some(value)) continue;
          const tr=details.insertRow(), title=el('th',key); title.scope='row';
          tr.append(title);
          for(const row of chosen) tr.append(el('td',value(row)||'—'));
        }
        body.append(table);
      } else {
        const terms=normalizeSearch(query).split(/\s+/);
        const matches=rows.filter(r=>(!category || category===r.category) && (!filter || r[filter]) && terms.every(term=>/^\d+$/.test(term)?r.name.split(/\s+/).includes(term):r.search.includes(term)));
        matches.sort((a,b)=>(sort==='attention'?Number(b.attention)-Number(a.attention):sort==='distance'?a.distance-b.distance:0)||order.compare(a.name,b.name));
        count.textContent=matches.length+' of '+rows.length+' buildings · Select two or three to compare';
        if(!matches.length) {
          body.append(el('p',rows.length?'No matching buildings.':'No buildings yet. Choose Build to plan your first project.'));
          if(rows.length) body.append(button('Clear filters',()=>{category=filter=query=type.value=status.value=queryBox.value='';draw();queryBox.focus();}));
        }
        for(const row of matches) {
          const item=el('article',undefined,'directory-row');
          const select=el('input');select.type='checkbox';select.checked=selected.has(row.id);
          select.setAttribute('aria-label','Compare '+row.name);
          select.onchange=()=>{if(select.checked)selected.add(row.id);else selected.delete(row.id);updateControls();};
          const state=el('div',undefined,row.attention?'directory-warning':'');
          state.append(el('strong',row.status),el('span',row.detail||row.indicators.join(' · ')));
          const distance=el('span',row.distance+' cells');
          distance.title='Distance from receiving';
          item.append(select,label(row),state,distance,visit(row));
          body.append(item);
        }
      }
      updateControls();
      body.scrollTop=scroll;
      position=body.scrollTop;
    }
    queryBox.oninput=()=>{query=queryBox.value;draw();};
    queryBox.onkeydown=e=>{
      if(e.isComposing || !['ArrowDown','Enter'].includes(e.key)) return;
      e.preventDefault();
      body.querySelector('button')?.focus();
    };
    body.onscroll=()=>{if(body.isConnected)position=body.scrollTop;};
    draw(position);
    if(returnSite!=null) {
      const target=body.querySelector('[data-site="'+returnSite+'"]');
      (target || queryBox).focus({preventScroll:true});
      returnSite=null;
    }
  }
  return {render(view,s,trends) {
    if(view==='overview')renderOverview(panel,s,trends,navigate);
    else if(view==='directory')renderDirectory(s);
  }};
}
