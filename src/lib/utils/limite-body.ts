/**
 * Limite de tamanho do corpo dos pedidos que aceitam uma cópia completa.
 *
 * O `validarCopia` rejeita ficheiros acima de 5 MB, mas `request.text()` lê
 * o corpo todo para memória antes dessa validação. Verificar o cabeçalho
 * primeiro evita que um pedido gigante esgote a memória do servidor.
 */
import { error } from '@sveltejs/kit';

export const LIMITE_BODY = 5 * 1024 * 1024;

/** Falha com 413 se o corpo anunciado excede o limite. */
export function exigirTamanho(request: Request): void {
  const cabeçalho = request.headers.get('content-length');
  if (!cabeçalho) return;
  const tamanho = Number(cabeçalho);
  if (Number.isFinite(tamanho) && tamanho > LIMITE_BODY) {
    error(413, 'O ficheiro é demasiado grande (máximo 5 MB).');
  }
}
