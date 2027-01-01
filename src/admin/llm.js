// LLM: o serviço, a chave e o modelo que desenham os objetos. O site só troca depois de o modelo escolhido desenhar um.
// A chave digitada aqui fica no servidor. Para cá só volta o fim dela, para o dono reconhecer qual é.
import { el } from '../app/dom.js';
import { pedir } from './api.js';
import { desenhar } from './desenho.js';
import { criarIaDoPainel } from './ia.js';
import { anunciar, cabecalho, campoDeEscolha, campoDeTexto, carregando, custo, decimal, discreto, dolares, naoCarregou, ocupar, principal, quando, secundario, subtitulo } from './pecas.js';

const OUTRO = { id: 'outro', nome: 'Outro serviço', enderecos: {}, sugestao: null }; // o mesmo id de server/painel/llm.js
const ESFORCOS = [['none', 'nenhum'], ['low', 'pouco'], ['medium', 'médio'], ['high', 'muito'], ['', 'o padrão do modelo']];
const PRAZO_DO_TESTE = 150_000; // o servidor espera até dois minutos por um modelo lento

// o motivo que vem do servidor, e o que fazer
const PORQUES = {
  chave: 'O serviço recusou a chave. Confira se ela é dele e se ainda vale.',
  saldo: 'Falta saldo na conta do serviço.',
  nao_existe: 'O serviço não achou o que foi pedido. Confira o nome do modelo e o endereço.',
  limite: 'O serviço pediu para esperar: foram muitos pedidos, ou a cota acabou.',
  servico: 'O serviço está com defeito. Tente de novo em alguns minutos.',
  recusou: 'O serviço recusou o pedido.',
  redireciona: 'Este endereço leva a outro. Escreva o endereço final.',
  nao_e_llm: 'O endereço responde, mas não como um LLM. Confira o formato e o fim do endereço, que costuma ser /v1.',
  demorou: 'O LLM demorou demais. Tente de novo ou escolha um modelo mais rápido.',
  sem_resposta: 'Ninguém respondeu neste endereço. Confira se o LLM está no ar.',
  nao_entendeu: 'O modelo respondeu, mas não entendeu “uma melancia”. Escolha um maior.',
  nao_desenhou: 'O modelo entendeu o pedido, mas não conseguiu desenhar. Escolha um maior ou aumente o raciocínio.',
};
const NO_DOCKER = 'Com o site no Docker, “localhost” é o próprio contêiner: troque por “host.docker.internal”.';

const simples = (t) => t.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
const origemDe = (endereco) => (URL.canParse(endereco) ? new URL(endereco).origin : '');
const verPreco = (p) => (p ? `US$ ${decimal(p.entrada)} / ${decimal(p.saida)}` : 'preço não informado');
const lerPreco = (texto) => (/^\d+([.,]\d+)?$/.test(texto.trim()) ? Number(texto.trim().replace(',', '.')) : NaN);
const contar = (n, um, varios) => (n === 1 ? `1 ${um}` : `${n} ${varios}`);
const usa = ({ origem, conexao }) => (conexao ? `O site usa ${conexao.modelo}.` : origem === 'simulado' ? 'O site está no modo simulado.' : 'O site está sem LLM.');

/** Ao lado de um botão, no que deu o clique. */
function criarRecado() {
  const elemento = el('div', { class: 'recado recado--longo', hidden: true });
  return {
    elemento,
    dizer(texto, { erro = false, tambem = [] } = {}) {
      elemento.classList.toggle('recado--erro', erro);
      elemento.replaceChildren(el('p', { text: texto }), ...tambem.filter(Boolean));
      elemento.hidden = false;
      elemento.scrollIntoView({ block: 'nearest' }); // embaixo do botão, pode ter nascido fora da tela
      anunciar(texto);
    },
    calar() { elemento.hidden = true; },
  };
}

