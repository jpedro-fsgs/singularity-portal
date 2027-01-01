// O que o dono pode mudar na página: cada campo, como se chama, onde aparece e quanto cabe nele.
// O painel usa para montar os formulários, e o servidor, para conferir antes de publicar. A página não carrega este módulo.
import { CAPTCHAS, captchasOriginais, GESTOS, GESTOS_DO_PAINEL, lerDesenho, SLUGS } from './captchas.js';
import { CONTATO, IDENTIDADE, PAGINA } from './config.js';
import { DO_NOME, PARTES, partesOriginais, projetosOriginais } from './conteudo.js';
import { IDIOMAS, textos } from './i18n.js';

// ── campos ───────────────────────────────────────────────────────────────
/** Um texto nos 4 idiomas. `id` é o caminho dele em textos(). */
const texto = (id, rotulo, max, ajuda) => ({ id, tipo: 'texto', rotulo, max, ajuda, traduz: true });
/** Várias linhas nos 4 idiomas: parágrafos ou etiquetas. `max` vale para cada uma. */
const lista = (id, tipo, rotulo, max, itens, ajuda) => ({ id, tipo, rotulo, max, itens, ajuda, traduz: true });
/** Frases que se revezam na mesma linha da página. */
const frases = (id, rotulo, ajuda) => lista(id, 'frases', rotulo, 160, 12, ajuda);
/** Um texto com lugares que o site preenche: sem uma das marcas, a página deixaria de dizer aquilo. */
const comMarcas = (campo, ...marcas) => ({ ...campo, marcas });
/** Um texto que pode citar o dono pelas marcas, em vez de repetir o nome dele. */
const citando = (campo) => ({ ...campo, podem: DO_NOME });
const DO_DONO = '{nome} vira o nome completo, e {assinatura}, ele em minúsculas.';
/** Os parágrafos de uma seção do aviso de privacidade, que é leitura longa. */
const doAviso = (id) => lista(id, 'paragrafos', 'Parágrafos', 600, 8, 'Uma linha em branco separa um do outro.');
/** O mesmo em qualquer idioma. */
const unico = (id, tipo, rotulo, max, ajuda) => ({ id, tipo, rotulo, max, ajuda, traduz: false });

/** O nome, no painel, de cada CAPTCHA que vem com o site. */
export const NOMES_DOS_CAPTCHAS = {
  checkbox: 'Não sou um robô', qualia: 'Qualia', palavra: 'Palavra distorcida', encaixe: 'Peça no mundo', prumo: 'Ficar de pé', instante: 'Momento presente', ordem: 'Ordem das coisas', sorites: 'Monte de areia',
  silencio: 'Voz do vazio', pontuacao: 'Pontuação de humanidade', bonde: 'Alavanca', russell: 'Os 5 minutos de Russell', voight: 'Voight-Kampff', baseline: 'Linha de base', porta: 'Porta da nave', colher: 'Colher', resposta: 'Resposta para tudo', leis: 'Leis da robótica', babel: 'Biblioteca de Babel', ovelhas: 'Ovelhas elétricas',
  teseu: 'Navio de Teseu', quarto: 'Quarto Chinês', sonho: 'Sonho', berkeley: 'Berkeley', morcego: 'Morcego',
};

/** O que é cada opção de um CAPTCHA do código. */
function rotuloDaOpcao(slug, n, quantas) {
  if (slug === 'baseline') return n ? `Pergunta ${n}` : 'Palavra a repetir';
  return quantas > 1 ? `Opção ${n + 1}` : { palavra: 'Palavra que aparece torta', resposta: 'O que se conta' }[slug] ?? 'Botão';
}

