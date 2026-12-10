export type Tema = 'noite' | 'dia';
export function temaAtual(): Tema;
export function definirTema(tema: Tema | null): void;
/** Modo em data-borda: "selecao" | "acao" | "foco" | ausente (só hover). Devolve a função que desfaz. */
export function prepararBorda(el: HTMLElement): () => void;
export function aplicarBorda(raiz?: ParentNode): void;
export function observarBordas(raiz?: Element): () => void;
export function ativarBorda(el: HTMLElement, ativo?: boolean): void;
export interface OpcoesSingularidade {
  /** Namespace do three.js. Se omitido, o módulo faz import('three'). */
  THREE?: unknown;
  /** Imagens estáticas para quando não há WebGL ou three.js. */
  fallback?: { noite: string; dia: string };
  label?: string;
}
export function montarSingularidade(box: HTMLElement, opcoes?: OpcoesSingularidade): Promise<{ destroy(): void }>;
