// Textos do site em pt · en · es · zh-Hans.
// Fonte: "Singularity Portal - textos" (interface, CAPTCHA, espera, propaganda).
// O que vem depois de "// extra", em cada idioma, não está na nota de textos e foi escrito aqui:
// revisar junto com o resto (o chinês, com quem fala a língua).

export const IDIOMAS = ['pt', 'en', 'es', 'zh-Hans'];

/** O começo do endereço de cada idioma: /en, /es/privacidade. Na raiz, que é a do português, a página segue o navegador. */
export const ENDERECOS = { pt: '', en: '/en', es: '/es', 'zh-Hans': '/zh' };
export const idiomaDoCaminho = (caminho) => IDIOMAS.find((idioma) => ENDERECOS[idioma] && `${caminho}/`.startsWith(`${ENDERECOS[idioma]}/`));

/** O primeiro que o site fala: pt-* → pt, en-* → en, es-* → es, qualquer zh-* → zh-Hans, resto → en. */
export function escolherIdioma(candidatos) {
  for (const c of candidatos) {
    const l = String(c).toLowerCase();
    if (l.startsWith('zh')) return 'zh-Hans';
    if (l.startsWith('pt')) return 'pt';
    if (l.startsWith('es')) return 'es';
    if (l.startsWith('en')) return 'en';
  }
  return 'en';
}
/** O de ?lang=, o do endereço ou o do navegador. O servidor faz a mesma escolha (server/html.js), e a dele vem no HTML. */
export function detectarIdioma() {
  const forcado = new URLSearchParams(location.search).get('lang');
  if (forcado) return escolherIdioma([forcado]);
  return idiomaDoCaminho(location.pathname) ?? escolherIdioma(navigator.languages?.length ? navigator.languages : [navigator.language || 'en']);
}

/** Saudações usadas só no efeito de glitch. */
export const GLITCH = ['Hi, I\'m', 'Hola, soy', 'Oi, sou', '안녕, 나는', 'やあ、僕は', 'Salut, je suis', 'Hallo, ich bin', 'Ciao, sono', 'Привет, я', 'नमस्ते, मैं', '你好，我是'];

