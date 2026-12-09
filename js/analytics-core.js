(function(root){'use strict';
const sources=['google','facebook','instagram','tiktok','whatsapp','subito','organic','direct','other','unknown'],mediums=['cpc','paid_social','social','referral','organic','direct','other','unknown'],pages=['index.html','catalogo.html','mix.html','preventivo.html','servizi.html','campioni.html','lavorazioni.html','consigli.html','recensioni.html'];
const slug=s=>/^[a-z0-9][a-z0-9_-]{0,47}$/.test(String(s||''))?String(s):'';
const campaign=(source,medium,name)=>({source:sources.includes(source)?source:'unknown',medium:mediums.includes(medium)?medium:'unknown',campaign:slug(name)||'non_attribuita'});
function fromQuery(q){const a=new URLSearchParams(q);return a.has('utm_source')?campaign(a.get('utm_source'),a.get('utm_medium'),a.get('utm_campaign')):null}
function link(page,source,medium,name){if(!pages.includes(page)||!slug(name)||!sources.includes(source)||!mediums.includes(medium))throw Error('Pagina o campagna non valida.');return 'https://agrotritura.it/'+page+'?utm_source='+encodeURIComponent(source)+'&utm_medium='+encodeURIComponent(medium)+'&utm_campaign='+encodeURIComponent(name)}

const sourceNames={google:'Google',facebook:'Facebook',instagram:'Instagram',tiktok:'TikTok',whatsapp:'WhatsApp',subito:'Subito',organic:'Ricerca organica',direct:'Accesso diretto o non attribuito',other:'Altro sito',unknown:'Non identificata'};
function attributionLabel(raw){const a=campaign(raw?.source,raw?.medium,raw?.campaign),s=sourceNames[a.source];if(a.source==='direct')return s;if(a.medium==='cpc'||a.medium==='paid_social')return ['google','facebook','instagram','tiktok'].includes(a.source)?s+' Ads':s+' (pubblicità)';if(a.medium==='organic'&&a.source!=='organic')return s+' (ricerca organica)';if(a.medium==='social')return s+' (social)';if(a.medium==='referral')return s+' (collegamento esterno)';return s}
function attributionText(raw){if(!raw)return '';const a=campaign(raw.source,raw.medium,raw.campaign);return '\n\n📊 Provenienza: '+attributionLabel(a)+(a.campaign==='non_attribuita'?'':'\n- Campagna: '+a.campaign)}
// Remove only a generated footer at the end, not customer-entered fields.
function stripAttribution(message){return String(message??'').replace(/\n{1,2}📊 Provenienza: [^\r\n]+(?:\r?\n- Campagna: [a-z0-9][a-z0-9_-]{0,47})?\s*$/u,'').replace(/\n- Provenienza campagna: [a-z_]+ \/ [a-z_]+ \/ [a-z0-9_-]+\s*$/u,'')}
function appendAttribution(message,raw){return stripAttribution(message)+attributionText(raw)}

const round=n=>Math.round((n+1e-9)*100)/100;
function num(v,integer=false){if(v===''||v==null||!Number.isFinite(Number(v))||Number(v)<0||(integer&&!Number.isSafeInteger(Number(v))))throw Error('Valori numerici non validi.');return Number(v)}
function day(v){if(!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v)throw Error('Data non valida.');return v}
const metrics=['spend','clicks','sessions','wa','intent','leads','quote'];
function daily(r){return {...campaign(r.source,r.medium,r.campaign),date:day(r.date),...Object.fromEntries(metrics.map(k=>[k,k==='spend'?round(num(r[k])):num(r[k],true)]))}}
function order(r){const id=String(r.id||'').trim().toUpperCase();if(!/^[A-Z0-9_-]{3,80}$/.test(id))throw Error('Codice ordine non valido.');return {...campaign(r.source,r.medium,r.campaign),date:day(r.date),id,revenue:round(num(r.revenue)),cost:round(num(r.cost))}}
const key=r=>[r.date,r.source,r.medium,r.campaign].join('|');
function aggregate(ds,os){const t={spend:0,clicks:0,sessions:0,wa:0,intent:0,leads:0,quote:0,orders:0,revenue:0,cost:0};for(const r of ds)for(const k of metrics)t[k]+=r[k];for(const r of os){t.orders++;t.revenue+=r.revenue;t.cost+=r.cost}t.margin=round(t.revenue-t.cost);t.net=round(t.margin-t.spend);t.cpc=t.clicks?t.spend/t.clicks:null;t.cpl=t.leads?t.spend/t.leads:null;t.cpa=t.orders?t.spend/t.orders:null;t.roas=t.spend?t.revenue/t.spend:null;t.roi=t.spend?t.net/t.spend*100:null;return t}
function merge(raw){if(!raw||!Array.isArray(raw.daily)||!Array.isArray(raw.orders))throw Error('Backup non valido.');return{daily:[...new Map(raw.daily.map(x=>{const r=daily(x);return[key(r),r]})).values()],orders:[...new Map(raw.orders.map(x=>{const r=order(x);return[r.id,r]})).values()]}}
root.ATAnalyticsCore={sources,mediums,pages,slug,campaign,fromQuery,link,daily,order,key,aggregate,merge,attributionLabel,attributionText,stripAttribution,appendAttribution};
})(typeof window==='undefined'?globalThis:window);