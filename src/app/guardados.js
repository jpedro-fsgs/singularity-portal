// Tudo o que o site guarda no navegador de quem visita, na ordem em que a página /privacidade mostra. Guardar algo novo pede
// uma linha aqui e um texto em i18n.js: server/testes/privacidade.test.js compara esta lista com o código.
// `prazo`: quanto dura, em [quantos, unidade]. Sem ele, fica até a pessoa apagar. `texto`: a chave em privacidade.navegador.itens.
export const GUARDADOS = [
  { nome: 'sp_visita', onde: 'cookie', prazo: [1, 'year'], texto: 'visita' },  // server/visitantes.js
  { nome: 'sp_objeto', onde: 'cookie', prazo: [7, 'day'], texto: 'objeto' },   // sessao.js
  { nome: 'sp:tema', onde: 'localStorage', texto: 'tema' },                    // tema.js
  { nome: 'sp:movimento', onde: 'localStorage', texto: 'movimento' },          // src/main.js
  { nome: 'sp:capacidade', onde: 'localStorage', texto: 'capacidade' },        // capacidade.js
];
