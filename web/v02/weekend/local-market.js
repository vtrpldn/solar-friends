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
 const key=['food','eggs','milk','honey',...Object.keys(CROPS)].includes(id)?'produce':['meals','coffee'].includes(id)?'meals':[...SEED_IDS,'goats','hens','bees','fodder','seedlings','tree_starts','bamboo_starts','coffee_starts','compost'].includes(id)?'livestock':['panels','batteries','pumps','cooling','tools','tank','sanitation','electrical','plumbing'].includes(id)?'equipment':'materials';
 return {id:key,...BUYERS[key]};
}
// A partial order can cross the last full-price batch. Price both sides
// in centavos and round down only the fractional cent of the whole order.
export function buyerQuote(id,item,sold=0,quantity=item.quantity){
 const buyer=buyerFor(id);
 const first=Math.min(quantity,Math.max(0,item.quantity*buyer.fullPriceBatches-sold));
 const retail=Math.round(item.price*100);
 const regular=Math.round(retail*buyer.ratio),bulk=Math.round(retail*buyer.bulkRatio);
 const cents=Math.floor((regular*first+bulk*(quantity-first))/item.quantity);
 const capacity=item.quantity*buyer.batches;
 return {buyer:buyer.id,buyerName:buyer.name,capacity,remaining:Math.max(0,capacity-sold),cents};
}
export function supplierFor(id){const buyer=buyerFor(id);return buyer.id==='produce'||buyer.id==='meals'?'Town food market':buyer.id==='livestock'?'Agricultural supply store':'Hardware store';}
export function marketTerms(id,item){if(!item?.quantity||!item.price)return 'Used within the village; no town buyer or supplier.';const b=buyerFor(id);return `${supplierFor(id)} supplies this resource. ${b.name} buys up to ${quantityText(id,b.batches*item.quantity)} per game day: first ${quantityText(id,b.fullPriceBatches*item.quantity)} at ${Math.round(b.ratio*100)}% of retail, then ${Math.round(b.bulkRatio*100)}%. Quotes lock when reserved; demand renews the next day. Delivery costs are separate.`;}
