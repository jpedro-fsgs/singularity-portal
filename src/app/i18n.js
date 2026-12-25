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
    // extra
    descricaoPagina: 'Portfólio de João Pedro Gonçalves: IA, ML e MLOps. Um sistema 3D onde você cria objetos em órbita de uma singularidade.',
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
    agoraMenos: 'há 6 min',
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
          'Um cookie guarda um código sorteado. É com ele que o site sabe que você voltou e escolhe a frase da chegada. No servidor ficam quantas vezes você veio, quando foi a última e o que criou por último, ligados a esse código. Nem nome, nem e-mail.',
          'Quem passa um ano sem voltar é esquecido. Quem pede também, na hora. Nada disso vai para as cópias de segurança, e abrir esta página não conta como visita.',
        ],
        quadro: 'O que o site lembra de você agora', vezes: 'visitas', ultima: 'última', criou: 'último objeto',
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
          objeto: 'Qual dos objetos em órbita é o seu.',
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
          'Quem responde por este site sou eu, João Pedro Gonçalves. A LGPD, a lei brasileira de proteção de dados, garante no artigo 18 que você possa saber o que o site guarda sobre você e com quem foi dividido, corrigir, apagar e reclamar à ANPD, a agência que cuida do assunto.',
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
    descricaoPagina: 'Portfolio of João Pedro Gonçalves: AI, ML and MLOps. A 3D system where you create objects in orbit around a singularity.',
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
    agoraMenos: '6 min ago',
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
          'A cookie holds a random code. That\'s how the site knows you came back and picks the welcome line. The server keeps how many times you came, when the last one was and the last thing you created, tied to that code. No name, no email.',
          'Stay away for a year and you\'re forgotten. Ask for it and it happens right away. None of this goes into the backups, and opening this page doesn\'t count as a visit.',
        ],
        quadro: 'What the site remembers about you right now', vezes: 'visits', ultima: 'last one', criou: 'last object',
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
          objeto: 'Which of the objects in orbit is yours.',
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
          'The person behind this site is me, João Pedro Gonçalves. Article 18 of the LGPD, Brazil\'s data protection law, gives you the right to know what the site keeps about you and who it was shared with, to correct it, to delete it and to complain to the ANPD, the agency in charge.',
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
    descricaoPagina: 'Portafolio de João Pedro Gonçalves: IA, ML y MLOps. Un sistema 3D donde creas objetos en órbita alrededor de una singularidad.',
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
    agoraMenos: 'hace 6 min',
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
          'Una cookie guarda un código al azar. Con él, el sitio sabe que volviste y elige la frase de bienvenida. En el servidor quedan cuántas veces viniste, cuándo fue la última y lo último que creaste, ligados a ese código. Ni nombre ni correo.',
          'Quien pasa un año sin volver queda en el olvido. Quien lo pide también, al instante. Nada de esto va a las copias de seguridad, y abrir esta página no cuenta como visita.',
        ],
        quadro: 'Lo que el sitio recuerda de ti ahora', vezes: 'visitas', ultima: 'última', criou: 'último objeto',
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
          objeto: 'Cuál de los objetos en órbita es el tuyo.',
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
          'Quien responde por este sitio soy yo, João Pedro Gonçalves. La LGPD, la ley brasileña de protección de datos, te garantiza en su artículo 18 saber qué guarda el sitio sobre ti y con quién se compartió, corregirlo, borrarlo y reclamar ante la ANPD, la agencia que se encarga del tema.',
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
    descricaoPagina: 'João Pedro Gonçalves 的作品集：AI、机器学习与 MLOps。在这个 3D 系统里，你可以创造围绕奇点运行的物体。',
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
    agoraMenos: '6 分钟前',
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
          '一个 cookie 里存着一个随机代码。网站靠它知道你又回来了，并挑选欢迎语。服务器上保存的是你来过几次、上次是什么时候、最后创造了什么，都只与这个代码相连。没有姓名，也没有邮箱。',
          '一年没有再来的人会被忘掉。提出要求的人也会，而且立刻生效。这些都不会进入备份，打开这个页面也不算一次造访。',
        ],
        quadro: '本站此刻记得的关于你的事', vezes: '造访次数', ultima: '上次造访', criou: '最后创造的物体',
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
          objeto: '轨道上哪个物体是你的。',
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
          '负责这个网站的人是我，João Pedro Gonçalves。巴西的数据保护法 LGPD 第 18 条保障你有权知道本站保存了关于你的什么、与谁共享过，有权更正、删除，也有权向主管机构 ANPD 投诉。',
          '上面的方框已经可以显示并删除与你相关的内容。如果轨道上有物体涉及你，告诉我，我会把它撤下来。这件事和其他事情，都可以联系我：',
        ],
      },
    },
  },
};