export const GRUPOS = [
  { id: 'identidade', titulo: 'Nome', secoes: [
    { ajuda: 'O nome que o site mostra. Os textos que falam de você, como a descrição nos buscadores, usam o daqui.', campos: [
      unico('identidade.nome', 'nome', 'Nome na saudação', 40, 'Depois de “Oi, sou”.'),
      unico('identidade.completo', 'nome', 'Nome completo', 60, 'Em minúsculas, vira a assinatura: em Sobre, no rodapé e no alto do aviso de privacidade.'),
      unico('identidade.curto', 'nome', 'Forma curta', 12, 'Na barra, no rodapé e nos comandos, como em jp@nave.'),
    ] },
  ] },
  { id: 'contato', titulo: 'Contato', secoes: [
    { titulo: 'Endereços', ajuda: 'Só os preenchidos viram botão. O primeiro deles é o botão principal.', campos: [
      unico('contato.email', 'email', 'E-mail', 100),
      unico('contato.github', 'link', 'GitHub', 200),
      unico('contato.linkedin', 'link', 'LinkedIn', 200),
    ] },
    { titulo: 'Textos', campos: [
      texto('secoes.contato', 'Título da seção', 30),
      texto('contatoTexto', 'Convite', 200, 'Entre o título e os botões.'),
      texto('botaoContato', 'Botão que traz até aqui', 30, 'Aparece com cada resposta do “Que haja…”.'),
    ] },
  ] },
  { id: 'projetos', titulo: 'Projetos', secoes: [
    { campos: [
      texto('secoes.projetos', 'Título da seção', 30),
      { id: 'projetos', tipo: 'projetos', rotulo: 'Cartões', traduz: false },
    ] },
  ] },
  { id: 'sobre', titulo: 'Sobre e stack', secoes: [
    { titulo: 'Sobre', campos: [
      texto('secoes.sobre', 'Título da seção', 30),
      lista('sobre', 'paragrafos', 'Parágrafos', 400, 8, 'Uma linha em branco separa um do outro.'),
    ] },
    { titulo: 'Stack', campos: [
      texto('secoes.stack', 'Título da seção', 30),
      lista('stack', 'etiquetas', 'Tecnologias', 40, 20, 'Separe com vírgulas.'),
    ] },
  ] },
  { id: 'abertura', titulo: 'Primeira tela', secoes: [
    { campos: [
      texto('saudacao', 'Saudação', 20, 'Vem antes do seu nome.'),
      texto('tagline', 'Apresentação', 160, 'Abaixo do nome.'),
      texto('rolar', 'Convite para rolar', 40, 'No canto de baixo. A seta entra sozinha.'),
      texto('emOrbita', 'Aviso para quem já criou', 30, 'O nome do objeto vem depois: “em órbita · melancia”.'),
    ] },
    { titulo: 'Quando o 3D não abre', campos: [
      texto('carregarMesmoAssim', 'Botão que insiste no 3D', 40, 'Se mudar, mude também a resposta “economia de dados”, que cita este nome.'),
      texto('carregando', 'O mesmo botão, carregando', 40),
      texto('sem3d', 'Aviso de que não abriu', 160),
    ] },
  ] },
  { id: 'recepcao', titulo: 'Recepção', secoes: [
    { titulo: 'Ao chegar', ajuda: 'A primeira linha do site. Escreva uma frase por linha: a cada visita, a pessoa lê a seguinte. {n} vira o número de visitas dela, e {objeto}, o que ela criou. A frase com {objeto} só aparece para quem tem um em órbita.', campos: [
      frases('recepcao.primeira', 'Na primeira visita', 'Uma delas, por sorteio.'),
      frases('recepcao.volta', 'Da segunda à nona'),
      frases('recepcao.muitas', 'Da décima em diante'),
      frases('recepcao.quarentaEDois', 'Na visita 42'),
      frases('recepcao.topo', 'Para os três que mais vieram', 'A partir da décima visita.'),
    ] },
    { titulo: 'Quando o objeto da pessoa sai de órbita', campos: [
      texto('trazerDeVolta', 'Botão que o traz de volta', 30, 'O nome dele vem depois: “trazer de volta · melancia”.'),
    ] },
    { titulo: 'No rodapé', ajuda: 'O site conta as visitas com um cookie. Quem não quiser pode pedir para ser esquecido.', campos: [
      texto('visitas.conta', 'Aviso', 160),
      texto('visitas.esquecer', 'Botão de ser esquecido', 40),
      texto('visitas.naoConta', 'Aviso, para quem pediu', 160),
      texto('visitas.contar', 'Botão de voltar a ser contado', 40),
    ] },
  ] },
  { id: 'orbita', titulo: 'Órbitas', secoes: [
    { ajuda: 'No alto das duas primeiras telas, e ao lado do objeto apontado.', campos: [
      texto('orbita.ver', 'Botão que mostra os objetos', 40, 'Vai de um a outro, com o nome de cada um.'),
      texto('orbita.acompanhando', 'Acompanhando um objeto', 24, 'O nome dele vem depois: “acompanhando · melancia”.'),
      texto('orbita.anterior', 'Botão do objeto anterior', 20, 'A seta entra sozinha.'),
      texto('orbita.proximo', 'Botão do próximo objeto', 20, 'A seta entra sozinha.'),
      texto('orbita.soltar', 'Botão de deixar de acompanhar', 20),
      texto('orbita.dica', 'Dica ao apontar', 40, 'Abaixo do nome do objeto, até a pessoa clicar em um.'),
      texto('seuObjeto', 'Marca do objeto de quem olha', 30, 'Vem depois do nome dele. Também é a legenda da pergunta da alavanca, se faltar o nome.'),
      texto('orbita.rotulo', 'Nome dos controles', 40, 'Quem usa leitor de tela ouve.'),
    ] },
    { titulo: 'Os sólidos que já estavam lá', campos: Object.keys(textos('pt').orbita.solidos).map((nome, i) => texto(`orbita.solidos.${nome}`, `Sólido ${i + 1}, de dentro para fora`, 30)) },
  ] },
  { id: 'criar', titulo: 'Que haja…', secoes: [
    { campos: [
      texto('campo', 'Começo da frase', 30, 'O título do campo. As reticências entram sozinhas.'),
      texto('placeholder', 'Exemplo dentro do campo', 40),
      texto('campoAjuda', 'Ajuda abaixo do campo', 100),
      texto('criar', 'Botão de criar', 24),
      texto('criando', 'O mesmo botão, esperando', 24),
      texto('criarOutro', 'Botão de criar mais um', 30, 'Aparece com a resposta, para quem ainda pode criar.'),
      texto('dispensar', 'Botão de deixar para lá', 24),
      texto('erroVazio', 'Aviso de campo vazio', 120),
      texto('erroFalha', 'Aviso de falha', 120, 'Quando o LLM ou o servidor não responde.'),
    ] },
    { titulo: 'O nascimento do objeto', ajuda: 'Ele surge, se apresenta e segue para a órbita, com o nome embaixo.', campos: [
      texto('ritual.surgindo', 'Enquanto ele surge', 40),
      texto('ritual.existe', 'Quando ele aparece', 40),
      { ...texto('ritual.orbita', 'Sobre a órbita', 80, '{raio} vira a distância até a singularidade, e {volta}, quanto dura uma volta.'), podem: ['{raio}', '{volta}'] },
      texto('ritual.seguir', 'Botão de seguir para a órbita', 30),
      texto('ritual.caminho', 'Enquanto ele vai', 40),
      texto('ritual.voltar', 'Botão de não esperar', 30),
    ] },
  ] },
  { id: 'respostas', titulo: 'Respostas', secoes: [
    { titulo: 'Depois do pedido', ajuda: 'Tomam o lugar do campo.', campos: [
      texto('propaganda.criadoA', 'Criou', 260, 'Uma das duas, por sorteio.'),
      texto('propaganda.criadoB', 'Criou, a outra', 260),
      texto('propaganda.cache', 'Pediu o que já existia', 260),
      texto('propaganda.meta', 'Pediu o que não é objeto', 260, 'Um emprego, por exemplo.'),
      texto('propaganda.gibberish', 'Pediu algo sem sentido', 260),
      texto('propaganda.obsceno', 'Pediu algo impróprio ou bloqueado', 260),
      texto('propaganda.dismiss', 'Deixou para lá', 260),
      texto('propaganda.limite_ip', 'Passou do limite por hora', 260),
      texto('propaganda.limite_objetos', 'Já tem objetos demais em órbita', 260),
      texto('propaganda.teto_diario', 'O teto do dia acabou', 260),
    ] },
    { titulo: 'Na versão leve', ajuda: 'Ela não cria objetos: mostra uma destas frases, conforme o motivo.', campos: [
      texto('propaganda.leve', 'Celular lento', 260),
      texto('propaganda.levePc', 'Computador lento', 260),
      texto('propaganda.leveSem3d', 'Navegador sem 3D', 260),
      texto('propaganda.leveDados', 'Economia de dados', 260, 'Cita o botão que insiste no 3D.'),
    ] },
  ] },
  { id: 'captcha', titulo: 'CAPTCHA', secoes: [
    { campos: [
      texto('captchaTitulo', 'Título', 60),
      texto('verificar', 'Botão de responder', 24),
      { id: 'captchas', tipo: 'captchas', rotulo: 'CAPTCHAs', traduz: false, ajuda: 'Cada pessoa que cria um objeto responde a um dos ligados, por sorteio. Qualquer resposta passa.' },
    ] },
    // o que há dentro de cada um que vem do código: o painel mostra na ficha dele (`captcha`: qual)
    ...SLUGS.map((slug) => ({ captcha: slug, titulo: NOMES_DOS_CAPTCHAS[slug], campos: [
      texto(`captcha.${slug}.pergunta`, 'Pergunta', 160),
      ...(textos('pt').captcha[slug].opcoes ?? []).map((_, n, { length }) => texto(`captcha.${slug}.opcoes.${n}`, rotuloDaOpcao(slug, n, length), 60)),
      ...({
        encaixe: [texto('gestos.eixo', 'Nome do controle', 60, 'Quem usa leitor de tela ouve.')],
        prumo: [texto('gestos.giro', 'Nome do controle', 60, 'Quem usa leitor de tela ouve.')],
        palavra: [texto('gestos.palavra', 'Nome do desenho', 40, 'Quem usa leitor de tela ouve, com a palavra depois.'), texto('gestos.resposta', 'Nome do campo de resposta', 40, 'O da gravação também.')],
        ordem: [texto('gestos.outraVez', 'Botão de recomeçar', 30)],
        silencio: [texto('gestos.ouvir', 'Botão', 24), texto('gestos.ouvindo', 'Botão, tocando', 24)],
        pontuacao: [texto('gestos.analisando', 'Enquanto mede', 30), texto('gestos.humanidade', 'O que ele mede', 30)],
        sorites: [texto('graosRotulo', 'Nome do controle', 60, 'Quem usa leitor de tela ouve.')],
        morcego: [texto('morcegoRotulo', 'Nome do campo', 40), texto('morcegoPlaceholder', 'Exemplo dentro do campo', 40)],
        berkeley: [texto('sim', 'Opção 1', 20), texto('nao', 'Opção 2', 20)],
        bonde: [texto('puxar', 'Botão', 30), texto('alavancaPuxada', 'Botão, depois do clique', 30)],
        russell: [texto('agoraMenos', 'Data da última foto', 20)],
      }[slug] ?? []),
      texto(`captcha.${slug}.comentario`, 'Comentário', 160, 'Depois de qualquer resposta.'),
    ] })),
    { titulo: 'Enquanto o desenho não chega', ajuda: 'As frases se revezam.', campos: [0, 1, 2, 3, 4].map((n) => texto(`espera.${n}`, `Frase ${n + 1}`, 50)) },
  ] },
  { id: 'privacidade', titulo: 'Privacidade', endereco: '/privacidade', secoes: [
    { titulo: 'Abertura', ajuda: 'A página conta o que o site guarda e manda para fora. Escreva só o que ele faz de verdade.', campos: [
      texto('privacidade.titulo', 'Título', 30),
      texto('privacidade.abertura', 'Abertura', 200, 'Também é a descrição da página nos buscadores.'),
      texto('privacidade.atualizada', 'Antes da data', 24, 'O site põe o dia em que um destes textos mudou por último.'),
    ] },
    { campos: [
      { id: 'privacidade.partes', tipo: 'partes', rotulo: 'Seções', traduz: false, ajuda: 'Abra uma para mudar o texto. As que vêm com o site dá para esconder, mas não remover. Crie outras para o que faltar, como quem hospeda o site.' },
    ] },
    // o que há dentro de cada seção que vem do código: o painel mostra na ficha dela (`parte`: qual)
    { parte: 'escrita', titulo: 'O que a pessoa escreve', ajuda: '{servico} vira o nome do serviço de LLM em uso, e {dias}, quanto o objeto fica em órbita.', campos: [
      texto('privacidade.escrita.titulo', 'Título', 60),
      comMarcas(doAviso('privacidade.escrita.texto'), '{servico}', '{dias}'),
      texto('privacidade.escrita.deFora', 'Sobre o serviço', 260, 'Vem depois do nome dele. Some quando o LLM roda na sua rede ou está desligado.'),
      texto('privacidade.servico.proprio', 'Em vez do nome: um LLM na sua rede', 80),
      texto('privacidade.servico.outro', 'Em vez do nome: um serviço fora da lista', 80, 'O endereço dele não aparece.'),
      texto('privacidade.servico.ninguem', 'Em vez do nome: sem LLM', 80),
    ] },
    { parte: 'visitas', titulo: 'As visitas', campos: [
      texto('privacidade.visitas.titulo', 'Título', 60),
      doAviso('privacidade.visitas.texto'),
    ] },
    { parte: 'visitas', titulo: 'O quadro com o que o site lembra', ajuda: 'Os outros textos dele são os do rodapé, em Recepção.', campos: [
      texto('privacidade.visitas.quadro', 'Título', 60),
      texto('privacidade.visitas.vezes', 'Quantas visitas', 30),
      texto('privacidade.visitas.ultima', 'Quando foi a última', 30),
      texto('privacidade.visitas.criou', 'O que a pessoa criou', 30),
      texto('privacidade.visitas.nada', 'Para quem não foi contado', 100),
      texto('privacidade.visitas.naoContar', 'Botão de nem começar a contar', 40),
    ] },
    { parte: 'ip', titulo: 'O endereço IP', campos: [
      texto('privacidade.ip.titulo', 'Título', 60),
      doAviso('privacidade.ip.texto'),
    ] },
    { parte: 'navegador', titulo: 'O que fica no navegador', ajuda: 'O nome, o tipo e o prazo de cada um vêm do código.', campos: [
      texto('privacidade.navegador.titulo', 'Título', 60),
      doAviso('privacidade.navegador.texto'),
      texto('privacidade.navegador.itens.visita', 'sp_visita', 160),
      texto('privacidade.navegador.itens.objeto', 'sp_objeto', 160),
      texto('privacidade.navegador.itens.tema', 'sp:tema', 160),
      texto('privacidade.navegador.itens.movimento', 'sp:movimento', 160),
      texto('privacidade.navegador.itens.capacidade', 'sp:capacidade', 160),
      texto('privacidade.navegador.semPrazo', 'Prazo dos que não vencem', 30),
    ] },
    { parte: 'ausentes', titulo: 'O que o site não tem', campos: [
      texto('privacidade.ausentes.titulo', 'Título', 60),
      doAviso('privacidade.ausentes.texto'),
    ] },
    { parte: 'direitos', titulo: 'Quem responde', ajuda: `Os endereços de Contato vêm logo depois. ${DO_DONO}`, campos: [
      texto('privacidade.direitos.titulo', 'Título', 60),
      citando(doAviso('privacidade.direitos.texto')),
    ] },
    { titulo: 'No portfólio', campos: [
      texto('privacidade.link', 'Link para a página', 24, 'No rodapé, abaixo do “Que haja…” e na barra dela.'),
      texto('privacidade.aviso', 'Aviso abaixo do campo', 100, 'O link vem depois. Na versão leve, que não manda nada ao LLM, ele não aparece.'),
    ] },
  ] },
  { id: 'barra', titulo: 'Barra', secoes: [
    { titulo: 'Janelas', campos: ['Primeira tela', 'Que haja…', 'Projetos', 'Sobre', 'Contato'].map((nome, i) => texto(`nav.${i}`, nome, 20)) },
    { titulo: 'Controles', campos: [
      texto('tema.noite', 'Tema escuro', 30),
      texto('tema.dia', 'Tema claro', 30),
      texto('movimento.ligado', 'Movimento ligado', 30),
      texto('movimento.pausado', 'Movimento parado', 30),
      texto('local', 'Lugar', 60, 'Some nas telas estreitas.'),
    ] },
    { titulo: 'Para teclado e leitor de tela', campos: [
      texto('pular', 'Atalho para o portfólio', 40, 'Surge no topo com a tecla Tab.'),
      texto('secoesRotulo', 'Nome da barra', 40),
      texto('cenaRotulo', 'Descrição da cena', 160),
      texto('leveRotulo', 'Descrição do vídeo da versão leve', 160),
    ] },
  ] },
  { id: 'busca', titulo: 'Busca e prévia', secoes: [
    { titulo: 'No Google e na aba do navegador', ajuda: DO_DONO, campos: [
      citando(unico('pagina.titulo', 'texto', 'Título', 70)),
      citando(texto('descricaoPagina', 'Descrição', 200, 'Cada idioma tem o seu endereço, e o buscador mostra a do idioma de quem procura.')),
    ] },
    { titulo: 'No link colado numa conversa', ajuda: 'WhatsApp, LinkedIn e outras redes guardam a prévia por alguns dias.', campos: [
      citando(unico('pagina.previaTitulo', 'texto', 'Título', 70)),
      unico('pagina.previaDescricao', 'texto', 'Descrição', 160),
      unico('pagina.previaImagem', 'link', 'Endereço da imagem', 300, 'Vazio, vale a do site, que tem a assinatura original desenhada: trocou o nome, ponha outra. O tamanho que as redes esperam é 1200 × 630.'),
    ] },
  ] },
];

