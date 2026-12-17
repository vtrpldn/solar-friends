import {box,cylinder,windowPane} from '../workshop/models.js';

// A short timber arm, a folded enamel shade and frosted glass. Anchor the
// arm on a post or lintel and keep the lens separate through mesh batching.
export function fixtureLamp(g,x,y,z,reach,trim='teal',scale=1){
  const end=z+reach;
  box(g,.07*scale,.065*scale,Math.abs(reach)+.08*scale,'timber',x,y,z+reach/2);
  cylinder(g,.043*scale,.06*scale,.075*scale,trim,x,y-.055*scale,end,8);
  cylinder(g,.066*scale,.19*scale,.08*scale,trim,x,y-.12*scale,end,8);
  const lens=windowPane(cylinder(g,.132*scale,.10*scale,.22*scale,'plaster',x,y-.26*scale,end,8));
  lens.material.userData.fixtureLamp=true;
  cylinder(g,.114*scale,.092*scale,.03*scale,trim,x,y-.38*scale,end,8);
  return lens;
}
