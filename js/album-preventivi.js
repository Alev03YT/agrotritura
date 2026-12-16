/* AgroTritura — album condivisibili. Solo dati commerciali, senza dati cliente. */
(function(root){
'use strict';
const MAX=30,ING=['Mais','Frumento','Orzo','Grana verde','Mangime ovaiole completo','Fonte di calcio / grit'];
const clean=(v,n=140)=>String(v??'').replace(/[\x00-\x1f\x7f]/g,' ').replace(/\s+/g,' ').trim().slice(0,n);
const num=v=>typeof v==='number'?v:Number(String(v??'').trim().replace(/\s|€/g,'').replace(/\.(?=\d{3}(?:[.,]|$))/g,'').replace(',','.'));
const finite=(v,min,max)=>Number.isFinite(v)&&v>=min&&v<=max;
const cents=v=>Math.round(num(v)*100);
const qty=v=>Math.round(num(v)*100)/100;
const euro=v=>new Intl.NumberFormat('it-IT',{style:'currency',currency:'EUR'}).format(v/100);
const kg=v=>new Intl.NumberFormat('it-IT',{maximumFractionDigits:2}).format(v)+' kg';
const pct=v=>new Intl.NumberFormat('it-IT',{maximumFractionDigits:2}).format(v)+'%';
const date=v=>{if(!v)return '';const s=String(v).slice(0,10);return /^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))?s:''};
function ingredient(n){const k=clean(n,70).replace(/ tritat[oa]$/i,'').replace(/^Grana verde di riso$/i,'Grana verde');return ING.find(i=>i.toLowerCase()===k.toLowerCase())||k}
function grain(x){const s=clean(x,40).toLowerCase();return /^(fine|media|grossa)$/.test(s)?s[0].toUpperCase()+s.slice(1):'Da concordare'}
function validate(q){
 if(!q||!clean(q.name)||!finite(q.kg,.01,1000000)||!Number.isInteger(q.total)||!finite(q.total,1,1000000000))throw Error('Preventivo privo di nome, quantità o totale valido.');
 let rows=(q.rows||[]).map(r=>({name:ingredient(r.name),kg:qty(r.kg),pct:r.pct==null?null:qty(r.pct)}));
 if(rows.length>16||rows.some(r=>!r.name||!finite(r.kg,.01,1000000)||r.pct!=null&&!finite(r.pct,0,100)))throw Error('Composizione non valida.');
 // Il peso della ricetta resta quello riportato sul preventivo; non è ricalcolata.
 if(rows.length&&Math.abs(rows.reduce((s,r)=>s+r.kg,0)-q.kg)>.11)throw Error('Il peso degli ingredienti non corrisponde al totale.');
 let goods=q.goods==null?null:q.goods,transport=q.transport==null?null:q.transport;
 if(goods!=null&&(!Number.isInteger(goods)||!finite(goods,0,1000000000)))throw Error('Importo prodotti non valido.');
 if(transport!=null&&(!Number.isInteger(transport)||!finite(transport,0,1000000000)))throw Error('Trasporto non valido.');
 if(goods!=null&&transport!=null&&Math.abs(goods+transport-q.total)>1){goods=null;transport=null}
 return {name:clean(q.name),kg:qty(q.kg),total:q.total,goods,transport,grain:grain(q.grain),delivery:['Ritiro','Consegna'].includes(q.delivery)?q.delivery:'Da concordare',date:date(q.date),rows};
}
function fromHistory(raw,source){
 const msg=String(raw.testo||raw.message||''),comp=String(raw.composizione||'');
 let rows=[];const add=(name,weight,p)=>{const n=ingredient(name),k=qty(weight);if(n&&finite(k,.01,1000000)&&!rows.some(r=>r.name===n))rows.push({name:n,kg:k,pct:p==null?null:qty(p)})};
 // textContent of the Smart result joins sibling divs; the reply has reliable newline-separated weights.
 for(const line of msg.split(/\r?\n/)){const m=line.match(/^\s*[•-]\s*(.+?):\s*(\d+(?:[.,]\d+)?)\s*kg(?:\s*\((\d+(?:[.,]\d+)?)%\))?/i);if(m)add(m[1],m[2],m[3])}
 if(!rows.length&&comp){const re=/(Mais(?: tritato)?|Frumento(?: tritato)?|Orzo(?: tritato)?|Grana verde(?: di riso)?(?: tritata)?|Mangime ovaiole completo|Fonte di calcio \/ grit):\s*(\d+(?:[.,]\d+)?)\s*kg\s*\((\d+(?:[.,]\d+)?)%\)/gi;for(const m of comp.matchAll(re))add(m[1],m[2],m[3])}
 const weight=qty(raw.kg),total=cents(raw.tot??raw.totale),goods=raw.merce==null?null:cents(raw.merce),transport=raw.trasporto==null?null:cents(raw.trasporto);
 for(const r of rows){if(r.pct==null&&weight>0)r.pct=qty(r.kg/weight*100)}
 const deliveryLine=String(raw.consegna||msg.match(/(?:^|\n)Modalità:\s*([^\n]+)/i)?.[1]||'');
 const delivery=/ritiro/i.test(deliveryLine)?'Ritiro':/consegna/i.test(deliveryLine)?'Consegna':transport>0?'Consegna':'Da concordare';
 const g=raw.gran||msg.match(/(?:^|\n)Granulometria:\s*([^\n]+)/i)?.[1];
 // Omit unsupported/non-composition lines rather than inventing recipe percentages.
 if(rows.length&&Math.abs(rows.reduce((s,r)=>s+r.kg,0)-weight)>.11)rows=[];
 return validate({name:raw.prodotto,kg:weight,total,goods,transport,grain:g,delivery,date:raw.date,rows});
}
function pack(quotes){if(!Array.isArray(quotes)||!quotes.length||quotes.length>MAX)throw Error('Seleziona da 1 a '+MAX+' preventivi.');return [1,quotes.map(q=>{q=validate(q);return [q.name,Math.round(q.kg*100),q.total,q.goods,q.transport,['Da concordare','Fine','Media','Grossa'].indexOf(q.grain),['Da concordare','Ritiro','Consegna'].indexOf(q.delivery),q.date,q.rows.map(r=>[ING.includes(r.name)?ING.indexOf(r.name):r.name,Math.round(r.kg*100),r.pct==null?null:Math.round(r.pct*100)])]})]}
function unpack(p){if(!Array.isArray(p)||p[0]!==1||!Array.isArray(p[1])||!p[1].length||p[1].length>MAX)throw Error('Album non riconosciuto.');return p[1].map(a=>{if(!Array.isArray(a)||a.length!==9||!Array.isArray(a[8]))throw Error('Dati incompleti.');return validate({name:a[0],kg:a[1]/100,total:a[2],goods:a[3],transport:a[4],grain:['Da concordare','Fine','Media','Grossa'][a[5]],delivery:['Da concordare','Ritiro','Consegna'][a[6]],date:a[7],rows:a[8].map(r=>({name:typeof r[0]==='number'?ING[r[0]]:r[0],kg:r[1]/100,pct:r[2]==null?null:r[2]/100}))})})}
const b64=bytes=>{let s='';for(let i=0;i<bytes.length;i+=4096)s+=String.fromCharCode(...bytes.slice(i,i+4096));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/g,'')};
const unb64=s=>{if(!/^[A-Za-z0-9_-]+$/.test(s)||s.length>45000)throw Error('Link non valido.');return Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))};
async function encode(q){const bytes=new TextEncoder().encode(JSON.stringify(pack(q)));if(typeof CompressionStream!=='undefined'){try{const blob=new Blob([bytes]);const data=new Uint8Array(await new Response(blob.stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());return 'z'+b64(data)}catch{}}return 'j'+b64(bytes)}
async function decode(hash){const s=String(hash).replace(/^#/,'');if(!s)throw Error('Apri il link completo ricevuto da AgroTritura.');let data=unb64(s.slice(1));if(s[0]==='z'){
 if(typeof DecompressionStream==='undefined')throw Error('Il browser non supporta questo album. Aprilo con Chrome aggiornato.');
 const reader=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();let chunks=[],size=0;for(;;){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>120000){await reader.cancel();throw Error('Album troppo grande.')}chunks.push(value)}data=new Uint8Array(size);let pos=0;for(const c of chunks){data.set(c,pos);pos+=c.length}
 } else if(s[0]!=='j')throw Error('Versione del link non riconosciuta.');
 if(data.length>120000)throw Error('Album troppo grande.');return unpack(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data)))}
root.ATAlbum={MAX,validate,fromHistory,pack,unpack,encode,decode,kg,pct,euro,ingredient};
})(typeof window==='undefined'?globalThis:window);
