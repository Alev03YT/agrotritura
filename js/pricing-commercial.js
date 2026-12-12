/* AgroTritura — motore preventivi commerciali v4 – compenso unico e complessità. */
(function(root){
'use strict';
const defaults={mode:'standard',workPerQ:3,minWork:0,extraWork:0,minProfit:3,minimumRate:5,standardExtra:5,rates:[6,6,7,8,8],smallWork:[.5,1,1.5],smallProfit:[3,3,3],complexity:'auto'};
const mixFamilies={"bicereali":"Due cereali","tre-cereali":"Tre cereali","riso":"Con grana verde di riso","ovaiole":"Con mangime per ovaiole"};
const mixPresets=[
 {
  "id": "base",
  "name": "AgroTritura Base",
  "family": "bicereali",
  "complexity": "simple",
  "label": "Semplice",
  "description": "Mais e frumento, nella composizione Base originale.",
  "ingredients": [
   [
    "Mais",
    60
   ],
   [
    "Frumento",
    40
   ]
  ]
 },
 {
  "id": "mais-orzo",
  "name": "AgroTritura Mais & Orzo",
  "family": "bicereali",
  "complexity": "simple",
  "label": "Semplice",
  "description": "Due cereali, con prevalenza di mais.",
  "ingredients": [
   [
    "Mais",
    65
   ],
   [
    "Orzo",
    35
   ]
  ]
 },
 {
  "id": "grano-orzo",
  "name": "AgroTritura Grano & Orzo",
  "family": "bicereali",
  "complexity": "simple",
  "label": "Semplice",
  "description": "Due cereali, senza mais.",
  "ingredients": [
   [
    "Frumento",
    60
   ],
   [
    "Orzo",
    40
   ]
  ]
 },
 {
  "id": "rustico",
  "name": "AgroTritura Rustico",
  "family": "tre-cereali",
  "complexity": "intermediate",
  "label": "Intermedia",
  "description": "La ricetta Rustico originale a tre cereali.",
  "ingredients": [
   [
    "Mais",
    45
   ],
   [
    "Frumento",
    30
   ],
   [
    "Orzo",
    25
   ]
  ]
 },
 {
  "id": "trio-mais",
  "name": "AgroTritura Trio Mais",
  "family": "tre-cereali",
  "complexity": "intermediate",
  "label": "Intermedia",
  "description": "Prevalenza di mais, con frumento e orzo.",
  "ingredients": [
   [
    "Mais",
    70
   ],
   [
    "Frumento",
    15
   ],
   [
    "Orzo",
    15
   ]
  ]
 },
 {
  "id": "trio-grano",
  "name": "AgroTritura Trio Grano",
  "family": "tre-cereali",
  "complexity": "intermediate",
  "label": "Intermedia",
  "description": "Prevalenza di frumento, con mais e orzo.",
  "ingredients": [
   [
    "Mais",
    25
   ],
   [
    "Frumento",
    55
   ],
   [
    "Orzo",
    20
   ]
  ]
 },
 {
  "id": "trio-orzo",
  "name": "AgroTritura Trio Orzo",
  "family": "tre-cereali",
  "complexity": "intermediate",
  "label": "Intermedia",
  "description": "Prevalenza di orzo, con mais e frumento.",
  "ingredients": [
   [
    "Mais",
    25
   ],
   [
    "Frumento",
    20
   ],
   [
    "Orzo",
    55
   ]
  ]
 },
 {
  "id": "riso-mais",
  "name": "AgroTritura Mais & Riso",
  "family": "riso",
  "complexity": "simple",
  "label": "Semplice",
  "description": "Mais e grana verde di riso, senza frumento né orzo.",
  "ingredients": [
   [
    "Mais",
    75
   ],
   [
    "Grana verde",
    25
   ]
  ]
 },
 {
  "id": "riso-grano",
  "name": "AgroTritura Grano & Riso",
  "family": "riso",
  "complexity": "simple",
  "label": "Semplice",
  "description": "Frumento e grana verde di riso, senza mais.",
  "ingredients": [
   [
    "Frumento",
    75
   ],
   [
    "Grana verde",
    25
   ]
  ]
 },
 {
  "id": "riso-trio",
  "name": "AgroTritura Riso Trio",
  "family": "riso",
  "complexity": "intermediate",
  "label": "Intermedia",
  "description": "Mais, frumento e grana verde di riso.",
  "ingredients": [
   [
    "Mais",
    45
   ],
   [
    "Frumento",
    35
   ],
   [
    "Grana verde",
    20
   ]
  ]
 },
 {
  "id": "quattro-grani",
  "name": "AgroTritura Quattro Grani",
  "family": "riso",
  "complexity": "standard",
  "label": "Standard",
  "description": "Quattro ingredienti cerealicoli, senza mangime composto.",
  "ingredients": [
   [
    "Mais",
    35
   ],
   [
    "Frumento",
    30
   ],
   [
    "Orzo",
    25
   ],
   [
    "Grana verde",
    10
   ]
  ]
 },
 {
  "id": "ovaiole-duo",
  "name": "AgroTritura Ovaiole Duo",
  "family": "ovaiole",
  "complexity": "simple",
  "label": "Semplice",
  "description": "Mais con il 40% di mangime completo per ovaiole come ingrediente.",
  "ingredients": [
   [
    "Mais",
    60
   ],
   [
    "Mangime ovaiole completo",
    40
   ]
  ]
 },
 {
  "id": "ovaiole-trio",
  "name": "AgroTritura Ovaiole Trio",
  "family": "ovaiole",
  "complexity": "intermediate",
  "label": "Intermedia",
  "description": "Mais, frumento e il 40% di mangime completo per ovaiole come ingrediente.",
  "ingredients": [
   [
    "Mais",
    35
   ],
   [
    "Frumento",
    25
   ],
   [
    "Mangime ovaiole completo",
    40
   ]
  ]
 },
 {
  "id": "classic",
  "name": "AgroTritura Classic – miscela complementare ovaiole",
  "family": "ovaiole",
  "complexity": "standard",
  "label": "Standard",
  "description": "La ricetta Classic originale, invariata.",
  "ingredients": [
   [
    "Mais",
    32
   ],
   [
    "Frumento",
    23
   ],
   [
    "Orzo",
    20
   ],
   [
    "Mangime ovaiole completo",
    22
   ],
   [
    "Grana verde",
    3
   ]
  ]
 },
 {
  "id": "plus",
  "name": "AgroTritura Plus",
  "family": "ovaiole",
  "complexity": "complex",
  "label": "Complessa",
  "description": "La ricetta Plus originale, con il 30% di mangime completo per ovaiole come ingrediente.",
  "ingredients": [
   [
    "Mais",
    30
   ],
   [
    "Frumento",
    20
   ],
   [
    "Orzo",
    15
   ],
   [
    "Mangime ovaiole completo",
    30
   ],
   [
    "Grana verde",
    5
   ]
  ]
 },
 {
  "id": "ovaiole-60",
  "name": "AgroTritura Ovaiole 60",
  "family": "ovaiole",
  "complexity": "standard",
  "label": "Standard",
  "description": "Quattro ingredienti, di cui il 60% di mangime completo per ovaiole. Non è un mangime completo verificato.",
  "ingredients": [
   [
    "Mais",
    20
   ],
   [
    "Frumento",
    10
   ],
   [
    "Orzo",
    10
   ],
   [
    "Mangime ovaiole completo",
    60
   ]
  ]
 }
];
const offsets={simple:-3,intermediate:-1.5,standard:0,complex:3,special:6};
function presetFor(name){return mixPresets.find(p=>p.id===String(name).toLowerCase()||p.name.toLowerCase()===String(name).toLowerCase())}
function normalizeIngredient(n){return ({'Mais tritato':'Mais','Orzo tritato':'Orzo','Frumento tritato':'Frumento','Grana verde tritata':'Grana verde','Grana verde di riso tritata':'Grana verde'})[n]||n}
function matchedPreset(f){const p=presetFor(f.mixName);return p&&f.rows.length===p.ingredients.length&&p.ingredients.every(([name,pct])=>f.rows.some(r=>normalizeIngredient(r.name)===name&&Math.abs(r.kg-f.totalKg*pct/100)<=.011))?p:null}
function inferredComplexity(f){const n=f.rows.length,normal=n<=2?'simple':n===3?'intermediate':n<=5?'standard':'complex',p=matchedPreset(f);return p&&offsets[p.complexity]>offsets[normal]?p.complexity:normal}
function isEntryOffer(name){return presetFor(name)?.id==='mais-orzo'}
function presetRows(p,q){if(!p||!Number.isFinite(q)||q<1||q>1000000||Math.abs(q*100-Math.round(q*100))>1e-6)return null;const units=Math.round(q*100),raw=p.ingredients.map(r=>units*r[1]/100),weights=raw.map(Math.floor),order=raw.map((v,i)=>[i,v-weights[i]]).sort((a,b)=>b[1]-a[1]||a[0]-b[0]);for(let i=0,left=units-weights.reduce((a,b)=>a+b,0);i<left;i++)weights[order[i][0]]++;return p.ingredients.map(([name,pct],i)=>({name,pct,kg:weights[i]/100}));}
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
 if(!['auto','simple','intermediate','standard','complex','special'].includes(x.complexity))x.complexity='auto';return x;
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
 const work=moneyRound(Math.max(minWork,p.workPerQ*q/100)+p.extraWork),shortfall=Math.max(0,f.deliveryCost-f.transport),complexity=p.complexity==='auto'?inferredComplexity(f):p.complexity,offset=offsets[complexity],baseRate=Math.max(0,p.rates[tier(q)]+offset);
 const floorRate=Math.max(0,p.minimumRate+offset),effectiveRate=Math.max(baseRate,floorRate),span=effectiveRate-floorRate;
 const entryOffer=matchedPreset(f)?.id==='mais-orzo'&&complexity==='simple';
 const rates={standard:effectiveRate+(entryOffer?0:p.standardExtra),competitive:effectiveRate,flex1:floorRate+span*.8,flex2:floorRate+span*.6,flex3:floorRate+span*.4,flex4:floorRate+span*.2,minimum:floorRate};
 const options={};for(const mode of Object.keys(rates)){
  const profit=moneyRound(minProfit+rates[mode]*q/100);
  const economicFloor=usedCost+work+profit+shortfall,cashFloor=shopping+work+profit+shortfall;
  const goods=up(Math.max(economicFloor,cashFloor),small<0?.5:.1);const total=moneyRound(goods+f.transport);
  options[mode]={rate:rates[mode],profit,economicFloor,cashFloor,goods,total,perQ:goods/q*100,net:goods-usedCost-work+f.transport-f.deliveryCost,cash:goods-shopping-work+f.transport-f.deliveryCost};
 }
 const a=options[p.mode];return{rows,complexity,unknown,provisional:rows.some(r=>r.provisional),usedCost,shopping,work,shortfall,minWork,minProfit,small,options,mode:p.mode,protectedGoods:a.goods,protectedTotal:a.total,gross:a.net,cash:a.cash,capital:shopping-usedCost,profit:a.profit};
}
function affordable(build,evaluateQuote,budget){
 let best=0;for(const [lo,hi] of [[1,10],[11,25],[26,50],[51,99],[100,249],[250,499],[500,999],[1000,1000000]]){
  let a=lo,b=hi;while(a<=b){const mid=Math.floor((a+b)/2),e=evaluateQuote(build(mid));if(e.unknown)throw Error('Costi di acquisto mancanti: inserisci una quantità per configurarli.');if(e.protectedTotal<=budget+1e-8){best=Math.max(best,mid);a=mid+1}else b=mid-1}
 }return best;
}
const publicCosts={'Mais':12.90/25,'Orzo':13.10/25,'Frumento':13.50/25,'Grana verde':13.80/25,'Mangime ovaiole completo':14.70/22};
const policyKey='at_commercial_pricing_v4';
function readPolicy(storage){try{const current=storage.getItem(policyKey);if(current)return settings(JSON.parse(current));const old=JSON.parse(storage.getItem('at_commercial_pricing_v3')||'{}'),retained={};for(const k of ['workPerQ','minWork','extraWork','minProfit','smallWork','smallProfit'])if(old[k]!==undefined)retained[k]=old[k];return settings(retained)}catch{return settings()}}
function publicEstimate(name,q){if(!Number.isFinite(q)||q<=0||q>1000000||Math.abs(q*100-Math.round(q*100))>1e-6)return null;const preset=presetFor(name);const rows=preset?presetRows(preset,q):[{name:normalizeIngredient(name),kg:q}];if(!rows||rows.some(r=>!Number.isFinite(publicCosts[r.name])||r.kg<=0))return null;const cfg=Object.fromEntries(rows.map(r=>[r.name,{packKg:1,packPrice:publicCosts[r.name]}])),inv=Object.fromEntries(rows.map(r=>[r.name,r.kg]));const e=evaluate({rows,totalKg:q,transport:0,deliveryCost:0,totalProducts:0,mixName:preset?.name||name},cfg,inv);return {goods:e.protectedGoods,unit:e.protectedGoods/q};}
root.ATCommercialPricing={mixFamilies,mixPresets,presetFor,presetRows,isEntryOffer,policyKey,readPolicy,publicEstimate,publicCosts,defaults,modes,settings,evaluate,affordable,moneyRound,tier};
})(typeof window==='undefined'?globalThis:window);
