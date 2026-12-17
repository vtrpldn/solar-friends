// Shared by the catalog and the headless world generator.
export const FLOWERING_TREES = {
  ipe_amarelo: 'Ipê-amarelo',
  ipe_rosa: 'Ipê-rosa',
  quaresmeira: 'Quaresmeira',
  catingueira: 'Catingueira',
};
export const REGIONAL_TREES = {
  samauma:'Samaúma', seringueira:'Seringueira', guapuruvu:'Guapuruvu', araucaria:'Araucária',
  acuri:'Acuri', paratudo:'Paratudo', aroeira:'Aroeira-cinzenta', corticeira:'Corticeira-do-banhado',
  buriti:'Buriti', pau_terra:'Pau-terra', licuri:'Licuri', juazeiro:'Juazeiro',
  castanheira:'Castanheira', acai:'Açaí palm', caranda:'Carandá palm', cambara:'Cambará', espinilho:'Espinilho', butia:'Butiá palm',
};
export const TREE_SPECIES = {
  ...REGIONAL_TREES,
  jequitiba: 'Jequitibá', pau_brasil: 'Pau-brasil', jucara: 'Juçara palm', embauba: 'Embaúba',
  pequi: 'Pequi', barbatimao: 'Barbatimão', umbuzeiro: 'Umbuzeiro', jurema: 'Jurema',
  ...FLOWERING_TREES,
};
