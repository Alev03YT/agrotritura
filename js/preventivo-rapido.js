/* AgroTritura — interpretazione deterministica in locale. Il prezzo viene
   calcolato esclusivamente da Preventivi Smart / ATCommercialPricing. */
(function(root){
'use strict';
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/&/g,' e ').replace(/[^a-z0-9.,€%+\s-]/g,' ').replace(/\s+/g,' ').trim();
const dec=s=>Number(String(s).replace(',','.'));
const bound=(s,w)=>new RegExp('(?:^|[^a-z0-9])'+w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?:$|[^a-z0-9])','i').test(s);
const singles=['Mais','Orzo','Frumento','Grana verde','Mangime ovaiole completo','Fonte di calcio / grit'];
const clean=s=>String(s||'').replace(/[\r\n]+/g,' ').trim().slice(0,200);
const field=(s,l)=>((s.match(new RegExp('(?:^|\\n)\\s*(?:[-•]\\s*)?'+l+'\\s*:\\s*([^\\n]+)','i'))||[])[1]||'').trim();
function parse(raw,presets){
 const t=norm(raw),notes=[],numbers=[];
 let scan=t.replace(/(\d+)\s*sacch[io]\s*(?:da|di|x)\s*(\d+(?:[,.]\d+)?)\s*(?:kg|chili|chilogrammi)\b/g,(_,n,w)=>{numbers.push(+n*dec(w));return ' '});
 scan.replace(/(?:^|[^\d.,])(\d+(?:[,.]\d+)?)\s*(kg|chili|chilogrammi|quintal[ei]|q(?:\.li)?)(?![a-z])/g,(_,n,u)=>{numbers.push(dec(n)*(u.startsWith('q')?100:1));return _});
 if(/\b(?:un|uno)\s+quintale\b/.test(t))numbers.push(100);
 if(/\b(?:mezzo|meta)\s+quintale\b/.test(t))numbers.push(50);
 const unique=[...new Set(numbers)].filter(n=>Number.isFinite(n)&&n>0);
 const range=/\d+\s*(?:-|\/|a|o|fino a)\s*\d+(?:[,.]\d+)?\s*(?:kg|q\b|chili|quintal)/i.test(String(raw));
 const multiple=numbers.length>1||range;
 let quantity=unique.length===1&&!multiple?unique[0]:'';
 if(multiple)notes.push('Ho trovato più quantità o un intervallo: indica i kg di questo preventivo.');
 const budgetText=field(raw,'Budget(?: massimo)?')||((t.match(/(?:budget(?: massimo)?|posso spendere|vorrei spendere|spesa massima|massimo|a disposizione)\s*(?:di|e|:|circa)?\s*(\d+(?:[,.]\d+)?)\s*(?:€|euro)/)||[])[1]||'');
 const budget=dec((budgetText.match(/\d+(?:[,.]\d+)?/)||[])[0]||0)||'';
 const animal=/\b(?:gallin[ae]|ovaiole?|ovaiolo)\b/.test(t)?'Galline ovaiole':/\b(?:poll[io]|pulcin[io])\b/.test(t)?'Polli': '';
 let product='',suggested=false,ambiguous=false;
 const exact=presets.filter(p=>{
   const label=norm(p.name.replace(/^AgroTritura /i,'').split(' – ')[0]);
   if(['base','plus'].includes(p.id))return bound(t,'agrotritura '+label)||bound(t,'miscela '+label)||bound(t,'mix '+label)||bound(t,label+' agrotritura')||bound(t,'di '+label)||bound(t,'kg '+label)||bound(t,'chili '+label);
   if(['mais-orzo','grano-orzo','riso-mais','riso-grano'].includes(p.id))return bound(t,'agrotritura '+label)||bound(t,'mix '+label)||bound(t,'miscela '+label);
   return bound(t,label)||bound(t,p.id.replace(/-/g,' '));
 });
 if(exact.length===1)product='mix:'+exact[0].id;
 else if(exact.length>1){ambiguous=true;notes.push('Più miscele riconosciute: scegli quella da preventivare.')}
 else{
  const found=[];
  if(/\bmais\b/.test(t))found.push('Mais');
  if(/\borzo\b/.test(t))found.push('Orzo');
  if(/\b(?:frumento|grano)\b/.test(t))found.push('Frumento');
  if(/\b(?:grana verde|riso verde)\b/.test(t))found.push('Grana verde');
  if(/\b(?:grit|calcio)\b/.test(t))found.push('Fonte di calcio / grit');
  if(/\b(?:mangime|alimento)\s+(?:completo\s+)?(?:per\s+)?(?:ovaiole?|ovaiolo)\b/.test(t)||(/\b(?:mangime|alimento)\b/.test(t)&&/\bcompleto\b/.test(t)&&animal==='Galline ovaiole'))found.push('Mangime ovaiole completo');
  const mix=/\b(?:miscela|misto|mista|mix|granaglie|cereali misti)\b/.test(t);
  if(found.length===1&&!mix){product='single:'+found[0];if(found[0]==='Mangime ovaiole completo'&&!/\bcompleto\b/.test(t))suggested=true;}
  else if((mix||found.length>1)&&!(/\b(?:completo|completa)\b/.test(t)&&found.length<2)){
   const same=presets.filter(p=>p.ingredients.length===found.length&&p.ingredients.every(([n])=>found.includes(n)));
   if(same.length===1){product='mix:'+same[0].id;suggested=true}
   else if(animal==='Galline ovaiole'&&found.length===0){product='mix:classic';suggested=true}
   else if(found.length>0){ambiguous=true;notes.push('Composizione non univoca: scegli una ricetta oppure usa il preventivo Smart completo.')}
  }
 }
 if(/\b(?:senza|escludere|escluso|non voglio|non mettere|non mais|non orzo|no mais|no orzo|invece di)\b/.test(t)||/%/.test(t)){
   product='';ambiguous=true;notes.push('Sono presenti vincoli o percentuali personalizzate: verifica la ricetta prima di selezionarla.');
 }
 if(suggested)notes.push('Ricetta suggerita, non richiesta esplicitamente: confermala o cambiala.');
 if(!product&&!ambiguous)notes.push('Prodotto da confermare.');
 let delivery='pickup';
 const d=/\b(?:consegn[aeio]|domicilio|spedizion[ei]|portarl[oi]|portarmel[oi])\b/.test(t),r=/\b(?:ritir[oaie]|ritirare|passo io|vengo a prender)\b/.test(t);
 if(d&&r){delivery='';notes.push('Ritiro e consegna entrambi citati: scegli la modalità.')}
 else if(d)delivery='delivery';
 else if(!r)notes.push('Modalità non specificata: proposta con ritiro in sede. Cambiala se serve la consegna.');
 const address=field(raw,'Comune/Indirizzo')||field(raw,'Indirizzo')||field(raw,'Comune')||((raw.match(/(?:consegna(?:re)?|portare|domicilio)\s+(?:a|in)\s+([^\n,;?!]+?)(?=\s+(?:quanto|per|e vorrei|grazie|costa)\b|[\n,;?!]|$)/i)||[])[1]||'');
 const name=field(raw,'Nome(?: e cognome)?')||((raw.match(/\bmi chiamo\s+([A-Za-zÀ-ÿ]+(?:\s+[A-Za-zÀ-ÿ]+)?)/i)||[])[1]||'');
 const phone=field(raw,'(?:Telefono|WhatsApp|Cellulare)')||((raw.match(/(?:\+39\s*)?\b3\d{2}[ -]?\d{3}[ -]?\d{4}\b/)||[])[0]||'');
 const grain=/\b(?:gross[ao]|grossolan[ao])\b/.test(t)?'Grossa':(/\b(?:fin[eo]|farina)\b/.test(t)&&!/\bfine (?:settimana|mese|anno)\b/.test(t))?'Fine':/\bmedi[ao]\b/.test(t)?'Media':'';
 return {quantity,budget,product,suggested,ambiguous,multiple,animal,delivery,address:clean(address),name:clean(name),phone:clean(phone),grain,notes};
}
root.ATQuickParser={parse,singles};
if(typeof document==='undefined'||!new URLSearchParams(location.search).has('rapido'))return;
const $=id=>document.getElementById(id),engine=root.ATCommercialPricing;
if(!engine)return;
const el=(tag,attrs,children=[])=>{const n=document.createElement(tag);for(const [k,v] of Object.entries(attrs||{})){if(k==='text')n.textContent=v;else n.setAttribute(k,v)}n.append(...children);return n};
function init(){
 if(!root.atSmartCalculate||!root.atQuickBuildAvailable||!$('atQuoteGrid')){const note=document.createElement('p');note.textContent='Preventivo rapido non disponibile: aggiorna la pagina o apri Preventivi Smart.';document.querySelector('.head')?.append(note);return;}
 document.body.classList.add('at-quick-active');
 const head=document.querySelector('.head');head.querySelector('h1').textContent='Preventivo rapido';head.querySelector('p').textContent='Incolla la richiesta, conferma i dati, invia il preventivo protetto.';
 document.title='AgroTritura · Preventivo rapido';
 $('atManualTab').parentElement.hidden=true;
 const wrap=el('section',{class:'card at-q-card',id:'atQuickPanel'});
 wrap.innerHTML='<label for="quickRaw">Cosa chiede il cliente?</label><textarea id="quickRaw" rows="3" placeholder="Es. 100 kg di Classic, tritatura media, ritiro. Oppure: 75 kg di mangime misto per le galline a Novara."></textarea><div class="at-q-actions"><button type="button" class="btn primary" id="quickAnalyze">Analizza e prepara</button><button type="button" class="btn light" id="quickExample">Esempio</button><button type="button" class="btn light" id="quickReset">Nuovo</button></div><div id="quickNotice" role="status" class="at-q-notice" hidden></div><div class="at-q-fields"><label class="at-q-wide">Prodotto / ricetta<select id="quickProduct"><option value="">Scegli prodotto o miscela</option></select></label><label>Quantità kg<input type="number" id="quickKg" min="0.01" max="1000000" step="0.01" inputmode="decimal" placeholder="Es. 100"></label><label>Budget € (facoltativo)<input type="number" id="quickBudget" min="0" step="0.01" inputmode="decimal" placeholder="Es. 80"></label><label>Granulometria<select id="quickGrain"><option value="">Da concordare</option><option>Grossa</option><option>Media</option><option>Fine</option></select></label><label>Modalità<select id="quickDelivery"><option value="">Da confermare</option><option value="pickup">Ritiro a Gattico-Veruno</option><option value="delivery">Consegna</option></select></label><label id="quickAddressLabel" class="at-q-wide" hidden>Comune / indirizzo<input id="quickAddress" autocomplete="off" placeholder="Es. Novara"></label></div><p id="quickMixHint" class="at-q-hint" hidden></p><details class="at-q-details"><summary>Dati cliente facoltativi</summary><div class="at-q-fields"><label>Nome<input id="quickName" autocomplete="off"></label><label>Telefono WhatsApp<input id="quickPhone" type="tel" autocomplete="off"></label></div></details><div id="quickTransport" hidden><div class="at-q-fields" id="quickTransportFields"></div><p class="at-q-hint">Consegna: inserisci tariffa cliente e costo effettivo già verificati, oppure usa il calcolatore.</p></div><button type="button" id="quickGenerate" class="btn primary at-q-generate">Calcola preventivo protetto</button><a class="at-q-link" href="preventivi-smart.html">Richiesta complessa? Apri Preventivi Smart</a>';
 $('atQuoteGrid').before(wrap);
 const opts=$('quickProduct');
 for(const [name,items] of [['Prodotti singoli',singles.map(n=>['single:'+n,n])],['Miscele AgroTritura',engine.mixPresets.map(p=>['mix:'+p.id,p.name])]]){
   const grp=el('optgroup',{label:name});for(const [v,t] of items)grp.append(el('option',{value:v,text:t}));opts.append(grp)
 }
 for(const id of ['atTransportField','atDeliveryCostField'])$('quickTransportFields').append($(id));
 $('quickTransport').append($('atTransportMount'));
 wrap.append($('ok'),$('error'));
 const preview=el('section',{class:'at-q-preview',id:'quickPreview',hidden:''});
 preview.append(el('label',{for:'quickReply',text:'Messaggio pronto per il cliente'}),el('textarea',{id:'quickReply',readonly:'',rows:'7'}));
 const result=$('result'),resultCard=result.closest('.card'),actions=$('calculate').parentElement;
 resultCard.classList.add('at-q-result-card');result.after(actions);actions.after(preview);
 const printButton=$('printPdf');
 printButton.classList.replace('light','primary');printButton.style.flex='1 1 100%';actions.prepend(printButton);
 $('calculate').hidden=true;
 // Mantiene gli stessi controlli di invio, PDF e storico di Preventivi Smart.
 const updatePreview=()=>{
   const valid=!!root.atCommercialQuoteValid?.()&&!result.classList.contains('hidden')&&$('error').classList.contains('hidden');
   preview.hidden=!valid;actions.hidden=!valid;
   $('quickReply').value=valid?$('copy').dataset.text||'':'';
 };
 new MutationObserver(updatePreview).observe(result,{attributes:true,childList:true,subtree:true,characterData:true});
 new MutationObserver(updatePreview).observe($('copy'),{attributes:true,attributeFilter:['data-text']});
 new MutationObserver(updatePreview).observe($('error'),{attributes:true,childList:true,subtree:true});
 let parsed={};let selection=null,ready=false;
 const set=(id,v)=>{const a=$(id);if(!a)return;const next=String(v??'');if(a.value!==next){a.value=next;a.dispatchEvent(new Event('input',{bubbles:true}))}};
 const alertText=(t,error=false)=>{const a=$(error?'error':'ok'),b=$(error?'ok':'error');a.textContent=t;a.classList.remove('hidden');b.classList.add('hidden')};
 const updateHint=()=>{const p=engine.presetFor(opts.value.replace('mix:',''));const h=$('quickMixHint');h.hidden=!opts.value.startsWith('mix:')||!p;h.textContent=p?'Composizione: '+p.ingredients.map(([n,v])=>n+' '+v+'%').join(' · ')+'. Miscela complementare, non una razione completa verificata.':''};
 const showDelivery=()=>{const is=$('quickDelivery').value==='delivery';$('quickTransport').hidden=!is;$('quickAddressLabel').hidden=!is;if(!is){set('transport','');set('atDeliveryCost','')}};
 function invalidate(){
  selection=null;ready=false;
  $('msg').value='';$('msg').dispatchEvent(new Event('input',{bubbles:true}));
  updatePreview();
 }
 function syncFields(){
  set('name',$('quickName').value);set('phone',$('quickPhone').value);set('address',$('quickDelivery').value==='delivery'?$('quickAddress').value:'');set('minKg',$('quickKg').value);set('budget',$('quickBudget').value);
  set('budgetType','totale');
 }
 function analyze(){
  invalidate();parsed=parse($('quickRaw').value,engine.mixPresets);
  $('quickProduct').value=parsed.product;$('quickKg').value=parsed.quantity;$('quickBudget').value=parsed.budget;$('quickName').value=parsed.name;$('quickPhone').value=parsed.phone;$('quickAddress').value=parsed.address;$('quickDelivery').value=parsed.delivery;$('quickGrain').value=parsed.grain;
  set('transport','');set('atDeliveryCost','');showDelivery();syncFields();updateHint();
  const n=$('quickNotice');n.hidden=!parsed.notes.length;n.textContent=parsed.notes.join(' ');
  if(parsed.product&&parsed.quantity&&!parsed.suggested&&!parsed.ambiguous&&!parsed.multiple&&parsed.delivery==='pickup')generate();
  else if(parsed.product&&parsed.budget&&!parsed.suggested&&!parsed.ambiguous&&!parsed.multiple&&parsed.delivery==='pickup')generate();
  else alertText('Controlla i dati riconosciuti e premi Calcola preventivo protetto.');
 }
 function generate(){
  if(!opts.value){alertText('Scegli il prodotto o la miscela.',true);return}
  const q=$('quickKg').value,b=$('quickBudget').value,delivery=$('quickDelivery').value;
  if((q&&(!Number.isFinite(+q)||+q<=0||+q>1000000||Math.abs(+q*100-Math.round(+q*100))>1e-6))||(b&&(!Number.isFinite(+b)||+b<=0))||(!q&&!b)){alertText('Inserisci kg positivi (massimo 1.000.000, due decimali) oppure un budget.',true);return}
  if(!delivery){alertText('Seleziona ritiro o consegna.',true);return}
  if(delivery==='delivery'&&(!$('quickAddress').value.trim()||$('transport').value.trim()===''||$('atDeliveryCost').value.trim()==='')){alertText('Per la consegna servono destinazione, tariffa e costo effettivo verificato.',true);return}
  if(delivery==='pickup'){set('transport','0');set('atDeliveryCost','0')}
  syncFields();
  const p=opts.value.startsWith('mix:')?engine.presetFor(opts.value.slice(4)):null;
  const name=p?p.name:opts.value.slice(7);
  const ingredients=p?p.ingredients.map(([name,pct])=>({name,pct})):[{name,pct:100}];
  selection={mixName:name,ingredients,animal:parsed.animal||'',quick:true,complementary:!!p,delivery:delivery==='pickup'?'Ritiro a Gattico-Veruno':'Consegna a '+clean($('quickAddress').value),grain:$('quickGrain').value};
  // Solo dati confermati; il testo originale è conservato separatamente nella richiesta.
  $('msg').value=['Preventivo rapido AgroTritura','- Modalità: '+(delivery==='pickup'?'Ritiro':'Consegna'),'- Granulometria: '+(selection.grain||'Da concordare'),'- Nome mix: '+selection.mixName,'- Richiesta originale: '+clean($('quickRaw').value)].join('\n');
  ready=true;
  const ok=root.atSmartCalculate();updatePreview();
  if(ok&&root.atCommercialQuoteValid?.()){try{root.atSaveSmartQuote?.()}catch(e){alertText('Preventivo calcolato. Storico non disponibile: copia il messaggio.')}resultCard.scrollIntoView({block:'start',behavior:'smooth'})}
 }
 root.atQuickSelection=()=>ready&&selection?selection:null;
 $('quickAnalyze').onclick=analyze;$('quickGenerate').onclick=generate;
 $('quickExample').onclick=()=>{$('quickRaw').value='Buongiorno, vorrei 100 kg di Classic, granulometria media, ritiro.';analyze()};
 $('quickReset').onclick=()=>location.reload();
 $('quickRaw').addEventListener('input',()=>{invalidate();$('quickNotice').hidden=true;for(const id of ['quickKg','quickBudget','quickProduct','quickAddress','quickName','quickPhone','quickGrain','quickDelivery'])$(id).value='';parsed={};showDelivery();updateHint()});
 for(const id of ['quickProduct','quickKg','quickBudget','quickDelivery','quickAddress','quickGrain','quickName','quickPhone'])$(id).addEventListener('change',()=>{invalidate();showDelivery();syncFields();updateHint()});
 // Evita la condivisione di una cifra precedente durante la modifica dei campi.
 for(const id of ['quickKg','quickBudget','quickAddress','quickName','quickPhone'])$(id).addEventListener('input',()=>{invalidate();syncFields()});
 updatePreview();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})(typeof window==='undefined'?globalThis:window);
