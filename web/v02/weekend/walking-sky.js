import * as THREE from "three";

// A distant, camera-centred backdrop. No depth writes, so the painted pass
// never interprets the horizon as a nearby surface or blurs its edges.
export function walkingSky(scene) {
  const uniforms={
    horizon:{value:scene.fog.color},
    lightDir:{value:new THREE.Vector3()},
    day:{value:1},cover:{value:0},drift:{value:0},
  };
  const dome=new THREE.Mesh(new THREE.SphereGeometry(300,32,16),new THREE.ShaderMaterial({
    uniforms,side:THREE.BackSide,depthWrite:false,
    vertexShader:`
      varying vec3 direction;
      void main(){
        direction=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 direction;
      uniform vec3 horizon, lightDir;
      uniform float day, cover, drift;
      float hash(vec2 p){return fract(sin(dot(p,vec2(43.13,17.71)))*4317.21);}
      float noise(vec2 p){
        vec2 cell=floor(p), f=fract(p);
        return mix(mix(hash(cell),hash(cell+vec2(1,0)),f.x),
                   mix(hash(cell+vec2(0,1)),hash(cell+vec2(1)),f.x),f.y);
      }
      void main(){
        vec3 ray=normalize(direction);
        vec3 zenith=mix(vec3(.005,.009,.04),vec3(.085,.35,.61),day);
        zenith=mix(zenith,horizon*.57,cover);
        vec3 sky=mix(horizon,zenith,smoothstep(-.02,.58,ray.y));
        float alignment=max(0.,dot(ray,lightDir));
        vec3 disc=mix(vec3(.65,.75,1.),vec3(1.,.78,.39),day);
        sky+=disc*(.28*pow(alignment,28.)+2.*smoothstep(.9993,.9995,alignment))*(1.-cover);
        if(ray.y>.025){
          vec2 p=ray.xz/(ray.y+.13);
          vec2 stars=p*48.;
          float pin=1.-smoothstep(.025,.115,length(fract(stars)-.5));
          sky+=(1.-day)*pin*step(.985,hash(floor(stars)));
          p+=vec2(drift,0.);
          float n=noise(p)*.67+noise(p*2.7)*.23+noise(p*6.2)*.10;
          float cloud=smoothstep(.59,.64,n+cover*.28);
          vec3 lit=mix(horizon*.73,horizon+vec3(.4,.42,.41)*day,step(.68,n+cover*.22));
          sky=mix(sky,lit,cloud*smoothstep(.025,.23,ray.y)*.78);
        }
        float ridge=.009+.058*noise(ray.xz*4.)+.013*noise(ray.xz*23.);
        vec3 hills=horizon*vec3(.52,.69,.72);
        sky=mix(sky,hills,(1.-smoothstep(ridge-.002,ridge,ray.y))*.55);
        gl_FragColor=vec4(sky,1.);
      }`,
  }));
  dome.name="Walking sky";
  dome.frustumCulled=false;
  dome.visible=false;
  scene.add(dome);
  return (camera,sun,daylight,clouds,time)=>{
    dome.visible=!!camera;
    if(!camera)return;
    dome.position.copy(camera.position);
    uniforms.lightDir.value.subVectors(sun.position,sun.target.position).normalize();
    uniforms.day.value=daylight;
    uniforms.cover.value=clouds;
    uniforms.drift.value=time*.012;
  };
}
