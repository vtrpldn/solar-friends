import {directoryActions,targetSummary,canRequestService} from './building-controls.js';
import {roomFor} from './stores.js';
import {canSwitchBuilding} from './infrastructure.js';
import {setSearchHint} from './keyboard-shortcuts.js';
import {buildingRows,normalizeSearch} from './village-report.js';
import {renderOverview} from './village-overview.js';
import {PROJECTS} from './simulation.js';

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

const order=new Intl.Collator(undefined,{numeric:true,sensitivity:'base'});
const fields=[
  ['Status',row=>row.status], ['Activity',row=>row.detail],['From receiving',row=>row.distance+' cells'],
  ['Shelves',row=>row.shelves],['Stock',row=>row.stock.join(' · ')],['Water',row=>row.allWater.join(' · ')],
  ['Stored energy',row=>row.charge],['Generation',row=>row.supply],['Demand',row=>row.load],['Residents',row=>row.residents.join(', ')]
];

function comparisonTable(chosen,label,visit,differencesOnly) {
  const table=el('table'), head=table.createTHead().insertRow(), details=table.createTBody();
  table.setAttribute('aria-label','Building comparison');
  head.append(el('th','Building'));
  for(const row of chosen) {
    const title=el('th'); title.scope='col';
    title.append(label(row),visit(row));
    head.append(title);
  }
  for(const [key,value] of fields) {
    const values=chosen.map(value);
    if(!values.some(Boolean))continue;
    const differs=new Set(values).size>1;
    if(differencesOnly && !differs)continue;
    const tr=details.insertRow(), title=el('th',key); title.scope='row';
    if(differs)tr.className='different';
    tr.append(title);
    for(const [i,reading] of values.entries()){
      const cell=el('td',reading||'—');
      if(key==='Status' && chosen[i].attention)cell.className='directory-warning';
      tr.append(cell);
    }
  }
  if(!details.rows.length) {
    const cell=details.insertRow().insertCell();
    cell.colSpan=chosen.length+1;
    cell.textContent='All readings match. Turn off Differences only to see them.';
  }
  return table;
}

