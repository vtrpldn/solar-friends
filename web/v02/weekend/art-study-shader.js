// Stable preference keys and shader branches shared by play and the gallery.
export const treatments = {
  bordado: {edition:3, name:'Bordado brasileiro', note:'Warm thread colours, raised seams and delicate gold edging.'},
  terracotta: {edition:4, name:'Barro e terracota', note:'Warm fired clay, burnished edges and cool glazed water.'},
  botanical: {edition:5, name:'Botanical expedition', note:'Sepia outlines and translucent leaf colours on ivory.'},
  modernism: {edition:6, name:'Tropical modernism', note:'Flat emerald, coral, gold and cobalt shapes with deep graphic shadows.'},
  vitral: {edition:7, name:'Vitral tropical', note:'Jewel-toned glass with dark lead seams around the village silhouettes.'},
  pastel: {edition:8, name:'Serra pastel', note:'Peach sunlight, lavender shadows and mint foliage in soft pastel.'},
  cyanotype: {edition:9, name:'Cianotipia', note:'A photographic negative in Prussian blue with luminous ivory outlines.'},
  marquetry: {edition:10, name:'Marchetaria', note:'Fitted pieces of honey, walnut and rosewood with bevelled edges.'},
  saojoao: {edition:11, name:'Noite de São João', note:'Indigo twilight and amber light spilling from the brightest surfaces.'},
  neon: {edition:12, name:'Fliperama neon', note:'Electric cyan and hot pink trace the village like an arcade cabinet after dark.'},
  sugar: {edition:13, name:'Vila de açúcar', note:'Strawberry roofs, pistachio lawns and thick vanilla icing on every ridge.'},
  samba: {edition:14, name:'Samba gráfico', note:'Black ink leaps off the page, leaving a trail of red and yellow prints.'},
  mercury: {edition:15, name:'Mercúrio mágico', note:'Pools of liquid chrome catch shifting bands of violet, lime and gold.'},
  kaleidoscope: {edition:16, name:'Caleidoscópio', note:'Six mirrored slices turn the farm into a flower of repeating rooftops.'},
};

// Map a screen point back through the same sector fold as edition 16.
export function unfoldPointer(mouse, aspect) {
  const x=mouse.x*aspect, y=mouse.y;
  const sector=Math.PI/3;
  const turns=Math.atan2(y,x)/sector;
  const angle=Math.abs(turns-Math.round(turns))*sector+.52;
  const radius=Math.hypot(x,y)*.70;
  mouse.set(Math.min(1,-.42+Math.cos(angle)*radius/aspect),Math.min(1,-.14+Math.sin(angle)*radius));
}

