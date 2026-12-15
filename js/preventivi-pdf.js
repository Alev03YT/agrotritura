(()=>{'use strict';
const $=s=>document.querySelector(s);
const num=v=>parseFloat(String(v??'').replace(',','.'))||0;
const money=n=>new Intl.NumberFormat('it-IT',{style:'currency',currency:'EUR'}).format(Number(n)||0);
const STORE_INV='at_inventory_v3',STORE_CFG='at_purchase_cfg_v3',STORE_MARGIN='at_min_margin_pct_v3';
const DEFAULT_CFG={
 'Mais tritato':{packKg:25,packPrice:12.90},
 'Frumento tritato':{packKg:25,packPrice:13.50},
 'Orzo tritato':{packKg:25,packPrice:13.10},
 'Mangime ovaiole completo':{packKg:22,packPrice:14.70},
 'Grana verde tritata':{packKg:25,packPrice:13.80},
 'Vit Complex':{packKg:1,packPrice:11.50},
 'Fonte di calcio / grit':{packKg:5,packPrice:2.48,provisional:true}
};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c]));
const load=(k,d)=>{try{return{...d,...JSON.parse(localStorage.getItem(k)||'{}')}}catch{return{...d}}};
const save=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
// Aggiorna solo i valori che corrispondono esattamente ai vecchi prezzi predefiniti.
const COST_REV='at_purchase_cfg_revision_20261201';
if(localStorage.getItem(COST_REV)!=='1'){
 const legacy=load(STORE_CFG,{});
 const migrations={
  'Mais tritato':[25,[11.90,11.60],25,12.90],
  'Frumento tritato':[25,13.20,25,13.50],
  'Orzo tritato':[25,12.50,25,13.10],
  'Mangime ovaiole completo':[22,[14.30],22,14.70],
  'Grana verde tritata':[25,11.50,25,13.80]
 };
 Object.entries(migrations).forEach(([n,v])=>{if(legacy[n]&&Number(legacy[n].packKg)===v[0]&&(Array.isArray(v[1])?v[1].includes(Number(legacy[n].packPrice)):Number(legacy[n].packPrice)===v[1]))legacy[n]={...legacy[n],packKg:v[2],packPrice:v[3]};});
 const ov=legacy['Mangime ovaiole completo'];if(ov&&Number(ov.packKg)===25&&Number(ov.packPrice)===15.90)legacy['Mangime ovaiole completo']={...ov,packKg:22,packPrice:14.70};
 localStorage.setItem(STORE_CFG,JSON.stringify(legacy));
 localStorage.setItem(COST_REV,'1');
}
let inventory=load(STORE_INV,{}),cfg=load(STORE_CFG,DEFAULT_CFG);

