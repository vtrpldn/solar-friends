import {coastAt,BEACH} from './coast-layout.js';
import { elevationVertex } from './elevation.js';
import { riverBankAt } from './river-layout.js';
import { accessRoadAt } from './road-layout.js';
import { DEPOSIT_SIZE } from './natural-resources.js';
import { MAP_HALF } from './map-size.js';
export const TERRAIN_TOOLS = ['raise', 'lower', 'flatten', 'smooth'];
// Ungraded plots have no foundation pad. Apply the existing clearance
// around their whole footprint, including the far end of a rotated field.
function nearProject(p,column,row) {
  if (p.felled) return false;
  const dx=column-p.x, dz=row-p.z;
  if (dx<=-3 || dz<=-3) return false;
  const size=p.key==='field' ? p.fieldSize :
    p.natural && (p.key==='supply-2' || p.key==='supply-3') ? DEPOSIT_SIZE : null;
  if (!size) return dx<3 && dz<3;
  const turn=(p.rotation||0)%2;
  return dx<size[turn]+2 && dz<size[1-turn]+2;
}

function protectedVertex(s,a,b) {
  const column=a/2+32,row=b/2+32;
  return coastAt(column,row,BEACH+2,s.landSeed) || riverBankAt(column,row,3,s.landSeed) ||
    accessRoadAt(column,row,3) || Math.hypot(column-s.stock.x,row-s.stock.z)<5 ||
    s.terrainPads?.some(p=>!p.terraform && a>=p.left-2 && a<=p.right+2 && b>=p.top-2 && b<=p.bottom+2) ||
    s.projects.some(p=>nearProject(p,column,row));
}

// Vertex overrides share the saved terrain layer, below immutable building pads.
export function terraform(s, x, z, tool, radius = 8, level = null) {
  if (!TERRAIN_TOOLS.includes(tool) || ![4,8,12].includes(radius) ||
      !Number.isFinite(x) || !Number.isFinite(z) || Math.abs(x)>MAP_HALF || Math.abs(z)>MAP_HALF) return false;
  const pads = s.terrainPads || [];
  const vertices = {...pads.find(p => p.terraform)?.vertices};
  const height = (a,b) => elevationVertex(a,b,s.elevationSeed,pads);
  const target = level ?? height(Math.round(x/2)*2,Math.round(z/2)*2);
  if (!Number.isFinite(target) || target<0 || target>12) return false;
  const edit = {};
  let changed = false;
  for(let a=Math.max(-MAP_HALF,Math.ceil((x-radius)/2)*2);a<=Math.min(MAP_HALF,x+radius);a+=2)
    for(let b=Math.max(-MAP_HALF,Math.ceil((z-radius)/2)*2);b<=Math.min(MAP_HALF,z+radius);b+=2){
      const distance=Math.hypot(a-x,b-z);
      if(distance>=radius)continue;
      if (protectedVertex(s,a,b)) continue;
      const old=elevationVertex(a,b,s.elevationSeed,pads,edit), weight=(1-distance/radius)**2;
      const average=(height(a-2,b)+height(a+2,b)+height(a,b-2)+height(a,b+2))/4;
      const next=Math.max(0,Math.min(12,tool==='raise'?old+.6*weight:tool==='lower'?old-.6*weight:
        old+((tool==='flatten'?target:average)-old)*Math.min(1,weight*2)));
      // Only the underlying terrain is editable. Undo the foundation blend
      // for this delta so the shoulder is not applied twice on the next draw.
      if(!edit.share)continue;
      const base=Math.max(0,Math.min(12,edit.base+(next-old)/edit.share));
      if(Math.abs(base-edit.base)*edit.share<.00001)continue;
      vertices[`${a},${b}`]=base;changed=true;
    }
  if(changed)s.terrainPads=[...pads.filter(p=>!p.terraform),{terraform:true,vertices}];
  return changed;
}
// A road or other site can appear after a stroke. Keep the original snapshot
// on top until every changed vertex can be restored. Later strokes can still
// be undone normally, without overwriting the pending snapshot.
export function undoTerrainEdit(s, history) {
  if (!history.length) return 'empty';
  const previous = history.at(-1);
  const vertices = {...previous?.vertices};
  const current = s.terrainPads.find(p=>p.terraform);
  let blocked = false, restored = false;
  // Brushes only add or overwrite vertex keys, never delete them.
  for (const [key,value] of Object.entries(current?.vertices || {})) {
    if (vertices[key] === value) continue;
    const [x,z] = key.split(',').map(Number);
    if (protectedVertex(s,x,z)) {
      vertices[key] = value;
      blocked = true;
    } else restored = true;
  }
  if (blocked && !restored) return 'blocked';
  s.terrainPads = s.terrainPads.filter(p=>!p.terraform);
  if (blocked) {
    s.terrainPads.push({terraform:true,vertices});
    return 'partial';
  }
  history.pop();
  if (previous) s.terrainPads.push(previous);
  return 'complete';
}

export function validTerrainVertices(p) {
  if(p.terraform!==true || !p.vertices || typeof p.vertices!=='object' || Array.isArray(p.vertices))return false;
  const entries=Object.entries(p.vertices);
  return entries.length<=16641 && entries.every(([key,h])=>{
    if(!/^-?\d+,-?\d+$/.test(key))return false;
    const [x,z]=key.split(',').map(Number);
    return [x,z].every(n=>n%2===0 && Math.abs(n)<=MAP_HALF) && Number.isFinite(h) && h>=0 && h<=12;
  });
}
