/* AgroTritura — preventivo da budget, selezione prudente della fornitura. */
(function(root){
'use strict';
const catalog={
 layers:{animal:'Galline ovaiole adulte',complete:'Mangime ovaiole completo',price:.89,mix:'Mix Ovaiole Quotidiano',recipe:[['Mais',32],['Frumento',20],['Orzo',20],['Grana verde',3],['Mangime ovaiole completo',22],['Fonte di calcio / grit',3]]},
 broilerGrowth:{animal:'Polli da carne – crescita',complete:'Mangime completo crescita',price:.95,mix:'Mix Polli Crescita',recipe:[['Mais',38],['Frumento',20],['Orzo',12],['Mangime completo crescita',30]]},
 broilerFinish:{animal:'Polli da carne – finissaggio',complete:'Mangime completo finissaggio',price:.95,mix:'Mix Polli Finissaggio',recipe:[['Mais',45],['Frumento',22],['Orzo',13],['Mangime completo finissaggio',20]]}
};
function select(animal,choice,count,budget){
 const c=catalog[animal];if(!c)throw Error('Seleziona specie e fase di allevamento. Per altre specie usa il preventivo manuale con il prodotto adatto.');
 if(!Number.isSafeInteger(count)||count<=0)throw Error('Inserisci il numero di animali (intero positivo).');
 if(!Number.isFinite(budget)||budget<=0)throw Error('Inserisci un budget positivo.');
 if(!['complete','mix'].includes(choice))throw Error('Seleziona il tipo di fornitura.');
 const mix=choice==='mix';
 return {animal:c.animal,count,mixName:mix?c.mix:c.complete,goal:mix?'Miscela personalizzata – idoneità da verificare':'Fornitura di mangime completo secondo etichetta',needsReview:mix,ingredients:(mix?c.recipe:[[c.complete,100]]).map(([name,pct])=>({name,pct})),prices:{[c.complete]:c.price}};
}
function compare(build,evaluate,budget,engine){
 const offers={};for(const mode of ['standard','competitive','minimum']){
  const q=engine.affordable(build,f=>evaluate(f,mode),budget);
  if(q>0){const f=build(q),e=evaluate(f,mode);if(e.unknown||e.protectedTotal>budget+1e-8)throw Error('Proposta oltre budget o costi non verificati.');offers[mode]={f,e}}
  else offers[mode]=null;
 }return offers;
}
root.ATBudgetGuide={select,compare};
})(typeof window==='undefined'?globalThis:window);