const engine=window.ATCommercialPricing,PRICE_KEY=engine.policyKey;
let policy=engine.readPolicy(localStorage),current=null,valid=false,guided=false,offers=null;
const guide=window.ATBudgetGuide;
const fmt=(n,d=2)=>Number(n).toFixed(d).replace('.',',');
const value=id=>$('#'+id)?.value??'';
const moneyRound=engine.moneyRound;
const unitPrice=(goods,kg)=>kg<=50?money(goods/kg)+' / kg':money(goods/kg*100)+' / quintale';
const names={'Mais':'Mais tritato','Orzo':'Orzo tritato','Frumento':'Frumento tritato','Grana verde':'Grana verde tritata'};
const base={'Mais':.75,'Orzo':.76,'Frumento':.78,'Grana verde':.80,'Mangime ovaiole completo':.89,'Fonte di calcio / grit':.45};
const canonical=n=>names[n]|| (n==='Grana verde di riso tritata'?'Grana verde tritata':n);
function stockKey(n){const k=canonical(n);return k==='Grana verde tritata'&&Object.prototype.hasOwnProperty.call(inventory,'Grana verde di riso tritata')&&!Object.prototype.hasOwnProperty.call(inventory,k)?'Grana verde di riso tritata':k}
function ingredientCfg(n){return cfg[stockKey(n)]||cfg[canonical(n)]||cfg[n]||{}}
function msg(){return value('msg')}
function pick(label){const safe=label.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');return(msg().match(new RegExp('(?:^|\\n)\\s*(?:[-•]\\s*)?'+safe+'\\s*:\\s*(.+)','i'))||[])[1]?.trim()||''}
function numeric(v,label){const n=Number(String(v).replace(',','.'));if(!Number.isFinite(n)||n<0)throw Error(label+' non valido.');return n}
function delivery(){if(guided&&value('atGuideDelivery')==='pickup')return{transport:0,deliveryCost:0};const transport=numeric(value('transport'),'Trasporto');if(transport>0&&value('atDeliveryCost').trim()==='')throw Error('Inserisci il costo effettivo della consegna oppure usa il calcolatore trasporto.');if(/(?:^|\n)\s*(?:[-•]\s*)?Modalità\s*:\s*(?:A domicilio|Consegna)/i.test(msg())&&value('atDeliveryCost').trim()==='')throw Error('Richiesta a domicilio: verifica il costo effettivo della consegna, anche se gratuita.');const cost=value('atDeliveryCost').trim()===''?0:numeric(value('atDeliveryCost'),'Costo consegna');return{transport,deliveryCost:cost}}
function parseRows(){const block=(msg().match(/(?:🧩\s*(?:Composizione|Ingredienti))\s*\n([\s\S]*?)(?:\n\s*(?:💰|💶|🚚|📝)|$)/i)||[])[1]||'';const out=[];for(const line of block.split('\n')){if(!line.trim())continue;const m=line.match(/^[-•]\s*(.+?):\s*(\d+(?:[,.]\d+)?)\s*kg\s*[×x]\s*(\d+(?:[,.]\d+)?)\s*€\/kg\s*=\s*(\d+(?:[,.]\d+)?)\s*€(?:\s*\((\d+(?:[,.]\d+)?)%\))?\s*$/i);if(!m){if(/€\/kg/.test(block))throw Error('Riga formulazione non valida: '+line);continue}out.push({name:m[1].trim(),kg:num(m[2]),unit:num(m[3]),total:num(m[4]),pct:num(m[5])})}return out}
function fixed(){const rows=parseRows();if(!rows.length)return null;const totalKg=num(pick('Quantità totale'))||rows.reduce((s,r)=>s+r.kg,0),totalProducts=rows.reduce((s,r)=>s+r.total,0),baseTotal=num(pick('Totale prodotti prima dello sconto'));if(Math.abs(rows.reduce((s,r)=>s+r.kg,0)-totalKg)>.011)throw Error('I kg della formulazione non coincidono con il totale.');rows.forEach(r=>{r.pct=100*r.kg/totalKg});return{...delivery(),baseTotal,rows,totalKg,totalProducts,mixName:pick('Nome mix')||'Mix personalizzato',animal:pick('Animale'),goal:pick('Obiettivo'),fixed:true}}
function economics(f,mode=policy.mode){const effective={...cfg};for(const r of f.rows)effective[stockKey(r.name)]=ingredientCfg(r.name);return engine.evaluate(f,effective,inventory,{...policy,mode},stockKey)}
function sampleDiscount(f,e){const raw=value('atSampleCoupon').trim();if(!raw)return null;return window.ATSamples.discount(e,f,raw,value('phone'))}
function finalEconomics(f,e){const v=sampleDiscount(f,e);if(!v?.ok)return {...e,sampleCoupon:v};return {...e,sampleCoupon:v,protectedGoods:v.goods,protectedTotal:v.total,gross:e.gross-v.amount,cash:e.cash-v.amount}}

function budgetLimit(){const b=numeric(value('budget'),'Budget');return b>0?b+(value('budgetType')==='prodotti'?delivery().transport:0):0}
function makeBuilder(ingredients,d,meta,prices){
 const build=q=>{const cents=Math.round(q*100),raw=ingredients.map(r=>cents*r.pct/100),units=raw.map(Math.floor),order=raw.map((v,i)=>[i,v-units[i]]).sort((a,b)=>b[1]-a[1]);for(let i=0,left=cents-units.reduce((a,b)=>a+b,0);i<left;i++)units[order[i%order.length][0]]++;const discount=0;const rows=ingredients.map((r,i)=>{const kg=units[i]/100,unit=Math.round(prices[r.name]*(1-discount/100)*10000)/10000;return{name:canonical(r.name),kg,pct:100*kg/q,unit,total:moneyRound(kg*unit),base:prices[r.name]}}).filter(r=>r.kg>0);return{...d,rows,totalKg:q,totalProducts:rows.reduce((a,r)=>a+r.total,0),baseTotal:rows.reduce((a,r)=>a+moneyRound(r.kg*r.base),0),mixName:meta.mixName,animal:meta.animal||'',goal:meta.goal||'',count:meta.count||0,needsReview:!!meta.needsReview,guided:!!meta.guided,fixed:false}};
 return build
}
function buildGuided(){
 const d=delivery(),limit=budgetLimit(),meta=guide.select(value('atGuideAnimal'),value('atGuideChoice'),numeric(value('atGuideCount'),'Numero animali'),numeric(value('budget'),'Budget'));
 if(value('atGuideDelivery')==='delivery'&&(value('transport').trim()===''||value('atDeliveryCost').trim()===''))throw Error('Per la consegna inserisci tariffa cliente e costo effettivo (anche zero, se verificato).');
 const build=makeBuilder(meta.ingredients,d,{...meta,guided:true},{...base,...meta.prices});
 const probe=build(1),e=economics(probe);
 if(e.unknown){offers=null;return {...probe,setupOnly:true}}
 offers=guide.compare(build,economics,limit,engine);
 const selected=offers[policy.mode];
 if(!selected)return {...probe,setupOnly:true,noBudget:true};
 return selected.f
}
function buildDirect(){
 const product=value('product'),min=numeric(value('minKg'),'Quantità'),budget=budgetLimit(),d=delivery();
 let ingredients=product==='Mix personalizzato'?[...document.querySelectorAll('.mix-on:checked')].map(c=>({name:c.dataset.name,pct:numeric(document.querySelector('.mix-pct[data-name="'+c.dataset.name+'"]').value,'Percentuale')})):[{name:product,pct:100}];
 ingredients=ingredients.filter(r=>r.pct>0);if(!ingredients.length||Math.abs(ingredients.reduce((s,r)=>s+r.pct,0)-100)>.001||ingredients.some(r=>!base[r.name]))throw Error('Seleziona ingredienti con prezzo noto e percentuali per il 100%.');
 const build=makeBuilder(ingredients,d,{mixName:product},base);
 if(min>0){const q=moneyRound(min);if(q<=0)throw Error('Quantità minima 0,01 kg.');return build(q)}
 if(!budget)throw Error('Inserisci la quantità richiesta oppure il budget massimo.');
 const q=engine.affordable(build,economics,budget);if(!q)throw Error('Il budget non copre il prezzo minimo per 1 kg.');return build(q)
}
function buildQuick(){
 const meta=window.atQuickSelection?.();if(!meta)throw Error('Conferma i dati del preventivo rapido.');
 const d=delivery(),q=numeric(value('minKg'),'Quantità'),limit=budgetLimit();
 if(!Array.isArray(meta.ingredients)||!meta.ingredients.length||meta.ingredients.some(r=>!base[r.name]||!Number.isFinite(r.pct)||r.pct<=0)||Math.abs(meta.ingredients.reduce((a,r)=>a+r.pct,0)-100)>.001)throw Error('Composizione non valida.');
 const build=makeBuilder(meta.ingredients,d,meta,base);
 const wrap=f=>({...f,quick:true,quickDelivery:meta.delivery,grain:meta.grain,complementary:meta.complementary});
 if(q>0)return wrap(build(moneyRound(q)));
 if(!limit)throw Error('Inserisci kg oppure budget.');
 const kg=engine.affordable(build,economics,limit);if(!kg)throw Error('Il budget non copre il prezzo minimo per 1 kg.');return wrap(build(kg));
}
function ensureBox(){let b=$('#marginAnalysis');if(b)return b;b=document.createElement('div');b.id='marginAnalysis';b.style.cssText='margin-top:14px;background:#fff;color:#18221c;border:1px solid #dfe7e1;border-radius:17px;padding:14px;min-width:0';$('#result').insertAdjacentElement('afterend',b);return b}
const modes=engine.modes;
function notify(t,error=false){$('#error').textContent=error?t:'';$('#error').classList.toggle('hidden',!error);$('#ok').textContent=error?'':t;$('#ok').classList.toggle('hidden',error)}
function invalidate(){valid=false;current=null;offers=null;$('#result').classList.add('hidden');$('#marginAnalysis')?.remove();$('#copy').dataset.text='';$('#wa').removeAttribute('href');for(const id of ['goodsBudget','avgPrice','discount','suggestedKg'])$('#'+id).textContent='—'}
function set(id,v){const el=$('#'+id);if(el)el.textContent=v}
function applyProtected(f,e){
 e=finalEconomics(f,e);const v=e.sampleCoupon;set('atSampleCouponStatus',v?(v.ok?'Buono applicato: −'+money(v.amount)+' (da registrare dopo conferma)':v.reason):'');
 valid=!e.unknown&&!f.setupOnly;$('#result').classList.remove('hidden');set('budgetStatLabel','Prodotti e preparazione');set('goodsBudget',valid?money(e.protectedGoods):'—');set('goodsTotal',valid?money(e.protectedGoods):'—');set('grandTotal',valid?money(e.protectedTotal):'—');set('avgPrice',valid?fmt(e.protectedGoods/f.totalKg,4)+' €/kg':'—');set('discount','Prezzo '+modes[policy.mode]);set('suggestedKg',f.setupOnly?'—':fmt(f.totalKg)+' kg');set('transportTotal',money(f.transport));set('saving',valid&&f.baseTotal>e.protectedGoods?money(f.baseTotal-e.protectedGoods):money(0));
 const limit=budgetLimit();set('quantityCheck',valid?(limit&&e.protectedTotal>limit+.005?'Supera il budget di '+money(e.protectedTotal-limit):limit?'Rientra nel budget':'Quantità richiesta'):f.noBudget?'Budget insufficiente in questa modalità':'Costi da completare');
 $('#composition').innerHTML='<h3>'+esc(f.mixName)+'</h3>'+(f.guided?'<p>'+esc(f.animal)+' · '+f.count+' capi'+(!f.setupOnly?' · '+fmt(f.totalKg/f.count,3)+' kg acquistati per capo (non razione)':'')+'</p>':'')+(f.needsReview?'<p>Miscela personalizzata: idoneità nutrizionale da verificare.</p>':'')+(f.setupOnly?'<p>Quantità di esempio per configurare i costi, non un preventivo.</p>':'')+f.rows.map(r=>'<div>'+esc(r.name)+': <b>'+fmt(r.kg)+' kg</b> ('+fmt(r.pct)+'%)</div>').join('');
 if(!valid){$('#copy').dataset.text='';$('#wa').removeAttribute('href');return false}
 const reply=['Buongiorno'+(value('name').trim()?' '+value('name').trim():'')+',', 'le propongo '+fmt(f.totalKg)+' kg di '+f.mixName+'.',...(f.guided?['Per '+f.count+' capi – '+f.animal]:[]),...(f.quick?['Modalità: '+f.quickDelivery,'Granulometria: '+(f.grain||'da concordare'),...(f.complementary?['Miscela complementare: non sostituisce un mangime completo verificato.']:[])]:[]),'',...f.rows.map(r=>'• '+r.name+': '+fmt(r.kg)+' kg'),'','Prezzo medio: '+unitPrice(e.protectedGoods,f.totalKg),...(v?.ok?['Prodotti e preparazione prima del buono: '+money(e.protectedGoods+v.amount),'Buono formato prova '+v.code+': −'+money(v.amount)]:[]),'Prodotti e preparazione: '+money(e.protectedGoods),(f.quick?(f.quickDelivery.startsWith('Consegna')?'Consegna: '+money(f.transport):'Ritiro in sede: '+money(0)):(f.transport?'Consegna: '+money(f.transport):'Ritiro / trasporto: '+money(0))),'Totale: '+money(e.protectedTotal),'','Se le va bene, mi confermi il preventivo. Disponibilità e modalità di pagamento da concordare prima della preparazione.'].join('\n');
 $('#copy').dataset.text=reply;let phone=value('phone').replace(/\D/g,'');if(phone&&!phone.startsWith('39'))phone='39'+phone;$('#wa').href='https://wa.me/'+phone+'?text='+encodeURIComponent(reply);return true
}
function configRows(f){return f.rows.map(r=>{const c=ingredientCfg(r.name),k=stockKey(r.name);return '<tr><td>'+esc(r.name)+(c.provisional?' (provvisorio)':'')+'</td><td><input aria-label="Scorta kg" class="at-stock" data-name="'+esc(k)+'" type="number" step="0.01" min="0" value="'+num(inventory[k])+'"></td><td><input aria-label="Formato kg" class="at-packkg" data-name="'+esc(k)+'" type="number" step="0.01" min="0.01" value="'+(c.packKg||'')+'"></td><td><input aria-label="Prezzo sacco" class="at-packprice" data-name="'+esc(k)+'" type="number" step="0.01" min="0.01" value="'+(c.packPrice||'')+'"></td></tr>'}).join('')}
function render(f,e){
 e=finalEconomics(f,e);
 const b=ensureBox(),budget=budgetLimit(),open=b.querySelector('details[open]')?.id||'';
 const stat=(l,v)=>'<div class="stat"><span>'+l+'</span><b>'+v+'</b></div>';
 const inp=(id,l,v)=>'<label>'+l+'<input id="'+id+'" type="number" min="0" step="0.01" value="'+v+'"></label>';
 const modeCard=k=>{
  const a=f.guided?offers?.[k]:null;
  if(f.guided&&!a)return '<strong>—</strong><small>'+(e.unknown?'Costi da completare':'Budget insufficiente')+'</small>';
  if(e.unknown)return '<strong>—</strong>';
  const rawOpt=f.guided?a.e.options[k]:e.options[k];const quote=f.guided?a.f:f;const rawE=f.guided?a.e:{...e,protectedGoods:rawOpt.goods,protectedTotal:rawOpt.total};const v=sampleDiscount(quote,rawE);const opt=v?.ok?{...rawOpt,total:v.total,perQ:v.goods/quote.totalKg*100,net:rawOpt.net-v.amount}:rawOpt;
  const delta=moneyRound(e.options.standard.total-opt.total);
  return '<strong>'+money(opt.total)+'</strong><small>'+(f.guided?fmt(a.f.totalKg,0)+' kg · ':'')+unitPrice(opt.perQ*quote.totalKg/100,quote.totalKg)+' prodotti</small><small class="at-mode-profit">Utile stimato: '+money(opt.net)+'</small>'+(!f.guided&&k!=='standard'&&delta>0?'<small>Ribasso: '+money(delta)+'</small>':'');
 };
 b.innerHTML='<h3 style="margin:0 0 8px;color:#173f2a">Prezzo commerciale protetto <small>(uso interno)</small></h3><p style="font-size:13px">Parti dallo Standard; usa il Competitivo per trattative e nuovi clienti, poi gli Agevolati. Il Minimo protetto è l’ultima opzione. Mais &amp; Orzo mantiene il prezzo d’ingresso con la ricetta esatta. Costi e utile restano interni.</p><div class="at-mode-grid at-price-choices" role="group" aria-label="Modalità prezzo">'+Object.keys(modes).map(k=>'<button type="button" class="btn '+(policy.mode===k?'primary':'light')+(k==='minimum'?' at-last-resort':'')+'" aria-pressed="'+(policy.mode===k)+'" data-at-mode="'+k+'"><span>'+modes[k]+'</span>'+modeCard(k)+(k==='minimum'?'<small>Ultima scelta</small>':'')+'</button>').join('')+'</div><small style="display:block;margin-top:8px;color:#66736b">Compenso fisso per ordine + margine variabile secondo complessità e quantità. Le modalità agevolate restano protette. Per piccoli ordini valgono spese minime dedicate. In modalità budget ogni scelta ricalcola i kg.</small><div class="at-mode-grid" style="margin-top:10px">'+stat('Materie consumate',money(e.usedCost))+stat('Acquisti sacchi interi',money(e.shopping))+stat('Complessità',{simple:'Semplice',intermediate:'Intermedia',standard:'Standard',complex:'Complessa',special:'Speciale'}[e.complexity])+stat('Fascia quantità',e.small===0?'Fino a 10 kg':e.small===1?'Oltre 10–25 kg':e.small===2?'Oltre 25–50 kg':'Oltre 50 kg')+stat('Spese effettive di preparazione',money(e.work))+stat('Margine unico dopo spese e consegna',e.unknown||f.setupOnly?'—':money(e.gross))+stat('Liquidità residua dopo acquisti e spese',e.unknown||f.setupOnly?'—':money(e.cash))+stat('Margine unico obiettivo',money(e.profit))+stat('Prezzo medio prodotti',e.unknown||f.setupOnly?'—':unitPrice(e.protectedGoods,f.totalKg))+stat('Totale cliente',e.unknown||f.setupOnly?'—':money(e.protectedTotal))+'</div><p style="font-size:13px">'+(e.unknown?'⚠️ Completa i prezzi di acquisto per poter inviare.':e.provisional?'⚠️ Alcuni prezzi sono provvisori: verifica prima di inviare.':'✓ Copertura acquisti e spese calcolata sui valori inseriti, con pagamento anticipato.')+(e.small>=0&&!e.unknown&&e.shopping>e.usedCost+.005?'<br>Attenzione: per questo piccolo ordine occorre acquistare sacchi interi. Il prezzo copre anche la spesa iniziale; verifica le giacenze per ridurre il costo.':'')+(budget&&!e.unknown&&!f.setupOnly?'<br>'+ (e.protectedTotal>budget?'⚠️ Supera il budget di '+money(e.protectedTotal-budget):'✓ Rientra nel budget, residuo '+money(budget-e.protectedTotal)):'')+'</p><details id="atSettings" '+(open==='atSettings'?'open':'')+'><summary>⚙️ Costi reali e margine unico</summary><div class="fields"><label>Complessità ordine<select id="atComplexity">'+Object.entries({auto:'Automatica',simple:'Semplice',intermediate:'Intermedia',standard:'Standard',complex:'Complessa',special:'Speciale'}).map(([k,v])=>'<option value="'+k+'" '+(policy.complexity===k?'selected':'')+'>'+v+'</option>').join('')+'</select></label>'+inp('atWork','Spese di preparazione €/q (stima)',policy.workPerQ)+inp('atMinWork','Spese minime oltre 50 kg €',policy.minWork)+inp('atExtra','Costi extra ordine €',policy.extraWork)+inp('atMinProfit','Compenso fisso oltre 50 kg €',policy.minProfit)+inp('atMinRate','Minimo protetto €/q',policy.minimumRate)+inp('atStandardExtra','Maggiorazione Standard €/q (esclusa ricetta d’ingresso)',policy.standardExtra) +policy.smallWork.map((r,i)=>inp('atSmallWork'+i,['Spese minime fino a 10 kg €','Spese minime 10–25 kg €','Spese minime 25–50 kg €'][i],r)).join('')+policy.smallProfit.map((r,i)=>inp('atSmallProfit'+i,['Compenso fisso fino a 10 kg €','Compenso fisso oltre 10–25 kg €','Compenso fisso oltre 25–50 kg €'][i],r)).join('')+policy.rates.map((r,i)=>inp('atRate'+i,['Base competitiva 0–99 kg €/q','Base competitiva 100–249 kg €/q','Base competitiva 250–499 kg €/q','Base competitiva 500–999 kg €/q','Base competitiva da 1000 kg €/q'][i],r)).join('')+'</div><small>Spese effettive separate dal margine unico, senza doppio compenso. I 3 €/q e le spese minime sono stime modificabili: verifica elettricità, imballaggi e usura. La soglia è modificabile; gli acquisti interi restano protetti. I formati prova hanno prezzi separati nella Gestione campioni. Costi extra per lavorazione/confezioni non già inclusi. Il costo consegna è impostabile sopra; se supera la tariffa, la differenza è coperta dal prezzo prodotti.</small></details><details id="atStock" '+(open==='atStock'||e.unknown?'open':'')+'><summary>📦 Magazzino e prezzi di acquisto</summary><p style="font-size:12px">Scorte e prezzi sono locali al browser. Nessuno scarico viene effettuato da un preventivo.</p><div style="overflow:auto"><table class="at-table"><thead><tr><th>Ingrediente</th><th>Serve</th><th>Scorta</th><th>Sacchi</th><th>Spesa</th><th>Resta</th></tr></thead><tbody>'+e.rows.map(r=>'<tr><td>'+esc(r.name)+'</td><td>'+fmt(r.kg)+' kg</td><td>'+fmt(r.stock)+' kg</td><td>'+(r.unknown?'—':r.packs+' × '+r.packKg)+'</td><td>'+(r.unknown?'—':money(r.spend))+'</td><td>'+(r.unknown?'—':fmt(r.finalStock)+' kg')+'</td></tr>').join('')+'</tbody></table><table class="at-table"><thead><tr><th>Ingrediente</th><th>Scorta kg</th><th>Sacco kg</th><th>Prezzo €</th></tr></thead><tbody>'+configRows(f)+'</tbody></table></div></details><div class="btns"><button id="atSave" type="button" class="btn primary">Salva impostazioni e ricalcola</button><button id="atScale" type="button" class="btn light">Apri Magazzino</button></div><p style="font-size:11px;color:#66736b">Utile stimato prima di imposte e costi non inseriti. Nessuna garanzia di accettazione del cliente.</p>';
 function saveInputs(){
  const next={...policy,complexity:value('atComplexity'),workPerQ:numeric(value('atWork'),'Lavorazione'),minWork:numeric(value('atMinWork'),'Minimo lavoro'),extraWork:numeric(value('atExtra'),'Costi extra'),minProfit:numeric(value('atMinProfit'),'Minimo utile'),minimumRate:numeric(value('atMinRate'),'Minimo protetto'),standardExtra:numeric(value('atStandardExtra'),'Standard'),rates:policy.rates.map((_,i)=>numeric(value('atRate'+i),'Utile per fascia')),smallWork:policy.smallWork.map((_,i)=>numeric(value('atSmallWork'+i),'Compenso piccoli ordini')),smallProfit:policy.smallProfit.map((_,i)=>numeric(value('atSmallProfit'+i),'Utile piccoli ordini'))};
  const nc={...cfg},ni={...inventory};for(const el of b.querySelectorAll('.at-stock'))ni[el.dataset.name]=numeric(el.value,'Scorta');
  for(const el of b.querySelectorAll('.at-packkg')){const k=el.dataset.name;nc[k]={...ingredientCfg(k),packKg:numeric(el.value,'Formato')}}
  for(const el of b.querySelectorAll('.at-packprice')){const k=el.dataset.name,c=ingredientCfg(k),v=numeric(el.value,'Prezzo');nc[k]={...nc[k],packPrice:v,provisional:c.provisional&&v===Number(c.packPrice)&&nc[k].packKg===Number(c.packKg)}}
  policy=engine.settings(next);cfg=nc;inventory=ni;save(STORE_CFG,cfg);save(STORE_INV,inventory);save(PRICE_KEY,policy);
 }
 function update(mode){try{saveInputs();if(mode){policy.mode=mode;save(PRICE_KEY,policy)}calculate();window.atSaveSmartQuote?.()}catch(err){valid=false;notify(err.message,true)}}
 b.querySelectorAll('[data-at-mode]').forEach(x=>x.onclick=()=>update(x.dataset.atMode));$('#atSave').onclick=()=>update();$('#atScale').onclick=()=>window.open('magazzino.html','_blank','noopener');
 b.oninput=()=>{valid=false;notify('Impostazioni modificate: salva e ricalcola prima di inviare.',true)};
}
function calculate(){try{const f=window.atQuickSelection?buildQuick():guided?buildGuided():(fixed()||buildDirect());const e=economics(f);current=f;applyProtected(f,e);render(f,e);const transportIssue=window.atTransportQuoteCheck?.(f.totalKg);if(transportIssue){notify(transportIssue,true);return false}notify(e.unknown?'Completa i costi di acquisto nel pannello e ricalcola.':f.noBudget?'Budget insufficiente in questa modalità: prova una modalità alternativa o aumenta il budget.':'Preventivo calcolato: '+modes[policy.mode]+'.',e.unknown||!!f.setupOnly);return valid}catch(err){invalidate();notify(err.message,true);return false}}
function guard(){if(!valid||!current){alert('Calcola un preventivo valido e salva eventuali modifiche prima di inviare.');return false}const transportIssue=window.atTransportQuoteCheck?.(current.totalKg);if(transportIssue){alert(transportIssue);return false}const coupon=sampleDiscount(current,economics(current));if(value('atSampleCoupon').trim()&&!coupon?.ok){alert(coupon?.reason||'Buono non valido.');return false}applyProtected(current,economics(current));if(current.needsReview&&!$('#atGuideReview')?.checked){alert('Verifica la composizione e conferma l’idoneità della miscela prima di inviare.');return false}if(economics(current).provisional&&!confirm('Sono presenti costi provvisori. Confermi di aver verificato disponibilità e prezzi?'))return false;return true}
window.atQuickBuildAvailable=true;window.atSmartCalculate=calculate;
window.atImportApplyProtected=()=>({ok:valid,total:valid?finalEconomics(current,economics(current)).protectedTotal:0});
window.atCommercialQuoteValid=()=>valid&&!window.atTransportQuoteCheck?.(current?.totalKg)&&(!value('atSampleCoupon').trim()||!!(current&&sampleDiscount(current,economics(current))?.ok))&&(!current?.needsReview||!!$('#atGuideReview')?.checked);
window.atCommercialQuoteContext=()=>current?{prodotto:current.mixName,guided:!!current.guided,animale:current.animal,capi:current.count||0,modalita:policy.mode,buono:sampleDiscount(current,economics(current))?.ok?value('atSampleCoupon').trim().toUpperCase():'',scontoBuono:sampleDiscount(current,economics(current))?.amount||0}:null;
function printQuote(e){e?.preventDefault();e?.stopImmediatePropagation();if(!guard())return;const f=current,en=finalEconomics(f,economics(f));const name=$('#name')?.value?.trim()||pick('Nome')||'—',phone=$('#phone')?.value?.trim()||pick('Telefono')||'—',address=$('#address')?.value?.trim()||pick('Comune/Indirizzo')||'—',rr=f.rows,goods=money(en.protectedGoods),transport=f?money(f.transport):($('#transportTotal')?.textContent||'—'),total=money(en.protectedTotal);const mixName=f?.mixName||$('#product')?.value||'Fornitura',qty=f?f.totalKg.toFixed(2).replace('.',',')+' kg':($('#suggestedKg')?.textContent||'—'),animal=f?.animal||pick('Animale'),goal=f?.goal||pick('Obiettivo');const w=window.open('','_blank');if(!w){alert('Consenti i popup per stampare.');return}const date=new Date().toLocaleDateString('it-IT');const compositionTable=`<table><thead><tr><th>Ingrediente</th><th>Quantità</th><th>Composizione</th></tr></thead><tbody>${rr.map(r=>`<tr><td>${esc(r.name)}</td><td>${Number(r.kg).toFixed(2).replace('.',',')} kg</td><td>${r.pct?esc(fmt(r.pct))+'%':'—'}</td></tr>`).join('')}</tbody></table>`;w.document.write(`<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Preventivo AgroTritura - ${esc(name)}</title><style>@page{size:A4;margin:14mm}*{box-sizing:border-box}body{font-family:Arial,Helvetica,sans-serif;color:#1d2a22;margin:0;background:#fff}.page{max-width:800px;margin:auto}.head{display:flex;justify-content:space-between;gap:20px;border-bottom:3px solid #173f2a;padding-bottom:16px;margin-bottom:20px}.brand h1{margin:0;color:#173f2a;font-size:28px}.brand p,.meta p{margin:4px 0;color:#66736b}.meta{text-align:right}.box{border:1px solid #dfe7e1;border-radius:12px;padding:14px;margin:0 0 16px}.box h2{font-size:16px;color:#173f2a;margin:0 0 10px}.grid{display:grid;grid-template-columns:1fr 1fr;gap:8px 18px}.label{color:#66736b;font-size:12px}.value{font-weight:700;margin-top:2px}table{width:100%;border-collapse:collapse;margin-top:8px}th,td{padding:10px 8px;border-bottom:1px solid #e3e9e4;text-align:left;font-size:13px}th{background:#f2f7f3;color:#173f2a}th:nth-child(n+2),td:nth-child(n+2){text-align:right}.totals{margin-left:auto;width:min(360px,100%);margin-top:18px}.row{display:flex;justify-content:space-between;padding:9px 0;border-bottom:1px solid #e5ebe6}.grand{font-size:20px;font-weight:900;color:#173f2a;border-top:2px solid #173f2a;border-bottom:0;margin-top:6px}.note{font-size:11px;color:#66736b;line-height:1.5;margin-top:24px}@media(max-width:600px){.head{display:block}.meta{text-align:left;margin-top:10px}.grid{grid-template-columns:1fr}}@media print{.page{max-width:none}}</style></head><body><main class="page"><header class="head"><div class="brand"><h1>AgroTritura</h1><p>Mangime fresco tritato su misura</p></div><div class="meta"><p><b>PREVENTIVO</b></p><p>Data: ${esc(date)}</p></div></header><section class="box"><h2>Cliente</h2><div class="grid"><div><div class="label">Nome</div><div class="value">${esc(name)}</div></div><div><div class="label">Telefono</div><div class="value">${esc(phone)}</div></div><div style="grid-column:1/-1"><div class="label">Comune / Indirizzo</div><div class="value">${esc(address)}</div></div></div></section><section class="box"><h2>Fornitura</h2><div class="grid"><div><div class="label">Mix / Prodotto</div><div class="value">${esc(mixName)}</div></div><div><div class="label">Quantità totale</div><div class="value">${esc(qty)}</div></div>${f.quick?`<div><div class="label">Modalità</div><div class="value">${esc(f.quickDelivery)}</div></div><div><div class="label">Granulometria</div><div class="value">${esc(f.grain||'Da concordare')}</div></div>`:''}${animal?`<div><div class="label">Animale</div><div class="value">${esc(animal)}</div></div>`:''}${f.guided?`<div><div class="label">Numero animali</div><div class="value">${esc(f.count)}</div></div>`:''}${goal?`<div><div class="label">Obiettivo</div><div class="value">${esc(goal)}</div></div>`:''}</div></section><section class="box"><h2>Composizione</h2>${compositionTable}</section><div class="totals"><div class="row"><span>Prezzo medio (prodotti)</span><b>${esc(unitPrice(en.protectedGoods,f.totalKg))}</b></div>${en.sampleCoupon?.ok?`<div class="row"><span>Prodotti prima del buono</span><b>${esc(money(en.protectedGoods+en.sampleCoupon.amount))}</b></div><div class="row"><span>Buono ${esc(en.sampleCoupon.code)}</span><b>−${esc(money(en.sampleCoupon.amount))}</b></div>`:''}<div class="row"><span>Prodotti e preparazione</span><b>${esc(goods)}</b></div><div class="row"><span>Trasporto</span><b>${esc(transport)}</b></div><div class="row grand"><span>TOTALE</span><span>${esc(total)}</span></div></div><p class="note">Preventivo indicativo AgroTritura. Disponibilità, conferma e modalità di pagamento da concordare prima della lavorazione.</p></main><script>window.onload=()=>setTimeout(()=>window.print(),250)<\/script></body></html>`);w.document.close()}

function switchGuide(on){
 guided=on;invalidate();
 $('#atGuidePanel').classList.toggle('hidden',!on);$('#atClassicImport').classList.toggle('hidden',on);$('#atQuoteGrid').classList.toggle('at-guided',on);
 for(const id of ['atProductField','atQuantityField'])$('#'+id).classList.toggle('hidden',on);
 $('#mixBox').classList.toggle('hidden',on||value('product')!=='Mix personalizzato'||$('#minKg').readOnly);
 for(const [id,active] of [['atGuideTab',on],['atManualTab',!on]]){const el=$('#'+id);el.classList.toggle('primary',active);el.classList.toggle('light',!active);el.setAttribute('aria-pressed',String(active))}
 $('#calculate').textContent=on?'Calcola dal budget':$('#minKg').readOnly?'Genera preventivo':'Calcola proposta';
 $('#budgetLabel').classList.remove('hidden');$('#budgetTypeLabel').classList.remove('hidden');
 syncGuide();
}
function syncGuide(){
 const pickup=guided&&value('atGuideDelivery')==='pickup';
 for(const id of ['atTransportField','atDeliveryCostField'])$('#'+id).classList.toggle('hidden',pickup);
 $('#atGuideReviewLabel').classList.toggle('hidden',value('atGuideChoice')!=='mix');
 $('#atGuideHint').textContent=value('atGuideAnimal').startsWith('other')?'Per questa specie verifica disponibilità ed etichetta. Usa il formulatore personalizzato e importa la composizione nel preventivo classico.':value('atGuideChoice')==='mix'?'La ricetta preimpostata è solo una base commerciale da verificare, non una razione completa certificata.':'Il sistema seleziona il mangime completo della fase indicata. Verifica etichetta e disponibilità.';
}
function bind(){
 $('#atGuideTab')?.addEventListener('click',()=>switchGuide(true));
 $('#atManualTab')?.addEventListener('click',()=>switchGuide(false));
 for(const id of ['atGuideAnimal','atGuideCount','atGuideChoice','atGuideDelivery'])$('#'+id)?.addEventListener('input',()=>{invalidate();$('#atGuideReview').checked=false;syncGuide()});
 $('#atGuideReview')?.addEventListener('change',()=>{if(window.atCommercialQuoteValid())window.atSaveSmartQuote?.()});

 for(const id of ['copy','wa'])$('#'+id)?.addEventListener('click',ev=>{if(!guard()){ev.preventDefault();ev.stopImmediatePropagation()}},true);
 $('#printPdf')?.addEventListener('click',printQuote,true);
 for(const id of ['msg','product','minKg','budget','budgetType','transport','atDeliveryCost','atSampleCoupon'])$('#'+id)?.addEventListener('input',invalidate);
 $('#mixRows')?.addEventListener('input',invalidate);
 $('#analyze')?.addEventListener('click',invalidate,true);
 $('#example')?.addEventListener('click',invalidate,true);
 for(const id of ['name','phone','address'])$('#'+id)?.addEventListener('input',()=>{if(valid&&current){applyProtected(current,economics(current));render(current,economics(current))}});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind);else bind();
})();

