// O que vale enquanto o dono não muda nada pelo painel (/admin). Lá, tudo isto se edita sem mexer no código.

// Quem é o dono do site.
export const IDENTIDADE = {
  nome: 'João Pedro',                          // depois de "Oi, sou"
  completo: 'João Pedro Gonçalves',            // em minúsculas e com o ponto, é a assinatura
  curto: 'jp',                                 // [jp] na barra, jp@nave nos comandos
};

// Links de contato. Só os preenchidos aparecem.
export const CONTATO = {
  email: '',                                   // ex.: 'voce@dominio.com'
  github: 'https://github.com/jpedro-fsgs',
  linkedin: '',                                // ex.: 'https://www.linkedin.com/in/…'
};

// Links dos projetos (opcional). Sem link, o card é só leitura.
export const LINKS_PROJETOS = {
  'singularity-portal': '',
  hermes: '',
  goiasfomento: '',
  nexolab: '',
};

// O dia que a página de privacidade mostra em "Atualizado em": o da última mudança dos textos dela em i18n.js. Mudou lá, mude aqui
// (um teste cobra). O que o dono publica pelo painel conta sozinho.
export const PRIVACIDADE_EM = Date.UTC(2026, 11, 25, 12); // meio-dia: o mesmo dia em quase todo fuso

// Aba do navegador e prévia de link. {nome} e {assinatura} vêm da IDENTIDADE (ver montarConteudo, em conteudo.js). Trocadas, ficam iguais às do index.html.
export const PAGINA = {
  titulo: '{assinatura}. · Singularity Portal',
  previaTitulo: '{assinatura}.',
  previaDescricao: 'IA, ML e MLOps, do modelo ao contêiner. E um universo onde você cria alguma coisa.',
  previaImagem: '',                            // vazia: a do site, public/og/singularity-portal.jpg
};