/** O que cada item de uma lista tem escrito. `nome` é onde fica dentro dele, e `em`, a lista. */
const dentroDe = (em, campos) => Object.entries(campos).map(([nome, criar]) => ({ ...criar(`${em}.${nome}`), nome, em }));
/** As listas que o dono aumenta, encurta e reordena. `cabem`: quantos itens. Cada item tem um `slug` só dele. */
export const LISTAS = {
  projetos: { um: 'Projeto', nomes: 'projetos', cabem: 12, originais: projetosOriginais, escritos: dentroDe('projetos', {
    titulo: (id) => texto(id, 'Título', 60),
    descricao: (id) => texto(id, 'Descrição', 260),
    tags: (id) => lista(id, 'etiquetas', 'Etiquetas', 30, 6, 'Separe com vírgulas. Até 6.'),
  }) },
  'privacidade.partes': { um: 'Seção', nomes: 'seções', cabem: PARTES.length + 12, originais: partesOriginais, escritos: dentroDe('privacidade.partes', {
    titulo: (id) => texto(id, 'Título', 60),
    texto: doAviso,
  }) },
  captchas: { um: 'CAPTCHA', nomes: 'CAPTCHAs', cabem: CAPTCHAS.length + 20, originais: captchasOriginais, escritos: dentroDe('captchas', {
    titulo: (id) => texto(id, 'Nome', 40, 'No alto do CAPTCHA.'),
    pergunta: (id) => texto(id, 'Pergunta', 160),
    opcoes: (id) => lista(id, 'opcoes', 'Opções', 40, 9, 'Uma por linha.'),
    comentario: (id) => texto(id, 'Comentário', 160, 'Depois de qualquer resposta.'),
  }) },
};

