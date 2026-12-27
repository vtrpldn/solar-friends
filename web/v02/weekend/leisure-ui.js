import {COMMUNITY} from '../library/community-defs.js';
import {HOUR} from './weather.js';
import {FESTA_ACTIVITIES} from './village-life.js';
import {openFestaPlanner} from './village-life-ui.js';
import {disabledReason} from './disabled-info.js';
import {feelText,INVITE_HOURS} from './venue-feel.js';
import {replyTo,capacity,inviteFriends,invited,leisureClosed,leisureVisit,visitorsAt} from './leisure.js';

const duration=m=>m>=60?Math.floor(m/60)+' h'+(m%60?' '+m%60+' min':''):m+' min';
export function renderLeisure(panel,s,p,def,changed,open){
  const venue=COMMUNITY[p.key];
  panel.hidden=!venue?.leisure || p.work<def.work || !!p.removal;
  if(panel.hidden)return;
  const $=id=>panel.querySelector('#venue-'+id);
  const visitors=visitorsAt(s,p),available=capacity(p)-visitors.length;
  const active=invited(s,p),closed=leisureClosed(s,p);
  const event=s.community?.events.find(e=>e.site===p.id && e.kind==='festa');
  const happening=event?.phase==='running';
  $('cover').textContent=venue.sheltered?'Under cover':'Open air';
  $('places').textContent=happening?'Festa in progress':available?
    available+' of '+capacity(p)+' places free':'All places taken';
  $('feel').textContent=feelText(p.key).replace(/^./,c=>c.toUpperCase());
  const names=visitors.map(r=>{
    const visit=leisureVisit(r);
    return r.name+' · '+(visit.elapsed>0?visit.label:'On the way');
  });
  $('visitors').textContent=closed||names.join('\n')||'No visitors yet. Friends come here in their free time.';
  const minutes=active?Math.max(1,Math.ceil((p.inviteUntil-s.time)*60/HOUR-1e-8)):0;
  $('invitation').textContent=happening?'Friends and neighbours are celebrating here.':
    active?'Invitation open · '+duration(minutes)+' left':
    'Friends who can stop come straight away, even from work if they need a break. The invitation stays open for '+INVITE_HOURS+' game hours.';
  // While it is open, say why each of the others has not come.
  if(active && !happening && !closed)$('invitation').textContent+=s.people.filter(r=>!visitors.includes(r)).map(r=>({r,reply:replyTo(s,r,p)}))
    .filter(({reply})=>!reply.yes).slice(0,6).map(({r,reply})=>'\n'+r.name+' '+reply.why).join('');
  const invite=$('invite');
  invite.hidden=happening;
  invite.disabled=!active&&!!closed;
  disabledReason(invite,invite.disabled?closed:'');
  invite.textContent=active?'End invitation':'Invite friends';
  invite.onclick=()=>changed(inviteFriends(s,p));
  const festa=$('festa');
  festa.hidden=!FESTA_ACTIVITIES[p.key];
  festa.textContent=event?'View festa':'Plan a festa';
  festa.onclick=()=>openFestaPlanner(p.id,open,event?.id);
}
