// Cole aqui a URL do App da Web gerada no Google Apps Script:
const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbw5w6jA-hTgCxJl6FwS952Pgp6A-cUL41gLldLWdTL2VYqMCzTKT2uxjkgNLpx1pOYBgA/exec';

const selectEl = document.getElementById('person-select');
const statusEl = document.getElementById('status-message');
const resultsSection = document.getElementById('results-section');
const selectedNameEl = document.getElementById('selected-person-name');
const itemsCountEl = document.getElementById('items-count');
const giftListEl = document.getElementById('gift-list');

const formEl = document.getElementById('gift-form');
const formStatusEl = document.getElementById('form-status');
const submitBtn = document.getElementById('f-enviar');
const formPessoaEl = document.getElementById('f-pessoa');

let allItems = [];

async function init() {
  if (!APPS_SCRIPT_URL) {
    selectEl.innerHTML = '<option value="">Configure a URL do Apps Script</option>';
    setStatus('Cole a URL do App da Web do Apps Script em app.js para carregar os dados.', true);
    return;
  }

  try {
    setStatus('Buscando sugestões na planilha...');
    const response = await fetch(APPS_SCRIPT_URL, { cache: 'no-store' });
    if (!response.ok) {
      throw new Error(`Erro HTTP ${response.status}`);
    }

    const data = await response.json();
    if (data.error) {
      throw new Error(data.error);
    }

    allItems = Array.isArray(data.items) ? data.items : [];
    const people = Array.isArray(data.people) ? data.people : [];

    populateSelect(people);
    fillFormPeople(people);
    setStatus(`${people.length} participantes carregados.`);
  } catch (err) {
    console.error(err);
    selectEl.innerHTML = '<option value="">Erro ao carregar</option>';
    setStatus('Não foi possível carregar as sugestões. Tente recarregar a página.', true);
  }
}

function fillFormPeople(people) {
  const current = formPessoaEl.value;
  formPessoaEl.innerHTML = '<option value="">-- Escolha o seu nome --</option>';
  people.forEach((person) => {
    const option = document.createElement('option');
    option.value = person;
    option.textContent = person;
    formPessoaEl.appendChild(option);
  });
  formPessoaEl.disabled = false;
  if (people.includes(current)) formPessoaEl.value = current;
}

function populateSelect(people) {
  const current = selectEl.value;
  selectEl.innerHTML = '<option value="">-- Selecione uma pessoa --</option>';

  people.forEach((person) => {
    const option = document.createElement('option');
    option.value = person;
    option.textContent = person;
    selectEl.appendChild(option);
  });

  selectEl.disabled = false;
  if (current && people.includes(current)) {
    selectEl.value = current;
    renderPersonGifts(current);
  }
}

selectEl.addEventListener('change', (event) => {
  const person = event.target.value;
  if (!person) {
    resultsSection.hidden = true;
    return;
  }
  renderPersonGifts(person);
});

function renderPersonGifts(person) {
  const personItems = allItems.filter((item) => item.pessoa === person);

  selectedNameEl.textContent = `Sugestões de ${person}`;
  itemsCountEl.textContent =
    personItems.length === 1 ? '1 sugestão' : `${personItems.length} sugestões`;

  giftListEl.innerHTML = '';

  if (personItems.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.textContent = 'Nenhuma sugestão cadastrada ainda para esta pessoa.';
    giftListEl.appendChild(empty);
    resultsSection.hidden = false;
    return;
  }

  personItems.forEach((item, index) => {
    const card = document.createElement('article');
    card.className = 'gift-card';

    const top = document.createElement('div');
    top.className = 'gift-top';

    const title = document.createElement('h3');
    title.className = 'gift-title';
    title.textContent = item.presente || 'Sugestão de presente';

    const num = document.createElement('span');
    num.className = 'gift-number';
    num.textContent = `#${index + 1}`;

    top.appendChild(title);
    top.appendChild(num);
    card.appendChild(top);

    if (item.tamanho || item.cor) {
      const badges = document.createElement('div');
      badges.className = 'badges';

      if (item.tamanho) {
        badges.appendChild(createBadge(`📏 Tam: ${item.tamanho}`));
      }
      if (item.cor) {
        badges.appendChild(createBadge(`🎨 Cor: ${item.cor}`));
      }

      card.appendChild(badges);
    }

    if (item.descricao) {
      const desc = document.createElement('p');
      desc.className = 'gift-desc';
      desc.textContent = item.descricao;
      card.appendChild(desc);
    }

    // Só http(s): um link "javascript:" vindo do formulário público rodaria código no clique.
    if (/^https?:\/\//i.test(item.link || '')) {
      const actions = document.createElement('div');
      actions.className = 'gift-actions';

      const linkBtn = document.createElement('a');
      linkBtn.className = 'btn-link';
      linkBtn.href = item.link;
      linkBtn.target = '_blank';
      linkBtn.rel = 'noopener noreferrer';
      linkBtn.textContent = 'Abrir link do presente ↗';

      actions.appendChild(linkBtn);
      card.appendChild(actions);
    }

    giftListEl.appendChild(card);
  });

  resultsSection.hidden = false;
}

function createBadge(text) {
  const span = document.createElement('span');
  span.className = 'badge';
  span.textContent = text;
  return span;
}

function setStatus(message, isError = false) {
  statusEl.textContent = message;
  statusEl.classList.toggle('error', isError);
}

formEl.addEventListener('submit', async (event) => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(formEl));
  Object.keys(data).forEach((k) => (data[k] = String(data[k]).trim()));

  if (!data.pessoa) return setFormStatus('Escolha o seu nome na lista.', true);
  if (!data.presente && !data.link) return setFormStatus('Escreva o presente ou cole um link.', true);
  if (data.link && !/^https?:\/\//i.test(data.link)) {
    return setFormStatus('O link precisa começar com http:// ou https://.', true);
  }
  if (!APPS_SCRIPT_URL) return setFormStatus('O site ainda não está ligado à planilha.', true);

  submitBtn.disabled = true;
  setFormStatus('Salvando...');
  try {
    // Corpo em texto puro: o Apps Script não responde ao "preflight" de CORS que um JSON exigiria.
    const response = await fetch(APPS_SCRIPT_URL, { method: 'POST', body: JSON.stringify(data) });
    const result = await response.json();
    if (result.error) throw new Error(result.error);

    ['presente', 'tamanho', 'cor', 'link', 'descricao'].forEach((k) => (formEl.elements[k].value = ''));
    setFormStatus(`Presente salvo para ${data.pessoa}! Pode cadastrar outro.`, false, true);
    await init();
  } catch (err) {
    console.error(err);
    setFormStatus(err.message || 'Não foi possível salvar. Tente de novo.', true);
  } finally {
    submitBtn.disabled = false;
  }
});

function setFormStatus(message, isError = false, isOk = false) {
  formStatusEl.textContent = message;
  formStatusEl.classList.toggle('error', isError);
  formStatusEl.classList.toggle('ok', isOk);
}

init();

// Abas: o endereço com #refeicoes abre direto na aba de refeições.
const tabs = document.querySelectorAll('[role="tab"]');
function showTab(id) {
  tabs.forEach((tab) => {
    const active = tab.id === id;
    tab.setAttribute('aria-selected', String(active));
    document.getElementById(tab.getAttribute('aria-controls')).hidden = !active;
  });
}
tabs.forEach((tab) =>
  tab.addEventListener('click', () => {
    showTab(tab.id);
    history.replaceState(null, '', tab.id === 'tab-refeicoes' ? '#refeicoes' : '#');
  })
);
if (location.hash === '#refeicoes') showTab('tab-refeicoes');