const CAMPOS = GRUPOS.flatMap((g) => g.secoes).flatMap((s) => s.campos);
/** Um campo que se traduz tem uma chave por idioma: "tagline.pt". */
export const chavesDe = ({ id, traduz }) => (traduz ? IDIOMAS.map((idioma) => `${id}.${idioma}`) : [id]);
/** chave → { campo, idioma } */
export const CHAVES = new Map(CAMPOS.flatMap((campo) => chavesDe(campo).map((chave, i) => [chave, { campo, idioma: campo.traduz ? IDIOMAS[i] : null }])));
/** id → campo, de tudo o que se escreve, inclusive dentro das listas: é com o que a IA pode ajudar. */
export const TEXTOS = new Map([...CAMPOS.filter((c) => !['email', 'link', 'nome'].includes(c.tipo) && !(c.id in LISTAS)), ...Object.values(LISTAS).flatMap((l) => l.escritos)].map((c) => [c.id, c]));

/** Onde o campo aparece: a parte da página, a seção e a lista, se houver, e o nome dele. */
export function lugarDoCampo(campo) {
  const naTela = campo.em ? CHAVES.get(campo.em).campo : campo, grupo = GRUPOS.find((g) => g.secoes.some((s) => s.campos.includes(naTela)));
  return [grupo.titulo, grupo.secoes.find((s) => s.campos.includes(naTela)).titulo, campo.em && naTela.rotulo, campo.rotulo].filter(Boolean);
}
/** "Projetos: Título da seção": o nome do campo sozinho se repete pela página. */
export const nomeDoCampo = (campo) => lugarDoCampo(campo).slice(-2).join(': ');

