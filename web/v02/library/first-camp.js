import {fixtureLamp} from './fixture-lamps.js';
import * as THREE from 'three';
import {box, beam, cylinder} from '../workshop/models.js';
import {metalRoof} from './roof-forms.js';

// The quick-build structures use rough posts, roof sheets and salvaged boards.
// They share a site size with later masonry/tile buildings, but no slab or tile.
export function firstCampShelter(stage=2) {
  const g=new THREE.Group();
  for(const z of [-1.65,1.65]){
    const h=2.58-z*.13;
    for(const side of [-1,1]){
      const x=2.15*side;
      const post=stage?h-.1:.32;
      cylinder(g,.075,.10,post,'timber',x,post/2,z,7);
      if(stage)beam(g,[x,h-.72,z],[x-.65*side,h-.12,z],.095,'timberLight');
    }
    if(stage)box(g,4.7,.15,.14,'timber',0,h-.12,z);
  }
  if(!stage){
    for(let i=0;i<5;i++)box(g,4.3,.09,.14,'timberLight',0,.045+i*.09,-1.15);
    return g;
  }
  for(const x of [-2.15,0,2.15])beam(g,[x,2.78,-1.65],[x,2.35,1.65],.1,'timber');
  // Even the half-built shelter offers shade, as in the opening objective.
  const cover=new THREE.Group();
  cover.position.x=stage===1?-1.24:0;
  metalRoof(cover,stage===1?2.48:4.96,4,2.32,2.84);
  g.add(cover);
  if(stage===1)return g;
  for(const x of [-2.15,2.15])beam(g,[x,.35,-1.65],[-x,2.5,-1.65],.08);
  fixtureLamp(g,-2.15,2.15,1.65,.33,'tile',.8);
  // Leave the centre open. The sleeping mats face the open side.
  for(const x of [-1.38,1.38]){
    box(g,.9,.055,1.95,'earth',x,.03,-.28);
    for(const z of [-1.12,.56])box(g,.9,.013,.09,'teal',x,.062,z);
    cylinder(g,.16,.16,.82,'tile',x,.215,-1.02,10).rotation.z=Math.PI/2;
    for(const dx of [-.23,.23])cylinder(g,.17,.17,.055,'plaster',x+dx,.215,-1.02,10).rotation.z=Math.PI/2;
  }
  return g;
}

export function campToilet(stage=2) {
  const g=new THREE.Group();
  for(let i=-4;i<=4;i++)box(g,.16,.10,1.7,'timberLight',i*.17,.05,0);
  if(!stage)return g;
  for(const x of [-.71,.71]){
    beam(g,[x,2.57,-.8],[x,2.33,.8],.11,'timber');
    for(const z of [-.8,.8]){
      const h=2.45-.15*z;
      box(g,.11,h,.11,'timber',x,h/2,z);
    }
  }
  for(const z of [-.8,.8])box(g,1.5,.11,.1,'timber',0,2.45-.15*z,z);
  // A dry toilet kit is fitted before the screen closes around it.
  cylinder(g,.29,.22,.42,'stone',0,.31,-.34,10);
  cylinder(g,.32,.32,.06,'plaster',0,.55,-.34,10);
  if(stage===1)return g;
  metalRoof(g,1.85,2.06,2.32,2.63);
  for(let i=-4;i<=4;i++){
    const tone=i%3===0?'earth':'timberLight';
    for(const x of [-.77,.77])box(g,.06,2.08,.17,tone,x,1.10,i*.18);
    box(g,.16,2.08,.055,tone,i*.17,1.1,-.835);
  }
  for(const side of [-1,1]){
    box(g,.26,2.08,.06,'timberLight',side*.59,1.1,.83);
    for(const y of [.24,1.92])box(g,.055,.11,1.68,'timber',side*.81,y,0);
  }
  for(let i=-2;i<=2;i++)box(g,.176,2,.07,'teal',i*.18,1.11,.84);
  for(const y of [.3,1.92])box(g,.91,.09,.055,'timber',0,y,.9);
  beam(g,[-.4,.34,.9],[.4,1.88,.9],.075,'timber');
  box(g,.09,.075,.11,'plaster',.33,1.03,.91);
  return g;
}
