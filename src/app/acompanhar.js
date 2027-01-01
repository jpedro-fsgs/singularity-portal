// Apontar para um objeto da cena mostra o nome dele, e clicar leva a câmera até lá: ela passa a acompanhar a órbita.
// Sem mouse dá no mesmo: os botões do alto da tela vão de um objeto a outro e dizem o nome de cada um.
const FOLGA = 8, FOLGA_DO_DEDO = 16; // px em volta do objeto em que ainda vale: o dedo é maior que a seta
const ESCAPA = 80;   // px que o objeto pode se afastar do mouse parado sem perder o nome: ele não para de andar
const LEITURA = 3000; // ms em que o nome fica, por mais longe que ele vá: com a câmera acompanhando um, os outros cruzam a tela depressa
const SAIDA = 24;    // px que o mouse se afasta do objeto até perder o nome: cobre o vão entre os dois
const TREMOR = 10;   // px que a mão mexe sem querer. Entre apertar e soltar, mais que isto não é clique
const MARGEM = 8;    // px entre a mira, o nome e a beira da tela
const COM_DONO = 'a, button, input, textarea, .orbita__painel, .tela--nave'; // ali o clique é de outra coisa. Na nave, o vidro cobre a cena

/** @param {{ cena: () => object | null }} o a cena em uso, ou null na versão leve */
export function criarAcompanhar({ cena, t, idioma }) {
  const pegar = (id) => document.getElementById(id);
  const area = pegar('conteudo'), controles = pegar('orbita'), ver = pegar('orbita-ver'), painel = pegar('orbita-painel'), proximo = pegar('orbita-proximo');
  const mira = pegar('mira'), moldura = pegar('mira-moldura'), etiqueta = pegar('mira-etiqueta'), dica = pegar('mira-dica');
  let apontado = null, mouse = null, contato = null, aperto = null; // contato: onde e quando o mouse esteve por último em cima do apontado, ou do nome dele

  const nomeDe = ({ id, rotulos, daSessao }) => `${rotulos ? rotulos[idioma] : t.orbita.solidos[id]}${daSessao ? ` · ${t.seuObjeto}` : ''}`;
  const corpo = (id) => cena().corpos().find((c) => c.id === id);
  const distancia = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  // ── apontar ──────────────────────────────────────────────────────────────
  function apontar(id) {
    if (id === apontado) return;
    apontado = id;
    cena()?.apontar(id);
    area.classList.toggle('apontando', !!id);
    mira.hidden = !id;
    if (!id) return;
    pegar('mira-nome').textContent = nomeDe(corpo(id));
    seguir();
  }

  /** Põe a mira em volta do objeto apontado. A cena chama a cada quadro, para os dois andarem juntos. */
  function seguir() {
    if (!apontado) return;
    const lugar = cena().lugarDe(apontado);
    if (!lugar || (distancia(lugar, mouse) > lugar.raio + ESCAPA && performance.now() > contato.quando + LEITURA && !noNome(mouse))) { apontar(null); return; }
    const [x, y, longe] = [lugar.x, lugar.y, lugar.raio + MARGEM].map(Math.round), { offsetWidth: largura, offsetHeight: altura } = etiqueta; // px inteiros: a mira é de linhas finas
    const sobra = innerWidth / 2 - largura / 2 - MARGEM; // o nome não sai da tela, mesmo com o objeto na beira
    const lado = Math.min(Math.max(x - innerWidth / 2, -sobra), sobra) + innerWidth / 2 - x;
    const embaixo = y + longe + MARGEM + altura < mira.parentElement.clientHeight;
    moldura.style.width = moldura.style.height = `${2 * longe}px`;
    mira.style.transform = `translate(${x}px, ${y}px)`;
    etiqueta.style.transform = `translate(calc(-50% + ${lado}px), ${embaixo ? `${longe + MARGEM}px` : `calc(-100% - ${longe + MARGEM}px)`})`;
  }

  const daCena = (ev) => cena() && !ev.target.closest(COM_DONO);
  /** Em cima do próprio nome, ele continua ali: dá para levar o mouse até o que se quer ler. */
  const noNome = ({ x, y }) => { const r = etiqueta.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; };

  /**
   * O objeto anda e a mão treme: quando a pessoa acaba de ler o nome, ele já não está debaixo do mouse. O nome só cai se ela sair
   * de propósito. Senão, o clique dela daria no vazio, ou no `outro` que passava ali.
   */
  function segura(outro) {
    const lugar = cena().lugarDe(apontado);
    return !!lugar && (outro ? distancia(mouse, contato) <= TREMOR : distancia(mouse, lugar) <= distancia(contato, lugar) + SAIDA);
  }

  area.addEventListener('pointermove', (ev) => {
    if (ev.pointerType === 'touch') return; // o dedo só toca
    mouse = { x: ev.clientX, y: ev.clientY };
    if (!daCena(ev)) { apontar(null); return; } // se o nome cobria um link, ele aparece
    const id = apontado && noNome(mouse) ? apontado : cena().achar(mouse.x, mouse.y, FOLGA);
    if (apontado && id !== apontado && segura(id)) return;
    contato = { ...mouse, quando: performance.now() };
    apontar(id);
  });
  area.addEventListener('pointerleave', () => apontar(null));
  addEventListener('scroll', () => apontar(null), { passive: true }); // o que está debaixo do mouse mudou sem ele mexer
  area.addEventListener('pointerdown', (ev) => {
    const dedo = ev.pointerType === 'touch';
    if (dedo) apontar(null);
    aperto = { x: ev.clientX, y: ev.clientY, folga: dedo ? FOLGA_DO_DEDO : FOLGA };
  });
  area.addEventListener('click', (ev) => {
    if (!aperto || !daCena(ev) || distancia({ x: ev.clientX, y: ev.clientY }, aperto) > TREMOR) return;
    const id = apontado ?? cena().achar(ev.clientX, ev.clientY, aperto.folga);
    if (id) acompanhar(id);
  });

  // ── acompanhar ───────────────────────────────────────────────────────────
  function acompanhar(id) {
    dica.hidden = true; // já sabe
    cena().focar(id);
  }
  function passar(passo) {
    const lista = cena().corpos(), atual = lista.findIndex((c) => c.id === cena().foco);
    acompanhar(lista[(atual + passo + lista.length) % lista.length].id);
  }
  ver.addEventListener('click', () => acompanhar(cena().corpos()[0].id));
  pegar('orbita-anterior').addEventListener('click', () => passar(-1));
  proximo.addEventListener('click', () => passar(1));
  pegar('orbita-soltar').addEventListener('click', () => cena().focar(null));
  pegar('status-sessao').addEventListener('click', () => { // de novo no botão, e a câmera vai ao seguinte dos objetos dela
    const meus = cena()?.corpos().filter((c) => c.daSessao) ?? [];
    if (meus.length) acompanhar(meus[(meus.findIndex((c) => c.id === cena().foco) + 1) % meus.length].id);
  });
  document.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape' || ev.isComposing || document.querySelector('dialog[open]')) return;
    if (apontado) apontar(null); else if (cena()?.foco) cena().focar(null);
  });

  return {
    seguir,
    /** A câmera foi até um objeto, ou voltou à visão aberta (null), a pedido de quem for. */
    focou(id) {
      const comFoco = controles.contains(document.activeElement), trocam = painel.hidden === !!id; // o botão e o painel tomam o lugar um do outro
      const nome = id ? `${t.orbita.acompanhando} · ${nomeDe(corpo(id))}` : '';
      ver.hidden = !!id;
      painel.hidden = !id;
      pegar('orbita-nome').textContent = pegar('orbita-aviso').textContent = nome;
      if (id) apontar(null);
      if (comFoco && trocam) (id ? proximo : ver).focus({ preventScroll: true });
    },
    /** Só há o que acompanhar com a cena no ar. */
    mostrar(sim) { controles.hidden = !sim; if (!sim) apontar(null); },
  };
}
