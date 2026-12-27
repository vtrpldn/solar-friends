import * as THREE from 'three';
import {ball,eyes,finish,foot,ink,joint,sides,tube} from './animal-builder.js';
// A barrel body, highest at the rump, with a deep blunt muzzle. Eyes, ears and nostrils
// all sit along the top of the head.
export function createCapybara(){
 const root=new THREE.Group(),body=joint(root),coat=0x86694e,belly=0xa08362,dark=0x4a352a;
 tube(body,[[.4,-.62,.07,.1],[.45,-.53,.19,.21],[.475,-.24,.235,.235],[.455,.12,.22,.225],[.48,.33,.17,.19],[.53,.43,.12,.145]],
  ({up})=>up<-.55?belly:coat);
 const head=joint(body,0,.52,.36);
 tube(head,[[.53,.34,.125,.155],[.61,.47,.108,.13]],coat);
 tube(head,[[.615,.4,.09,.095],[.64,.5,.11,.12],[.63,.62,.1,.112],[.605,.74,.09,.1],[.6,.79,.066,.074]],({ring,up})=>ring>2?dark:up<-.5?belly:coat);
 eyes(head,.1,.705,.585,.02);
 for(const s of sides){
  ball(head,dark,[s*.085,.765,.475],[.03,.032,.018]);
  ball(head,ink,[s*.034,.672,.782],[.013,.01,.012]);
 }
 const legs=[];
 for(const s of sides)for(const z of [-.42,.28]){
  const x=s*.125,hind=z<0,pivot=joint(body,x,.36,z);
  tube(pivot,[[.36,z,.075,hind?.14:.105,x],[.2,z+(hind?.02:-.01),.052,.062,x],[.03,z,.04,.045,x]],({ring})=>ring?dark:coat,6);
  foot(pivot,dark,x,z,.05,.045,.045,.1);
  legs.push(pivot);
 }
 finish(root);
 root.userData.capybara={body,head,legs};return root;
}
export function poseCapybara(root,time,pace){
 const {body,head,legs}=root.userData.capybara,walk=+pace;
 body.position.y=.008*Math.sin(time*1.5)*(1-walk)-.012*walk*(1+Math.cos(time*10));
 head.rotation.x=(.55+.3*Math.sin(time*.7))*(1-walk)+.03*Math.sin(time*10)*walk;
 legs.forEach((leg,i)=>leg.rotation.x=.34*Math.sin(time*5-[0,Math.PI/2,Math.PI,Math.PI*1.5][i])*walk);
}
