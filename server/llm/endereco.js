// O endereço que o dono digita para um LLM próprio. A chave e o texto do visitante vão para lá em cada pedido:
// para fora da rede local, só por HTTPS, e nunca para onde as nuvens guardam as credenciais da máquina.
import { BlockList, isIP } from 'node:net';

const daRede = new BlockList(), proibidos = new BlockList();
for (const [ip, bits] of [['127.0.0.0', 8], ['10.0.0.0', 8], ['172.16.0.0', 12], ['192.168.0.0', 16], ['100.64.0.0', 10]]) daRede.addSubnet(ip, bits, 'ipv4');
daRede.addAddress('::1', 'ipv6');
daRede.addSubnet('fc00::', 7, 'ipv6');
proibidos.addSubnet('169.254.0.0', 16, 'ipv4');
proibidos.addSubnet('fe80::', 10, 'ipv6');
proibidos.addAddress('fd00:ec2::254', 'ipv6');

const NOME_LOCAL = /^[^.]+$|\.(local|localhost|internal|lan|home\.arpa)$/; // sem ponto: localhost, ou o nome de um contêiner vizinho
const ROTA = /\/(chat\/completions|responses|messages|embeddings|models)$/; // quem copia o endereço da documentação costuma trazer a rota junto

const lerNome = ({ hostname }) => { const nome = hostname.replace(/^\[|\]$/g, ''); return { nome, familia: { 4: 'ipv4', 6: 'ipv6' }[isIP(nome)] }; };
/** O endereço é desta máquina ou da rede em que ela está? */
export function daRedeDoDono(endereco) {
  const { nome, familia } = lerNome(new URL(endereco));
  return familia ? daRede.check(nome, familia) : NOME_LOCAL.test(nome);
}

/** { endereco } sem a barra do fim, ou { erro }: 'invalido', 'sem_https' ou 'proibido'. */
export function lerEndereco(texto) {
  const url = URL.canParse(texto) ? new URL(texto) : null;
  if (!url || !/^https?:$/.test(url.protocol) || url.username || url.password || url.search || url.hash) return { erro: 'invalido' };
  const { nome, familia } = lerNome(url);
  if (familia ? proibidos.check(nome, familia) : /^(metadata|instance-data)(\.|$)/.test(nome)) return { erro: 'proibido' };
  if (url.protocol === 'http:' && !daRedeDoDono(url)) return { erro: 'sem_https' };
  return { endereco: url.origin + url.pathname.replace(/\/+$/, '').replace(ROTA, '') };
}