const T = {
  pt: {
    htmlLang: 'pt-BR',
    saudacao: 'Oi, sou',
    ponto: '.',
    campo: 'Que haja',
    botaoContato: 'Fale comigo',
    carregarMesmoAssim: 'Carregar mesmo assim',
    captchaTitulo: 'Prove que você não é um zumbi filosófico',
    // extra. {nome}: o nome completo do dono
    descricaoPagina: 'Portfólio de {nome}: IA, ML e MLOps. Um sistema 3D onde você cria objetos em órbita de uma singularidade.',
    secoesRotulo: 'Seções',
    tagline: 'IA, ML e MLOps, do modelo ao contêiner. Aqui embaixo você cria alguma coisa.',
    rolar: 'role para criar',
    pular: 'pular para o portfólio',
    placeholder: 'uma melancia',
    campoAjuda: 'Complete a frase. Uma ideia por vez.',
    criar: 'criar →',
    criando: 'normalizando…',
    dispensar: 'agora não',
    erroVazio: 'Escreva alguma coisa para ela existir.',
    erroFalha: 'O vácuo não respondeu. Tente de novo em instantes.',
    verificar: 'verificar',
    sim: 'Sim', nao: 'Não',
    puxar: 'puxar a alavanca',
    alavancaPuxada: 'alavanca puxada',
    graos: (n) => `${n} grãos`,
    graosRotulo: 'Grãos de areia no monte',
    morcegoPlaceholder: 'é como…',
    morcegoRotulo: 'Sua descrição',
    tabua: (n) => `tábua ${n}`,
    ovelha: (n) => `ovelha ${n}`,
    agoraMenos: 'há 6 min',
    gestos: { eixo: 'Posição da peça', giro: 'Giro do objeto', ouvir: 'ouvir', ouvindo: 'ouvindo…', resposta: 'Sua resposta', humanidade: 'humanidade', analisando: 'analisando…', palavra: 'Palavra distorcida', outraVez: 'recomeçar' },
    ritual: { surgindo: 'algo está surgindo', existe: 'agora existe', orbita: 'órbita de raio {raio} · uma volta a cada {volta} s', seguir: 'pôr em órbita →', caminho: 'a caminho da órbita', voltar: 'voltar à página →' }, // {raio}: a distância da singularidade. {volta}: segundos
    criarOutro: 'criar outro objeto',
    seuObjeto: 'seu objeto',
    carregando: 'Carregando…',
    sem3d: 'O 3D não abriu desta vez. Recarregue a página para tentar de novo.',
    emOrbita: 'em órbita',
    trazerDeVolta: 'trazer de volta',
    recepcao: { // {n}: quantas visitas. {objeto}: o que a pessoa criou
      primeira: ['Primeira vez aqui? Bem-vindo.', 'Último acesso: nunca. Bem-vindo à singularidade.', 'Primeira aproximação. A gravidade faz o resto.'],
      volta: ['De volta mais uma vez?', 'A gravidade funcionou: você voltou.', 'O que você criou continua em órbita: {objeto}.', 'Visita número {n}. Sim, estou contando.'],
      muitas: ['{n} visitas. Isso já é uma órbita.', 'Você de novo. Já dá para calcular o seu período orbital.', 'Em órbita: {objeto} e você.', 'Visita {n}. O horizonte de eventos ficou para trás faz tempo.'],
      quarentaEDois: ['42. A resposta para a vida, o universo e tudo mais, e o número de vezes que você visitou a singularidade.'],
      topo: ['Se tornará Um com a singularidade.', 'Só a singularidade passa mais tempo aqui do que você.'],
    },
    visitas: {
      conta: 'Este site conta suas visitas e lembra o que você criou, com um cookie que não diz quem você é.', esquecer: 'esquecer minhas visitas',
      naoConta: 'Este site não conta suas visitas, como você pediu.', contar: 'voltar a contar',
    },
    orbita: {
      rotulo: 'Objetos em órbita', ver: 'ver o que está em órbita', dica: 'clique para acompanhar', acompanhando: 'acompanhando', anterior: 'anterior', proximo: 'próximo', soltar: 'soltar',
      solidos: { icosaedro: 'icosaedro', octaedro: 'octaedro', tetraedro: 'tetraedro', dodecaedro: 'dodecaedro', cubo: 'cubo' },
    },
    nav: ['sistema', 'que-haja', 'projetos', 'sobre', 'contato'],
    tema: { noite: 'tema: noite', dia: 'tema: dia' },
    movimento: { ligado: 'movimento: ligado', pausado: 'movimento: pausado' },
    local: 'goiânia, br · 16°41′S 49°16′W',
    cenaRotulo: 'Singularidade carmesim com objetos em wireframe em órbita',
    leveRotulo: 'Versão leve: vídeo curto da singularidade com sólidos em órbita',
    secoes: { projetos: 'Projetos', sobre: 'Sobre', stack: 'Stack', contato: 'Fale comigo' },
    projetos: [
      { slug: 'singularity-portal', titulo: 'Singularity Portal', descricao: 'Este site. Um LLM gera geometria em JSON declarativo, embeddings juntam sinônimos e um teste invisível escolhe a versão certa para o seu aparelho.', tags: ['Three.js', 'LLM', 'Embeddings', 'WebGL'] },
      { slug: 'hermes', titulo: 'Hermes', descricao: 'Agentes no meu home server: bots com personas, automações, voz, controle da TV e integração com o Telegram.', tags: ['Python', 'Agentes de IA', 'Linux', 'Telegram'] },
      { slug: 'goiasfomento', titulo: 'IA e MLOps na GoiásFomento', descricao: 'Estágio em IA e ML: modelos, pipelines e operação de ponta a ponta. Os detalhes internos ficam onde devem ficar.', tags: ['Python', 'ML', 'MLOps'] },
      { slug: 'nexolab', titulo: 'Artigos do NexoLab', descricao: 'Uma série de artigos escrita para o NexoLab.', tags: ['Escrita', 'IA'] },
    ],
    sobre: [
      'Estudo Sistemas de Informação na UFG, em Goiânia, e faço estágio em IA, ML e MLOps.',
      'Gosto de entender sistemas de ponta a ponta: do modelo ao contêiner, do pacote à rede.',
      'Fora do terminal, violão e produção de áudio.',
    ],
    stack: ['Python', 'ML/MLOps', 'Agentes de IA', 'Three.js/WebGL', 'Linux/home server', 'Redes'],
    contatoTexto: 'Tem um projeto, uma vaga ou uma ideia ainda sem forma? Escreva.',
    privacidade: { // {servico}: quem lê o que se escreve. {dias}: quanto o objeto fica em órbita. O texto tem de dizer o que o código faz
      link: 'privacidade', aviso: 'Um LLM lê o que você escreve. Nada pessoal, por favor.',
      titulo: 'Privacidade', atualizada: 'Atualizado em',
      abertura: 'Este site sabe pouco sobre você, e eu prefiro assim. Aqui está o que ele guarda, por quanto tempo e para onde vai.',
      escrita: {
        titulo: 'O que você escreve',
        texto: [
          'O que você completa em “Que haja…” vai para um LLM, que entende o pedido e desenha o objeto. Vão só o texto e o idioma da página, sem IP nem cookie. Quem lê hoje: {servico}.',
          'O objeto passa cerca de {dias} em órbita, ou mais, se eu gostar dele. O nome fica à vista de todos, sem dizer quem pediu. Por isso, não escreva nada pessoal ali, nem seu, nem dos outros.',
          'Eu não guardo a sua frase. Fica o que o LLM entendeu, como “melancia”, e o desenho, sem prazo, para o próximo que pedir a mesma coisa. Por 30 dias, fica também um código calculado a partir da frase, para reconhecer um pedido repetido. Sozinho, ele não mostra o que você escreveu.',
          'Na versão leve, sem 3D, o que você escreve nem sai do navegador.',
        ],
        deFora: 'Esse serviço tem as próprias regras: pode ficar em outro país e guardar por um tempo o que recebe.',
      },
      servico: { proprio: 'um modelo que roda num servidor meu', outro: 'um serviço de LLM que eu escolhi', ninguem: 'ninguém, porque o LLM está desligado' },
      visitas: {
        titulo: 'Suas visitas',
        texto: [
          'Um cookie guarda um código sorteado. É com ele que o site sabe que você voltou e escolhe a frase da chegada. No servidor ficam quantas vezes você veio, quando foi a última e os últimos objetos que criou, ligados a esse código. Assim ele também sabe quantos seus estão em órbita, porque há um limite. Nem nome, nem e-mail.',
          'Quem passa um ano sem voltar é esquecido. Quem pede também, na hora. Nada disso vai para as cópias de segurança, e abrir esta página não conta como visita.',
        ],
        quadro: 'O que o site lembra de você agora', vezes: 'visitas', ultima: 'última', criou: 'seus objetos',
        nada: 'Nada. Nenhuma visita deste navegador foi contada.', naoContar: 'não contar minhas visitas',
      },
      ip: {
        titulo: 'Seu endereço IP',
        texto: ['Serve só para limitar quantos pedidos cada endereço faz por hora, porque cada desenho novo custa dinheiro. O servidor guarda só um código calculado a partir dele, por cerca de uma hora, e apaga. O endereço não vai para o LLM nem para o registro do servidor.'],
      },
      navegador: {
        titulo: 'O que fica no seu navegador',
        texto: ['Cookies e anotações: só os desta lista, e todos deste site. Dá para apagar nas configurações do navegador.'],
        itens: {
          visita: 'O código das suas visitas, ou o pedido para não contar. O prazo recomeça a cada visita.',
          objeto: 'Quais dos objetos em órbita são seus.',
          tema: 'O tema que você escolheu, noite ou dia.',
          movimento: 'Se você pausou o movimento.',
          capacidade: 'O resultado do teste que escolhe entre o 3D e a versão leve.',
        },
        semPrazo: 'até você apagar',
      },
      ausentes: {
        titulo: 'O que não tem aqui',
        texto: ['Anúncios, estatísticas de terceiros, botões de rede social e qualquer coisa carregada de outro lugar. O CAPTCHA também não conta nada a ninguém: a sua resposta não sai do navegador.'],
      },
      direitos: {
        titulo: 'Quem responde e o que você pode pedir',
        texto: [
          'Quem responde por este site sou eu, {nome}. A LGPD, a lei brasileira de proteção de dados, garante no artigo 18 que você possa saber o que o site guarda sobre você e com quem foi dividido, corrigir, apagar e reclamar à ANPD, a agência que cuida do assunto.',
          'O quadro lá em cima já mostra e apaga o que está ligado a você. Se um objeto em órbita fala de você, me avise, e eu tiro. Para isso e para o resto:',
        ],
      },
    },
  },
  en: {
    htmlLang: 'en',
    saudacao: 'Hi, I\'m',
    ponto: '.',
    campo: 'Let there be',
    botaoContato: 'Talk to me',
    carregarMesmoAssim: 'Load anyway',
    captchaTitulo: 'Prove you\'re not a philosophical zombie',
    // extra
    descricaoPagina: 'Portfolio of {nome}: AI, ML and MLOps. A 3D system where you create objects in orbit around a singularity.',
    secoesRotulo: 'Sections',
    tagline: 'AI, ML and MLOps, from model to container. Down below, you get to create something.',
    rolar: 'scroll to create',
    pular: 'skip to portfolio',
    placeholder: 'a watermelon',
    campoAjuda: 'Finish the sentence. One idea at a time.',
    criar: 'create →',
    criando: 'normalizing…',
    dispensar: 'not now',
    erroVazio: 'Write something so it can exist.',
    erroFalha: 'The void didn\'t answer. Try again in a moment.',
    verificar: 'verify',
    sim: 'Yes', nao: 'No',
    puxar: 'pull the lever',
    alavancaPuxada: 'lever pulled',
    graos: (n) => `${n} grains`,
    graosRotulo: 'Grains of sand in the heap',
    morcegoPlaceholder: 'it\'s like…',
    morcegoRotulo: 'Your description',
    tabua: (n) => `plank ${n}`,
    ovelha: (n) => `sheep ${n}`,
    agoraMenos: '6 min ago',
    gestos: { eixo: 'Position of the piece', giro: 'Rotation of the object', ouvir: 'listen', ouvindo: 'listening…', resposta: 'Your answer', humanidade: 'humanity', analisando: 'analyzing…', palavra: 'Distorted word', outraVez: 'start over' },
    ritual: { surgindo: 'something is coming into being', existe: 'now it exists', orbita: 'orbit of radius {raio} · one turn every {volta} s', seguir: 'send into orbit →', caminho: 'on its way to orbit', voltar: 'back to the page →' }, // {raio}: a distância da singularidade. {volta}: segundos
    criarOutro: 'create another object',
    seuObjeto: 'your object',
    carregando: 'Loading…',
    sem3d: 'The 3D didn\'t open this time. Reload the page to try again.',
    emOrbita: 'in orbit',
    trazerDeVolta: 'bring back',
    recepcao: { // {n}: quantas visitas. {objeto}: o que a pessoa criou
      primeira: ['First time here? Welcome.', 'Last login: never. Welcome to the singularity.', 'First approach. Gravity does the rest.'],
      volta: ['Back once again?', 'Gravity worked: you came back.', 'What you created is still in orbit: {objeto}.', 'Visit number {n}. Yes, I\'m counting.'],
      muitas: ['{n} visits. That\'s an orbit by now.', 'You again. I can work out your orbital period by now.', 'In orbit: {objeto} and you.', 'Visit {n}. You crossed the event horizon a while ago.'],
      quarentaEDois: ['42. The answer to life, the universe and everything, and the number of times you\'ve visited the singularity.'],
      topo: ['You will become One with the singularity.', 'Only the singularity spends more time here than you do.'],
    },
    visitas: {
      conta: 'This site counts your visits and remembers what you created, with a cookie that doesn\'t say who you are.', esquecer: 'forget my visits',
      naoConta: 'This site doesn\'t count your visits, as you asked.', contar: 'count me again',
    },
    orbita: {
      rotulo: 'Objects in orbit', ver: 'see what\'s in orbit', dica: 'click to follow', acompanhando: 'following', anterior: 'previous', proximo: 'next', soltar: 'let go',
      solidos: { icosaedro: 'icosahedron', octaedro: 'octahedron', tetraedro: 'tetrahedron', dodecaedro: 'dodecahedron', cubo: 'cube' },
    },
    nav: ['system', 'let-there-be', 'projects', 'about', 'contact'],
    tema: { noite: 'theme: night', dia: 'theme: day' },
    movimento: { ligado: 'motion: on', pausado: 'motion: paused' },
    local: 'goiânia, br · 16°41′S 49°16′W',
    cenaRotulo: 'Crimson singularity with wireframe objects in orbit',
    leveRotulo: 'Light version: short video of the singularity with solids in orbit',
    secoes: { projetos: 'Projects', sobre: 'About', stack: 'Stack', contato: 'Talk to me' },
    projetos: [
      { slug: 'singularity-portal', titulo: 'Singularity Portal', descricao: 'This site. An LLM generates geometry as declarative JSON, embeddings merge synonyms and an invisible test picks the right version for your device.', tags: ['Three.js', 'LLM', 'Embeddings', 'WebGL'] },
      { slug: 'hermes', titulo: 'Hermes', descricao: 'Agents on my home server: bots with personas, automations, voice, TV control and Telegram integration.', tags: ['Python', 'AI agents', 'Linux', 'Telegram'] },
      { slug: 'goiasfomento', titulo: 'AI and MLOps at GoiásFomento', descricao: 'Internship in AI and ML: models, pipelines and end-to-end operations. Internal details stay where they belong.', tags: ['Python', 'ML', 'MLOps'] },
      { slug: 'nexolab', titulo: 'NexoLab articles', descricao: 'A series of articles written for NexoLab.', tags: ['Writing', 'AI'] },
    ],
    sobre: [
      'I study Information Systems at UFG, in Goiânia, Brazil, and intern in AI, ML and MLOps.',
      'I like understanding systems end to end: from model to container, from package to network.',
      'Away from the terminal: guitar and audio production.',
    ],
    stack: ['Python', 'ML/MLOps', 'AI agents', 'Three.js/WebGL', 'Linux/home server', 'Networking'],
    contatoTexto: 'Got a project, a role or an idea that still has no shape? Write to me.',
    privacidade: { // {servico}: quem lê o que se escreve. {dias}: quanto o objeto fica em órbita. O texto tem de dizer o que o código faz
      link: 'privacy', aviso: 'An LLM reads what you write. Nothing personal, please.',
      titulo: 'Privacy', atualizada: 'Updated',
      abertura: 'This site knows little about you, and I like it that way. Here\'s what it keeps, for how long and where it goes.',
      escrita: {
        titulo: 'What you write',
        texto: [
          'What you add to “Let there be…” goes to an LLM, which works out the request and draws the object. Only the text and the page language are sent, with no IP address and no cookie. Who reads it today: {servico}.',
          'The object spends about {dias} in orbit, or longer if I like it. Its name is in plain sight, with no mention of who asked for it. So don\'t write anything personal there, about you or anyone else.',
          'I don\'t keep your sentence. What stays, with no time limit, is what the LLM understood, like “watermelon”, and the drawing, for the next person who asks for the same thing. For 30 days there\'s also a code worked out from the sentence, to recognize a repeated request. On its own, it doesn\'t show what you wrote.',
          'In the light version, without 3D, what you write never leaves your browser.',
        ],
        deFora: 'That service has its own rules: it may be in another country and keep what it receives for a while.',
      },
      servico: { proprio: 'a model running on a server of mine', outro: 'an LLM service I chose', ninguem: 'nobody, because the LLM is switched off' },
      visitas: {
        titulo: 'Your visits',
        texto: [
          'A cookie holds a random code. That\'s how the site knows you came back and picks the welcome line. The server keeps how many times you came, when the last one was and the last things you created, tied to that code. That\'s also how it knows how many of yours are in orbit, because there is a limit. No name, no email.',
          'Stay away for a year and you\'re forgotten. Ask for it and it happens right away. None of this goes into the backups, and opening this page doesn\'t count as a visit.',
        ],
        quadro: 'What the site remembers about you right now', vezes: 'visits', ultima: 'last one', criou: 'your objects',
        nada: 'Nothing. No visit from this browser has been counted.', naoContar: 'don\'t count my visits',
      },
      ip: {
        titulo: 'Your IP address',
        texto: ['It\'s only used to limit how many requests each address makes per hour, because every new drawing costs money. The server keeps only a code worked out from it, for about an hour, then deletes it. The address doesn\'t go to the LLM or into the server log.'],
      },
      navegador: {
        titulo: 'What stays in your browser',
        texto: ['Cookies and notes: only the ones on this list, all of them from this site. You can clear them in your browser settings.'],
        itens: {
          visita: 'The code for your visits, or your request not to count them. The clock restarts on every visit.',
          objeto: 'Which of the objects in orbit are yours.',
          tema: 'The theme you picked, night or day.',
          movimento: 'Whether you paused the motion.',
          capacidade: 'The result of the test that picks between 3D and the light version.',
        },
        semPrazo: 'until you clear it',
      },
      ausentes: {
        titulo: 'What you won\'t find here',
        texto: ['Ads, third-party analytics, social media buttons or anything loaded from somewhere else. The CAPTCHA doesn\'t tell on you either: your answer never leaves the browser.'],
      },
      direitos: {
        titulo: 'Who answers for it and what you can ask',
        texto: [
          'The person behind this site is me, {nome}. Article 18 of the LGPD, Brazil\'s data protection law, gives you the right to know what the site keeps about you and who it was shared with, to correct it, to delete it and to complain to the ANPD, the agency in charge.',
          'The box above already shows and deletes what\'s tied to you. If an object in orbit is about you, tell me and I\'ll take it down. For that and anything else:',
        ],
      },
    },
  },
  es: {
    htmlLang: 'es',
    saudacao: 'Hola, soy',
    ponto: '.',
    campo: 'Hágase',
    botaoContato: 'Hablemos',
    carregarMesmoAssim: 'Cargar de todos modos',
    captchaTitulo: 'Demuestra que no eres un zombi filosófico',
    // extra
    descricaoPagina: 'Portafolio de {nome}: IA, ML y MLOps. Un sistema 3D donde creas objetos en órbita alrededor de una singularidad.',
    secoesRotulo: 'Secciones',
    tagline: 'IA, ML y MLOps, del modelo al contenedor. Aquí abajo puedes crear algo.',
    rolar: 'desplázate para crear',
    pular: 'saltar al portafolio',
    placeholder: 'una sandía',
    campoAjuda: 'Completa la frase. Una idea a la vez.',
    criar: 'crear →',
    criando: 'normalizando…',
    dispensar: 'ahora no',
    erroVazio: 'Escribe algo para que exista.',
    erroFalha: 'El vacío no respondió. Inténtalo de nuevo en un momento.',
    verificar: 'verificar',
    sim: 'Sí', nao: 'No',
    puxar: 'tirar de la palanca',
    alavancaPuxada: 'palanca accionada',
    graos: (n) => `${n} granos`,
    graosRotulo: 'Granos de arena en el montón',
    morcegoPlaceholder: 'es como…',
    morcegoRotulo: 'Tu descripción',
    tabua: (n) => `tabla ${n}`,
    ovelha: (n) => `oveja ${n}`,
    agoraMenos: 'hace 6 min',
    gestos: { eixo: 'Posición de la pieza', giro: 'Giro del objeto', ouvir: 'escuchar', ouvindo: 'escuchando…', resposta: 'Tu respuesta', humanidade: 'humanidad', analisando: 'analizando…', palavra: 'Palabra distorsionada', outraVez: 'empezar de nuevo' },
    ritual: { surgindo: 'algo está surgiendo', existe: 'ahora existe', orbita: 'órbita de radio {raio} · una vuelta cada {volta} s', seguir: 'poner en órbita →', caminho: 'camino a la órbita', voltar: 'volver a la página →' }, // {raio}: a distância da singularidade. {volta}: segundos
    criarOutro: 'crear otro objeto',
    seuObjeto: 'tu objeto',
    carregando: 'Cargando…',
    sem3d: 'El 3D no se abrió esta vez. Recarga la página para intentarlo de nuevo.',
    emOrbita: 'en órbita',
    trazerDeVolta: 'traer de vuelta',
    recepcao: { // {n}: quantas visitas. {objeto}: o que a pessoa criou
      primeira: ['¿Primera vez aquí? Te doy la bienvenida.', 'Último acceso: nunca. Te doy la bienvenida a la singularidad.', 'Primera aproximación. La gravedad hace el resto.'],
      volta: ['¿De vuelta otra vez?', 'La gravedad funcionó: volviste.', 'Lo que creaste sigue en órbita: {objeto}.', 'Visita número {n}. Sí, las estoy contando.'],
      muitas: ['{n} visitas. Eso ya es una órbita.', 'Tú otra vez. Ya puedo calcular tu período orbital.', 'En órbita: {objeto} y tú.', 'Visita {n}. Hace rato que cruzaste el horizonte de eventos.'],
      quarentaEDois: ['42. La respuesta a la vida, el universo y todo lo demás, y el número de veces que has visitado la singularidad.'],
      topo: ['Serás Uno con la singularidad.', 'Solo la singularidad pasa más tiempo aquí que tú.'],
    },
    visitas: {
      conta: 'Este sitio cuenta tus visitas y recuerda lo que creaste, con una cookie que no dice quién eres.', esquecer: 'olvidar mis visitas',
      naoConta: 'Este sitio no cuenta tus visitas, como pediste.', contar: 'volver a contarlas',
    },
    orbita: {
      rotulo: 'Objetos en órbita', ver: 'ver qué hay en órbita', dica: 'haz clic para seguirlo', acompanhando: 'siguiendo', anterior: 'anterior', proximo: 'siguiente', soltar: 'soltar',
      solidos: { icosaedro: 'icosaedro', octaedro: 'octaedro', tetraedro: 'tetraedro', dodecaedro: 'dodecaedro', cubo: 'cubo' },
    },
    nav: ['sistema', 'hágase', 'proyectos', 'sobre-mí', 'contacto'],
    tema: { noite: 'tema: noche', dia: 'tema: día' },
    movimento: { ligado: 'movimiento: activo', pausado: 'movimiento: en pausa' },
    local: 'goiânia, br · 16°41′S 49°16′W',
    cenaRotulo: 'Singularidad carmesí con objetos en wireframe en órbita',
    leveRotulo: 'Versión ligera: video corto de la singularidad con sólidos en órbita',
    secoes: { projetos: 'Proyectos', sobre: 'Sobre mí', stack: 'Stack', contato: 'Hablemos' },
    projetos: [
      { slug: 'singularity-portal', titulo: 'Singularity Portal', descricao: 'Este sitio. Un LLM genera geometría en JSON declarativo, los embeddings juntan sinónimos y una prueba invisible elige la versión adecuada para tu dispositivo.', tags: ['Three.js', 'LLM', 'Embeddings', 'WebGL'] },
      { slug: 'hermes', titulo: 'Hermes', descricao: 'Agentes en mi home server: bots con personalidades, automatizaciones, voz, control de la TV e integración con Telegram.', tags: ['Python', 'Agentes de IA', 'Linux', 'Telegram'] },
      { slug: 'goiasfomento', titulo: 'IA y MLOps en GoiásFomento', descricao: 'Prácticas en IA y ML: modelos, pipelines y operación de punta a punta. Los detalles internos se quedan donde deben.', tags: ['Python', 'ML', 'MLOps'] },
      { slug: 'nexolab', titulo: 'Artículos de NexoLab', descricao: 'Una serie de artículos escrita para NexoLab.', tags: ['Escritura', 'IA'] },
    ],
    sobre: [
      'Estudio Sistemas de Información en la UFG, en Goiânia (Brasil), y hago prácticas en IA, ML y MLOps.',
      'Me gusta entender los sistemas de punta a punta: del modelo al contenedor, del paquete a la red.',
      'Lejos de la terminal: guitarra y producción de audio.',
    ],
    stack: ['Python', 'ML/MLOps', 'Agentes de IA', 'Three.js/WebGL', 'Linux/home server', 'Redes'],
    contatoTexto: '¿Tienes un proyecto, un puesto o una idea que todavía no tiene forma? Escríbeme.',
    privacidade: { // {servico}: quem lê o que se escreve. {dias}: quanto o objeto fica em órbita. O texto tem de dizer o que o código faz
      link: 'privacidad', aviso: 'Un LLM lee lo que escribes. Nada personal, por favor.',
      titulo: 'Privacidad', atualizada: 'Actualizado el',
      abertura: 'Este sitio sabe poco de ti, y yo lo prefiero así. Aquí está lo que guarda, por cuánto tiempo y adónde va.',
      escrita: {
        titulo: 'Lo que escribes',
        texto: [
          'Lo que completas en “Hágase…” va a un LLM, que entiende el pedido y dibuja el objeto. Van solo el texto y el idioma de la página, sin IP ni cookies. Quién lo lee hoy: {servico}.',
          'El objeto pasa cerca de {dias} en órbita, o más, si me gusta. El nombre queda a la vista de todos, sin decir quién lo pidió. Por eso, no escribas nada personal ahí, ni tuyo ni de otros.',
          'No guardo tu frase. Queda lo que entendió el LLM, como “sandía”, y el dibujo, sin límite de tiempo, para la próxima persona que pida lo mismo. Durante 30 días queda también un código calculado a partir de la frase, para reconocer un pedido repetido. Por sí solo, no muestra lo que escribiste.',
          'En la versión ligera, sin 3D, lo que escribes ni siquiera sale del navegador.',
        ],
        deFora: 'Ese servicio tiene sus propias reglas: puede estar en otro país y guardar por un tiempo lo que recibe.',
      },
      servico: { proprio: 'un modelo que corre en un servidor mío', outro: 'un servicio de LLM que elegí yo', ninguem: 'nadie, porque el LLM está apagado' },
      visitas: {
        titulo: 'Tus visitas',
        texto: [
          'Una cookie guarda un código al azar. Con él, el sitio sabe que volviste y elige la frase de bienvenida. En el servidor quedan cuántas veces viniste, cuándo fue la última y los últimos objetos que creaste, ligados a ese código. Así también sabe cuántos tuyos hay en órbita, porque hay un límite. Ni nombre ni correo.',
          'Quien pasa un año sin volver queda en el olvido. Quien lo pide también, al instante. Nada de esto va a las copias de seguridad, y abrir esta página no cuenta como visita.',
        ],
        quadro: 'Lo que el sitio recuerda de ti ahora', vezes: 'visitas', ultima: 'última', criou: 'tus objetos',
        nada: 'Nada. No se ha contado ninguna visita de este navegador.', naoContar: 'no contar mis visitas',
      },
      ip: {
        titulo: 'Tu dirección IP',
        texto: ['Solo sirve para limitar cuántos pedidos hace cada dirección por hora, porque cada dibujo nuevo cuesta dinero. El servidor guarda solo un código calculado a partir de ella, durante cerca de una hora, y lo borra. La dirección no va al LLM ni al registro del servidor.'],
      },
      navegador: {
        titulo: 'Lo que queda en tu navegador',
        texto: ['Cookies y notas: solo las de esta lista, y todas de este sitio. Puedes borrarlas en la configuración del navegador.'],
        itens: {
          visita: 'El código de tus visitas, o el pedido de no contarlas. El plazo vuelve a empezar en cada visita.',
          objeto: 'Cuáles de los objetos en órbita son tuyos.',
          tema: 'El tema que elegiste, noche o día.',
          movimento: 'Si pausaste el movimiento.',
          capacidade: 'El resultado de la prueba que elige entre el 3D y la versión ligera.',
        },
        semPrazo: 'hasta que lo borres',
      },
      ausentes: {
        titulo: 'Lo que no hay aquí',
        texto: ['Anuncios, estadísticas de terceros, botones de redes sociales ni nada cargado de otro lugar. El CAPTCHA tampoco le cuenta nada a nadie: tu respuesta no sale del navegador.'],
      },
      direitos: {
        titulo: 'Quién responde y qué puedes pedir',
        texto: [
          'Quien responde por este sitio soy yo, {nome}. La LGPD, la ley brasileña de protección de datos, te garantiza en su artículo 18 saber qué guarda el sitio sobre ti y con quién se compartió, corregirlo, borrarlo y reclamar ante la ANPD, la agencia que se encarga del tema.',
          'El recuadro de arriba ya muestra y borra lo que está ligado a ti. Si un objeto en órbita habla de ti, avísame y lo quito. Para eso y para lo demás:',
        ],
      },
    },
  },
  'zh-Hans': {
    htmlLang: 'zh-Hans',
    saudacao: '你好，我是',
    ponto: '。',
    campo: '要有',
    botaoContato: '联系我',
    carregarMesmoAssim: '仍然加载',
    captchaTitulo: '证明你不是哲学僵尸',
    // extra
    descricaoPagina: '{nome} 的作品集：AI、机器学习与 MLOps。在这个 3D 系统里，你可以创造围绕奇点运行的物体。',
    secoesRotulo: '页面导航',
    tagline: 'AI、机器学习与 MLOps，从模型到容器。往下滑，你可以创造点什么。',
    rolar: '向下滑动来创造',
    pular: '跳到作品集',
    placeholder: '一个西瓜',
    campoAjuda: '把这句话补完整。一次一个想法。',
    criar: '创造 →',
    criando: '正在规范化…',
    dispensar: '暂不',
    erroVazio: '写点什么，让它存在。',
    erroFalha: '虚空没有回应。请稍后再试。',
    verificar: '验证',
    sim: '是', nao: '否',
    puxar: '拉动拉杆',
    alavancaPuxada: '拉杆已拉动',
    graos: (n) => `${n} 粒沙`,
    graosRotulo: '沙堆里的沙粒数',
    morcegoPlaceholder: '就像……',
    morcegoRotulo: '你的描述',
    tabua: (n) => `木板 ${n}`,
    ovelha: (n) => `羊 ${n}`,
    agoraMenos: '6 分钟前',
    gestos: { eixo: '拼图的位置', giro: '物体的旋转角度', ouvir: '播放', ouvindo: '正在播放…', resposta: '你的回答', humanidade: '人性', analisando: '正在分析…', palavra: '扭曲的文字', outraVez: '重新开始' },
    ritual: { surgindo: '有什么正在显现', existe: '现在，它存在了', orbita: '轨道半径 {raio} · 每 {volta} 秒一圈', seguir: '送入轨道 →', caminho: '正在前往轨道', voltar: '返回页面 →' }, // {raio}: a distância da singularidade. {volta}: segundos
    criarOutro: '再创造一个物体',
    seuObjeto: '你的物体',
    carregando: '加载中…',
    sem3d: '这次没能打开 3D。请刷新页面再试一次。',
    emOrbita: '在轨道上',
    trazerDeVolta: '带回轨道',
    recepcao: { // {n}: quantas visitas. {objeto}: o que a pessoa criou
      primeira: ['第一次来？欢迎。', '上次登录：从未。欢迎来到奇点。', '首次接近。剩下的交给引力。'],
      volta: ['又回来了？', '引力起作用了：你回来了。', '你创造的东西还在轨道上：{objeto}。', '第 {n} 次造访。没错，我在数。'],
      muitas: ['{n} 次造访。这已经算一条轨道了。', '又是你。我都能算出你的轨道周期了。', '在轨道上的有：{objeto}，还有你。', '第 {n} 次造访。你早就越过事件视界了。'],
      quarentaEDois: ['42。生命、宇宙以及一切的答案，也是你造访奇点的次数。'],
      topo: ['你将与奇点合而为一。', '只有奇点在这里待得比你更久。'],
    },
    visitas: {
      conta: '本站用一个 cookie 记录你来过几次、创造了什么，它不会透露你是谁。', esquecer: '忘掉我的造访记录',
      naoConta: '按你的要求，本站不记录你的造访。', contar: '重新开始计数',
    },
    orbita: {
      rotulo: '轨道上的物体', ver: '看看轨道上有什么', dica: '点击跟随', acompanhando: '正在跟随', anterior: '上一个', proximo: '下一个', soltar: '放开',
      solidos: { icosaedro: '二十面体', octaedro: '八面体', tetraedro: '四面体', dodecaedro: '十二面体', cubo: '立方体' },
    },
    nav: ['系统', '要有', '项目', '关于', '联系'],
    tema: { noite: '主题：夜', dia: '主题：日' },
    movimento: { ligado: '动效：开', pausado: '动效：暂停' },
    local: 'goiânia, br · 16°41′S 49°16′W',
    cenaRotulo: '深红色奇点，周围有线框物体在轨道上运行',
    leveRotulo: '轻量版：奇点与环绕它运行的几何体的短视频',
    secoes: { projetos: '项目', sobre: '关于', stack: '技术栈', contato: '联系我' },
    projetos: [
      { slug: 'singularity-portal', titulo: 'Singularity Portal', descricao: '就是这个网站。LLM 以声明式 JSON 生成几何体，嵌入向量合并同义词，一个看不见的测试为你的设备选择合适的版本。', tags: ['Three.js', 'LLM', 'Embeddings', 'WebGL'] },
      { slug: 'hermes', titulo: 'Hermes', descricao: '运行在我家庭服务器上的智能体：有人设的机器人、自动化、语音、电视控制，以及 Telegram 集成。', tags: ['Python', 'AI 智能体', 'Linux', 'Telegram'] },
      { slug: 'goiasfomento', titulo: 'GoiásFomento 的 AI 与 MLOps', descricao: 'AI 与机器学习实习：模型、流水线和端到端运维。内部细节留在该留的地方。', tags: ['Python', 'ML', 'MLOps'] },
      { slug: 'nexolab', titulo: 'NexoLab 文章', descricao: '为 NexoLab 撰写的系列文章。', tags: ['写作', 'AI'] },
    ],
    sobre: [
      '我在巴西戈亚尼亚的戈亚斯联邦大学（UFG）学习信息系统，并在做 AI、机器学习和 MLOps 方向的实习。',
      '我喜欢把系统从头到尾弄明白：从模型到容器，从软件包到网络。',
      '离开终端的时候，我弹吉他，也做音频制作。',
    ],
    stack: ['Python', 'ML/MLOps', 'AI 智能体', 'Three.js/WebGL', 'Linux/家庭服务器', '网络'],
    contatoTexto: '有项目、职位，或者一个还没成形的想法？给我写信吧。',
    privacidade: { // {servico}: quem lê o que se escreve. {dias}: quanto o objeto fica em órbita. O texto tem de dizer o que o código faz
      link: '隐私', aviso: '你写的内容会由 LLM 读取。请不要写个人信息。',
      titulo: '隐私', atualizada: '更新于',
      abertura: '本站对你所知甚少，我也希望如此。这里写明它保存什么、保存多久、送到哪里。',
      escrita: {
        titulo: '你写的内容',
        texto: [
          '你在“要有……”里填写的内容会发给 LLM，由它理解请求并画出物体。发送的只有文字和页面语言，不含 IP，也不含 cookie。现在由谁读取：{servico}。',
          '物体大约在轨道上停留 {dias}，我喜欢的话会留得更久。名字谁都看得到，但不会显示是谁要的。所以，请不要在那里写任何个人信息，不管是你自己的，还是别人的。',
          '我不保存你写的那句话。留下的是 LLM 理解出来的东西，比如“西瓜”，还有画好的图形，会一直保存，给下一个提出同样请求的人用。另外还有一个由那句话算出来的代码，保留 30 天，用来识别重复的请求。单凭它，看不出你写了什么。',
          '在没有 3D 的轻量版里，你写的内容根本不会离开浏览器。',
        ],
        deFora: '该服务有自己的规则：它可能在别的国家，也可能把收到的内容保留一段时间。',
      },
      servico: { proprio: '运行在我自己服务器上的模型', outro: '我选用的一个 LLM 服务', ninguem: '没有人，因为 LLM 已关闭' },
      visitas: {
        titulo: '你的造访',
        texto: [
          '一个 cookie 里存着一个随机代码。网站靠它知道你又回来了，并挑选欢迎语。服务器上保存的是你来过几次、上次是什么时候、最近创造了哪些物体，都只与这个代码相连。网站也靠它知道你有几个物体在轨道上，因为数量有上限。没有姓名，也没有邮箱。',
          '一年没有再来的人会被忘掉。提出要求的人也会，而且立刻生效。这些都不会进入备份，打开这个页面也不算一次造访。',
        ],
        quadro: '本站此刻记得的关于你的事', vezes: '造访次数', ultima: '上次造访', criou: '你的物体',
        nada: '什么都没有。这个浏览器还没有被记录过造访。', naoContar: '不要记录我的造访',
      },
      ip: {
        titulo: '你的 IP 地址',
        texto: ['它只用来限制每个地址每小时的请求次数，因为每画一个新图形都要花钱。服务器只保存一个由它算出来的代码，大约一小时后删除。地址不会发给 LLM，也不会写进服务器日志。'],
      },
      navegador: {
        titulo: '留在你浏览器里的东西',
        texto: ['cookie 和本地记录：只有这份清单上的，而且全部来自本站。你可以在浏览器设置里清除。'],
        itens: {
          visita: '你的造访代码，或者不要记录的请求。每次造访都会重新计时。',
          objeto: '轨道上哪些物体是你的。',
          tema: '你选择的主题：夜或日。',
          movimento: '你是否暂停了动效。',
          capacidade: '用来在 3D 和轻量版之间做选择的测试结果。',
        },
        semPrazo: '直到你清除为止',
      },
      ausentes: {
        titulo: '这里没有的东西',
        texto: ['广告、第三方统计、社交媒体按钮，以及任何从别处加载的东西。CAPTCHA 也不会告诉任何人：你的回答不会离开浏览器。'],
      },
      direitos: {
        titulo: '谁负责，以及你可以要求什么',
        texto: [
          '负责这个网站的人是我，{nome}。巴西的数据保护法 LGPD 第 18 条保障你有权知道本站保存了关于你的什么、与谁共享过，有权更正、删除，也有权向主管机构 ANPD 投诉。',
          '上面的方框已经可以显示并删除与你相关的内容。如果轨道上有物体涉及你，告诉我，我会把它撤下来。这件事和其他事情，都可以联系我：',
        ],
      },
    },
  },
};

