/**
 * Proteção CSRF para pedidos que alteram estado.
 *
 * O SvelteKit verifica `Origin` apenas em pedidos de formulário. Um site
 * externo pode enviar `fetch(..., { method: 'POST', credentials: 'include',
 * headers: { 'Content-Type': 'application/json' } })` e alterar dados da
 * vítima sem passar essa verificação. Esta guarda cobre todos os métodos que
 * alteram estado, independentemente do `Content-Type`.
 *
 * Browser com `credentials: 'include'` envia sempre `Origin`; pedidos sem
 * `Origin` (curl, CLI, servidor-a-servidor) não são bloqueados, porque não
 * podem ser forjados por um site na origem da vítima.
 */
import { error } from '@sveltejs/kit';
import { eModoServidor, origemConfigurada } from '../ambiente-servidor.ts';

const METODOS_COM_EFEITO = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/** Normaliza uma origem para comparação (sem barra final, minúsculas). */
function normalizar(valor: string): string {
  try {
    const url = new URL(valor);
    return `${url.protocol}//${url.host.toLowerCase()}`;
  } catch {
    return '';
  }
}

/**
 * Devolve `true` quando o pedido é permitido.
 *
 * @param metodo método HTTP
 * @param origemPedido valor do header `Origin`, se presente
 * @param urlOrigem origem derivada do URL do pedido (fallback em desenvolvimento)
 */
export function origemPermitida(
  metodo: string,
  origemPedido: string | null,
  urlOrigem: string
): boolean {
  if (!METODOS_COM_EFEITO.has(metodo.toUpperCase())) return true;
  if (!origemPedido) return true;

  const enviada = normalizar(origemPedido);
  if (!enviada) return false;

  const configurada = origemConfigurada();
  // No servidor nunca derivamos a origem do pedido: o header `Host` pode
  // ser manipulado por um proxy e virar um vetor de CSRF. Na build estática
  // não há estado protegido, pelo que o fallback é inofensivo.
  const esperada = normalizar(configurada ?? (eModoServidor() ? '' : urlOrigem));
  return Boolean(esperada) && enviada === esperada;
}

/** Guarda para uso no `handle` do SvelteKit. Lança 403 quando a origem é externa. */
export function exigirOrigem(
  metodo: string,
  origemPedido: string | null,
  urlOrigem: string
): void {
  if (!origemPermitida(metodo, origemPedido, urlOrigem)) {
    error(403, 'Origem do pedido não permitida.');
  }
}
