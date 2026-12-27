import {shader, treatments} from './art-study-shader.js';
import * as THREE from 'three';

const paintedColors = new WeakMap();

// Drifting cloud shadows are shared by the land and everything standing on it.
export const villageClouds = {offset: {value: new THREE.Vector2()}, strength: {value: 0}};
export const CLOUD_GLSL = `
  uniform vec2 cloudOffset;
  uniform float cloudStrength;
  float cloudHash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
  float cloudNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(cloudHash(i), cloudHash(i + vec2(1, 0)), f.x),
               mix(cloudHash(i + vec2(0, 1)), cloudHash(i + vec2(1)), f.x), f.y);
  }
  float cloudLight(vec2 p) {
    if (cloudStrength == 0.0) return 1.0;
    p += cloudOffset;
    float cover = cloudNoise(p * .011) * .72 + cloudNoise(p * .029 + 11.0) * .28;
    return 1.0 - cloudStrength * smoothstep(.44, .70, cover);
  }`;
export function useVillageClouds(shader) {
  shader.uniforms.cloudOffset = villageClouds.offset;
  shader.uniforms.cloudStrength = villageClouds.strength;
}

// Field meshes can already carry this hook before their parent is painted.
const matteMaterials = new WeakSet();
export function applyMatteFinish(material) {
  if (matteMaterials.has(material)) return;
  matteMaterials.add(material);
  material.roughness = Math.max(.92, material.roughness);
  const compile = material.onBeforeCompile;
  const cacheKey = material.customProgramCacheKey();
  material.customProgramCacheKey = () => `${cacheKey}|village-matte`;
  material.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer);
    useVillageClouds(shader);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 paintWorld;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 paintPosition = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          paintPosition = instanceMatrix * paintPosition;
        #endif
        paintWorld = (modelMatrix * paintPosition).xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 paintWorld;
        ${CLOUD_GLSL}`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        // Let the planes of the model carry the light. Direct sunlight
        // fades under cloud, while the skylight continues to fill the shade.
        reflectedLight.directDiffuse *= cloudLight(paintWorld.xz);
        reflectedLight.directSpecular *= .22;
        reflectedLight.indirectSpecular *= .35;`);
  };
}

export function paintVillageModel(model) {
  model.traverse(mesh => {
    const source = mesh.material;
    if (!source?.isMeshStandardMaterial || source.transparent || source.userData.windowPane ||
        source.emissive.getHex() !== 0) return;
    if (!paintedColors.has(source)) {
      const material = mesh.userData.ownedMaterial ? source : source.clone();
      // Preserve the authored hue, especially pale bark, silvery leaves and
      // teal joinery. Compress only the most saturated pigments. White is
      // also the multiplier for vertex-painted fields and instanced crops.
      const {h, s, l} = source.color.getHSL({}, THREE.SRGBColorSpace);
      if (!source.userData.preserveColor && s > .42) material.color.setHSL(h, .42 + (s - .42) * .45, l, THREE.SRGBColorSpace);
      applyMatteFinish(material);
      paintedColors.set(source, material);
      paintedColors.set(material, material);
    }
    mesh.material = paintedColors.get(source);
  });
  return model;
}

// Stable storage keys are independent of the order in the settings menu.
export const ART_STYLES = {
  miniature: 'Handmade miniature',
  cordel: 'Cordel woodcut',
  gouache: 'Gouache countryside',
  azulejo: 'Azulejo mural',
  paper: 'Layered paper',
  postcard: '16-bit postcard',
  ...Object.fromEntries(Object.entries(treatments).map(([key,t])=>[key,t.name])),
};

// The two study sheets reuse edition numbers. The legacy gouache flag
// controls a separate tone ramp and stays off for all styles.
const firstSheet = ['cordel', 'miniature', 'gouache'];
const secondSheet = ['azulejo', 'paper', 'postcard'];