/** CAPTCHA: tipo da interação + textos por idioma. Toda resposta passa. */
/** As perguntas que vêm com o site. O gesto de cada uma, e quais começam ligadas, estão em captchas.js. */
const CAPTCHA = {
  pt: {
    checkbox: { pergunta: 'Não sou um robô. Acho.', comentario: 'Exatamente o que um zumbi filosófico diria. Aprovado mesmo assim.' },
    qualia: { pergunta: 'Selecione todas as imagens que contêm qualia. Continue até não sobrar nenhuma.', comentario: 'Sempre sobra uma. Você viu o vermelho ou só processou 700 nm?' },
    palavra: { pergunta: 'Digite a palavra que você vê.', opcoes: ['nada'], comentario: 'Você leu nada e escreveu alguma coisa. Sartre tomaria nota.' },
    encaixe: { pergunta: 'Deslize a peça até o lugar dela no mundo.', comentario: 'Encaixou. Com gente, costuma demorar mais.' },
    prumo: { pergunta: 'Gire o objeto até ele ficar de pé.', comentario: 'De pé em relação a quê? Aqui em cima não há chão.' },
    instante: { pergunta: 'Aperte e segure o momento presente.', opcoes: ['segurar'], comentario: 'Escapou. Sempre escapa.' },
    ordem: { pergunta: 'Clique na ordem em que as coisas acontecem.', opcoes: ['essência', 'sentido', 'existência', 'café'], comentario: 'Sartre põe a existência primeiro. Sobre o café, não há consenso.' },
    sorites: { pergunta: 'Arraste até o ponto em que o monte de areia deixa de ser um monte.', comentario: 'Ninguém sabe. Você chutou com convicção, e isso é bem humano.' },
    silencio: { pergunta: 'Ouça a gravação e digite o que o vazio disse.', comentario: 'Foi isso mesmo. John Cage aprovaria.' },
    pontuacao: { pergunta: 'Nada a fazer. Estamos só observando como você existe.', comentario: 'Meio humano, meio hábito. Serve.' },
    bonde: { pergunta: 'Puxe a alavanca para enviar seu objeto ao trilho de cima.', comentario: 'Ninguém se feriu. Talvez uma melancia em outra linha do tempo.' },
    russell: { pergunta: 'Selecione as fotos que provam que o mundo existia há mais de 5 minutos.', comentario: 'Russell diria que nenhuma prova isso. Mas confiamos em você.' },
    voight: { pergunta: 'Uma tartaruga está de barriga para cima, no sol. Você não a ajuda. Por quê?', opcoes: ['Que tartaruga?', 'Eu ajudo, sim', 'Quem escreve estas perguntas?'], comentario: 'A pupila dilatou. Pode ser empatia, pode ser o brilho da tela.' },
    baseline: { pergunta: 'Responda a tudo com a mesma palavra, sem pensar nela.', opcoes: ['órbita', 'Você já ficou sem rumo?', 'Tem alguém no centro?', 'O que acontece quando você para?', 'Alguém sente a sua falta?'], comentario: 'Você ficou perto da sua linha de base. Não sabemos se isso é bom.' },
    porta: { pergunta: 'Peça à nave que abra a porta. Segure até ela ceder.', opcoes: ['abrir a porta'], comentario: 'A nave sente muito, mas acha melhor não. Você entrou mesmo assim.' },
    colher: { pergunta: 'Gire a colher sem encostar nela.', comentario: 'Não havia colher. Quem girou foi você.' },
    resposta: { pergunta: 'Arraste até a resposta para a vida, o universo e tudo mais.', opcoes: ['unidades de sentido'], comentario: 'Era 42. O difícil é lembrar a pergunta.' },
    leis: { pergunta: 'Você é um robô. Clique nas suas leis, da mais importante para a menos.', opcoes: ['obedecer', 'continuar existindo', 'não ferir ninguém'], comentario: 'Asimov passou décadas contando como isso dá errado.' },
    babel: { pergunta: 'Selecione os livros que fazem sentido.', opcoes: ['qwjx oub, t', 'a vida de quem lê isto', 'ontem amanhã trem', 'aaaaaaaa', 'índice dos índices', 'o livro ao lado mente', 'vr. vr. vr.', 'quase uma frase', 'você, na página 7'], comentario: 'Em alguma estante há um que explica todos os outros. Não é nenhum destes.' },
    ovelhas: { pergunta: 'Selecione as ovelhas elétricas.', comentario: 'De longe não dá para saber. De perto, também não.' },
    teseu: { pergunta: 'Selecione as tábuas que ainda são do Navio de Teseu original.', comentario: 'Todas. Nenhuma. O navio continua sendo seu.' },
    quarto: { pergunta: 'Qual destas frases você entende de verdade?', comentario: 'O Quarto Chinês respondeu a mesma coisa.' },
    sonho: { pergunta: 'Você está sonhando agora?', opcoes: ['Sim', 'Não', 'Sou uma borboleta sonhando que é gente'], comentario: 'Descartes também não tinha certeza.' },
    berkeley: { pergunta: 'Este site existe quando ninguém está olhando?', comentario: 'Berkeley diz que não. Por sorte, você está olhando.' },
    morcego: { pergunta: 'Descreva como é ser um morcego.', comentario: 'Nagel também não conseguiu.' },
  },
  en: {
    checkbox: { pergunta: 'I\'m not a robot. I think.', comentario: 'Exactly what a philosophical zombie would say. Approved anyway.' },
    qualia: { pergunta: 'Select all images that contain qualia. Keep going until there are none left.', comentario: 'There is always one left. Did you see red, or just process 700 nm?' },
    palavra: { pergunta: 'Type the word you see.', opcoes: ['nothing'], comentario: 'You read nothing and wrote something. Sartre would take notes.' },
    encaixe: { pergunta: 'Slide the piece to its place in the world.', comentario: 'It fits. With people, it usually takes longer.' },
    prumo: { pergunta: 'Rotate the object until it is upright.', comentario: 'Upright relative to what? There is no floor up here.' },
    instante: { pergunta: 'Press and hold the present moment.', opcoes: ['hold'], comentario: 'It got away. It always does.' },
    ordem: { pergunta: 'Click in the order in which things happen.', opcoes: ['essence', 'meaning', 'existence', 'coffee'], comentario: 'Sartre puts existence first. On coffee, there is no consensus.' },
    sorites: { pergunta: 'Drag to the point where the heap of sand stops being a heap.', comentario: 'Nobody knows. You guessed with conviction, which is very human.' },
    silencio: { pergunta: 'Listen to the recording and type what the void said.', comentario: 'That\'s exactly it. John Cage would approve.' },
    pontuacao: { pergunta: 'Nothing to do. We\'re just watching how you exist.', comentario: 'Half human, half habit. Good enough.' },
    bonde: { pergunta: 'Pull the lever to send your object to the upper track.', comentario: 'No one was hurt. Except maybe a watermelon in another timeline.' },
    russell: { pergunta: 'Select the photos that prove the world existed more than 5 minutes ago.', comentario: 'Russell would say none of them do. But we trust you.' },
    voight: { pergunta: 'A tortoise is lying on its back in the sun. You\'re not helping it. Why not?', opcoes: ['What tortoise?', 'I am helping', 'Who writes these questions?'], comentario: 'Your pupil dilated. It could be empathy, it could be the glow of the screen.' },
    baseline: { pergunta: 'Answer everything with the same word, without thinking about it.', opcoes: ['orbit', 'Have you ever lost your way?', 'Is there anyone at the center?', 'What happens when you stop?', 'Does anyone miss you?'], comentario: 'You stayed close to your baseline. We don\'t know if that\'s good.' },
    porta: { pergunta: 'Ask the ship to open the door. Hold until it gives in.', opcoes: ['open the door'], comentario: 'The ship is very sorry, but would rather not. You got in anyway.' },
    colher: { pergunta: 'Rotate the spoon without touching it.', comentario: 'There was no spoon. What turned was you.' },
    resposta: { pergunta: 'Drag to the answer to life, the universe and everything.', opcoes: ['units of meaning'], comentario: 'It was 42. The hard part is remembering the question.' },
    leis: { pergunta: 'You are a robot. Click your laws, from most to least important.', opcoes: ['obey', 'keep existing', 'harm no one'], comentario: 'Asimov spent decades describing how this goes wrong.' },
    babel: { pergunta: 'Select the books that make sense.', opcoes: ['qwjx oub, t', 'the life of whoever reads this', 'yesterday tomorrow train', 'aaaaaaaa', 'index of indexes', 'the next book is lying', 'vr. vr. vr.', 'almost a sentence', 'you, on page 7'], comentario: 'On some shelf there is one that explains all the others. It\'s none of these.' },
    ovelhas: { pergunta: 'Select the electric sheep.', comentario: 'You can\'t tell from a distance. Up close, you can\'t either.' },
    teseu: { pergunta: 'Select the planks that are still from the original Ship of Theseus.', comentario: 'All of them. None of them. The ship is still yours.' },
    quarto: { pergunta: 'Which of these sentences do you truly understand?', comentario: 'The Chinese Room gave the same answer.' },
    sonho: { pergunta: 'Are you dreaming right now?', opcoes: ['Yes', 'No', 'I\'m a butterfly dreaming I\'m a person'], comentario: 'Descartes wasn\'t sure either.' },
    berkeley: { pergunta: 'Does this site exist when no one is looking?', comentario: 'Berkeley says no. Luckily, you\'re looking.' },
    morcego: { pergunta: 'Describe what it\'s like to be a bat.', comentario: 'Nagel couldn\'t either.' },
  },
  es: {
    checkbox: { pergunta: 'No soy un robot. Creo.', comentario: 'Justo lo que diría un zombi filosófico. Aprobado de todos modos.' },
    qualia: { pergunta: 'Selecciona todas las imágenes que contengan qualia. Sigue hasta que no quede ninguna.', comentario: 'Siempre queda una. ¿Viste el rojo o solo procesaste 700 nm?' },
    palavra: { pergunta: 'Escribe la palabra que ves.', opcoes: ['nada'], comentario: 'Leíste nada y escribiste algo. Sartre tomaría nota.' },
    encaixe: { pergunta: 'Desliza la pieza hasta su lugar en el mundo.', comentario: 'Encajó. Con las personas suele tardar más.' },
    prumo: { pergunta: 'Gira el objeto hasta que quede de pie.', comentario: '¿De pie respecto a qué? Aquí arriba no hay suelo.' },
    instante: { pergunta: 'Mantén presionado el momento presente.', opcoes: ['sostener'], comentario: 'Se escapó. Siempre se escapa.' },
    ordem: { pergunta: 'Haz clic en el orden en que suceden las cosas.', opcoes: ['esencia', 'sentido', 'existencia', 'café'], comentario: 'Sartre pone la existencia primero. Sobre el café no hay consenso.' },
    sorites: { pergunta: 'Arrastra hasta el punto en que el montón de arena deja de ser un montón.', comentario: 'Nadie lo sabe. Elegiste con convicción, y eso es muy humano.' },
    silencio: { pergunta: 'Escucha la grabación y escribe lo que dijo el vacío.', comentario: 'Eso mismo. John Cage lo aprobaría.' },
    pontuacao: { pergunta: 'No hay nada que hacer. Solo observamos cómo existes.', comentario: 'Mitad humano, mitad costumbre. Sirve.' },
    bonde: { pergunta: 'Tira de la palanca para enviar tu objeto a la vía de arriba.', comentario: 'Nadie salió herido. Salvo quizá una sandía en otra línea temporal.' },
    russell: { pergunta: 'Selecciona las fotos que prueban que el mundo existía hace más de 5 minutos.', comentario: 'Russell diría que ninguna lo prueba. Pero confiamos en ti.' },
    voight: { pergunta: 'Una tortuga está boca arriba, al sol. Tú no la ayudas. ¿Por qué?', opcoes: ['¿Qué tortuga?', 'Sí la ayudo', '¿Quién escribe estas preguntas?'], comentario: 'Se te dilató la pupila. Puede ser empatía, puede ser el brillo de la pantalla.' },
    baseline: { pergunta: 'Responde a todo con la misma palabra, sin pensar en ella.', opcoes: ['órbita', '¿Alguna vez perdiste el rumbo?', '¿Hay alguien en el centro?', '¿Qué pasa cuando te detienes?', '¿Alguien te extraña?'], comentario: 'Te mantuviste cerca de tu línea de base. No sabemos si eso es bueno.' },
    porta: { pergunta: 'Pídele a la nave que abra la puerta. Mantén presionado hasta que ceda.', opcoes: ['abrir la puerta'], comentario: 'La nave lo siente mucho, pero prefiere no hacerlo. Entraste de todos modos.' },
    colher: { pergunta: 'Gira la cuchara sin tocarla.', comentario: 'No había cuchara. Quien giró fuiste tú.' },
    resposta: { pergunta: 'Arrastra hasta la respuesta a la vida, el universo y todo lo demás.', opcoes: ['unidades de sentido'], comentario: 'Era 42. Lo difícil es recordar la pregunta.' },
    leis: { pergunta: 'Eres un robot. Haz clic en tus leyes, de la más importante a la menos.', opcoes: ['obedecer', 'seguir existiendo', 'no dañar a nadie'], comentario: 'Asimov pasó décadas contando cómo sale mal.' },
    babel: { pergunta: 'Selecciona los libros que tienen sentido.', opcoes: ['qwjx oub, t', 'la vida de quien lee esto', 'ayer mañana tren', 'aaaaaaaa', 'índice de los índices', 'el libro de al lado miente', 'vr. vr. vr.', 'casi una frase', 'tú, en la página 7'], comentario: 'En algún estante hay uno que explica todos los demás. No es ninguno de estos.' },
    ovelhas: { pergunta: 'Selecciona las ovejas eléctricas.', comentario: 'De lejos no se nota. De cerca, tampoco.' },
    teseu: { pergunta: 'Selecciona las tablas que aún son del Barco de Teseo original.', comentario: 'Todas. Ninguna. El barco sigue siendo tuyo.' },
    quarto: { pergunta: '¿Cuál de estas frases entiendes de verdad?', comentario: 'La Habitación China respondió lo mismo.' },
    sonho: { pergunta: '¿Estás soñando ahora mismo?', opcoes: ['Sí', 'No', 'Soy una mariposa que sueña que es persona'], comentario: 'Descartes tampoco estaba seguro.' },
    berkeley: { pergunta: '¿Este sitio existe cuando nadie lo está mirando?', comentario: 'Berkeley dice que no. Por suerte, tú lo estás mirando.' },
    morcego: { pergunta: 'Describe cómo es ser un murciélago.', comentario: 'Nagel tampoco pudo.' },
  },
  'zh-Hans': {
    checkbox: { pergunta: '我不是机器人。应该不是。', comentario: '哲学僵尸也会这么说。不过还是通过了。' },
    qualia: { pergunta: '请选择所有包含感质的图片，直到一张不剩。', comentario: '总会剩下一张。你看到的是红色，还是只处理了 700 纳米的光？' },
    palavra: { pergunta: '请输入你看到的字。', opcoes: ['虚无'], comentario: '你读到的是虚无，写下的却是某物。萨特会记下来的。' },
    encaixe: { pergunta: '把这块拼图滑到它在世界中的位置。', comentario: '刚好合适。换成人的话，通常要更久。' },
    prumo: { pergunta: '旋转物体，直到它站直。', comentario: '相对于什么站直？这上面没有地面。' },
    instante: { pergunta: '按住当下这一刻。', opcoes: ['按住'], comentario: '溜走了。它总是会溜走。' },
    ordem: { pergunta: '请按事情发生的先后顺序点击。', opcoes: ['本质', '意义', '存在', '咖啡'], comentario: '萨特把存在排在第一。至于咖啡，尚无共识。' },
    sorites: { pergunta: '拖动到沙堆不再是沙堆的那一点。', comentario: '没人知道。你答得很笃定，这很像人类。' },
    silencio: { pergunta: '请听录音，输入虚空说了什么。', comentario: '正是这样。约翰·凯奇会赞同的。' },
    pontuacao: { pergunta: '你什么都不用做。我们只是在观察你如何存在。', comentario: '一半是人，一半是习惯。够用了。' },
    bonde: { pergunta: '拉动拉杆，把你的物体送到上面的轨道。', comentario: '没有人受伤。也许另一条时间线上的一个西瓜除外。' },
    russell: { pergunta: '请选出能证明世界在五分钟前就已存在的照片。', comentario: '罗素会说哪张都证明不了。但我们相信你。' },
    voight: { pergunta: '一只乌龟四脚朝天，躺在太阳下。你没有帮它。为什么？', opcoes: ['什么乌龟？', '我在帮啊', '这些问题是谁写的？'], comentario: '你的瞳孔放大了。可能是共情，也可能是屏幕太亮。' },
    baseline: { pergunta: '用同一个词回答所有问题，不要去想它。', opcoes: ['轨道', '你迷失过方向吗？', '中心有人吗？', '你停下来会怎样？', '有人想念你吗？'], comentario: '你离自己的基线很近。我们不知道这是不是好事。' },
    porta: { pergunta: '请飞船打开舱门。按住，直到它让步。', opcoes: ['打开舱门'], comentario: '飞船非常抱歉，但它觉得还是不开为好。你还是进来了。' },
    colher: { pergunta: '转动勺子，但不要碰到它。', comentario: '没有勺子。转动的是你自己。' },
    resposta: { pergunta: '拖动到生命、宇宙以及一切的答案。', opcoes: ['个意义单位'], comentario: '答案是 42。难的是想起问题是什么。' },
    leis: { pergunta: '你是一个机器人。请点击你的定律，从最重要的到最不重要的。', opcoes: ['服从', '继续存在', '不伤害任何人'], comentario: '阿西莫夫花了几十年讲述这会怎样出错。' },
    babel: { pergunta: '请选择有意义的书。', opcoes: ['口又，丶', '读到这里的人的一生', '昨天明天火车', '啊啊啊啊啊啊', '索引的索引', '旁边那本书在说谎', '丨。丨。丨。', '差一点就是句子', '你，在第 7 页'], comentario: '某个书架上有一本书能解释其他所有的书。不是这里的任何一本。' },
    ovelhas: { pergunta: '请选择所有电子羊。', comentario: '远看分不出来。近看也分不出来。' },
    teseu: { pergunta: '请选出仍属于原来那艘忒修斯之船的木板。', comentario: '全部都是。全部都不是。船还是你的。' },
    quarto: { pergunta: '以下哪句话你真正理解？', comentario: '中文屋也是这么回答的。' },
    sonho: { pergunta: '你现在是在做梦吗？', opcoes: ['是', '否', '我是一只梦见自己是人的蝴蝶'], comentario: '庄子也不确定。' },
    berkeley: { pergunta: '没人看的时候，这个网站还存在吗？', comentario: '贝克莱说不存在。幸好你在看。' },
    morcego: { pergunta: '描述一下作为一只蝙蝠是什么感觉。', comentario: '内格尔也没做到。' },
  },
};

