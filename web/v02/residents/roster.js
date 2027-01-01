// Stable IDs travel between saved villages, the simulation and the art catalogue.
export const FOUNDERS = ['iara','bento','luz','caua','nina'];
const cast = {
  iara:'Iara', bento:'Bento', luz:'Luz', caua:'Cauã', nina:'Nina',
  joana:'Joana', davi:'Davi', marina:'Marina', rafael:'Rafael', teresa:'Teresa',
  miguel:'Miguel', camila:'Camila', antonio:'Antônio', yara:'Yara', gabriel:'Gabriel',
  helena:'Helena', pedro:'Pedro', rosa:'Rosa', mateus:'Mateus', beatriz:'Beatriz',
};
export const CAST=Object.keys(cast);
// Relatives who move in with someone from the cast, and the names friends give
// to children born here. They never write a letter of their own. See kin.js.
const kin = {
  clara:'Clara', tomas:'Tomás', lia:'Lia', ravi:'Ravi', nair:'Nair', alcides:'Alcides',
  aurora:'Aurora', joao:'João', maya:'Maya', theo:'Théo', jaci:'Jaci', caio:'Caio',
};
export const KIN=Object.keys(kin);
export const names={...cast,...kin};
// Adults from the cast. With their families a village can hold everyone named here.
export const MAX_RESIDENTS=20;

// A saved village: friends may have left since it was founded, but nobody appears twice.
export function validResidents(ids){
  return Array.isArray(ids) && ids.length>0 && ids.length<=CAST.length+KIN.length && new Set(ids).size===ids.length &&
    ids.every(id=>typeof id==='string' && Object.hasOwn(names,id));
}
// The group a new village starts with.
export function validRoster(ids){
  return Array.isArray(ids) && ids.length<=MAX_RESIDENTS &&
    FOUNDERS.every((id,i)=>ids[i]===id) && new Set(ids).size===ids.length &&
    ids.every(id=>CAST.includes(id));
}

// Keep the original five rhythms without letting order of recruitment
// change someone's pace, initial energy or needs.
export const rhythm=id=>(CAST.includes(id)?CAST.indexOf(id):KIN.indexOf(id))%FOUNDERS.length;
export const connections=[
  ['joana','iara','We swapped seed packets by post for three summers.'],
  ['rafael','nina','We mixed our first batch of earth plaster together.'],
  ['teresa','rosa','My cousin and I sold preserves at our first market.'],
  ['miguel','marina','We charted the shallows on a volunteer survey.'],
  ['antonio','bento','We built a bookcase together in the old furniture shop.'],
  ['helena','luz','We ran the Thursday shift at the neighbourhood kitchen.'],
  ['gabriel','caua','We once fixed a pump by torchlight after a storm.'],
  ['mateus','camila','We planted trees with the same school class for four years.'],
];
export function recognize(people){
  for(const [a,b] of connections){
    const first=people.find(p=>p.id===a),second=people.find(p=>p.id===b);
    if(!first || !second)continue;
    (first.friendships??={})[b]??=32;
    (second.friendships??={})[a]??=32;
  }
}
