import {platesADay} from './family.js';
import {groceryPrice} from './money-ahead.js';
import {buildingMoney} from './procurement-budget.js';

// Quoting every house is slow and its price moves slowly: once per game hour is enough.
const HOUR=3200/24, homes=new WeakMap();
export function cheapestHome(s,projects,quote){
  const key=Math.floor(s.time/HOUR)+':'+s.projects.length, known=homes.get(s);
  if(known?.key===key)return known.cost;
  let cost=0;
  for(const [id,def] of Object.entries(projects)){
    if(def.kind!=='home')continue;
    const q=quote(s,id), total=q.total??q.cost;
    // A home that needs nothing bought costs nothing. One that cannot be priced is left out.
    if(!Number.isFinite(total)||q.error&&!total)continue;
    if(!cost||total<cost)cost=Math.max(1,total);
  }
  homes.set(s,{key,cost});
  return cost;
}
export const goalPrices=(s,projects,materials,quote)=>({
  homeCost:cheapestHome(s,projects,quote),
  dailyGroceries:platesADay(s)*groceryPrice(s,materials),
  money:buildingMoney(s),
});
