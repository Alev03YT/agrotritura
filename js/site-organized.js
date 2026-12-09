(()=>{'use strict';
const legacy={servizi:'servizi.html#servizi',prodotti:'catalogo.html#prodotti',configuratore:'mix.html#configuratore',prezzi:'catalogo.html#prezzi',consegna:'servizi.html#consegna',preventivo:'preventivo.html#preventivo'};
function redirect(){if((location.pathname==='/'||location.pathname.endsWith('/index.html'))&&legacy[location.hash.slice(1)])location.replace(legacy[location.hash.slice(1)])}
redirect();window.addEventListener('hashchange',redirect);
document.addEventListener('DOMContentLoaded',()=>{
 const $=id=>document.getElementById(id);
 const tier=$('atPriceTier'),table=document.querySelector('#prezzi table');if(tier&&table){const sync=()=>table.dataset.tier=tier.value;tier.addEventListener('change',sync);sync()}
 const select=$('cereale'),requested=new URLSearchParams(location.search).get('prodotto');if(select&&requested&&[...select.options].some(o=>o.value===requested)){select.value=requested;select.dispatchEvent(new Event('change',{bubbles:true}))}
 const qty=$('quickMixKg'),rows=$('quickMixRecipe'),link=$('quickMixWhatsapp');if(qty&&rows&&link){
 const recipe=[['Mais',32],['Frumento',23],['Orzo',20],['Mangime Ovaiolo',22],['Grana Verde',3]];
 const fmt=n=>n.toLocaleString('it-IT',{maximumFractionDigits:3});
 const update=()=>{const q=Number(qty.value);if(!Number.isFinite(q)||q<=0){rows.textContent='Inserisci una quantità positiva.';link.removeAttribute('href');return}rows.innerHTML=recipe.map(([name,pct])=>'<div><small>'+name+' · '+pct+'%</small><strong>'+fmt(q*pct/100)+' kg</strong></div>').join('');link.href='https://wa.me/393341067510?text='+encodeURIComponent(['🌾 AGROTRITURA — RICHIESTA MISCELA','','📦 Miscela ovaiole indicativa','Prodotto: Mix personalizzato','Quantità totale: '+String(q).replace('.',',')+' kg','','Composizione richiesta:',...recipe.map(([name,pct])=>'- '+name+': '+String(Math.round(q*pct/100*1000)/1000).replace('.',',')+' kg ('+pct+'%)'),'','Vorrei confermare disponibilità, composizione e prezzo e concordare ritiro o consegna.','','🔁 Fonte: https://agrotritura.it/'].join('\n'))};qty.addEventListener('input',update);update()}
 const choices=[...document.querySelectorAll('#agAnimalChoices .ag-choice')];if(choices.length){const config=document.querySelector('.ag-config');const button=document.createElement('button');button.type='button';button.className='btn btn-outline';button.textContent='Ricomincia / cambia animale';button.style.marginTop='16px';button.onclick=()=>{choices.forEach(b=>b.classList.remove('active'));const goal=$('agGoal');goal.innerHTML='<option value="">Prima scegli l’animale</option>';goal.disabled=true;$('agAnimals').value='20';$('agEmpty').hidden=false;$('agResult').hidden=true};config.append(button)}
});
})();