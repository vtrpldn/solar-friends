import * as THREE from 'three';

// A cut-paper night voyage projected onto the clubhouse sheet.
export function projectShort(entry,id,s,time){
  const showing=s.people.some(p=>{
    const v=p.needTask||p.downtime;
    return v?.site===id && v.animation==='crossSit' && v.elapsed>0 && !p.walk.length;
  });
  if(entry.film)entry.film.plane.visible=showing;
  if(!showing)return;
  if(!entry.film){
    const canvas=document.createElement('canvas');canvas.width=384;canvas.height=192;
    const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
    const plane=new THREE.Mesh(new THREE.PlaneGeometry(4.72,2.42),new THREE.MeshBasicMaterial({map:texture}));
    plane.position.set(0,1.74,-2.34);
    entry.root.add(plane);
    entry.film={plane,texture,ctx:canvas.getContext('2d')};
  }
  const {ctx:c,texture}=entry.film;
  if(entry.film.frame===Math.floor(time*12))return;
  entry.film.frame=Math.floor(time*12);
  c.fillStyle='#143854';c.fillRect(0,0,384,192);
  c.fillStyle='#ffdb88';c.beginPath();c.arc(280,56,31,0,Math.PI*2);c.fill();
  for(let i=0;i<28;i++)c.fillRect(i*97%384,i*31%101,2,2);
  c.fillStyle='#32888c';c.fillRect(0,130,384,70);
  for(let j=0;j<45;j++){c.fillStyle=j%2?'#a4d5bf':'#1f626c';c.fillRect((j*43+time*16)%410-24,135+j*17%56,24,3);}
  c.save();c.translate(430-time*21%490,144+3*Math.sin(time*3));c.rotate(.08*Math.sin(3*time));
  c.fillStyle='#ee8352';c.beginPath();c.moveTo(-46,-8);c.lineTo(37,-8);c.lineTo(25,5);c.lineTo(-26,5);c.fill();
  c.fillStyle='#fff2d2';c.beginPath();c.moveTo(-36,-13);c.lineTo(4,-77);c.lineTo(4,-13);c.fill();c.restore();
  texture.needsUpdate=true;
}
