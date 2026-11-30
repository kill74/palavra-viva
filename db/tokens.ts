/**
 * Hash de tokens opacos.
 *
 * A base de dados guarda apenas este valor: mesmo com acesso de leitura ao
 * ficheiro SQLite ou a um backup, ninguém consegue usar um token de
 * recuperação ainda válido. O token original só existe no email e na memória
 * do pedido que o gerou.
 */
import { sha256 } from '@noble/hashes/sha2.js';

export function hashToken(token: string): string {
  const bytes = new TextEncoder().encode(token);
  return Array.from(sha256(bytes), (b) => b.toString(16).padStart(2, '0')).join('');
}
