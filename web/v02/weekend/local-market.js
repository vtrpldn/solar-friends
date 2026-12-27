import {brl} from './money.js';
import {quantityText} from './material-measures.js';
import {CROPS,SEED_IDS} from './crops.js';
// Authored local trading terms, not a claimed live commodity-price feed.
export const BUYERS={
 produce:{name:'Town produce stall',batches:8,fullPriceBatches:4,ratio:.5,bulkRatio:.4},
 meals:{name:'Local café',batches:4,fullPriceBatches:2,ratio:.5,bulkRatio:.4},
 materials:{name:'Builders’ cooperative',batches:8,fullPriceBatches:4,ratio:.5,bulkRatio:.4},
 livestock:{name:'Smallholders’ cooperative',batches:2,fullPriceBatches:1,ratio:.5,bulkRatio:.4},
 equipment:{name:'Hardware resale counter',batches:2,fullPriceBatches:1,ratio:.4,bulkRatio:.3},
};
export function buyerFor(id){
 const key=['food','eggs','milk','honey',...Object.keys(CROPS)].includes(id)?'produce':['meals','coffee'].includes(id)?'meals':[...SEED_IDS,'goats','hens','bees','fodder','seedlings','tree_starts','saplings','bamboo_starts','coffee_starts','compost'].includes(id)?'livestock':['panels','batteries','pumps','cooling','tools','tank','sanitation','electrical','plumbing'].includes(id)?'equipment':'materials';
 return {id:key,...BUYERS[key]};
}
// Reais per sale pack. See docs/economy-calibration.md for wholesale
// references and the village's assumed terms for unquoted products.
export const FOOD_OFFERS=Object.freeze({
 radish:35,greens:62.50,beans:123.10,corn:20,cassava:17.40,sweet_potato:35,pumpkin:25,
 cowpea:60,eggs:5.63,milk:36,honey:116,coffee:275,meals:72,food:60,
});
// A partial order can cross the last full-price batch. Price both sides
// in centavos and round down only the fractional cent of the whole order.
// Neighbours run the produce stall and the café, so their opinion moves those
// prices (factor, from goodwill.js). Other buyers pay the same to everyone.
export function buyerQuote(id,item,sold=0,quantity=item.quantity,factor=1){
 const buyer=buyerFor(id);
 const first=Math.min(quantity,Math.max(0,item.quantity*buyer.fullPriceBatches-sold));
 const retail=Math.round(item.price*100);
 const offer=FOOD_OFFERS[id];
 const known=['produce','meals'].includes(buyer.id)?factor:1;
 const regular=Math.round((offer===undefined?Math.round(retail*buyer.ratio):Math.round(offer*100))*known);
 const bulk=offer===undefined?Math.round(Math.round(retail*buyer.bulkRatio)*known):Math.round(regular*.8);
 const cents=Math.floor((regular*first+bulk*(quantity-first))/item.quantity);
 const capacity=item.quantity*buyer.batches;
 return {buyer:buyer.id,buyerName:buyer.name,capacity,remaining:Math.max(0,capacity-sold),cents};
}
export function supplierFor(id){const buyer=buyerFor(id);return buyer.id==='produce'||buyer.id==='meals'?'Town food market':buyer.id==='livestock'?'Agricultural supply store':'Hardware store';}
export function marketTerms(id,item,factor=1){
 if(!item?.quantity||!item.price)return 'Used within the village. No town buyer or supplier.';
 const b=buyerFor(id),threshold=b.fullPriceBatches*item.quantity;
 const price=sold=>brl(buyerQuote(id,item,sold,item.quantity,factor).cents/100);
 return `${supplierFor(id)} supplies this resource. ${b.name} buys up to ${quantityText(id,b.batches*item.quantity)} per game day. The first ${quantityText(id,threshold)} earn ${price(0)} per ${quantityText(id,item.quantity)}, then ${price(threshold)} for the same amount. Quotes lock when reserved. Demand renews tomorrow. Transport is separate.`;
}
