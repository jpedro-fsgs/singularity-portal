// Monta elementos sem HTML solto: el('a', { class: 'x', href: '/', text: 'início' }, ...filhos).
// Atributo null ou false não entra, true entra vazio, e uma função vira ouvinte (onclick, oninput…).
function preencher(e, attrs, filhos) {
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'text') e.textContent = v;
    else if (typeof v === 'function') e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...filhos.filter((f) => f != null && f !== false));
  return e;
}
export const el = (tag, attrs = {}, ...filhos) => preencher(document.createElement(tag), attrs, filhos);
export const svg = (tag, attrs = {}, ...filhos) => preencher(document.createElementNS('http://www.w3.org/2000/svg', tag), attrs, filhos);
