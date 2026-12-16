import {ROAD_FINISHES,roadSwatch} from './road-finishes.js';

export function roadPicker(group,onPick){
  return function show(selected){
    if(!group.childElementCount){
      for(const [id,name] of Object.entries(ROAD_FINISHES)){
        const button=document.createElement('button');
        const canvas=document.createElement('canvas');
        canvas.setAttribute('aria-hidden','true');
        const {size,pixels}=roadSwatch(id);
        canvas.width=canvas.height=size;
        canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(pixels),size,size),0,0);
        button.dataset.finish=id;
        button.append(canvas,name);
        button.onclick=()=>onPick(id);
        group.append(button);
      }
    }
    for(const b of group.children)b.setAttribute('aria-pressed',b.dataset.finish===selected);
  };
}