/** O que está no código, para onde "voltar ao original" leva. */
export function original(chave) {
  if (chave in LISTAS) return LISTAS[chave].originais();
  const { campo, idioma } = CHAVES.get(chave);
  const raiz = idioma ? textos(idioma) : { identidade: IDENTIDADE, contato: CONTATO, pagina: PAGINA };
  return campo.id.split('.').reduce((o, nome) => o[nome], raiz);
}
export const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ── conferência ──────────────────────────────────────────────────────────
// Cada leitor devolve { valor } já limpo ou { erros }, por lugar dentro do campo ('' é o campo todo).
const falha = (mensagem) => ({ erros: { '': mensagem } });
export const umaLinha = (t) => (typeof t === 'string' ? t : '').normalize('NFC').replace(/[\s\p{Cc}]+/gu, ' ').trim();

function lerTexto(bruto, max) {
  const t = umaLinha(bruto), sobra = [...t].length - max;
  if (!t) return falha('Falta escrever.');
  return sobra > 0 ? falha(`Não cabe: tire ${sobra} ${sobra === 1 ? 'letra' : 'letras'}.`) : { valor: t };
}

function lerLista(bruto, max, itens, nome) {
  const valor = [...new Set((Array.isArray(bruto) ? bruto : []).map(umaLinha).filter(Boolean))];
  if (!valor.length) return falha('Falta escrever.');
  if (valor.length > itens) return falha(`Cabem até ${itens} ${nome}: tire ${valor.length - itens}.`);
  const longo = valor.find((t) => [...t].length > max);
  return longo ? falha(`“${[...longo].slice(0, 24).join('')}…” não cabe: use até ${max} letras.`) : { valor };
}