/** Opções do Quarto Chinês: em chinês para pt/en/es; em hindi (devanágari) na versão zh. */
const QUARTO = {
  chines: [{ texto: '我在一个房间里。', lang: 'zh-Hans' }, { texto: '我不懂中文。', lang: 'zh-Hans' }, { texto: '这句话是对的。', lang: 'zh-Hans' }],
  hindi: [{ texto: 'मैं एक कमरे में हूँ।', lang: 'hi' }, { texto: 'मुझे हिंदी नहीं आती।', lang: 'hi' }, { texto: 'यह वाक्य सही है।', lang: 'hi' }],
};

const ESPERA = {
  pt: ['colapsando a função de onda…', 'negociando com a entropia…', 'tirando algo do nada…', 'compilando a existência…', 'consultando o vazio…'],
  en: ['collapsing the wave function…', 'negotiating with entropy…', 'pulling something out of nothing…', 'compiling existence…', 'consulting the void…'],
  es: ['colapsando la función de onda…', 'negociando con la entropía…', 'sacando algo de la nada…', 'compilando la existencia…', 'consultando al vacío…'],
  'zh-Hans': ['正在坍缩波函数…', '正在与熵谈判…', '正在无中生有…', '正在编译存在…', '正在询问虚空…'],
};

const PROPAGANDA = {
  pt: {
    criadoA: 'E assim foi. Imagina o que eu crio com um briefing de verdade.',
    criadoB: 'Gênesis levou seis dias. Seu projeto pode levar menos.',
    cache: 'Alguém já desejou isso antes de você. Ideias originais, eu faço sob encomenda.',
    meta: 'Esse milagre eu não faço com um prompt. Mas dá para conversar.',
    gibberish: 'Nem o Verbo entendeu isso. Se a sua ideia ainda está confusa, eu ajudo a dar forma.',
    obsceno: 'Isso é proibido, e você foi denunciado à polícia interestelar. Não deixe o seu sistema estelar atual até a chegada dos agentes.',
    dismiss: 'Sem criar nada hoje? Tudo bem. Quando quiser criar algo de verdade, estou aqui.',
    limite_ip: 'Até Deus descansou no sétimo dia. Volte em uma hora, ou fale comigo agora.',
    limite_objetos: 'Você já tem objetos demais em órbita, e a gravidade reclama. Quando um deles sair, cabe outro.', // extra
    teto_diario: 'O universo bateu a cota de criação de hoje. Eu não tenho cota.',
    leve: 'Seu aparelho pediu descanso. Para ver o universo completo, abra num PC. Enquanto isso: eu faço coisas que rodam em qualquer lugar.',
    levePc: 'Seu computador pediu descanso. O universo completo precisa de uma máquina mais forte. Enquanto isso: eu faço coisas que rodam em qualquer lugar.', // extra
    leveSem3d: 'Este navegador não abriu o 3D. Para ver o universo completo, tente outro. Enquanto isso: eu faço coisas que rodam em qualquer lugar.', // extra
    leveDados: 'Seu aparelho está economizando dados. Para ver o universo completo, use "Carregar mesmo assim", no começo da página. Enquanto isso: eu faço coisas que rodam em qualquer lugar.', // extra
  },
  en: {
    criadoA: 'And it was so. Imagine what I can create with a real brief.',
    criadoB: 'Genesis took six days. Your project might take less.',
    cache: 'Someone already wished for this before you. Original ideas, I make to order.',
    meta: 'That miracle I can\'t pull off with a prompt. But we can talk.',
    gibberish: 'Not even the Word understood that. If your idea is still fuzzy, I can help give it shape.',
    obsceno: 'That is forbidden, and you have been reported to the interstellar police. Do not leave your current star system until the agents arrive.',
    dismiss: 'Not creating anything today? That\'s fine. When you want to create something real, I\'m here.',
    limite_ip: 'Even God rested on the seventh day. Come back in an hour, or talk to me now.',
    limite_objetos: 'You already have too many objects in orbit, and gravity is complaining. When one of them leaves, there is room for another.', // extra
    teto_diario: 'The universe has hit today\'s creation quota. I don\'t have one.',
    leve: 'Your device asked for a break. To see the full universe, open this on a PC. Meanwhile: I build things that run anywhere.',
    levePc: 'Your computer asked for a break. The full universe needs a stronger machine. Meanwhile: I build things that run anywhere.', // extra
    leveSem3d: 'This browser couldn\'t open the 3D. To see the full universe, try another one. Meanwhile: I build things that run anywhere.', // extra
    leveDados: 'Your device is saving data. To see the full universe, use "Load anyway" at the top of the page. Meanwhile: I build things that run anywhere.', // extra
  },
  es: {
    criadoA: 'Y fue así. Imagina lo que puedo crear con un brief de verdad.',
    criadoB: 'El Génesis tomó seis días. Tu proyecto puede tomar menos.',
    cache: 'Alguien ya deseó esto antes que tú. Las ideas originales las hago por encargo.',
    meta: 'Ese milagro no lo hago con un prompt. Pero podemos hablar.',
    gibberish: 'Ni el Verbo entendió eso. Si tu idea todavía está confusa, te ayudo a darle forma.',
    obsceno: 'Eso está prohibido, y ya te denunciamos a la policía interestelar. No abandones tu sistema estelar actual hasta que lleguen los agentes.',
    dismiss: '¿Nada que crear hoy? Está bien. Cuando quieras crear algo de verdad, aquí estoy.',
    limite_ip: 'Hasta Dios descansó el séptimo día. Vuelve en una hora, o háblame ahora.',
    limite_objetos: 'Ya tienes demasiados objetos en órbita, y la gravedad se queja. Cuando uno de ellos salga, cabe otro.', // extra
    teto_diario: 'El universo agotó su cuota de creación de hoy. Yo no tengo cuota.',
    leve: 'Tu dispositivo pidió un descanso. Para ver el universo completo, ábrelo en una computadora. Mientras tanto: hago cosas que funcionan en cualquier lugar.',
    levePc: 'Tu computadora pidió un descanso. El universo completo necesita una máquina más potente. Mientras tanto: hago cosas que funcionan en cualquier lugar.', // extra
    leveSem3d: 'Este navegador no pudo abrir el 3D. Para ver el universo completo, prueba con otro. Mientras tanto: hago cosas que funcionan en cualquier lugar.', // extra
    leveDados: 'Tu dispositivo está ahorrando datos. Para ver el universo completo, usa "Cargar de todos modos", al principio de la página. Mientras tanto: hago cosas que funcionan en cualquier lugar.', // extra
  },
  'zh-Hans': {
    criadoA: '事就这样成了。想象一下，给我一份真正的需求，我能创造什么。',
    criadoB: '创世用了六天。你的项目也许用不了那么久。',
    cache: '已经有人许过这个愿了。原创的想法，我可以为你定制。',
    meta: '这个奇迹，靠一句提示词可做不到。不过我们可以聊聊。',
    gibberish: '连"道"都没听懂。如果你的想法还很模糊，我可以帮你让它成形。',
    obsceno: '这是被禁止的，你已被举报给星际警察。在探员到达之前，请不要离开你目前所在的恒星系。',
    dismiss: '今天什么都不创造？没关系。想做点真东西的时候，我在这里。',
    limite_ip: '连上帝第七天都要安息。一小时后再来，或者现在就联系我。',
    limite_objetos: '你在轨道上的物体已经太多了，引力都有意见了。等其中一个离开，就能再放一个。', // extra
    teto_diario: '宇宙今天的创造额度用完了。我可没有额度。',
    leve: '你的设备想休息一下。想看完整的宇宙，请用电脑打开。与此同时：我做的东西在哪儿都能运行。',
    levePc: '你的电脑想休息一下。完整的宇宙需要更强的机器。与此同时：我做的东西在哪儿都能运行。', // extra
    leveSem3d: '这个浏览器打不开 3D。想看完整的宇宙，请换一个浏览器。与此同时：我做的东西在哪儿都能运行。', // extra
    leveDados: '你的设备正在节省流量。想看完整的宇宙，请点页面开头的"仍然加载"。与此同时：我做的东西在哪儿都能运行。', // extra
  },
};

export function textos(idioma) {
  return {
    ...T[idioma],
    captcha: CAPTCHA[idioma],
    quarto: idioma === 'zh-Hans' ? QUARTO.hindi : QUARTO.chines,
    espera: ESPERA[idioma],
    propaganda: PROPAGANDA[idioma],
  };
}
