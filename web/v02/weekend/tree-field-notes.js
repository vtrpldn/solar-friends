// Field marks refer to the in-game models. Keep the counts live after felling.
const marks={
  acai:'Look for a cluster of slender stems with dark fruit below the fronds.',
  samauma:'Tall buttress roots spread out from the trunk below a broad, high crown.',
  castanheira:'A tall, straight trunk branches high into a dark green crown.',
  seringueira:'The light bark and lime-green leaf clusters stand out in mixed groves.',
  acuri:'Long arching fronds form a low skirt around a stout trunk.',
  caranda:'A slim ringed trunk carries a crown of pale, pleated fans.',
  cambara:'A broad base and deep crown mark this floodplain tree.',
  paratudo:'Look for pale bark beneath an open, yellow-green crown.',
  espinilho:'Low forks spread sideways into a flat, broken canopy.',
  butia:'Blue-green feathered fronds curve over bunches of orange fruit.',
  aroeira:'Low branches carry grey-green foliage and small red fruits.',
  corticeira:'Look for red flower clusters among the round crowns near water.',
  araucaria:'Tiered, upturned branches form a distinctive umbrella high above the grove.',
  guapuruvu:'A pale, slender trunk rises to a light, shallow crown.',
  buriti:'Large fan leaves and rusty fruit clusters mark wet pockets in the savanna.',
  pau_terra:'Low forks and ochre-green foliage distinguish this upland tree.',
  licuri:'A narrow, ringed trunk supports arching olive-green leaves.',
  juazeiro:'Look for a dense, rounded green crown among the dry scrub.'
};
export function fieldNote(state,tree,defs){
  const {asset}=defs[tree.key];
  const species=new Set();
  let neighbours=0;
  for(const p of state.projects){
    if(p.felled||p===tree||(p.x-tree.x)**2+(p.z-tree.z)**2>100)continue;
    if(defs[p.key].kind!=='wild-tree')continue;
    species.add(p.key);
    neighbours++;
  }
  const near=neighbours
    ? neighbours+' other '+(neighbours===1?'tree':'trees')+' within 20 m · '+species.size+' neighbouring species'
    : 'No other wild trees within 20 m';
  return [marks[asset],near].filter(Boolean).join(' ');
}