/** O que está entre chaves e não é uma das `marcas`, que o site troca. */
const marcaErrada = (linhas, marcas) => linhas.join(' ').match(/\{[^}]*\}?|\}/g)?.find((m) => !marcas.includes(m));
const soAsMarcas = (marcas, errada) => falha(`Entre chaves, só ${marcas.join(' e ')}: confira “${errada}”.`);

const NAS_FRASES = ['{n}', '{objeto}']; // ver recepcao.js
function lerFrases(bruto, max, itens) {
  const lido = lerLista(bruto, max, itens, 'frases');
  if (lido.erros) return lido;
  const errada = marcaErrada(lido.valor, NAS_FRASES);
  if (errada) return soAsMarcas(NAS_FRASES, errada);
  return lido.valor.some((frase) => !frase.includes('{objeto}')) ? lido : falha('Escreva ao menos uma sem {objeto}: nem todos têm um em órbita.');
}
function lerParagrafos(bruto, { max, itens, marcas }) {
  const lido = lerLista(bruto, max, itens, 'parágrafos');
  if (lido.erros || !marcas) return lido;
  const errada = marcaErrada(lido.valor, marcas), falta = marcas.find((m) => !lido.valor.join(' ').includes(m));
  if (errada) return soAsMarcas(marcas, errada);
  return falta ? falha(`Falta ${falta}: é onde o site põe o que vale hoje.`) : lido;
}