export function telaLlm() {
  const corpo = el('div', { class: 'tela-corpo' }, carregando()), iaDoPainel = criarIaDoPainel({ criarRecado, porques: PORQUES });
  let estado = null;  // o que está em uso e o que dá para escolher
  let modelos = [];   // a lista que o serviço mandou
  let precoDe = '';   // o modelo de quem é o preço que a tela pôs nos campos: trocado o modelo, ele não vale mais

  const servicoDe = (id) => estado.servicos.find((s) => s.id === id) ?? OUTRO;
  const formatoDe = (id) => estado.protocolos.find((p) => p.id === id);
  const chaveDe = (endereco) => estado.chaves.find((c) => c.de === origemDe(endereco));

  // ── em uso ──
  const cartoes = el('dl', { class: 'numeros' }), recadoDoUso = criarRecado(), efeito = el('span', { class: 'alv-ui-body-s', id: 'efeito-voltar' });
  const voltar = secundario('Voltar ao .env', { 'aria-describedby': 'efeito-voltar', onclick: () => trocar(voltar, () => pedir('DELETE', '/llm'), 'Pronto.') });
  const volta = el('div', { class: 'com-efeito' }, voltar, efeito);
  const cartao = (nome, valor, detalhe) => el('div', { class: 'numero alv-borda' }, el('dt', { class: 'alv-ui-label', text: nome }), el('dd', { class: 'alv-title', text: valor }), el('dd', { class: 'alv-ui-body-s', text: detalhe }));

  function verUso() {
    const { origem, conexao: c, reserva } = estado, chave = c && chaveDe(c.endereco);
    if (c) {
      cartoes.replaceChildren(
        cartao('Em uso', c.modelo, `${servicoDe(c.servico).nome}. ${origem === 'env' ? 'Vem do .env do servidor.' : `Escolhido aqui, ${quando(c.desde)}.`}`),
        cartao('Chave', chave ? `…${chave.fim}` : 'nenhuma', !chave ? 'Este LLM não pede uma.' : chave.doEnv ? 'Vem do .env do servidor.' : 'Guardada no servidor, fora das cópias do banco.'),
        cartao('Preço', verPreco(c.precos), 'Por milhão de tokens, de entrada e de saída.'));
    } else if (origem === 'simulado') cartoes.replaceChildren(cartao('Em uso', 'modo simulado', 'Sem LLM: os desenhos são inventados, de graça. Serve para desenvolver.'));
    else cartoes.replaceChildren(cartao('Em uso', 'nenhum', 'Ninguém consegue criar nada novo no site até você escolher um.'));
    volta.hidden = origem !== 'painel';
    efeito.textContent = [chave && !chave.doEnv && 'A chave sai do servidor.', { simulado: 'Volta o modo simulado.', nenhum: 'Lá não há LLM: ninguém consegue criar nada novo.' }[reserva] ?? `Volta a valer ${reserva}.`].filter(Boolean).join(' ');
  }

  /** Chegou do servidor o que passou a valer. */
  function valer(novo, opcoes) { estado = novo; verUso(); preencher(opcoes); }
  const desfazer = (id) => discreto('Desfazer', { onclick: (ev) => trocar(ev.currentTarget, () => pedir('POST', '/llm/desfazer', { id }), 'Desfeito.') });
  async function trocar(botao, tarefa, feito) {
    try {
      const novo = await ocupar(botao, tarefa);
      if (!novo) return;
      valer(novo);
      recadoDoTeste.calar();
      recadoDoUso.dizer(`${feito} ${usa(novo)}`, { tambem: [desfazer(novo.desfazer)] });
      scrollTo(0, 0); // o "Desfazer" do teste fica lá embaixo, e o que mudou aparece aqui em cima
      recadoDoUso.elemento.querySelector('button').focus();
    } catch (e) { recadoDoUso.dizer(e.message, { erro: true }); }
  }

  // ── a conexão ──
  const semCorretor = { spellcheck: 'false', autocapitalize: 'none' };
  const servico = campoDeEscolha({ id: 'servico', rotulo: 'Serviço', onchange: () => trocarServico() });
  const protocolo = campoDeEscolha({ id: 'protocolo', rotulo: 'Formato da API', onchange() { esquecerLista(); atualizarConexao(); } });
  const endereco = campoDeTexto({ id: 'endereco', rotulo: 'Endereço', inputmode: 'url', maxlength: '300', ...semCorretor, oninput() { endereco.errar(''); esquecerLista(); atualizarConexao(); } });
  const chave = campoDeTexto({ id: 'chave', rotulo: 'Chave de API', type: 'password', maxlength: '4000', ...semCorretor, 'data-1p-ignore': true, 'data-bwignore': true, 'data-lpignore': 'true', // não é uma senha, e os gerenciadores não têm o que preencher
    oninput() { chave.errar(''); } });
  const buscar = secundario('Buscar modelos', { type: 'submit' }), recadoDaLista = criarRecado();

  const escolhido = () => servicoDe(servico.entrada.value);
  const doDono = () => escolhido() === OUTRO || escolhido().local; // o endereço é ele quem dá
  const enderecoAtual = () => (doDono() ? endereco.entrada.value.trim() : escolhido().enderecos[protocolo.entrada.value]);
  const conexao = () => ({ servico: servico.entrada.value, protocolo: protocolo.entrada.value, chave: chave.entrada.value, ...(doDono() && { endereco: enderecoAtual() }) });

  /** O que cada serviço pede. */
  function atualizarConexao() {
    const s = escolhido(), guardada = chaveDe(enderecoAtual());
    protocolo.elemento.hidden = s !== OUTRO && Object.keys(s.enderecos).length === 1;
    protocolo.ajudar(s === OUTRO ? 'Quase todo serviço compatível fala o primeiro.' : '');
    endereco.elemento.hidden = !doDono();
    endereco.ajudar(s.local ? NO_DOCKER : 'O que a documentação do serviço chama de “base URL”. Costuma terminar em /v1.');
    chave.ajudar(guardada ? `Deixe vazio para usar a que já está ${guardada.doEnv ? 'no .env' : 'guardada'} (…\u2060${guardada.fim}).` : doDono() ? 'Só se o serviço pedir uma.' : 'Crie uma no site do serviço e cole aqui.');
    sinonimos.hidden = !formatoDe(protocolo.entrada.value).vetores;
  }
  function trocarServico({ sugerir = true } = {}) {
    const s = escolhido(), formatos = s === OUTRO ? estado.protocolos.map((p) => p.id) : Object.keys(s.enderecos);
    protocolo.oferecer(formatos.map((id) => [id, formatoDe(id).nome]), formatos[0]);
    endereco.escrever(s.local ? s.enderecos.chat : ''); endereco.errar('');
    chave.escrever(''); chave.errar(''); // a de um serviço não pode ir para outro
    esquecerLista();
    if (sugerir) {
      recadoDoTeste.calar();
      escreverModelo(s.sugestao ?? { modelo: '', vetorModelo: '', precos: s.local ? { entrada: 0, saida: 0, vetor: 0 } : null });
    }
    atualizarConexao();
  }

  const daConexao = el('form', { class: 'llm__parte', novalidate: true, async onsubmit(ev) {
    ev.preventDefault();
    recadoDaLista.calar();
    try {
      const r = await ocupar(buscar, () => pedir('POST', '/llm/modelos', conexao()), 'Buscando…');
      if (!r) return;
      if (doDono()) endereco.escrever(r.endereco); // com o "/v1" que faltava
      modelos = r.modelos.toSorted((a, b) => a.id.localeCompare(b.id, 'pt-BR', { numeric: true }));
      listar();
      if (!opcoes.childElementCount) { recadoDaLista.dizer('O serviço respondeu, mas sem nenhum modelo que escreva. Se você sabe o nome de um, escreva à mão.', { erro: true }); return; }
      recadoDaLista.dizer(`${contar(opcoes.childElementCount, 'modelo', 'modelos')} para escolher.`);
      if (!modelo.entrada.value) modelo.entrada.focus();
    } catch (e) { falhar(e, recadoDaLista); }
  } }, el('h3', { class: 'alv-title', text: 'Conexão' }), servico.elemento, protocolo.elemento, endereco.elemento, chave.elemento, buscar, recadoDaLista.elemento);

  // ── o modelo ──
  const modelo = campoDeTexto({ id: 'modelo', rotulo: 'Modelo', maxlength: '200', ...semCorretor, oninput() { digitando = true; modelo.errar(''); filtrar(); acertarPreco(); },
    onkeydown(ev) { // com a lista na tela, Enter completa com o primeiro que sobrou
      const primeiro = opcoes.querySelector('li:not([hidden]) input');
      if (ev.key !== 'Enter' || !primeiro || modelos.some((m) => m.id === modelo.entrada.value.trim())) return;
      ev.preventDefault();
      escolher(primeiro.value);
      anunciar(`Escolhido: ${primeiro.value}.`);
    } });
  const opcoes = el('ul', { class: 'modelos__lista' }), nenhuma = el('p', { class: 'modelos__nenhum alv-ui-body-s', text: 'Nenhum da lista tem este nome. Se ele existe, pode testar assim mesmo.' });
  const lista = el('fieldset', { hidden: true }, el('legend', { class: 'alv-ui-label', text: 'Lista do serviço, com o preço de entrada e de saída' }), el('div', { class: 'modelos alv-borda' }, opcoes, nenhuma));
  const paraVetores = el('datalist', { id: 'modelos-de-embeddings' });
  let digitando = false; // o que está no campo é um pedaço de nome, que filtra a lista, ou um modelo já escolhido?

  function listar() {
    const daVez = Object.groupBy(modelos, (m) => m.tipo);
    opcoes.replaceChildren(...(daVez.texto ?? []).map((m) => el('li', { 'data-busca': simples(`${m.id} ${m.nome}`) }, el('label', { class: 'modelo' },
      el('input', { type: 'radio', name: 'modelo-do-servico', value: m.id, onchange: () => escolher(m.id) }),
      el('span', { class: 'modelo__nome' }, m.nome, m.nome !== m.id && el('span', { class: 'alv-meta', text: m.id })),
      el('span', { class: 'alv-meta', text: verPreco(m.precos) })))));
    paraVetores.replaceChildren(...(daVez.vetor ?? []).map((m) => el('option', { value: m.id })));
    lista.hidden = !opcoes.childElementCount; nenhuma.hidden = true;
    if (digitando) filtrar(); else marcar(); // a lista pode chegar depois que o dono começou a escrever
    const li = opcoes.querySelector(':checked')?.closest('li');
    if (li) opcoes.scrollTop = li.offsetTop - opcoes.clientHeight / 2;
  }
  function esquecerLista() { modelos = []; listar(); recadoDaLista.calar(); }
  function filtrar() {
    const termo = simples(modelo.entrada.value.trim());
    for (const li of opcoes.children) li.hidden = !li.dataset.busca.includes(termo);
    nenhuma.hidden = !!opcoes.querySelector('li:not([hidden])');
    marcar();
  }
  /** Na lista fica marcado o que está escrito no campo. */
  function marcar() { for (const r of opcoes.querySelectorAll('input')) r.checked = r.value === modelo.entrada.value.trim(); }
  function escolher(id) { digitando = false; modelo.escrever(id); modelo.errar(''); marcar(); acertarPreco(); }

  const esforco = campoDeEscolha({ id: 'esforco', rotulo: 'Raciocínio', ajuda: 'Quanto ele pensa antes de desenhar. Mais raciocínio demora e custa mais.', opcoes: ESFORCOS });
  const campoDePreco = (id, rotulo) => { const c = campoDeTexto({ id, rotulo, inputmode: 'decimal', maxlength: '12', oninput() { c.errar(''); precoDe = ''; } }); return c; };
  const entrada = campoDePreco('preco-entrada', 'Entrada'), saida = campoDePreco('preco-saida', 'Saída');
  const precos = el('fieldset', { class: 'campo' }, el('legend', { class: 'alv-ui-label', text: 'Preço por milhão de tokens, em US$' }),
    el('div', { class: 'lado-a-lado' }, entrada.elemento, saida.elemento), el('p', { class: 'alv-campo__ajuda', text: 'É com ele que o site soma o gasto e respeita o teto do dia. Confira no site do serviço.' }));
  function escreverPreco(p, id = '') {
    entrada.escrever(p ? decimal(p.entrada) : ''); saida.escrever(p ? decimal(p.saida) : '');
    entrada.errar(''); saida.errar('');
    precoDe = p ? id : '';
  }
  /** O preço acompanha o modelo. O que o dono digitou só sai se a lista trouxer o certo. */
  function acertarPreco() {
    const id = modelo.entrada.value.trim(), daLista = modelos.find((m) => m.id === id)?.precos;
    if (daLista) escreverPreco(daLista, id); else if (precoDe && precoDe !== id) escreverPreco(null);
  }

  const vetor = campoDeTexto({ id: 'vetor', rotulo: 'Modelo de embeddings', ajuda: 'Vazio, o site não usa.', list: paraVetores.id, maxlength: '200', ...semCorretor, oninput() {
    vetor.errar('');
    const daLista = modelos.find((m) => m.id === vetor.entrada.value.trim())?.precos;
    if (daLista) { precoDoVetor.escrever(decimal(daLista.entrada)); precoDoVetor.errar(''); }
  } });
  const precoDoVetor = campoDePreco('preco-vetor', 'Preço dele, por milhão');
  const sinonimos = el('details', {}, el('summary', { text: 'Reconhecer sinônimos (opcional)' }), el('div', { class: 'llm__sinonimos' },
    el('p', { class: 'alv-ui-body-s', text: 'Com um modelo de embeddings, “bicicleta” e “bike” viram o mesmo objeto, e o site não paga por outro desenho.' }),
    el('div', { class: 'idiomas idiomas--longos' }, vetor.elemento, precoDoVetor.elemento), paraVetores));

  function escreverModelo({ modelo: id, vetorModelo, precos: p, esforco: quanto = 'none' }) {
    digitando = false; modelo.escrever(id); modelo.errar('');
    escreverPreco(p, id);
    vetor.escrever(vetorModelo ?? ''); vetor.errar('');
    precoDoVetor.escrever(vetorModelo ? decimal(p.vetor) : ''); precoDoVetor.errar('');
    sinonimos.open = !!vetorModelo;
    esforco.entrada.value = quanto;
  }

  // ── testar e usar ──
  const testar = principal('Testar e usar', { type: 'submit', 'aria-describedby': 'efeito-testar' }), recadoDoTeste = criarRecado();
  const botaoDoTeste = testar.querySelector('button');

  /** O que falta preencher: [campo, o que dizer]. */
  function faltas({ modelo: id, vetorModelo, precos: p }) {
    const serve = (n) => n >= 0 && n <= 1000, soNumero = 'Escreva só o número, como 0,25. Se for de graça, 0.';
    return [
      !id && [modelo, modelos.length ? 'Escolha um da lista ou escreva o nome.' : 'Busque os modelos do serviço ou escreva o nome.'],
      !serve(p.entrada) && [entrada, soNumero], !serve(p.saida) && [saida, soNumero], !serve(p.vetor) && vetorModelo && [precoDoVetor, soNumero],
    ].filter(Boolean);
  }
  const doModelo = el('form', { class: 'llm__parte', novalidate: true, async onsubmit(ev) {
    ev.preventDefault();
    if (botaoDoTeste.getAttribute('aria-busy') === 'true') return;
    const vetorModelo = sinonimos.hidden ? '' : vetor.entrada.value.trim(), ler = (c) => lerPreco(c.entrada.value);
    const pedido = { ...conexao(), modelo: modelo.entrada.value.trim(), vetorModelo, esforco: esforco.entrada.value, precos: { entrada: ler(entrada), saida: ler(saida), vetor: vetorModelo ? ler(precoDoVetor) : 0 } };
    const falta = faltas(pedido);
    falta.forEach(([campo, texto]) => campo.errar(texto));
    if (falta.length) { apontar(falta[0][0]); return; }
    recadoDoUso.calar();
    recadoDoTeste.dizer('O LLM está desenhando uma melancia. Um modelo lento pode levar mais de um minuto.');
    try {
      const r = await ocupar(botaoDoTeste, () => pedir('POST', '/llm/testar', pedido, PRAZO_DO_TESTE), 'Testando…');
      valer(r, { manterLista: true });
      mostrarProva(r, pedido);
    } catch (e) { falhar(e, recadoDoTeste); }
  } }, el('h3', { class: 'alv-title', text: 'Modelo' }), modelo.elemento, lista, esforco.elemento, precos, sinonimos,
  el('div', { class: 'com-efeito' }, testar, el('span', { class: 'alv-ui-body-s', id: 'efeito-testar', text: 'O teste desenha um objeto de verdade e conta no gasto do dia. Se der certo, o site troca de LLM na hora.' })), recadoDoTeste.elemento);

  /** O que saiu do teste: o desenho, quanto demorou, quanto custou e o que mudou no site. */
  function mostrarProva({ prova, falsos, desfazer: id, conexao: c, teto }, pedido) {
    const segundos = ((prova.ms.normalizar + prova.ms.gerar) / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
    const detalhe = (texto) => el('p', { class: 'alv-ui-body-s', text: texto });
    recadoDoTeste.dizer(`Deu certo: “${prova.rotulos.pt}” em ${segundos} s, ${prova.custo ? `por ${custo(prova.custo)}` : 'de graça'}. O site já usa ${c.modelo}.`, { tambem: [
      el('div', { class: 'llm__desenho alv-pontilhado' }, desenhar(prova.geometria).elemento),
      prova.custo > 0 && teto > 0 && detalhe(`Neste preço, o teto de ${dolares(teto)} por dia dá para uns ${Math.floor(teto / prova.custo).toLocaleString('pt-BR', { maximumSignificantDigits: 2 })} objetos.`),
      c.esforco !== pedido.esforco && detalhe(`O modelo não aceita o raciocínio que você pediu: ficou “${ESFORCOS.find(([e]) => e === c.esforco)[1]}”.`),
      falsos > 0 && detalhe(`${contar(falsos, 'objeto do modo simulado saiu', 'objetos do modo simulado saíram')} do site.`),
      desfazer(id),
    ] });
  }

  const apontar = (campo) => { if ([vetor, precoDoVetor].includes(campo)) sinonimos.open = true; campo.entrada.focus(); };
  /** O erro aparece no campo, se for de um, ou ao lado do botão. */
  function falhar(e, recado) {
    const { erro, porque, dito } = e.corpo, noDocker = porque === 'sem_resposta' && /\/\/(localhost|127\.)/.test(enderecoAtual());
    const texto = [PORQUES[porque] ?? e.message, noDocker && NO_DOCKER].filter(Boolean).join(' '), resposta = dito && `O serviço disse: “${dito}”`;
    const campo = erro?.startsWith('endereco_') ? endereco : { falta_chave: chave, chave_estranha: chave, modelo_estranho: modelo, vetor_estranho: vetor }[porque === 'chave' ? 'falta_chave' : erro];
    if (!campo) { recado.dizer(texto, { erro: true, tambem: [resposta && el('p', { class: 'alv-code', text: resposta })] }); return; }
    recado.calar();
    campo.errar([texto, resposta].filter(Boolean).join(' '));
    apontar(campo);
  }

  /** Os campos com o que está em uso ou, sem LLM, com a sugestão do primeiro serviço. */
  function preencher({ manterLista = false } = {}) {
    const { conexao: c, servicos } = estado, antes = modelos;
    servico.oferecer([...servicos.map((s) => [s.id, s.nome]), [OUTRO.id, 'Outro (compatível com OpenAI, Anthropic ou Gemini)']], c ? servicoDe(c.servico).id : servicos[0].id);
    trocarServico({ sugerir: !c });
    if (!c) return;
    protocolo.entrada.value = c.protocolo;
    if (doDono()) endereco.escrever(c.endereco);
    escreverModelo(c);
    atualizarConexao();
    if (manterLista) { modelos = antes; listar(); }
  }

  async function carregar() {
    try {
      valer(await pedir('GET', '/llm'));
      corpo.replaceChildren(cartoes, volta, recadoDoUso.elemento, subtitulo(estado.conexao ? 'Trocar' : 'Escolher'), el('div', { class: 'llm' }, daConexao, doModelo), iaDoPainel);
    } catch (e) { corpo.replaceChildren(naoCarregou(e, carregar)); }
  }
  carregar();
  return { elemento: el('div', { class: 'tela' }, cabecalho('ssh llm', 'LLM'), corpo), ir() {} };
}