export function createVillageScreens({panel,open,inspect,illustrate,batchOptions,changed,goal}) {
  const selected=new Set();
  let managing=null;

  let query='',category='',filter='',sort='name',compare=false,differencesOnly=false,returnSite;
  const positions={list:0,table:0};
  function navigate(screen,options) {
    if(screen==='directory') {
      query=category=''; filter=options?.filter||''; compare=false; positions.list=0;
    }
    open(screen,options);
  }
  function renderDirectory(s) {
    const rows=buildingRows(s);
    const sites=new Map(s.projects.map(p=>[p.id,p]));
    const byId=new Map(rows.map(r=>[r.id,r]));
    for(const id of selected)if(!byId.has(id))selected.delete(id);
    if(selected.size<2) compare=false;
    const toolbar=el('div',undefined,'directory-tools');
    const queryBox=el('input');
    queryBox.id='directory-search';
    queryBox.type='search';
    setSearchHint(queryBox,'Building, resident or supply…');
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
    const clear=button('Clear filters',()=>{
      category=filter=query=type.value=status.value=queryBox.value='';
      draw();
      queryBox.focus();
    },'directory-clear');
    const picks=el('div',undefined,'directory-picks');
    const only=el('label'),show=el('input');
    show.type='checkbox';show.checked=differencesOnly;
    show.onchange=()=>{differencesOnly=show.checked;draw();};
    only.append(show,'Differences only');
    const reset=button('Clear selection',()=>{
      selected.clear();
      compare=false;
      draw(positions.list);
      queryBox.focus();
    },'directory-clear');
    const toggle=button('',()=>{
      if(!compare)positions.list=body.scrollTop;
      compare=!compare;
      draw(compare?0:positions.list);
      toggle.focus();
    },'primary-action');
    toggle.dataset.disabledReason=rows.length<2?'Build a second site to compare buildings.':'Select two or three buildings to compare their readings.';
    controls.append(count,clear,picks,only,reset,toggle);
    const body=el('div',undefined,'directory-body');
    panel.replaceChildren(toolbar,controls,body);

    function chosen() {
      return Array.from(selected,id=>byId.get(id));
    }
    function updateControls() {
      toggle.textContent=compare?'Back to results':'Compare · '+selected.size+'/3';
      toggle.disabled=selected.size<2;
      reset.hidden=selected.size<2;
      only.hidden=!compare;
      clear.hidden=compare||!(category||filter||query);
      picks.replaceChildren();
      if(compare)return;
      // Filters may hide a checked building. Keep each choice removable here.
      if(!selected.size && rows.length>=2)picks.append('Select two or three to compare');
      for(const [i,row] of chosen().entries()){
        const remove=button('',()=>{
          selected.delete(row.id);
          updateControls();
          (picks.children[i] || picks.lastElementChild || queryBox).focus();
        });
        // Keep site numbers visible even when long names must be shortened.
        const parts=row.name.split(/ (?=\d+$)/);
        remove.append(el('span',parts[0]));
        if(parts[1])remove.append(' '+parts[1]);
        remove.title='Remove '+row.name+' from comparison';
        remove.setAttribute('aria-label',remove.title);
        picks.append(remove);
      }
      for(const check of body.querySelectorAll('input[type=checkbox]')) {
        check.checked=selected.has(Number(check.value));
        check.disabled=!check.checked && selected.size>=3;
      }
    }
    function locate(row) {
      returnSite=row.id;
      positions[compare?'table':'list']=body.scrollTop;
      inspect(row.id);
    }
    function label(row,tag='div') {
      const block=el(tag,undefined,'directory-name');
      const image=el('img');
      image.alt='';
      illustrate(image,row.asset);
      const text=el('span');
      text.append(el('strong',row.name),row.category);
      block.append(image,text);
      return block;
    }
    function visit(row) {
      const find=button('Find on map',()=>locate(row),'visit-site');
      find.dataset.site=String(row.id);
      find.setAttribute('aria-label','Find '+row.name+' on map');
      return find;
    }
    function rowEntry(row) {
      const item=el('article',undefined,'directory-row');
      const select=el('input');select.type='checkbox';select.value=row.id;
      select.id='compare-building-'+row.id;
      select.setAttribute('aria-label','Compare '+row.name);
      select.dataset.disabledReason='Remove a building from the comparison before choosing another.';
      select.onchange=()=>{if(select.checked)selected.add(row.id);else selected.delete(row.id);updateControls();};
      const target=label(row,'label');
      target.htmlFor=select.id;
      const state=el('div',undefined,row.attention?'directory-warning':'');
      state.append(el('strong',row.status),el('span',row.detail||row.indicators.join(' · ')));
      const distance=el('div',undefined,'directory-distance');
      distance.append(el('strong',row.distance+' cells'),el('span','from receiving'));
      const p=sites.get(row.id),actions=el('div',undefined,'directory-buttons');
      actions.append(visit(row));
      item.append(select,target,state,distance,actions);
      if(p.replenish)state.append(el('span',targetSummary(s,p),'directory-target'));
      const recipes=batchOptions(s,p);
      if(!p.removal && (row.building || canRequestService(s,p) || roomFor(p,PROJECTS) || recipes.length || canSwitchBuilding(s.infrastructure,s.infrastructure.nodes[p.id]))){
        const expanded=managing===p.id;
        const manage=button(expanded?'Done':'Manage',()=>{
          managing=expanded?null:p.id;
          draw(body.scrollTop);
          const current=body.querySelector('[data-manage-site="'+p.id+'"]');
          current?.focus({preventScroll:true});
          current?.closest('article').scrollIntoView({block:'nearest'});
        },'manage-site');
        manage.dataset.manageSite=p.id;
        manage.setAttribute('aria-expanded',String(expanded));
        manage.setAttribute('aria-label',(expanded?'Done managing ':'Manage ')+row.name);
        actions.prepend(manage);
        if(expanded){
          const editor=el('div',undefined,'directory-editor');
          directoryActions(editor,s,p,recipes,text=>{
            positions.list=body.scrollTop;
            changed(text);
            const current=panel.querySelector('[data-manage-site="'+p.id+'"]');
            (current||panel.querySelector('#directory-search'))?.focus({preventScroll:true});
            current?.closest('article').scrollIntoView({block:'nearest'});
          });
          item.append(editor);
        }
      }
      return item;
    }
    function draw(scroll=0) {
      toolbar.hidden=compare;
      body.replaceChildren();
      body.classList.toggle('comparing',compare);
      if(compare) {
        count.textContent='Comparing '+selected.size+' buildings';
        body.append(comparisonTable(chosen(),label,visit,differencesOnly));
      } else {
        const terms=normalizeSearch(query).split(/\s+/);
        const matches=rows.filter(r=>(!category || category===r.category) && (!filter || r[filter]) && terms.every(term=>/^\d+$/.test(term)?r.name.split(/\s+/).includes(term):r.search.includes(term)));
        matches.sort((a,b)=>(sort==='attention'?Number(b.attention)-Number(a.attention):sort==='distance'?a.distance-b.distance:0)||order.compare(a.name,b.name));
        count.textContent=matches.length===rows.length?rows.length+(rows.length===1?' building':' buildings'):matches.length+' of '+rows.length+' buildings';
        if(!matches.length) {
          const empty=el('div',undefined,'directory-empty');
          empty.append(el('strong',rows.length?'No matching buildings':'No buildings yet'));
          empty.append(el('p',rows.length?'Try another building, resident or supply, or clear the filters.':'Choose Build to plan your first project.'));
          body.append(empty);
        }
        for(const row of matches)body.append(rowEntry(row));
      }
      updateControls();
      body.scrollTop=scroll;
      positions[compare?'table':'list']=body.scrollTop;
    }
    queryBox.oninput=()=>{query=queryBox.value;draw();};
    queryBox.onkeydown=e=>{
      if(e.isComposing || !['ArrowDown','Enter'].includes(e.key)) return;
      e.preventDefault();
      (body.querySelector('.visit-site') || clear).focus();
    };
    // Closing the modal can emit a final scroll event after the list loses its layout.
    body.onscroll=()=>{if(body.isConnected && body.clientHeight)positions[compare?'table':'list']=body.scrollTop;};
    draw(positions[compare?'table':'list']);
    if(returnSite!=null) {
      const target=body.querySelector('[data-site="'+returnSite+'"]');
      (target || queryBox).focus({preventScroll:true});
      target?.scrollIntoView({block:'nearest',container:'nearest'});
      returnSite=null;
    }
  }
  // Each Back entry owns its filters and comparison, even across another building lookup.
  function directoryState() {
    return {query,category,filter,sort,compare,differencesOnly,selected:[...selected],positions:{...positions}};
  }
  return {directoryState,render(view,s,options) {
    if(view==='overview'){managing=null;renderOverview(panel,s,navigate,illustrate,goal);}
    else if(view==='directory') {
      const searching=typeof options?.query==='string';
      if(options?.directory) {
        ({query,category,filter,sort,compare,differencesOnly}=options.directory);
        selected.clear();
        for(const id of options.directory.selected)selected.add(id);
        Object.assign(positions,options.directory.positions);
      } else if(searching) {
        query=options.query;
        category=filter='';
        compare=false;
        positions.list=0;
        returnSite=null;
      }
      renderDirectory(s);
      if(searching)panel.querySelector('#directory-search').focus();
    }
  }};
}