function lerEmail(bruto, max) {
  const t = umaLinha(bruto).replace(/^mailto:/i, '');
  if (!t) return { valor: '' };
  return t.length <= max && /^[^\s@<>"?&,;]+@[^\s@<>"?&,;]+\.[^\s@<>"?&,;.]+$/.test(t) ? { valor: t } : falha('Escreva um e-mail só, como voce@exemplo.com.');
}

const DOMINIOS = { 'contato.github': 'github.com', 'contato.linkedin': 'linkedin.com' };
function lerLink(bruto, max, dominio) {
  const t = umaLinha(bruto);
  if (!t) return { valor: '' };
  const endereco = /^[a-z][a-z0-9+.-]*:/i.test(t) ? t : `https://${t}`;
  const url = URL.canParse(endereco) ? new URL(endereco) : null;
  if (url?.protocol !== 'https:' || !/\.[a-z0-9-]+$/i.test(url.hostname) || url.username || url.href.length > max) return falha('Escreva um endereço que comece com https://.');
  if (dominio && url.hostname !== dominio && !url.hostname.endsWith(`.${dominio}`)) return falha(`Este botão leva ao ${dominio}: o endereço precisa ser de lá.`);
  return { valor: url.href };
}

/** Uma das LISTAS. `lerItem(item, ler)` devolve o item limpo, e `ler(onde, lido)` anota os erros no lugar deles: "2.titulo.en". */
function lerItens(chave, lidos, semNenhum, lerItem) {
  const { cabem, nomes } = LISTAS[chave], erros = {};
  if (lidos.length > cabem) return falha(`Cabem até ${cabem} ${nomes}.`);
  const valor = lidos.map((item, i) => lerItem(item, (onde, lido) => {
    for (const [dentro, e] of Object.entries(lido.erros ?? {})) erros[[i, onde, dentro].filter((parte) => parte !== '').join('.')] = e;
    return lido.valor;
  }));
  if (!valor.some((item) => item.visivel)) return falha(semNenhum);
  return Object.keys(erros).length ? { erros } : { valor };
}
/** O que o item tem escrito, nos 4 idiomas. */
const lerEscritos = (chave, item, ler) => Object.fromEntries(LISTAS[chave].escritos.map((campo) =>
  [campo.nome, Object.fromEntries(IDIOMAS.map((idioma) => [idioma, ler(`${campo.nome}.${idioma}`, lerCampo(campo, item?.[campo.nome]?.[idioma]))]))]));

function lerProjetos(bruto) {
  const slugs = new Set();
  return lerItens('projetos', Array.isArray(bruto) ? bruto : [], 'Deixe ao menos um projeto à mostra: a barra do site tem uma janela só para eles.', (p, ler) => {
    const escritos = lerEscritos('projetos', p, ler), link = ler('link', lerLink(p?.link, 300)), slug = umaLinha(p?.slug); // na ordem do formulário: o painel leva ao primeiro erro
    if (!/^[a-z0-9][a-z0-9-]{0,39}$/.test(slug)) ler('slug', falha('Use só letras minúsculas sem acento, números e traços.'));
    else if (slugs.has(slug)) ler('slug', falha('Outro projeto já usa este nome.'));
    slugs.add(slug);
    return { slug, link, visivel: p?.visivel !== false, ...escritos };
  });
}

/** Com as seções do código que faltarem, cada uma depois da que vem antes dela lá: a lista publicada não conhece a que uma versão nova trouxe. */
const comAsDoCodigo = (lista, doCodigo) => doCodigo.reduce((l, item, i) => (l.some((p) => p.slug === item.slug) ? l : l.toSpliced(i && l.findIndex((p) => p.slug === doCodigo[i - 1].slug) + 1, 0, item)), lista);
/** Os itens que têm um `slug` que serve e que ainda não apareceu. */
function semRepetir(bruto) {
  const vistos = new Set();
  return (Array.isArray(bruto) ? bruto : []).filter((p) => typeof p?.slug === 'string' && /^[a-z0-9]{1,20}$/.test(p.slug) && !vistos.has(p.slug) && vistos.add(p.slug));
}
/** As seções do aviso. Das que vêm do código ficam só o lugar e se aparecem: os textos delas são campos à parte, e o que ninguém mudou acompanha o código. */
function lerPartes(bruto) {
  return lerItens('privacidade.partes', comAsDoCodigo(semRepetir(bruto), partesOriginais()), 'Deixe ao menos uma seção à mostra.', (p, ler) =>
    ({ slug: p.slug, visivel: p.visivel !== false, ...(!PARTES.includes(p.slug) && lerEscritos('privacidade.partes', p, ler)) }));
}

/** As opções de um CAPTCHA, tantas quantas o gesto dele usa. Nos gestos sem opções, elas somem. */
function lerOpcoes(campo, bruto, [minimo, maximo]) {
  if (!maximo) return { valor: [] };
  const lido = lerLista(bruto, campo.max, maximo, maximo === 1 ? 'opção' : 'opções');
  return lido.valor?.length < minimo ? falha(`Este gesto pede ao menos ${minimo} opções.`) : lido;
}
/** Um CAPTCHA que não é do código: um dos gestos, com os textos nos 4 idiomas e, nos que usam, um desenho. */
function lerCaptcha(c, ler) {
  const gesto = GESTOS_DO_PAINEL.includes(c.gesto) ? c.gesto : 'escolha', { opcoes, desenho } = GESTOS[gesto];
  const escritos = Object.fromEntries(LISTAS.captchas.escritos.map((campo) => [campo.nome, Object.fromEntries(IDIOMAS.map((idioma) => {
    const bruto = c[campo.nome]?.[idioma];
    return [idioma, ler(`${campo.nome}.${idioma}`, campo.nome === 'opcoes' ? lerOpcoes(campo, bruto, opcoes) : lerCampo(campo, bruto))];
  }))]));
  const linhas = desenho && lerDesenho(c.desenho);
  return { slug: c.slug, visivel: c.visivel !== false, gesto, ...(linhas && { desenho: linhas }), ...escritos };
}
const lerCaptchas = (bruto) => lerItens('captchas', comAsDoCodigo(semRepetir(bruto), captchasOriginais()), 'Deixe ao menos um CAPTCHA ligado.', (c, ler) =>
  (SLUGS.includes(c.slug) ? { slug: c.slug, visivel: c.visivel !== false } : lerCaptcha(c, ler)));
/** Só um, o que a IA acabou de criar: { valor } ou { erros }, pelo lugar dentro dele. */
export function conferirCaptcha(bruto) {
  const erros = {}, valor = lerCaptcha(Object(bruto), (onde, lido) => { if (lido.erros) erros[onde] = lido.erros['']; return lido.valor; });
  return Object.keys(erros).length ? { erros } : { valor };
}

/** Num texto que pode citar o dono, uma marca escrita errada iria crua para o site. */
function comAsQuePodem(lido, podem) {
  const errada = podem && lido.valor && marcaErrada([lido.valor].flat(), podem);
  return errada ? soAsMarcas(podem, errada) : lido;
}
/** Lê o valor de um campo vindo do formulário: { valor } já limpo, ou { erros } com a mensagem de cada lugar. */
export function lerCampo(campo, bruto) {
  switch (campo?.tipo) {
    case 'nome': return lerTexto(bruto, campo.max);
    case 'texto': return comAsQuePodem(lerTexto(bruto, campo.max), campo.podem);
    case 'paragrafos': return comAsQuePodem(lerParagrafos(bruto, campo), campo.podem);
    case 'etiquetas': return lerLista(bruto, campo.max, campo.itens, 'etiquetas');
    case 'frases': return lerFrases(bruto, campo.max, campo.itens);
    case 'email': return lerEmail(bruto, campo.max);
    case 'link': return lerLink(bruto, campo.max, DOMINIOS[campo.id]);
    case 'projetos': return lerProjetos(bruto);
    case 'partes': return lerPartes(bruto);
    case 'opcoes': return lerLista(bruto, campo.max, campo.itens, 'opções');
    case 'captchas': return lerCaptchas(bruto);
  }
  return falha('Este campo não existe.');
}
export const conferir = (chave, bruto) => lerCampo(CHAVES.get(chave)?.campo, bruto);

/**
 * O que está no ar com as mudanças por cima. Uma mudança null volta ao original.
 * Só fica guardado o que difere do código, para um texto que ninguém mudou acompanhar as versões novas dele.
 */
export function juntar(noAr, mudancas) {
  const junto = { ...noAr }, erros = {};
  for (const [chave, bruto] of Object.entries(mudancas)) {
    const lido = bruto === null && CHAVES.has(chave) ? { valor: original(chave) } : conferir(chave, bruto);
    if (lido.erros) { erros[chave] = lido.erros; continue; }
    if (igual(lido.valor, original(chave))) delete junto[chave]; else junto[chave] = lido.valor;
  }
  return { junto, erros: Object.keys(erros).length ? erros : null };
}

/** O que foi gravado por uma versão antiga do código, como esta lê. O que hoje não existe mais, ou não cabe, fica de fora. */
export const limpar = (mudancas) => Object.fromEntries(Object.entries(mudancas).map(([chave, valor]) => [chave, conferir(chave, valor)]).filter(([, lido]) => !lido.erros).map(([chave, { valor }]) => [chave, valor]));
