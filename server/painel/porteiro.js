// Quem chega ao painel. Ele não tem senha: quem o protege é a rede. Mora numa porta só dele, que por padrão só esta máquina
// alcança, e o Tailscale leva até ela quem é da rede do dono. Aqui fica a segunda tranca, para um descuido na configuração não o abrir a todos:
//   - o endereço de quem pede tem de ser desta máquina ou do Tailscale;
//   - o nome pelo qual ele chama também. Sem isso, um site qualquer apontaria um domínio dele para 127.0.0.1 e leria o painel pelo navegador do dono;
//   - o que vem da internet pelo Tailscale Funnel não entra.
// O vite.config.js usa este módulo no `npm run dev`, e por isso ele não depende de nada do servidor.
import { BlockList, isIP } from 'node:net';

const DAQUI = ['127.0.0.0/8', '::1/128'], TAILSCALE = ['100.64.0.0/10', 'fd7a:115c:a1e0::/48'];

const familia = (ip) => `ipv${isIP(ip)}`;
/** "10.0.0.0/8" ou um endereço só. Lança se não for nem um nem outro. */
function acrescentar(lista, rede) {
  const [ip, bits, ...resto] = rede.split('/'), maximo = isIP(ip) === 4 ? 32 : 128;
  if (!isIP(ip) || resto.length || (bits !== undefined && !(/^\d{1,3}$/.test(bits) && Number(bits) >= 1 && Number(bits) <= maximo))) throw new Error(`${rede} não é um endereço nem uma rede (ex.: 192.168.0.0/24).`);
  lista.addSubnet(ip, Number(bits ?? maximo), familia(ip));
}

/** O nome do cabeçalho Host, sem a porta. null se faltar ou não for um. */
function nomeDe(host) {
  const endereco = `http://${host}`;
  return host && !/[/?#@\\\s]/.test(host) && URL.canParse(endereco) ? new URL(endereco).hostname.replace(/^\[|\]$/g, '').replace(/\.$/, '') : null;
}
/** Nomes que só apontam para uma máquina da rede do dono. Um nome sem ponto é da rede local: ninguém registra um assim na internet. */
const deCasa = (nome) => !!isIP(nome) || !nome.includes('.') || nome.endsWith('.localhost') || nome.endsWith('.ts.net');

/**
 * `redes` e `nomes`: o que aceitar além do padrão (PAINEL_REDES e PAINEL_NOMES).
 * @returns {(req: import('node:http').IncomingMessage) => string | null} por que não deixar entrar, ou null
 */
export function criarPorteiro({ redes = [], nomes = [] } = {}) {
  const aceitas = new BlockList();
  for (const rede of [...DAQUI, ...TAILSCALE, ...redes]) acrescentar(aceitas, rede);
  return ({ socket, headers }) => {
    const ip = (socket.remoteAddress ?? '').replace(/^::ffff:(?=\d+\.)/i, ''), nome = nomeDe(headers.host);
    if (!isIP(ip) || !aceitas.check(ip, familia(ip))) return `O painel só atende esta máquina e o Tailscale, e o pedido veio de ${ip || 'um endereço desconhecido'}. Para aceitar outra rede, use PAINEL_REDES.`;
    if (headers['tailscale-funnel-request']) return 'O painel não atende pelo Tailscale Funnel, que é aberto à internet. Use o tailscale serve.';
    if (!nome || !(deCasa(nome) || nomes.includes(nome))) return `O painel não atende por este nome${nome ? `, ${nome}` : ''}. Para aceitar, use PAINEL_NOMES.`;
    return null;
  };
}
