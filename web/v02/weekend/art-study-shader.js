// Inserted only in the gallery, after the same lighting, tone mapping and
// depth pass used by the game's six styles. Colours here are display RGB.
export const shader = `
if(edition>=3){
  vec3 rgb=gl_FragColor.rgb;
  float y=dot(rgb,vec3(.26,.64,.10));
  float green=smoothstep(.0,.09,rgb.g-rgb.r);
  float blue=smoothstep(.0,.08,rgb.b-rgb.r);
  float warm=smoothstep(.03,.21,rgb.r-rgb.g);
  float edge=clamp(contour,0.,1.);
  if(edition==3){
    // Raised piping on silhouettes, with contrasting thread in the seams.
    vec3 floss=mix(vec3(.42,.12,.18),vec3(1.,.81,.51),smoothstep(.13,.72,y));
    floss=mix(floss,vec3(.08,.49,.37)*(.55+y),green);
    floss=mix(floss,vec3(.27,.38,.65)*(.72+y),blue);
    float seam=smoothstep(.04,.24,length(vec2(dFdx(y),dFdy(y))));
    rgb=mix(rgb,floss,.62);
    rgb=mix(rgb,vec3(.23,.066,.10),edge*.84);
    rgb=mix(rgb,vec3(1.,.87,.58),seam*(1.-edge)*.72);
  }else if(edition==4){
    vec3 oxide=mix(vec3(.29,.095,.058),vec3(1.,.58,.30),smoothstep(.05,.68,y));
    oxide=mix(oxide,vec3(.99,.84,.61),smoothstep(.59,.91,y));
    oxide=mix(oxide,vec3(.34,.40,.19)*(.52+y*1.28),green*.78);
    oxide=mix(oxide,vec3(.08,.51,.52)*(.6+y),blue);
    rgb=mix(oxide,rgb,.15);
    rgb+=vec3(.16,.095,.05)*smoothstep(.12,.35,length(vec2(dFdx(y),dFdy(y))));
    rgb*=1.-.065*occlusion;
  }else if(edition==5){
    float detail=length(vec2(dFdx(y),dFdy(y)));
    float ink=clamp(.76*edge+detail*1.9,0.,.94);
    vec3 paper=vec3(.99,.944,.801);
    vec3 washColor=mix(rgb,vec3(.32,.52,.29),green*.56);
    rgb=mix(paper,washColor,.45+.12*green);
    rgb=mix(rgb,vec3(.155,.18,.11),ink);
  }else{
    // Flat screen-printed shapes with a small, saturated colour palette.
    vec3 pigment=mix(vec3(.98,.67,.13),vec3(.95,.29,.18),warm);
    pigment=mix(pigment,vec3(.02,.64,.43),green);
    pigment=mix(pigment,vec3(.08,.32,.78),blue);
    vec3 shade=mix(vec3(.17,.12,.32),vec3(.015,.26,.24),green);
    rgb=mix(shade,pigment,smoothstep(.32,.365,y));
    rgb=mix(rgb,vec3(1.,.91,.63),smoothstep(.65,.71,y));
    rgb=mix(rgb,vec3(.04,.105,.22),1.-smoothstep(.13,.18,y));
  }
  gl_FragColor.rgb=rgb;
  return;
}
`;
