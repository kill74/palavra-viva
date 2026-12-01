/** Utilitários de segurança partilhados pela base de dados e pela autenticação. */
import { argon2idAsync } from '@noble/hashes/argon2.js';

const SAL_TAMANHO = 16;
const CHAVE_TAMANHO = 32;

// Argon2id: mínimo OWASP (19 MiB) com uma passagem extra. Os parâmetros ficam
// gravados no hash, pelo que contas antigas continuam a verificar com os
// valores originais (64 MB / 3 passagens / 4 lanes).
const ARGON_T = 3;
const ARGON_M = 19 * 1024;
const ARGON_P = 1;

// Parâmetros legados, mantidos apenas para verificar hashes antigos.
const PBKDF2_ITERACOES = 210_000;

// Cada Argon2id reserva ~19 MB. Sem fila, 30 logins em simultâneo pediriam
// centenas de MB de uma vez. Uma fila curta mantém o pico previsível.
const ambiente = globalThis as {
  process?: { env?: Record<string, string | undefined> };
  Deno?: { env?: { get(nome: string): string | undefined } };
};
const configurado = Number(
  ambiente.process?.env?.PALAVRA_VIVA_HASH_MAX ??
    ambiente.Deno?.env?.get?.('PALAVRA_VIVA_HASH_MAX') ?? 4
);
const LIMITE_HASHES = Number.isInteger(configurado) && configurado > 0 ? configurado : 4;

/** Fila com concorrência limitada, timeout e contrapressão. */
export interface HashQueue {
  executar<T>(operacao: () => Promise<T>): Promise<T>;
}

const TEMPO_LIMITE_MS = 15_000;
const MAX_AGUARDANDO = 100;

export class FilaHashesMemoria implements HashQueue {
  private ativos = 0;
  private readonly aguardando: Array<() => void> = [];

  async executar<T>(operacao: () => Promise<T>): Promise<T> {
    if (this.aguardando.length >= MAX_AGUARDANDO) {
      throw new Error('Demasiados pedidos de autenticação. Tenta novamente mais tarde.');
    }
    if (this.ativos >= LIMITE_HASHES) {
      await new Promise<void>((liberar) => this.aguardando.push(liberar));
    }
    this.ativos++;
    try {
      return await Promise.race([
        operacao(),
        new Promise<never>((_, rejeitar) =>
          setTimeout(() => rejeitar(new Error('A verificação demorou demasiado.')), TEMPO_LIMITE_MS)
        )
      ]);
    } finally {
      this.ativos--;
      this.aguardando.shift()?.();
    }
  }
}

/** Instância partilhada. Substituir aqui na migração para serviço comum. */
export const filaHashes: HashQueue = new FilaHashesMemoria();

function paraBase64(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes));
}

function deBase64(texto: string): Uint8Array {
  return Uint8Array.from(atob(texto), (c) => c.charCodeAt(0));
}

function comparaConstante(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diferenca = 0;
  for (let i = 0; i < a.length; i++) diferenca |= a[i] ^ b[i];
  return diferenca === 0;
}

/** Cria um hash Argon2id com sal aleatório: `argon2id$t$m$p$salt$hash`. */
export async function hashPassword(password: string): Promise<string> {
  const sal = crypto.getRandomValues(new Uint8Array(SAL_TAMANHO));
  const chave = await filaHashes.executar(() => argon2idAsync(password, sal, {
    t: ARGON_T,
    m: ARGON_M,
    p: ARGON_P,
    dkLen: CHAVE_TAMANHO,
    maxmem: ARGON_M * 2 * 1024,
    asyncTick: 10
  }));
  return `argon2id$${ARGON_T}$${ARGON_M}$${ARGON_P}$${paraBase64(sal)}$${paraBase64(chave)}`;
}

/**
 * Verifica uma password. Aceita os formatos Argon2id e PBKDF2 (legado),
 * para não deslogar contas criadas antes desta atualização.
 */
export async function verificarPassword(password: string, guardado: string): Promise<boolean> {
  const partes = guardado.split('$');
  if (partes[0] === 'argon2id' && partes.length === 6) {
    const t = Number(partes[1]);
    const m = Number(partes[2]);
    const p = Number(partes[3]);
    if (![t, m, p].every(Number.isInteger) || t < 1 || m < 8 || p < 1) return false;
    const sal = deBase64(partes[4]);
    const esperado = deBase64(partes[5]);
    const obtido = await filaHashes.executar(() => argon2idAsync(password, sal, {
      t, m, p, dkLen: esperado.length, maxmem: m * 2 * 1024, asyncTick: 10
    }));
    return comparaConstante(obtido, esperado);
  }
  if (partes[0] === 'pbkdf2' && partes.length === 3) {
    const sal = deBase64(partes[1]);
    const esperado = deBase64(partes[2]);
    const obtido = await filaHashes.executar(() => derivarPbkdf2(password, sal));
    return comparaConstante(obtido, esperado);
  }
  return false;
}

/** Hash legado, usado apenas na verificação de contas antigas. */
async function derivarPbkdf2(password: string, sal: Uint8Array): Promise<Uint8Array> {
  const material = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: new Uint8Array(sal), iterations: PBKDF2_ITERACOES, hash: 'SHA-256' },
    material,
    CHAVE_TAMANHO * 8
  );
  return new Uint8Array(bits);
}

/**
 * Hash "dummy" com os mesmos parâmetros das contas reais.
 *
 * É usado quando o email não existe, para que a verificação de credenciais
 * tenha sempre o mesmo custo computacional. Sem isto, um atacante podia
 * enumerar contas (inclusive de crianças) pelo tempo de resposta: uma conta
 * inexistente devolvia o erro em ~1 ms contra ~200 ms de uma conta real.
 * O hash é criado uma vez por processo e nunca é gravado na base de dados.
 */
let hashFalso: Promise<string> | undefined;

export function verificarPasswordFantasma(password: string): Promise<boolean> {
  hashFalso ??= hashPassword(crypto.randomUUID());
  return hashFalso.then((guardado) => verificarPassword(password, guardado));
}

/**
 * Compara dois textos em tempo constante, independentemente de onde estão
 * as diferenças. Usado em segredos partilhados (código de convite, códigos
 * de recuperação) para não revelar o valor por medição do tempo de resposta.
 */
export function comparaConstanteTexto(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diferenca = 0;
  for (let i = 0; i < a.length; i++) diferenca |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diferenca === 0;
}

/**
 * Normaliza um endereço de email antes de qualquer pesquisa ou comparação.
 * Centralizar esta regra evita que um chamador esqueça `trim` ou a caixa e
 * crie contas duplicadas. A localização `pt-PT` é deliberada: o código de
 * teclado português usa caracteres como `ç` e `ã` também em domínios IDN.
 * Não usar em `chaveLimitador`: ali o identificador também pode ser um IP.
 */
export function normalizarEmail(email: string): string {
  return email.trim().toLocaleLowerCase('pt-PT');
}

/** Identificador opaco para sessões e contas. */
export function idSeguro(): string {
  return crypto.randomUUID();
}
