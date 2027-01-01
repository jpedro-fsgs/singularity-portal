// A tela do ritual: enquanto o objeto novo surge e se apresenta na cena (nascimento.js), a página sai da frente e ficam só o nome,
// a órbita que o espera e um botão. O primeiro clique o manda para a órbita, e o segundo traz a página de volta sem esperar a chegada.
const pegar = (id) => document.getElementById(id);

/** Resolve quando o objeto chega à órbita, ou antes, se a pessoa pedir. `objeto` já precisa estar na cena. */
export async function celebrar({ cena, objeto, t, idioma }) {
  const dialogo = pegar('ritual'), fase = pegar('ritual-fase'), nome = pegar('ritual-nome'), orbita = pegar('ritual-orbita'), botao = pegar('ritual-seguir');
  const { raio, volta } = cena.orbitaDe(objeto.id), numero = (n) => new Intl.NumberFormat(t.htmlLang, { maximumFractionDigits: 1 }).format(n);
  const ponto = Object.assign(document.createElement('span'), { className: 'alv-ponto', textContent: t.ponto });
  nome.replaceChildren(objeto.rotulos[idioma], ponto);
  orbita.textContent = t.ritual.orbita.replaceAll('{raio}', numero(raio)).replaceAll('{volta}', numero(volta));
  fase.textContent = t.ritual.surgindo; botao.textContent = t.ritual.seguir;
  dialogo.classList.remove('ritual--nascido', 'ritual--a-caminho');
  document.documentElement.classList.add('em-ritual');
  dialogo.showModal();
  botao.focus({ preventScroll: true });

  let aCaminho = false, pular;
  const pulou = new Promise((f) => { pular = f; });
  const { partir, fim } = cena.apresentar(objeto.id, {
    aoNascer() { fase.textContent = t.ritual.existe; dialogo.classList.add('ritual--nascido'); },
    aoPartir() { aCaminho = true; fase.textContent = t.ritual.caminho; botao.textContent = t.ritual.voltar; dialogo.classList.add('ritual--a-caminho'); },
  });
  const seguir = (ev) => { ev.preventDefault(); if (aCaminho) pular(); else partir(); };
  botao.addEventListener('click', seguir);
  dialogo.addEventListener('cancel', seguir); // Esc
  await Promise.race([fim, pulou]);
  botao.removeEventListener('click', seguir);
  dialogo.removeEventListener('cancel', seguir);
  document.documentElement.classList.remove('em-ritual');
  dialogo.close();
}