// Label one reflected copy, preferring the one nearest the pointer (or
// the horizontal centre line for speech). Outside the source wedge there
// is no visible copy to label.
export function foldLabel(point,aspect,pointer) {
  const x=(point.x+.42)*aspect, y=point.y+.14;
  const radius=Math.hypot(x,y)/.70;
  const offset=Math.atan2(y,x)-.52;
  if(radius && (offset<0 || offset>Math.PI/6))return false;
  let best=Infinity;
  for(let i=0;i<12;i++){
    const angle=Math.floor(i/2)*Math.PI/3+(i%2?-offset:offset);
    const u=radius*Math.cos(angle)/aspect,v=radius*Math.sin(angle);
    if(Math.abs(u)>1 || Math.abs(v)>1)continue;
    const distance=pointer?Math.hypot((u-pointer.x)*aspect,v-pointer.y):Math.abs(v);
    if(distance<best){point.x=u;point.y=v;best=distance;}
  }
  return best<Infinity;
}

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
  }else if(edition==6){
    // Flat screen-printed shapes with a small, saturated colour palette.
    vec3 pigment=mix(vec3(.98,.67,.13),vec3(.95,.29,.18),warm);
    pigment=mix(pigment,vec3(.02,.64,.43),green);
    pigment=mix(pigment,vec3(.08,.32,.78),blue);
    vec3 shade=mix(vec3(.17,.12,.32),vec3(.015,.26,.24),green);
    rgb=mix(shade,pigment,smoothstep(.32,.365,y));
    rgb=mix(rgb,vec3(1.,.91,.63),smoothstep(.65,.71,y));
    rgb=mix(rgb,vec3(.04,.105,.22),1.-smoothstep(.13,.18,y));
  }else if(edition==7){
    // Lead follows each pane's silhouette and breaks in luminance.
    float joint=max(edge,smoothstep(.045,.17,length(vec2(dFdx(y),dFdy(y)))));
    float light=smoothstep(.12,.74,y);
    vec3 glass=mix(vec3(.30,.06,.51),vec3(1.,.75,.19),light);
    glass=mix(glass,mix(vec3(.0,.17,.34),vec3(.12,.97,.67),light),green);
    glass=mix(glass,mix(vec3(.49,.025,.25),vec3(1.,.34,.09),light),warm);
    glass=mix(glass,vec3(.10,.43,.98)*(.52+light),blue);
    glass+=vec3(.38,.29,.14)*smoothstep(.57,.92,y);
    rgb=mix(glass,vec3(.044,.037,.09),joint*.96);
  }else if(edition==8){
    vec3 chalk=mix(vec3(.98,.65,.62),vec3(.47,.85,.74),green);
    chalk=mix(chalk,vec3(.64,.76,.98),blue);
    vec3 dusk=mix(vec3(.26,.19,.42),vec3(.71,.59,.8),smoothstep(.04,.37,y));
    rgb=mix(dusk,chalk,smoothstep(.16,.49,y));
    rgb=mix(rgb,vec3(1.,.93,.77),smoothstep(.42,.9,y));
    rgb=mix(rgb,vec3(.49,.31,.52),edge*.42);
  }else if(edition==9){
    float relief=length(vec2(dFdx(y),dFdy(y)));
    float exposure=clamp(.95-.94*y-.13*green+.16*warm,0.,1.);
    vec3 cyan=mix(vec3(.014,.053,.19),vec3(.015,.30,.55),smoothstep(.25,.76,exposure));
    cyan=mix(cyan,vec3(.81,.96,.94),smoothstep(.61,1.,exposure));
    rgb=mix(cyan,vec3(.96,1.,.93),max(edge,smoothstep(.04,.22,relief)));
  }else if(edition==10){
    // A narrow bevel picks up the light on one side of an inlay.
    float bevel=clamp((depthAt(paintUV+pixel*vec2(-1.,1.))-centerDepth)*depthRange,-1.,1.);
    float band=floor(y*7.)/7.;
    vec3 timber=mix(vec3(.22,.092,.065),vec3(1.,.79,.46),band);
    timber=mix(timber,vec3(.46,.15,.085)*(.57+band),warm);
    timber=mix(timber,vec3(.81,.61,.28)*(.4+band),green*.76);
    timber=mix(timber,vec3(.22,.34,.32)*(.55+band),blue);
    rgb=mix(timber,vec3(.14,.064,.034),.56*edge)+bevel*vec3(.22,.17,.105);
  }else if(edition==11){
    // Collect light only around real highlights, including lamps at night.
    float glowPool=0.;
    for(int k=0;k<12;k++){
      float angle=float(k)*2.39996;
      vec2 ray=vec2(cos(angle),sin(angle))*sqrt(float(k)+1.)*2.7;
      vec3 sampleColor=texture2D(village,paintUV+ray*pixel).rgb;
      glowPool+=smoothstep(.47,1.28,sampleColor.r)*max(0.,sampleColor.r-sampleColor.b);
    }
    vec3 twilight=mix(vec3(.038,.032,.14),vec3(.38,.26,.64),y);
    twilight=mix(twilight,vec3(.03,.55,.61)*(.16+y),green*.87);
    float fire=max(warm*smoothstep(.1,.6,y),smoothstep(.6,.89,y));
    rgb=mix(twilight,vec3(1.,.29+.56*y,.085),fire);
    rgb+=vec3(1.,.48,.11)*min(.47,glowPool*.095);
    rgb+=vec3(.32,.19,.48)*edge*.32;
  }else if(edition==12){
    // The tubes and their bloom both follow breaks in the scene.
    vec3 tube=mix(vec3(1.,.035,.53),vec3(.01,.98,1.),green);
    tube=mix(tube,vec3(1.,.75,.03),blue);
    float line=max(edge,smoothstep(.035,.16,length(vec2(dFdx(y),dFdy(y)))));
    float haloPower=0.;
    for(int k=0;k<12;k++){
      float angle=float(k)*2.39996;
      vec2 ray=vec2(cos(angle),sin(angle))*sqrt(float(k)+1.)*2.4;
      haloPower+=smoothstep(.016,.18,length(texture2D(village,paintUV+ray*pixel).rgb-center));
    }
    rgb=vec3(.025,.008,.105)+tube*(.27*y*y+.046*haloPower+line)+vec3(.33)*line*line;
  }else if(edition==13){
    vec3 candy=mix(vec3(1.,.75,.32),vec3(.51,.93,.55),green);
    candy=mix(candy,vec3(1.,.21,.46),warm);
    candy=mix(candy,vec3(.33,.84,1.),blue);
    rgb=mix(vec3(.42,.12,.31),candy,smoothstep(.03,.52,y));
    // Drape icing over the near side of each change in height.
    float lip=(depthAt(paintUV+pixel*vec2(0.,4.))-centerDepth)*depthRange;
    float icing=max(smoothstep(.23,.57,lip),.65*edge);
    rgb=mix(rgb,vec3(1.,.97,.84),max(icing,smoothstep(.49,.79,y)));
  }else if(edition==14){
    // Offset two impressions of the dark shapes behind the ink.
    vec3 ink=vec3(.065,.018,.11);
    vec3 page=vec3(1.,.94,.77);
    for(int k=2;k>0;k--){
      vec3 printColor=texture2D(village,paintUV+pixel*vec2(-10.,6.)*float(k)).rgb;
      float stamp=1.-smoothstep(.067,.094,dot(printColor,vec3(.26,.64,.10)));
      page=mix(page,k==2?vec3(1.,.71,.015):vec3(.99,.065,.12),stamp);
    }
    rgb=mix(page,ink,max(edge,1.-smoothstep(.24,.285,y)));
    rgb=mix(rgb,vec3(.95,.04,.095),warm*smoothstep(.28,.34,y));
  }else if(edition==15){
    // A folded reflection ramp turns subtle shading into liquid bands.
    float bend=y+.07*green-.06*warm+.16*length(vec2(dFdx(y),dFdy(y)));
    vec3 oil=.5+.5*cos(29.*bend+vec3(0.,2.,4.));
    float shine=pow(.5+.5*cos(53.*bend),6.);
    rgb=mix(vec3(.11,.025,.24),oil,smoothstep(.05,.46,y));
    rgb=mix(rgb,vec3(1.,.98,.8),shine*.93);
    rgb*=1.-edge*.65;
  }else if(edition==16){
    // Fold in pixel space so each reflected sector preserves its aspect ratio.
    vec2 pos=(paintUV-.5)/pixel;
    float sector=3.14159265/3.;
    float angle=abs(mod(atan(pos.y,pos.x+0.0001)+sector*.5,sector)-sector*.5)+.52;
    vec2 uv=vec2(.29,.43)+vec2(cos(angle),sin(angle))*length(pos)*pixel*.70;
    vec3 prism=texture2D(village,uv).rgb;
    rgb=sqrt(max(prism,vec3(0.)))*vec3(1.6,1.62,1.8);
    rgb=mix(vec3(dot(rgb,vec3(.26,.64,.10))),rgb,2.4);
    rgb=mix(rgb,vec3(.17,.015,.35),1.-smoothstep(.015,.13,length(prism)));
  }
  gl_FragColor.rgb=rgb;
  return;
}
`;