export function createPaintedView(renderer, soonSeen) {
  const size = new THREE.Vector2();
  const target = new THREE.WebGLRenderTarget(1, 1, {
    samples: 4,
    type: THREE.HalfFloatType,
    depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType),
  });
  const scene = new THREE.Scene();
  const camera = new THREE.Camera();
  const material = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      village: {value: target.texture}, pixel: {value: new THREE.Vector2()},
      edition: {value: 0}, studies: {value: false}, glow: {value: 0}, gouache: {value: false}, brush: {value: 1},
      villageDepth: {value: target.depthTexture}, depthRange: {value: 1}, perspectiveNear: {value: 0},
      focusDepth: {value: 0}, viewHeight: {value: 1},
      contactRadius: {value: 1}, shadowTint: {value: new THREE.Color()},
    },
    vertexShader: `
      varying vec2 paintUV;
      void main() {
        paintUV = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }`,
    fragmentShader: `
      uniform sampler2D village, villageDepth;
      uniform vec2 pixel;
      uniform float glow, brush, depthRange, contactRadius, focusDepth, viewHeight;
      uniform float perspectiveNear;
      uniform bool gouache;
      uniform int edition;
      uniform bool studies;
      uniform vec3 shadowTint;
      varying vec2 paintUV;
      // Convert perspective depth to the same normalized distance used for
      // painted edges, occlusion and paper shadows in the village view.
      float depthAt(vec2 uv) {
        float d=texture2D(villageDepth,uv).r;
        if(perspectiveNear==0.)return d;
        return d*perspectiveNear/(perspectiveNear+(1.-d)*depthRange);
      }
      // Change the tonal ramp at each pixel, without blending across edges.
      vec3 gouacheTones(vec3 color) {
        vec3 luma = vec3(.2126, .7152, .0722);
        float tone = dot(color, luma);
        float interval = tone * 9.0;
        float band = (floor(interval) + smoothstep(.28, .72, fract(interval))) / 9.0;
        vec3 pigment = color + (band - tone) * .67;
        vec3 tint = mix(vec3(.98, .99, 1.04), vec3(1.035, 1.01, .96),
                        smoothstep(.24, .78, tone));
        return clamp(pigment * tint, 0.0, 1.0);
      }
      // Mix a few printing inks in display space. Keep night values low so
      // the paper never becomes a second light source after sunset.
      vec3 printVillage(vec3 rgb, float edge) {
        float value = dot(rgb, vec3(.2126,.7152,.0722));
        float greens = smoothstep(.012,.095,rgb.g-max(rgb.r,rgb.b));
        float clay = smoothstep(.045,.23,rgb.r-rgb.g);
        vec3 ink = vec3(.064,.135,.145);
        vec3 paper = vec3(1.,.919,.714);
        vec3 leaf = mix(vec3(.10,.29,.235),vec3(.86,.795,.32),smoothstep(.27,.65,value));
        vec3 earth = mix(vec3(.48,.133,.085),vec3(.95,.425,.164),smoothstep(.19,.60,value));
        vec3 pigment = mix(rgb,leaf,greens*.89);
        pigment = mix(pigment,earth,clay*.56);
        float tone = dot(pigment,vec3(.2126,.7152,.0722));
        float cut = tone*5.;
        float band = (floor(cut)+smoothstep(.32,.68,fract(cut)))/5.;
        pigment += (band-tone)*.86;
        pigment = mix(pigment,paper,smoothstep(.61,.98,value)*.65);
        pigment = mix(pigment,ink,(1.-smoothstep(.08,.39,value))*.55);
        return mix(pigment,ink,edge*.92);
      }
      vec3 miniature(vec3 color, float occlusion) {
        float shade = smoothstep(.025,.45,occlusion*.24);
        vec3 warm = color*vec3(1.11,.97,.855);
        warm = mix(warm,vec3(.36,.198,.126),shade*.21);
        warm *= 1.-.34*shade;
        float light = smoothstep(.29,.94,dot(warm,vec3(.3,.57,.13)));
        warm += light*light*vec3(.085,.05,.021);
        return warm;
      }
      vec3 countryside(vec3 color) {
        float light=dot(color,vec3(.2126,.7152,.0722));
        float tone = light*6.;
        float band = (floor(tone)+smoothstep(.29,.71,fract(tone)))/6.;
        vec3 shade = vec3(.24,.31,.52);
        vec3 meadow = mix(vec3(.09,.44,.48),vec3(.93,.93,.54),smoothstep(.25,.72,light));
        float green = smoothstep(.01,.115,color.g-max(color.r,color.b));
        color = mix(color,meadow,green*.74);
        color = mix(color,shade,.25*(1.-smoothstep(.1,.47,light)));
        color += (band-light)*.6;
        color = mix(color,vec3(1.,.91,.74),smoothstep(.48,.99,light)*.34);
        return color;
      }
      vec3 azulejo(vec3 color, float contour) {
        float value=dot(color,vec3(.18,.74,.08));
        float cobalt=smoothstep(.025,.19,color.r-color.g);
        value-=.13*cobalt;
        float band=value*6.;
        value=(floor(band)+smoothstep(.24,.75,fract(band)))/6.;
        vec3 blue=mix(vec3(.028,.085,.242),vec3(.04,.33,.68),smoothstep(.08,.38,value));
        blue=mix(blue,vec3(.93,.953,.908),smoothstep(.28,.69,value));
        blue=mix(blue,vec3(.024,.121,.35),contour*.78);
        return blue;
      }
      vec3 cutPaper(vec3 rgb, float depth) {
        float v=dot(rgb,vec3(.2126,.7152,.0722));
        vec3 base=vec3(.993,.839,.57);
        if(rgb.g>rgb.r+.016 && rgb.g>rgb.b){
          base=v<.28?vec3(.044,.206,.236):v<.414?vec3(.073,.395,.34):v<.535?vec3(.281,.61,.405):vec3(.683,.775,.297);
        }else if(rgb.r>rgb.g+.09){
          base=v<.20?vec3(.305,.121,.155):v<.37?vec3(.777,.202,.129):v<.55?vec3(.98,.386,.162):vec3(1.,.723,.398);
        }else if(v<.59)base=v<.28?vec3(.104,.124,.197):vec3(.224,.509,.619);
        float drop=0.;
        float rim=0.;
        for(int j=1;j<7;j++){
          vec2 off=pixel*float(j)*vec2(-.68,.97);
          float above=(depth-depthAt(paintUV+off))*depthRange;
          drop+=smoothstep(.28,1.2,above)/6.;
          if(j==1)rim=smoothstep(.26,1.0,-above);
        }
        base=mix(base,rgb,.18);
        base=mix(base,vec3(.09,.065,.13),drop*.60);
        return mix(base,vec3(1.,.914,.68),rim*.7);
      }
      vec3 postcard(vec3 rgb) {
        float l=dot(rgb,vec3(.22,.66,.12));
        float t=floor(l*8.)/8.;
        vec3 ramp=mix(vec3(.13,.075,.224),vec3(.95,.48,.31),smoothstep(.13,.51,t));
        ramp=mix(ramp,vec3(1.,.846,.555),smoothstep(.44,.8,t));
        if(rgb.g>max(rgb.r,rgb.b)+.012){
          ramp=mix(vec3(.105,.123,.266),vec3(.109,.483,.423),smoothstep(.125,.4,t));
          ramp=mix(ramp,vec3(.807,.876,.365),smoothstep(.36,.7,t));
        } else if(rgb.b>rgb.r && rgb.b>rgb.g){
          ramp=mix(vec3(.128,.113,.27),vec3(.463,.731,.927),t);
        }
        return mix(ramp,floor(rgb*8.)/8.,.21);
      }
      void main() {
        bool clearAir = !studies && (edition == 1 || edition == 2);
        vec3 center = texture2D(village, paintUV).rgb;
        vec3 paint = center;
        float total = 1.0;
        float centerDepth = depthAt(paintUV);
        float occlusion = 0.0;
        float contour = 0.0;
        // Opposite samples cancel the depth gradient of an uninterrupted slope.
        // A nearby surface in front of that slope leaves a positive residual.
        for (int i = 0; i < 4; i++) {
          float angle = float(i) * 0.785398;
          vec2 direction = vec2(cos(angle), sin(angle));
          // A wide fixed ring stamps a second silhouette beside thin posts
          // and shutters. Keep miniature contact shading against the join.
          float reach = (!studies && edition==1) ? min(contactRadius, 2.0) : contactRadius;
          vec2 offset = direction * pixel * reach;
          float front = (centerDepth - depthAt(paintUV + offset)) * depthRange;
          float back = (centerDepth - depthAt(paintUV - offset)) * depthRange;
          float nearest = max(front, back);
          float crease = smoothstep(.25, .85, front + back);
          // The miniature style shades only the join itself: a soft line where a
          // wall, post or stem meets what is right behind it. Reaching further up
          // drew dark sleeves around posts and an ink outline around every flower.
          occlusion += (!studies && edition==1)
            ? .5 * smoothstep(.06, .5, front + back) * (1.0 - smoothstep(.22, .8, nearest))
            : crease * (1.0 - smoothstep(1.05, 2.1, nearest));

          if (clearAir) continue;
          // Balance the filter across both screen axes.
          offset = vec2(cos(angle * 2.0), sin(angle * 2.0)) * pixel * brush;
          vec3 nearby = texture2D(village, paintUV + offset).rgb;
          float depthChange = abs(centerDepth - depthAt(paintUV + offset)) * depthRange;
          float colorChange = length(center - nearby);
          // Reuse the four neighbouring taps to outline raised objects.
          contour = max(contour,smoothstep(.19,.79,depthChange)
                     * (.55+.45*smoothstep(.035,.35,colorChange)));
          float weight = .8 * (1.0 - smoothstep(.09, .34, depthChange))
                            * (1.0 - smoothstep(.025, .17, colorChange));
          paint += nearby * weight;
          total += weight;
        }
        vec3 painted = gouache ? center : paint / total;
        if (centerDepth < .99999) {
          painted *= mix(vec3(1.0), shadowTint, clamp(occlusion * .13, 0.0, .38));
        }
        vec3 halo = vec3(0.0);
        if (glow > 0.0) {
          for (int i = 0; i < 8; i++) {
            float angle = float(i) * 0.785398;
            vec2 direction = vec2(cos(angle), sin(angle));
            vec3 highlight = texture2D(village, paintUV + direction * pixel * 8.0).rgb;
            halo += max(highlight - vec3(0.75), 0.0);
          }
        }
        vec2 grid=floor(gl_FragCoord.xy/5.);
        if(studies){
          if(edition==2) painted=texture2D(village,(grid+.5)*pixel*5./1.5).rgb;
        } else if (edition==1 && perspectiveNear==0.) {
          // Orthographic depth is linear. Focus on the orbit target, with
          // a sharp zone that scales with zoom and fits a resident up close.
          float error = abs(centerDepth - focusDepth) * depthRange;
          float sharp = max(1.6, viewHeight * .25);
          float blur = smoothstep(sharp, sharp + viewHeight * .52, error);
          if (blur > .005 && centerDepth < .99999) {
            vec3 sum = painted;
            float count = 1.;
            for (int j=1;j<28;j++) {
              float angle=float(j)*2.39996;
              vec2 delta=vec2(cos(angle),sin(angle))*sqrt(float(j)/28.);
              vec2 uv=paintUV+delta*pixel*(blur*2.);
              // Reject samples on the sharp plane and beyond the map edge.
              float depth=depthAt(uv);
              float distanceFromFocus=abs(depth-focusDepth)*depthRange;
              float weight=smoothstep(sharp,sharp+viewHeight*.08,distanceFromFocus)
                          * (1.-step(.99999,depth));
              sum+=texture2D(village,uv).rgb*weight;
              count+=weight;
            }
            painted=sum/count;
          }
        }
        gl_FragColor = vec4(painted + halo * glow / 8.0, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        if (gouache && centerDepth < .99999) {
          gl_FragColor.rgb = gouacheTones(gl_FragColor.rgb);
        }
        ${shader}
        if (!studies && edition==1) {
          gl_FragColor.rgb=miniature(gl_FragColor.rgb,occlusion);
          return;
        }
        if(studies){
          if(edition==0) gl_FragColor.rgb=azulejo(gl_FragColor.rgb,contour);
          else if(edition==1) gl_FragColor.rgb=cutPaper(gl_FragColor.rgb,centerDepth);
          else gl_FragColor.rgb=postcard(gl_FragColor.rgb);
        } else if (edition==2) gl_FragColor.rgb=countryside(gl_FragColor.rgb);
        else if (!gouache) {
          if (centerDepth < .99999) gl_FragColor.rgb = printVillage(gl_FragColor.rgb,contour);
          else if(perspectiveNear==0.) gl_FragColor.rgb = mix(gl_FragColor.rgb,vec3(.93,.868,.706),.80);
        }
      }`,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  scene.add(quad);

  let started = false;
  return (village, view, treatment) => {
    const second = secondSheet.includes(treatment.artStyle);
    material.uniforms.studies.value = second;
    material.uniforms.edition.value = treatments[treatment.artStyle]?.edition ?? (second ? secondSheet : firstSheet).indexOf(treatment.artStyle);
    const clearAir = treatment.artStyle === 'miniature' || treatment.artStyle === 'gouache';
    material.uniforms.glow.value = clearAir ? 0 : treatment.bloom ?? 0;
    material.uniforms.focusDepth.value = (treatment.focusDistance - view.near) / (view.far - view.near);
    material.uniforms.perspectiveNear.value = view.isPerspectiveCamera ? view.near : 0;
    const height = view.isPerspectiveCamera ? 2 * Math.tan(THREE.MathUtils.degToRad(view.fov/2)) * 6 : (view.top - view.bottom) / view.zoom;
    material.uniforms.viewHeight.value = height;
    material.uniforms.brush.value = (treatment?.paint ?? 1) * THREE.MathUtils.clamp(1.55 - view.zoom * .43, .8, 1.5);
    material.uniforms.depthRange.value = view.far - view.near;
    material.uniforms.shadowTint.value.copy(treatment.shadowTint);
    renderer.getDrawingBufferSize(size);
    if (target.width !== size.x || target.height !== size.y) {
      target.setSize(size.x, size.y);
      material.uniforms.pixel.value.set(1.5 / size.x, 1.5 / size.y);
    }
    const pixelsPerMetre = size.y / height;
    material.uniforms.contactRadius.value = THREE.MathUtils.clamp(pixelsPerMetre * .45, 1.5, 8);
    renderer.setRenderTarget(target);
    // Hand the graphics driver every shader at once, so it can compile them side by side
    // instead of one after another as the first picture is drawn.
    if (!started) {
      started = true;
      renderer.compile(village, view);
      if (soonSeen) renderer.compile(soonSeen(), view, village);
    }
    renderer.render(village, view);
    renderer.setRenderTarget(null);
    renderer.render(scene, camera);
  };
}