/** CAPTCHA: tipo da interação + textos por idioma. Toda resposta passa. */
const CAPTCHA = {
  pt: [
    { pergunta: 'Selecione todas as imagens que contêm qualia.', comentario: 'Você viu o vermelho ou só processou 700 nm? Pode passar.' },
    { pergunta: 'Eu tenho experiência subjetiva.', comentario: 'Exatamente o que um zumbi filosófico diria. Aprovado mesmo assim.' },
    { pergunta: 'Você está sonhando agora?', opcoes: ['Sim', 'Não', 'Sou uma borboleta sonhando que é gente'], comentario: 'Descartes também não tinha certeza.' },
    { pergunta: 'Selecione as tábuas que ainda são do Navio de Teseu original.', comentario: 'Todas. Nenhuma. O navio continua sendo seu.' },
    { pergunta: 'Arraste até o ponto em que o monte de areia deixa de ser um monte.', comentario: 'Ninguém sabe. Você chutou com convicção, e isso é bem humano.' },
    { pergunta: 'Descreva como é ser um morcego.', comentario: 'Nagel também não conseguiu.' },
    { pergunta: 'Qual destas frases você entende de verdade?', comentario: 'O Quarto Chinês respondeu a mesma coisa.' },
    { pergunta: 'Este site existe quando ninguém está olhando?', comentario: 'Berkeley diz que não. Por sorte, você está olhando.' },
    { pergunta: 'Puxe a alavanca para enviar seu objeto ao trilho de cima.', comentario: 'Ninguém se feriu. Talvez uma melancia em outra linha do tempo.' },
    { pergunta: 'Selecione as fotos que provam que o mundo existia há mais de 5 minutos.', comentario: 'Russell diria que nenhuma prova isso. Mas confiamos em você.' },
  ],
  en: [
    { pergunta: 'Select all images that contain qualia.', comentario: 'Did you see red, or just process 700 nm? You may pass.' },
    { pergunta: 'I have subjective experience.', comentario: 'Exactly what a philosophical zombie would say. Approved anyway.' },
    { pergunta: 'Are you dreaming right now?', opcoes: ['Yes', 'No', 'I\'m a butterfly dreaming I\'m a person'], comentario: 'Descartes wasn\'t sure either.' },
    { pergunta: 'Select the planks that are still from the original Ship of Theseus.', comentario: 'All of them. None of them. The ship is still yours.' },
    { pergunta: 'Drag to the point where the heap of sand stops being a heap.', comentario: 'Nobody knows. You guessed with conviction, which is very human.' },
    { pergunta: 'Describe what it\'s like to be a bat.', comentario: 'Nagel couldn\'t either.' },
    { pergunta: 'Which of these sentences do you truly understand?', comentario: 'The Chinese Room gave the same answer.' },
    { pergunta: 'Does this site exist when no one is looking?', comentario: 'Berkeley says no. Luckily, you\'re looking.' },
    { pergunta: 'Pull the lever to send your object to the upper track.', comentario: 'No one was hurt. Except maybe a watermelon in another timeline.' },
    { pergunta: 'Select the photos that prove the world existed more than 5 minutes ago.', comentario: 'Russell would say none of them do. But we trust you.' },
  ],
  es: [
    { pergunta: 'Selecciona todas las imágenes que contengan qualia.', comentario: '¿Viste el rojo o solo procesaste 700 nm? Puedes pasar.' },
    { pergunta: 'Tengo experiencia subjetiva.', comentario: 'Justo lo que diría un zombi filosófico. Aprobado de todos modos.' },
    { pergunta: '¿Estás soñando ahora mismo?', opcoes: ['Sí', 'No', 'Soy una mariposa que sueña que es persona'], comentario: 'Descartes tampoco estaba seguro.' },
    { pergunta: 'Selecciona las tablas que aún son del Barco de Teseo original.', comentario: 'Todas. Ninguna. El barco sigue siendo tuyo.' },
    { pergunta: 'Arrastra hasta el punto en que el montón de arena deja de ser un montón.', comentario: 'Nadie lo sabe. Elegiste con convicción, y eso es muy humano.' },
    { pergunta: 'Describe cómo es ser un murciélago.', comentario: 'Nagel tampoco pudo.' },
    { pergunta: '¿Cuál de estas frases entiendes de verdad?', comentario: 'La Habitación China respondió lo mismo.' },
    { pergunta: '¿Este sitio existe cuando nadie lo está mirando?', comentario: 'Berkeley dice que no. Por suerte, tú lo estás mirando.' },
    { pergunta: 'Tira de la palanca para enviar tu objeto a la vía de arriba.', comentario: 'Nadie salió herido. Salvo quizá una sandía en otra línea temporal.' },
    { pergunta: 'Selecciona las fotos que prueban que el mundo existía hace más de 5 minutos.', comentario: 'Russell diría que ninguna lo prueba. Pero confiamos en ti.' },
  ],
  'zh-Hans': [
    { pergunta: '请选择所有包含感质的图片。', comentario: '你看到的是红色，还是只处理了700纳米的光？可以通过。' },
    { pergunta: '我拥有主观体验。', comentario: '哲学僵尸也会这么说。不过还是通过了。' },
    { pergunta: '你现在是在做梦吗？', opcoes: ['是', '否', '我是一只梦见自己是人的蝴蝶'], comentario: '庄子也不确定。' },
    { pergunta: '请选出仍属于原来那艘忒修斯之船的木板。', comentario: '全部都是。全部都不是。船还是你的。' },
    { pergunta: '拖动到沙堆不再是沙堆的那一点。', comentario: '没人知道。你答得很笃定，这很像人类。' },
    { pergunta: '描述一下作为一只蝙蝠是什么感觉。', comentario: '内格尔也没做到。' },
    { pergunta: '以下哪句话你真正理解？', comentario: '中文屋也是这么回答的。' },
    { pergunta: '没人看的时候，这个网站还存在吗？', comentario: '贝克莱说不存在。幸好你在看。' },
    { pergunta: '拉动拉杆，把你的物体送到上面的轨道。', comentario: '没有人受伤。也许另一条时间线上的一个西瓜除外。' },
    { pergunta: '请选出能证明世界在五分钟前就已存在的照片。', comentario: '罗素会说哪张都证明不了。但我们相信你。' },
  ],
};

