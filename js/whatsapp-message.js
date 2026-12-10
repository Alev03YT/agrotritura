// AgroTritura — messaggio WhatsApp e miglioramenti homepage
(() => {
  'use strict';

  const $ = selector => document.querySelector(selector);
  const valueOf = selector => $(selector)?.value?.trim() || '';
  const numberOf = selector => Number.parseFloat(valueOf(selector).replace(',', '.')) || 0;
  const formatMoney = value => new Intl.NumberFormat('it-IT', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(Number(value) || 0) + ' €';

  window.testoPreventivo = function (dati) {
    const nome = valueOf('#nome') || 'Non indicato';
    const telefono = valueOf('#telefono') || 'Non indicato';
    const indirizzo = valueOf('#comune') || 'Non indicato';
    const note = valueOf('#note') || 'Nessuna';
    const quantita = valueOf('#quantita');
    const budget = valueOf('#budget');
    const budgetTipo = valueOf('#budgetTipo');
    const priorita = valueOf('#prioritaBudget');
    const intento = valueOf('#quantitaIntento');
    const kmMode = $('#distanza')?.dataset.autoCalculated === 'true' ? 'automatico' : 'manuale';

    const consegna = dati.modalita === 'ritiro'
      ? 'Ritiro presso AgroTritura'
      : dati.modalita === 'sul-posto'
        ? 'Tritatura presso l’azienda del cliente'
        : 'A domicilio';

    let quantitaTesto = 'Da calcolare in base al budget';
    let verifica = 'Proposta da definire in base a budget, distanza e priorità';

    if (quantita && !budget) {
      quantitaTesto = `${quantita} kg`;
      verifica = 'Quantità richiesta dal cliente';
    } else if (quantita && budget && intento === 'minima') {
      quantitaTesto = `${quantita} kg minimi desiderati`;
      verifica = `Verificare se almeno ${quantita} kg rientrano nel budget`;
    } else if (quantita && budget && intento === 'indicativa') {
      quantitaTesto = `${quantita} kg indicativi`;
      verifica = 'La quantità può essere modificata per rispettare il budget';
    } else if (budget && intento === 'calcola') {
      verifica = 'Calcolare la quantità migliore senza superare il budget';
    }

    const prodotto = dati.prodotto || 'Da definire';
    if (prodotto === 'Altro / da definire' && budget) {
      verifica += '; prodotto o mix da definire prima del calcolo finale';
    }

    const righe = [
      '🌾 AGROTRITURA — RICHIESTA PREVENTIVO', '',
      '👤 Cliente',
      `- Nome: ${nome}`,
      `- Telefono: ${telefono}`,
      `- Comune/Indirizzo: ${indirizzo}`, '',
      '📦 Richiesta',
      `- Prodotto: ${prodotto}`,
      `- Quantità: ${quantitaTesto}`,
      `- Modalità: ${consegna}`,
      `- Verifica richiesta: ${verifica}`,...(valueOf('#atAnimal')?['','Allevamento',`- Animale: ${valueOf('#atAnimal')}`,`- Numero animali: ${valueOf('#atAnimalCount')||'Non indicato'}`,`- Età / fase: ${valueOf('#atAnimalPhase')||'Non indicata'}`,`- Tipo di fornitura: ${valueOf('#atSupply')||'Da concordare'}`]:[])
    ];

    if (budget) {
      righe.push('', '💶 Budget disponibile',
        `- Budget massimo: ${budget.replace('.', ',')} €`,
        `- Il budget comprende: ${budgetTipo === 'prodotti' ? 'solo i prodotti, trasporto escluso' : 'prodotti e consegna'}`,
        `- Priorità: ${priorita || 'Non indicata'}`
      );
    }

    const trasporto = dati.trasporto?.costo;
    righe.push('', '🚚 Trasporto / Distanza',
      `- KM sola andata (${kmMode}): ${dati.km ? String(dati.km).replace('.', ',') : 'Non indicati'}`,
      `- Trasporto stimato A/R: ${trasporto == null ? 'Da definire' : formatMoney(trasporto)}`,...(dati.modalita==='consegna'&&dati.km<=15&&dati.merce>100?['- Eventuale gratuità entro 15 km soggetta a conferma']:[]),
      '', '📝 Note', note, '', '🔁 Fonte: https://agrotritura.it/'
    );

    return righe.join('\n');
  };

  function showFormError(message) {
    const box = $('#atFormError');
    if (!box) return;
    box.textContent = message;
    box.hidden = false;
    box.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => { box.hidden = true; }, 4500);
  }

  function validateQuote() {
    const required = [
      ['#nome', 'Inserisci il nome.'],
      ['#telefono', 'Inserisci il numero di telefono.'],
      ['#cereale', 'Seleziona il prodotto o il mix.'],
      ['#modalita', 'Seleziona la modalità.'],
      ['#comune', 'Inserisci l’indirizzo oppure usa la posizione attuale.']
    ];
    for (const [selector, message] of required) {
      if (!valueOf(selector)) return message;
    }
    const quantity = numberOf('#quantita');
    const budget = numberOf('#budget');
    if (!quantity && !budget) return 'Inserisci almeno la quantità desiderata oppure il budget massimo.';
    if (budget && !valueOf('#budgetTipo')) return 'Indica se il budget comprende anche la consegna.';
    if (budget && !valueOf('#prioritaBudget')) return 'Seleziona la priorità della proposta.';
    if (budget && !valueOf('#quantitaIntento')) return 'Indica come considerare la quantità rispetto al budget.';
    return '';
  }

  function setupQuoteFlow() {
    const form = $('#preventivoForm');
    const quantity = $('#quantita');
    const budget = $('#budget');
    const budgetType = $('#budgetTipo');
    const priority = $('#prioritaBudget');
    if (!form || !quantity || !budget || !budgetType || !priority) return;

    quantity.required = false;
    quantity.placeholder = 'Es. 100 oppure indica il budget sotto';
    ['#nome', '#telefono', '#cereale', '#modalita', '#comune'].forEach(selector => {
      const field = $(selector);
      if (field) field.required = true;
    });

    const box = $('.at-budget-box');
    const typeLabel = budgetType.closest('label');
    const priorityLabel = priority.closest('label');
    let intent = $('#quantitaIntento');
    let intentLabel = intent?.closest('label');

    if (!intent && box) {
      intentLabel = document.createElement('label');
      intentLabel.hidden = true;
      intentLabel.innerHTML = `Come considerare la quantità?
        <select id="quantitaIntento" name="quantitaIntento">
          <option value="">Seleziona</option>
          <option value="calcola">Calcolate voi la quantità migliore</option>
          <option value="minima">Voglio almeno la quantità indicata</option>
          <option value="indicativa">La quantità indicata è solo orientativa</option>
        </select>`;
      box.querySelector('.at-budget-grid')?.appendChild(intentLabel);
      intent = $('#quantitaIntento');
    }

    const copy = box?.querySelector('.at-budget-copy');
    if (copy) copy.textContent = 'Compila la quantità desiderata oppure il budget. Se li inserisci entrambi, indica come considerare la quantità.';

    if (!$('#atFormError')) {
      const error = document.createElement('p');
      error.id = 'atFormError';
      error.className = 'at-form-error';
      error.hidden = true;
      box?.appendChild(error);
    }

    budgetType.innerHTML = '<option value="">Seleziona</option><option value="totale">Prodotti e consegna</option><option value="prodotti">Solo prodotti, trasporto escluso</option>';
    priority.innerHTML = '<option value="">Seleziona</option><option>Più kg possibile</option><option>Il mix migliore</option><option>Scorta per circa un mese</option><option>Decidilo tu</option>';

    function sync() {
      const active = numberOf('#budget') > 0;
      const hasQuantity = numberOf('#quantita') > 0;
      if (typeLabel) typeLabel.hidden = !active;
      if (priorityLabel) priorityLabel.hidden = !active;
      if (intentLabel) intentLabel.hidden = !active;
      budgetType.required = active;
      priority.required = active;
      if (intent) intent.required = active;
      if (!active) {
        budgetType.value = '';
        priority.value = '';
        if (intent) intent.value = '';
      } else if (!hasQuantity && intent && !intent.value) {
        intent.value = 'calcola';
      } else if (hasQuantity && intent?.value === 'calcola') {
        intent.value = '';
      }
    }

    budget.addEventListener('input', sync);
    quantity.addEventListener('input', sync);
    sync();

    form.addEventListener('submit', event => {
      const error = validateQuote();
      if (!error) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      showFormError(error);
    }, true);

    $('#btnCopiaPreventivo')?.addEventListener('click', event => {
      const error = validateQuote();
      if (!error) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      showFormError(error);
    }, true);
  }

  document.addEventListener('DOMContentLoaded', setupQuoteFlow);
})();