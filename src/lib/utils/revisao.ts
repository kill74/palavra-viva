/**
 * Revisão otimista do estado pedagógico.
 *
 * Não é uma versão de formato nem um número de esquema: é uma impressão
 * digital dos dados da turma, usada como ETag para detetar escritas
 * concorrentes entre abas da mesma professora.
 */
import { sha256 } from '@noble/hashes/sha2.js';
import type { EstadoDados } from '#lib/repositorios/tipo';

/** Conteúdo canónico: exclui campos de validação derivados e ordena as coleções. */
function conteudo(estado: EstadoDados): unknown {
  return {
    criancas: [...estado.criancas].sort((a, b) => a.id.localeCompare(b.id)),
    recursos: [...estado.recursos].sort((a, b) => a.id.localeCompare(b.id)),
    sessoes: [...estado.sessoes].sort((a, b) => a.id.localeCompare(b.id)),
    escritas: [...estado.escritas].sort((a, b) => a.id.localeCompare(b.id))
  };
}

/** Devolve o ETag (com aspas, como exige RFC 7232) de um estado. */
export function etagEstado(estado: EstadoDados): string {
  const bytes = new TextEncoder().encode(JSON.stringify(conteudo(estado)));
  const hash = Array.from(sha256(bytes), (b) => b.toString(16).padStart(2, '0')).join('');
  return `"${hash}"`;
}

/**
 * Compara um `If-Match` recebido com o ETag atual. Curinga `*` é aceite.
 *
 * Um cabeçalho ausente NÃO autoriza a escrita: sem ele, um cliente podia
 * sobrescrever o estado mesmo depois de outra aba ter alterado os dados,
 * contrariando o contrato de revisão otimista (412 + estado vencedor).
 */
export function correspondeEtag(ifMatch: string | null, atual: string): boolean {
  if (!ifMatch?.trim()) return false;
  return ifMatch.trim() === '*' || ifMatch.trim() === atual;
}
