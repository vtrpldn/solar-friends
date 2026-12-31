// Common mutation paths for the map, utility controls and an authorized proposal.
import {foodPolicy} from './food-policy.js';
import {gate} from './commons.js';
import {setCalcadaoReserve} from './infrastructure.js';
import {IRRIGATION_POLICIES} from './biological-production.js';

export function changeConnection(s,id,action){
 const sys=s.infrastructure,link=sys.links.find(l=>l.id===id);
 if(!link||!['on','off','remove'].includes(action))return 'Connection unavailable.';
 if(action==='remove'&&link.automatic)return 'This connection follows the site.';
 if(action!=='remove'&&link.enabled===(action==='on'))return 'Connection already changed.';
 const verb={on:'Resume',off:'Pause',remove:'Remove'}[action];
 const pending=gate(s,'connection',[id,action],link.kind==='power'?['land']:['land','water'],
   verb+' '+link.kind+' line from #'+link.from+' to #'+link.to);
 if(pending)return pending;
 if(action==='remove')sys.links=sys.links.filter(l=>l!==link);
 else link.enabled=action==='on';
 return '';
}

export function setGridService(s,id,enabled){
 const grid=s.infrastructure?.grid;
 if(id!==0||!grid||typeof enabled!=='boolean'||grid.enabled===enabled)return 'Grid setting changed.';
 const pending=gate(s,'service',[0,enabled],['spending','work'],enabled?'Reconnect grid backup':'Rely on village power alone');
 if(pending)return pending;
 grid.enabled=enabled;
 if(!enabled)grid.importing=0;
 return '';
}

export function setWaterPlan(s,id,setting){
 const p=s.projects.find(p=>p.id===id&&!p.removal);
 if(!p)return 'Water site unavailable.';
 if(typeof setting==='number'){
  if(s.infrastructure.nodes[id]?.kind!=='calcadao')return 'Choose an irrigation tank.';
  const pending=gate(s,'waterPlan',[id,setting],['water'],'Hold '+setting+' L in irrigation tank #'+id);
  if(pending)return pending;
  return setCalcadaoReserve(s.infrastructure,id,setting)?'':'Invalid irrigation reserve.';
 }
 if(!Object.hasOwn(IRRIGATION_POLICIES,setting))return 'Choose a valid irrigation plan.';
 const pending=gate(s,'waterPlan',[id,setting],['land','water'],'Site #'+id+' · '+IRRIGATION_POLICIES[setting]);
 if(pending)return pending;
 p.irrigationPolicy=setting;
 return '';
}

const foodChoices={
 emergencyFood:'Automatic food purchases',mixedShopping:'Mixed groceries when meals get narrow',foodReserveDays:'Food reserve in days',
 foodPurchaseBudget:'Daily grocery budget including transport (R$)',
 automatic:'Automatic cooking',freshDays:'Fresh meals in days',provisionDays:'Dried provisions in days'
};
// Switching something off or lowering a target commits the village to nothing,
// so only a larger plan goes to the roda. `current` is the value in force when
// the village has never set one.
const foodDefaults={emergencyFood:true,mixedShopping:false,foodReserveDays:1.5};
export function setFoodPlan(s,key,value,current=foodDefaults[key]){
 const kitchen=['automatic','freshDays','provisionDays'].includes(key);
 const store=kitchen?foodPolicy(s):s;
 if(!Object.hasOwn(foodChoices,key))return 'Unknown food setting.';
 const now=store[key]??current;
 if(typeof value==='boolean'?!value||now===true:value<=now){store[key]=value;return '';}
 const label=foodChoices[key]+' · '+(typeof value==='boolean'?(value?'on':'off'):value);
 const pending=gate(s,'foodPlan',[key,value],kitchen?['work','spending']:['spending'],label,
   key==='foodPurchaseBudget'?value:0);
 if(pending)return pending;
 store[key]=value;
 return '';
}

export function setMaintenance(s,id,key,enabled){
 const n=s.infrastructure?.nodes[id];
 if(!n||!['maintainFresh','maintainSanitation'].includes(key)||typeof enabled!=='boolean')return 'Check the service site.';
 const task=key==='maintainFresh'?'drinking water':'sanitation';
 const pending=gate(s,'maintenance',[id,key,enabled],['water','work'],
   (enabled?'Resume':'Pause')+' automatic '+task+' service at #'+id);
 if(pending)return pending;
 n[key]=enabled;
 return '';
}
