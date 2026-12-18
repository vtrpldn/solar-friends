// Coordinates in metres. Each consecutive pair shares a game or view.
const pair=[[-1,2,1,2],[1,2,-1,2]];
const view=[[-1,2,-1,0],[1,2,1,0]];
export const places={
  redario:['Redário','Resting in a hammock','rede',true,{wood:10,bamboo:6,tarp:4},'Read and doze in a pair of shaded woven hammocks.',pair],
  'casa-jogos':['Casa de jogos','Playing cards','cards',true,{wood:16,tiles:15,hardware:4},'Sit across from a friend for a rainy afternoon card game.',pair],
  cineclube:['Cineclube','Watching a short film','crossSit',false,{wood:9,tarp:3,hardware:5,tools:1},'Watch a film together on the outdoor screen.',[[-2.46,2,0,-2],[-.82,2,0,-2],[.82,2,0,-2],[2.46,2,0,-2]]],
  mirante:['Mirante','Taking in the view','photo',false,{wood:15,stone:8,hardware:3},'Enjoy the scenery and take photos from a lookout deck.',view],
  coreto:['Coreto','Rehearsing a song','sanfona',true,{wood:20,tiles:22,hardware:6},'A covered bandstand for accordion and percussion. Available for festas.',[[-1,2,-1,4],[1,2,1,4]]],
  'campo-varzea':['Campo de várzea','Practising ball control','embaixadinhas',false,{earth:24,wood:8,hardware:2},'A grass pitch for kickabouts between handmade goals.',[[-2,0,2,0],[2,0,-2,0]]],
  'deck-banho':['Deck de banho','Resting by the river','ground-relax',false,{wood:16,bamboo:5,hardware:5},'Build beside the river for swimming breaks and a place to cool off.',[[-1,2,-1,4],[1,2,1,4]]],
  atelie:['Ateliê comunitário','Sketching in the studio','sketch',true,{wood:12,tiles:16,tools:3},'Work on personal collections and compare pages under cover.',view],
};
export const freePrograms={},freeVenues={};
for(const [id,[name,activity,animation,sheltered,materials,description,seats]] of Object.entries(places)){
  freePrograms[id]={site:id==='campo-varzea'?[7,5]:[3,3],shell:null,targetUsableArea:null,
    capacity:{players:seats.length},requirements:description};
  freeVenues[id]={name,recovery:id==='redario'?.055:.035,activity,sheltered,materials,description,category:'Recreation',benefit:description,
    leisure:{animation,seats,duration:55,together:activity,memory:'spent an afternoon at the '+name+'.'}};
}
