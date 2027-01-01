// O conteúdo da página: os textos do código, com o que o dono mudou pelo painel por cima.
// Cada mudança é um caminho e um valor: { "tagline.pt": "…", "contato.email": "…", "projetos": […] }.
// O que pode mudar, e quanto cabe em cada campo, está em catalogo.js.
import { CAPTCHAS, DESENHOS } from './captchas.js';
import { CONTATO, IDENTIDADE, LINKS_PROJETOS, PAGINA } from './config.js';
import { IDIOMAS, textos } from './i18n.js';

export const RASCUNHO = 'sp:rascunho'; // no localStorage: { base, mudancas } que o painel ainda não publicou

/** O que está no ar. O servidor põe no HTML (server/painel/pagina.js), para a página já nascer certa. */
export function mudancasNoAr() {
  const meta = document.querySelector('meta[name="sp:mudancas"]');
  return meta ? JSON.parse(meta.content) : {};
}
/** O que o dono ainda não publicou, deste navegador. */
export function mudancasDoRascunho() {
  try { return JSON.parse(localStorage.getItem(RASCUNHO))?.mudancas ?? {}; } catch { return {}; } // sem storage, ou com lixo nele
}

/** Cópia de `alvo` com `valor` no fim do caminho. Um caminho que não existe não muda nada. */
function trocar(alvo, [nome, ...resto], valor) {
  if (Object(alvo) !== alvo || !Object.hasOwn(alvo, nome)) return alvo;
  const copia = Array.isArray(alvo) ? [...alvo] : { ...alvo };
  copia[nome] = resto.length ? trocar(alvo[nome], resto, valor) : valor;
  return copia;
}

/** Os projetos do código, no formato que o painel edita: cada um com os textos dos 4 idiomas. */
export const projetosOriginais = () => textos('pt').projetos.map(({ slug }, i) => {
  const emCada = (campo) => Object.fromEntries(IDIOMAS.map((idioma) => [idioma, textos(idioma).projetos[i][campo]]));
  return { slug, link: LINKS_PROJETOS[slug] ?? '', visivel: true, titulo: emCada('titulo'), descricao: emCada('descricao'), tags: emCada('tags') };
});

/** As seções do aviso de privacidade que vêm do código, na ordem dele. Os textos de cada uma estão em textos().privacidade, com este nome. */
export const PARTES = ['escrita', 'visitas', 'ip', 'navegador', 'ausentes', 'direitos'];
export const partesOriginais = () => PARTES.map((slug) => ({ slug, visivel: true }));

/** Os botões de contato, só os preenchidos: o rótulo e os atributos do link. */
export const contatos = ({ email, github, linkedin }) => [
  email && { rotulo: 'email.sh', href: `mailto:${email}` },
  github && { rotulo: 'github.sh ↗', href: github, target: '_blank', rel: 'noopener' },
  linkedin && { rotulo: 'linkedin.sh ↗', href: linkedin, target: '_blank', rel: 'noopener' },
].filter(Boolean);

/** Os lugares em que os textos citam o dono. O nome vem de um campo só, e trocá-lo muda todos (ver `podem`, em catalogo.js). */
export const DO_NOME = ['{nome}', '{assinatura}'];
export const assinaturaDe = ({ completo }) => completo.toLocaleLowerCase('pt-BR');
const CITAM = [['descricaoPagina'], ['privacidade', 'direitos', 'texto']];

/** Tudo o que a página mostra num idioma. Uma mudança null, que só existe no rascunho, vale o original. */
export function montarConteudo(mudancas, idioma) {
  let t = textos(idioma);
  const identidade = { ...IDENTIDADE }, contato = { ...CONTATO }, pagina = { ...PAGINA }, doIdioma = `.${idioma}`;
  for (const [chave, valor] of Object.entries(mudancas)) {
    if (valor === null) continue;
    if (chave.startsWith('contato.')) contato[chave.slice('contato.'.length)] = valor;
    else if (chave.startsWith('identidade.')) identidade[chave.slice('identidade.'.length)] = valor;
    else if (chave.startsWith('pagina.')) pagina[chave.slice('pagina.'.length)] = valor;
    else if (chave.endsWith(doIdioma)) t = trocar(t, chave.slice(0, -doIdioma.length).split('.'), valor);
  }
  const citar = (texto) => texto.replace(/\{(nome|assinatura)\}/g, (_, qual) => (qual === 'nome' ? identidade.completo : assinaturaDe(identidade)));
  for (const campo of ['titulo', 'previaTitulo']) pagina[campo] = citar(pagina[campo]);
  for (const caminho of CITAM) { const valor = caminho.reduce((o, nome) => o[nome], t); t = trocar(t, caminho, Array.isArray(valor) ? valor.map(citar) : citar(valor)); }
  const projetos = (mudancas.projetos ?? projetosOriginais()).filter((p) => p.visivel)
    .map(({ slug, link, titulo, descricao, tags }) => ({ slug, link, titulo: titulo[idioma], descricao: descricao[idioma], tags: tags[idioma] }));
  // as que o dono criou trazem os próprios textos; as do código, só o lugar e se aparecem
  const partes = (mudancas['privacidade.partes'] ?? partesOriginais()).filter((p) => p.visivel)
    .map(({ slug, titulo, texto }) => (titulo ? { slug, titulo: titulo[idioma], texto: texto[idioma] } : { slug, ...t.privacidade[slug] }));
  // idem. Uma lista publicada por uma versão antiga pode citar um que o código não tem mais
  const captchas = (mudancas.captchas ?? CAPTCHAS.map(({ slug, ligado }) => ({ slug, visivel: ligado }))).filter((c) => c.visivel).map((c) => {
    if (!c.titulo) { const doCodigo = CAPTCHAS.find(({ slug }) => slug === c.slug); return doCodigo && { slug: c.slug, gesto: doCodigo.gesto, desenho: DESENHOS[c.slug], ...t.captcha[c.slug] }; }
    return { slug: c.slug, gesto: c.gesto, desenho: c.desenho, titulo: c.titulo[idioma], pergunta: c.pergunta[idioma], opcoes: c.opcoes[idioma], comentario: c.comentario[idioma] };
  }).filter(Boolean);
  return { t, identidade, contato, pagina, projetos, partes, captchas };
}
