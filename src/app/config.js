// O que vale enquanto o dono não muda nada pelo painel (/admin). Lá, tudo isto se edita sem mexer no código.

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

// Aba do navegador e prévia de link. Iguais aos do index.html, porque as redes sociais só leem o HTML.
export const PAGINA = {
  titulo: 'joão pedro gonçalves. · Singularity Portal',
  previaTitulo: 'joão pedro gonçalves.',
  previaDescricao: 'IA, ML e MLOps, do modelo ao contêiner. E um universo onde você cria alguma coisa.',
};
