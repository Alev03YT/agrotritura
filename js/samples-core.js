/* AgroTritura — campioni e buoni locali. Nessun dato cliente nel repository. */
(function(root){
'use strict';
const KEY='at_samples_v1',CONF='at_samples_config_v1',STOCK='at_inventory_v3',MOVES='at_inventory_movements_v1',JOURNAL='at_sample_stock_journal_v1';
const defaults={active:true,formats:[{kg:3,price:4.5},{kg:5,price:6},{kg:10,price:10}],coupon:{allFormats:true,amount:3,minKg:75,days:30}};
const round=n=>Math.round((n+1e-9)*100)/100,kgRound=n=>Math.round((n+1e-9)*1000)/1000;
const phone=s=>{let n=String(s||'').replace(/\D/g,'');if(n.startsWith('0039'))n=n.slice(4);else if(n.startsWith('39')&&n.length===12)n=n.slice(2);return n};
const code=s=>String(s||'').trim().toUpperCase();
function read(k,d){const v=localStorage.getItem(k);return v===null?d:JSON.parse(v)}
function write(k,v){localStorage.setItem(k,JSON.stringify(v))}
function settings(x){
 if(!x||typeof x.active!=='boolean'||!Array.isArray(x.formats)||!x.formats.length||x.formats.length>12)throw Error('Configurazione non valida.');
 const formats=x.formats.map(f=>({kg:Number(f.kg),price:Number(f.price)}));
 if(formats.some(f=>!Number.isFinite(f.kg)||f.kg<=0||!Number.isFinite(f.price)||f.price<=0)||new Set(formats.map(f=>f.kg)).size!==formats.length)throw Error('Formati o prezzi non validi.');
 const c=x.coupon||{},coupon={allFormats:true,amount:Number(c.amount),minKg:Number(c.minKg),days:Number(c.days)};
 if(!Number.isFinite(coupon.amount)||coupon.amount<0||!Number.isFinite(coupon.minKg)||coupon.minKg<=0||!Number.isSafeInteger(coupon.days)||coupon.days<1||coupon.days>365)throw Error('Condizioni buono non valide.');
 return {active:x.active,formats:formats.sort((a,b)=>a.kg-b.kg),coupon};
}
const getConfig=()=>settings(read(CONF,defaults)),records=()=>read(KEY,[]);
function saveConfig(x){const c=settings(x);write(CONF,c);return c}
function id(){return 'CP-'+Array.from(crypto.getRandomValues(new Uint8Array(8)),n=>n.toString(16).padStart(2,'0')).join('').toUpperCase()}
// Same financial checks for quotes and actual sales; quote calculation is read-only.
function quote(input,cfg,inventory={},settingsOverride=getConfig()){
 const c=settingsOverride,p=phone(input.phone),fmt=c.formats.find(x=>x.kg===Number(input.kg)),rows=input.rows;
 if(!c.active||!fmt||!p||p.length<8||!String(input.customer||'').trim()||!String(input.product||'').trim())throw Error('Completa cliente, telefono, formato e prodotto.');
 if(!Array.isArray(rows)||!rows.length||rows.some(r=>!r.name||!Number.isFinite(r.kg)||r.kg<=0)||new Set(rows.map(r=>r.name)).size!==rows.length||Math.abs(rows.reduce((s,r)=>s+r.kg,0)-fmt.kg)>.0005)throw Error('Ingredienti univoci e kg totali uguali al formato.');
 let cost=0,shopping=0;const detailed=rows.map(r=>{const k=cfg[r.name];if(!k||!Number.isFinite(Number(k.packKg))||!Number.isFinite(Number(k.packPrice))||!(Number(k.packKg)>0)||!(Number(k.packPrice)>0)||k.provisional)throw Error('Verifica il costo reale in Magazzino: '+r.name);const unit=Number(k.packPrice)/Number(k.packKg);cost+=r.kg*unit;const shortage=Math.max(0,r.kg-Math.max(0,Number(inventory[r.name])||0));const packs=Math.ceil(shortage/Number(k.packKg)-1e-10);shopping+=packs*Number(k.packPrice);return{...r,unit,shortage,packs}});
 const extra=Number(input.extra),paid=Number(input.paid),mode=String(input.deliveryMode||'pickup'),fee=Number(input.deliveryFee??0),deliveryCost=Number(input.deliveryCost??0);
 if(!['pickup','delivery'].includes(mode)||!Number.isFinite(extra)||extra<0||!Number.isFinite(paid)||paid<=0||!Number.isFinite(fee)||fee<0||!Number.isFinite(deliveryCost)||deliveryCost<0)throw Error('Prezzo o costi non validi.');
 if(mode==='delivery'&&(input.deliveryFee===''||input.deliveryCost===''||input.deliveryFee==null||input.deliveryCost==null))throw Error('Inserisci tariffa e costo effettivo della consegna, anche se gratuita.');
 if(mode==='pickup'&&(fee!==0||deliveryCost!==0))throw Error('Per il ritiro i costi di consegna devono essere zero.');
 const total=round(paid+fee),minimum=Math.ceil((cost+extra+deliveryCost)*100-1e-8)/100,cashMinimum=Math.ceil((Math.max(cost,shopping)+extra+deliveryCost)*100-1e-8)/100;
 if(total+1e-8<minimum)throw Error('Prezzo sotto costo: totale minimo '+minimum.toFixed(2)+' €. Verifica prezzo e trasporto.');
 return {kg:fmt.kg,paid:round(paid),extra:round(extra),cost:round(cost),shopping:round(shopping),deliveryMode:mode,deliveryFee:round(fee),deliveryCost:round(deliveryCost),total,minimum,cashMinimum,margin:round(total-cost-extra-deliveryCost),cash:round(total-shopping-extra-deliveryCost),rows:detailed,couponEligible:c.coupon.amount>0&&!records().some(r=>r.phone===p&&r.coupon),coupon:c.coupon};
}
function add(input,cfg){
 const c=getConfig(),p=phone(input.phone),fmt=c.formats.find(x=>x.kg===Number(input.kg)),rows=input.rows;
 if(!c.active||!fmt||!p||p.length<8||!input.customer.trim()||!input.product.trim()||!input.lot.trim()||!input.labelVerified)throw Error('Completa cliente, telefono, formato, prodotto, lotto e verifica etichetta.');
 if(!Array.isArray(rows)||!rows.length||rows.some(r=>!r.name||!Number.isFinite(r.kg)||r.kg<=0)||new Set(rows.map(r=>r.name)).size!==rows.length||Math.abs(rows.reduce((s,r)=>s+r.kg,0)-fmt.kg)>.0005)throw Error('Ingredienti univoci e kg totali uguali al formato.');
 let cost=0;const detailed=rows.map(r=>{const k=cfg[r.name];if(!k||!(Number(k.packKg)>0)||!(Number(k.packPrice)>0)||k.provisional)throw Error('Verifica il costo reale in Magazzino: '+r.name);const unit=Number(k.packPrice)/Number(k.packKg);cost+=r.kg*unit;return{...r,unit}});
 const financial=quote(input,cfg,read(STOCK,{}));const extra=financial.extra,paid=financial.paid;
 const all=records(),existing=all.some(r=>r.phone===p&&r.coupon);
 if(input.quoteRef&&all.some(r=>r.quoteRef===input.quoteRef))throw Error('Questo preventivo è già stato registrato come vendita.');
 const now=new Date(),record={id:id(),date:now.toISOString(),customer:input.customer.trim(),phone:p,product:input.product.trim(),lot:input.lot.trim(),granulometry:input.granulometry,animal:String(input.animal||'').trim().slice(0,100),count:Number(input.count)||0,delivery:String(input.delivery||'').trim().slice(0,120),town:String(input.town||'').trim().slice(0,150),attribution:String(input.attribution||'').trim().slice(0,200),kg:fmt.kg,paid:financial.paid,cost:financial.cost,extra:financial.extra,deliveryMode:financial.deliveryMode,deliveryFee:financial.deliveryFee,deliveryCost:financial.deliveryCost,total:financial.total,quoteRef:String(input.quoteRef||'').trim().slice(0,80),rows:detailed,stockStatus:'pending',coupon:!existing&&c.coupon.amount>0?{code:id(),amount:c.coupon.amount,minKg:c.coupon.minKg,expires:new Date(now.getTime()+c.coupon.days*86400000).toISOString(),state:'available'}:null};
 all.unshift(record);write(KEY,all);return record;
}
function recover(){
 const j=read(JOURNAL,null);if(!j)return;
 const stock=read(STOCK,{}),all=records(),r=all.find(x=>x.id===j.id);
 if(!r)throw Error('Scarico incompleto: record non trovato. Controlla il magazzino prima di riprovare.');
 const before=Object.keys(j.before).every(k=>Number(stock[k]||0)===j.before[k]),after=Object.keys(j.after).every(k=>Number(stock[k]||0)===j.after[k]);
 if(!before&&!after)throw Error('Scarico interrotto e giacenze modificate. Verifica manualmente prima di proseguire.');
 if(before)write(STOCK,{...stock,...j.after});
 const old=read(MOVES,[]);write(MOVES,[...j.moves.filter(m=>!old.some(x=>x.id===m.id)),...old].slice(0,400));
 r.stockStatus='deducted';write(KEY,all);localStorage.removeItem(JOURNAL);
}
function deduct(id){
 recover();const all=records(),r=all.find(x=>x.id===id);if(!r||r.stockStatus!=='pending')throw Error('Campione già scaricato o non trovato.');
 const s=read(STOCK,{}),before={},after={},moves=[];
 for(const x of r.rows){const n=Number(s[x.name]||0);if(!Number.isFinite(n)||n<x.kg-1e-8)throw Error('Scorta insufficiente: '+x.name);before[x.name]=n;after[x.name]=kgRound(n-x.kg);moves.push({id:r.id+'-'+moves.length,date:new Date().toISOString(),type:'Campione',name:x.name,before:n,after:after[x.name],delta:kgRound(-x.kg),note:'Campione '+r.id+' · lotto '+r.lot,orderId:''})}
 write(JOURNAL,{id,before,after,moves});recover();
}
function markAlreadyDeducted(id,ref){
 recover();const all=records(),r=all.find(x=>x.id===id);if(!r||r.stockStatus!=='pending'||!String(ref).trim())throw Error('Indica il riferimento dello scarico precedente.');r.stockStatus='already';r.stockRef=String(ref).trim();write(KEY,all);
}
function find(raw,p,q,now=Date.now()){
 const c=code(raw),n=phone(p);if(!c)return{ok:false,reason:'Nessun buono'};
 const r=records().find(x=>x.coupon?.code===c);if(!r)return{ok:false,reason:'Buono non trovato in questo browser.'};
 const v=r.coupon;if(r.phone!==n||!n)return{ok:false,reason:'Telefono non corrispondente.'};
 if(v.state!=='available')return{ok:false,reason:'Buono già utilizzato o riservato.'};
 if(Date.parse(v.expires)<=now)return{ok:false,reason:'Buono scaduto.'};
 if(!Number.isFinite(Number(q))||Number(q)<v.minKg)return{ok:false,reason:'Ordine minimo '+v.minKg+' kg.'};
 return{ok:true,coupon:v,record:r};
}
function discount(e,f,raw,p,now){
 const found=find(raw,p,f.totalKg,now);if(!found.ok)return found;
 if(e.unknown)return{ok:false,reason:'Costi da completare.'};
 const amount=found.coupon.amount,opt=e.options.minimum;
 if(!opt||round(e.protectedGoods-amount)<opt.goods-1e-8)return{ok:false,reason:'Buono non applicabile: scenderebbe sotto il Minimo protetto.'};
 return{ok:true,amount,code:found.coupon.code,goods:round(e.protectedGoods-amount),total:round(e.protectedTotal-amount)};
}
function redeem(raw,p,q,ref,amount){
 const result=find(raw,p,q);if(!result.ok)throw Error(result.reason);
 if(!String(ref).trim()||Number(amount)!==result.coupon.amount)throw Error('Indica riferimento ordine confermato e importo esatto del buono.');
 const all=records();if(all.some(r=>r.coupon?.orderRef===String(ref).trim()))throw Error('Ordine già associato a un buono.');
 const r=all.find(x=>x.id===result.record.id);r.coupon={...r.coupon,state:'redeemed',orderRef:String(ref).trim(),redeemedAt:new Date().toISOString()};write(KEY,all);
}
// Formulation only: allocate whole grams with largest remainder.
function scale(rows,kg,percent=false){
 if(!Number.isFinite(kg)||kg<=0||Math.abs(kg*1000-Math.round(kg*1000))>1e-6||!Number.isSafeInteger(Math.round(kg*1000)))throw Error('Peso formato non valido.');
 if(!Array.isArray(rows)||!rows.length||rows.some(r=>!r.name||!Number.isFinite(r.kg)||r.kg<=0)||new Set(rows.map(r=>r.name)).size!==rows.length)throw Error('Inserisci ingredienti distinti e valori positivi.');
 const sum=rows.reduce((s,r)=>s+r.kg,0);if(!Number.isFinite(sum)||sum<=0||percent&&Math.abs(sum-100)>.00001)throw Error('Le percentuali devono sommare esattamente a 100%.');
 const grams=Math.round(kg*1000),out=rows.map((r,i)=>{const exact=grams*r.kg/sum;return{name:r.name,grams:Math.floor(exact),rest:exact-Math.floor(exact),i}});
 const missing=grams-out.reduce((s,r)=>s+r.grams,0);
 [...out].sort((a,b)=>b.rest-a.rest||a.i-b.i).slice(0,missing).forEach(r=>r.grams++);
 if(out.some(r=>r.grams<=0))throw Error('Un ingrediente è inferiore a 1 grammo: modifica la ricetta o il formato.');
 return out.map(r=>({name:r.name,kg:r.grams/1000}));
}
function request(raw,cfg=getConfig()){
 const t=String(raw||'').replace(/\r\n?/g,'\n');if(!/richiesta formato prova|vorrei un formato prova/i.test(t))throw Error('Incolla una richiesta formato prova AgroTritura.');
 const pick=l=>{const line=t.split('\n').map(s=>s.trim().replace(/^[-•]\s*/, '')).find(s=>s.toLowerCase().startsWith(l.toLowerCase()+':'));return line?line.slice(l.length+1).trim():''};
 const m=pick('Formato').match(/^(\d+(?:[,.]\d+)?)\s*kg$/i),kg=m?Number(m[1].replace(',','.')):0,fmt=cfg.formats.find(f=>f.kg===kg);
 if(!fmt)throw Error('Formato non disponibile nelle impostazioni locali.');
 const product=pick('Prodotto');if(!product)throw Error('Prodotto mancante.');
 const count=Number(pick('Numero')||0);const delivery=pick('Modalità')||t.split('\n').map(l=>l.trim()).find(l=>/^(Ritiro a |Consegna da concordare)/i.test(l))||'';
 const a=t.match(/(?:^|\n)(?:📊\s*Provenienza:|-\s*Provenienza campagna:)\s*([^\n]+)/u)?.[1]?.trim()||'',campaign=pick('Campagna');
 return {kg,price:fmt.price,quoted:pick('Prezzo indicativo'),product,grain:pick('Granulometria'),animal:pick('Animali'),count:Number.isSafeInteger(count)&&count>0?count:0,delivery,town:pick('Comune'),customer:pick('Nome'),phone:pick('Telefono'),attribution:a+(campaign?' / '+campaign:'')};
}
root.ATSamples={defaults,settings,getConfig,saveConfig,records,add,deduct,recover,markAlreadyDeducted,find,discount,redeem,phone,scale,request,quote,KEY};
})(typeof window==='undefined'?globalThis:window);