/** Opções do Quarto Chinês: em chinês para pt/en/es; em hindi (devanágari) na versão zh. */
const QUARTO = {
  chines: [{ texto: '我在一个房间里。', lang: 'zh-Hans' }, { texto: '我不懂中文。', lang: 'zh-Hans' }, { texto: '这句话是对的。', lang: 'zh-Hans' }],
  hindi: [{ texto: 'मैं एक कमरे में हूँ।', lang: 'hi' }, { texto: 'मुझे हिंदी नहीं आती।', lang: 'hi' }, { texto: 'यह वाक्य सही है।', lang: 'hi' }],
};

export const TIPOS_CAPTCHA = ['qualia', 'checkbox', 'sonho', 'teseu', 'sorites', 'morcego', 'quarto', 'berkeley', 'bonde', 'russell'];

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
    obsceno: 'Nem no Gênesis criaram isso. Projetos decentes, porém, eu topo.',
    dismiss: 'Sem criar nada hoje? Tudo bem. Quando quiser criar algo de verdade, estou aqui.',
    limite_ip: 'Até Deus descansou no sétimo dia. Volte em uma hora, ou fale comigo agora.',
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
    obsceno: 'Not even Genesis created that. Decent projects, though, I\'m in.',
    dismiss: 'Not creating anything today? That\'s fine. When you want to create something real, I\'m here.',
    limite_ip: 'Even God rested on the seventh day. Come back in an hour, or talk to me now.',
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
    obsceno: 'Ni en el Génesis crearon eso. Proyectos decentes, en cambio, me apunto.',
    dismiss: '¿Nada que crear hoy? Está bien. Cuando quieras crear algo de verdad, aquí estoy.',
    limite_ip: 'Hasta Dios descansó el séptimo día. Vuelve en una hora, o háblame ahora.',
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
    obsceno: '创世记里都没造过这个。正经项目的话，我很乐意。',
    dismiss: '今天什么都不创造？没关系。想做点真东西的时候，我在这里。',
    limite_ip: '连上帝第七天都要安息。一小时后再来，或者现在就联系我。',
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
