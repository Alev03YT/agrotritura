/* AgroTritura — motore preventivi commerciali v3. */
(function(root){
'use strict';
const defaults={mode:'competitive',workPerQ:3,minWork:0,extraWork:0,minProfit:0,minimumRate:15,standardExtra:5,rates:[15,15,15,15,15],smallWork:[.5,1,1.5],smallProfit:[0,0,0]};
const modes={standard:'Standard',competitive:'Competitivo',flex1:'Agevolato 1',flex2:'Agevolato 2',flex3:'Agevolato 3',flex4:'Agevolato 4',minimum:'Minimo protetto'};
const finite=(x)=>Number.isFinite(x)&&x>=0;
const tier=q=>q>=1000?4:q>=500?3:q>=250?2:q>=100?1:0;
const moneyRound=n=>Math.round((n+1e-9)*100)/100;
const up=(n,step=.5)=>moneyRound(Math.ceil(n/step-1e-8)*step);
const smallTier=q=>q<=10?0:q<=25?1:q<=50?2:-1;
function settings(raw={}){
 const x={...defaults,...raw};for(const k of ['workPerQ','minWork','extraWork','minProfit','minimumRate','standardExtra'])if(!finite(x[k]))x[k]=defaults[k];
 if(!Array.isArray(x.rates)||x.rates.length!==5||!x.rates.every(finite))x.rates=[...defaults.rates];
 for(const k of ['smallWork','smallProfit'])if(!Array.isArray(x[k])||x[k].length!==3||!x[k].every(finite))x[k]=[...defaults[k]];
 if(!Object.prototype.hasOwnProperty.call(modes,x.mode))x.mode=defaults.mode;
 return x;
}
function evaluate(f,cfg,inventory,raw={},key=n=>n){
 const p=settings(raw),q=f.totalKg;
 if(!Number.isFinite(q)||q<=0||!f.rows.length||!finite(f.transport)||!finite(f.totalProducts)||!finite(f.deliveryCost)||Math.abs(f.rows.reduce((a,r)=>a+r.kg,0)-q)>.011)throw Error('Quantità o importi non validi.');
 let usedCost=0,shopping=0,unknown=false;const seen=new Set();
 const rows=f.rows.map(r=>{
  const k=key(r.name);if(seen.has(k)||!Number.isFinite(r.kg)||r.kg<=0)throw Error('Ingrediente duplicato o quantità non valida: '+r.name);seen.add(k);
  const c=cfg[k]||cfg[r.name]||{},stock=Number(inventory[k]??0),packKg=Number(c.packKg),packPrice=Number(c.packPrice);
  if(!finite(stock)||!Number.isFinite(packKg)||packKg<=0||!Number.isFinite(packPrice)||packPrice<=0){unknown=true;return{...r,stock:finite(stock)?stock:0,packKg,packPrice,unknown:true,provisional:!!c.provisional};}
  const costKg=packPrice/packKg,shortage=Math.max(0,r.kg-stock),packs=Math.max(0,Math.ceil(shortage/packKg-1e-9)),spend=packs*packPrice,used=r.kg*costKg;
  usedCost+=used;shopping+=spend;return{...r,stock,packKg,packPrice,costKg,packs,spend,usedCost:used,finalStock:Math.max(0,stock+packs*packKg-r.kg),provisional:!!c.provisional};
 });
 const small=smallTier(q),minWork=small<0?p.minWork:p.smallWork[small],minProfit=small<0?p.minProfit:p.smallProfit[small];
 const work=moneyRound(Math.max(minWork,p.workPerQ*q/100)+p.extraWork),shortfall=Math.max(0,f.deliveryCost-f.transport),baseRate=p.rates[tier(q)];
 const floorRate=p.minimumRate,effectiveRate=Math.max(baseRate,floorRate),span=effectiveRate-floorRate;
 const rates={standard:effectiveRate+p.standardExtra,competitive:effectiveRate,flex1:floorRate+span*.8,flex2:floorRate+span*.6,flex3:floorRate+span*.4,flex4:floorRate+span*.2,minimum:floorRate};
 const options={};for(const mode of Object.keys(rates)){
  const profit=moneyRound(small<0?Math.max(minProfit,rates[mode]*q/100):Math.max(minProfit,floorRate*q/100)+(rates[mode]-floorRate)*q/100);
  const economicFloor=usedCost+work+profit+shortfall,cashFloor=shopping+work+profit+shortfall;
  const goods=up(Math.max(economicFloor,cashFloor),small<0?.5:.1);const total=moneyRound(goods+f.transport);
  options[mode]={rate:rates[mode],profit,economicFloor,cashFloor,goods,total,perQ:goods/q*100,net:goods-usedCost-work+f.transport-f.deliveryCost,cash:goods-shopping-work+f.transport-f.deliveryCost};
 }
 const a=options[p.mode];return{rows,unknown,provisional:rows.some(r=>r.provisional),usedCost,shopping,work,shortfall,minWork,minProfit,small,options,mode:p.mode,protectedGoods:a.goods,protectedTotal:a.total,gross:a.net,cash:a.cash,capital:shopping-usedCost,profit:a.profit};
}
function affordable(build,evaluateQuote,budget){
 let best=0;for(const [lo,hi] of [[1,10],[11,25],[26,50],[51,99],[100,249],[250,499],[500,999],[1000,1000000]]){
  let a=lo,b=hi;while(a<=b){const mid=Math.floor((a+b)/2),e=evaluateQuote(build(mid));if(e.unknown)throw Error('Costi di acquisto mancanti: inserisci una quantità per configurarli.');if(e.protectedTotal<=budget+1e-8){best=Math.max(best,mid);a=mid+1}else b=mid-1}
 }return best;
}
root.ATCommercialPricing={defaults,modes,settings,evaluate,affordable,moneyRound,tier};
})(typeof window==='undefined'?globalThis:window);
