/**
 * Google Apps Script — API JSON para o Amigo Secreto da Família
 *
 * Como publicar:
 * 1. Na planilha, vá em Extensões > Apps Script.
 * 2. Cole este código no arquivo Code.gs e salve.
 * 3. Clique em "Implantar" > "Nova implantação".
 * 4. Tipo: "App da Web".
 * 5. Executar como: "Eu" (seu e-mail).
 * 6. Quem pode acessar: "Qualquer pessoa".
 * 7. Copie a URL do App da Web gerada e cole no arquivo app.js.
 */

const SHEET_NAME = 'Sugestoes';

// Limite de caracteres por campo, para o formulário público não encher a planilha de lixo.
const MAX = { pessoa: 60, presente: 120, tamanho: 30, cor: 40, link: 500, descricao: 500 };

function getSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  // Planilha criada por importação vem com outro nome de aba; cai na primeira.
  return ss.getSheetByName(SHEET_NAME) || ss.getSheets()[0];
}

function doPost(e) {
  let data;
  try {
    data = JSON.parse(e.postData.contents);
  } catch (err) {
    return jsonResponse({ error: 'Dados inválidos.' });
  }

  const row = {};
  for (const campo of Object.keys(MAX)) {
    const valor = String((data && data[campo]) ?? '').trim();
    if (valor.length > MAX[campo]) {
      return jsonResponse({ error: `O campo "${campo}" passou de ${MAX[campo]} caracteres.` });
    }
    row[campo] = valor;
  }

  if (!row.pessoa) return jsonResponse({ error: 'Diga para quem é a sugestão.' });
  if (!row.presente && !row.link) return jsonResponse({ error: 'Escreva o presente ou cole um link.' });
  if (row.link && !/^https?:\/\//i.test(row.link)) {
    return jsonResponse({ error: 'O link precisa começar com http:// ou https://.' });
  }

  const sheet = getSheet();
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0]
    .map((h) => String(h).trim().toLowerCase());
  sheet.appendRow(headers.map((h) => semFormula(row[h] ?? '')));

  return jsonResponse({ ok: true });
}

// Texto que começa com = + - @ viraria fórmula na planilha; o apóstrofo força texto.
function semFormula(valor) {
  return /^[=+\-@]/.test(valor) ? "'" + valor : valor;
}

function doGet() {
  const sheet = getSheet();

  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) {
    return jsonResponse({ people: [], items: [] });
  }

  const headers = values[0].map((h) => String(h).trim().toLowerCase());
  const idx = {
    pessoa: headers.indexOf('pessoa'),
    presente: headers.indexOf('presente'),
    tamanho: headers.indexOf('tamanho'),
    cor: headers.indexOf('cor'),
    link: headers.indexOf('link'),
    descricao: headers.indexOf('descricao'),
  };

  const items = [];
  const peopleSet = new Set();

  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    const pessoa = getCell(row, idx.pessoa);
    const presente = getCell(row, idx.presente);
    const link = getCell(row, idx.link);

    if (!pessoa) continue;
    // Participante sem presente ainda aparece na lista, com o aviso de "nenhuma sugestão".
    peopleSet.add(pessoa);
    if (!presente && !link) continue;

    items.push({
      pessoa,
      presente: presente || 'Sugestão de presente',
      tamanho: getCell(row, idx.tamanho),
      cor: getCell(row, idx.cor),
      link,
      descricao: getCell(row, idx.descricao),
    });
  }

  const people = Array.from(peopleSet).sort((a, b) =>
    a.localeCompare(b, 'pt-BR', { sensitivity: 'base' })
  );

  return jsonResponse({
    updatedAt: new Date().toISOString(),
    people,
    items,
  });
}

function getCell(row, index) {
  if (index < 0 || index >= row.length) return '';
  return String(row[index] ?? '').trim();
}

function jsonResponse(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON
  );
}
