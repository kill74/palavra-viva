/**
 * Limitador de tentativas.
 *
 * A implementação atual é em memória e serve uma única réplica (ver
 * docs/adr/0001-escala-horizontal.md). A interface permite trocar por uma
 * implementação partilhada sem alterar os chamadores.
 *
 * As chaves são hashed: nem o IP nem o email ficam em claro em memória,
 * logs ou mensagens de erro.
 */
import { sha256 } from '@noble/hashes/sha2.js';

export type TipoLimite = 'login' | 'registo' | 'recuperacao' | '2fa';

export type ResultadoLimite = {
  permitido: boolean;
  restantes: number;
  /** Segundos até a próxima tentativa, quando bloqueado. */
  reTentarEmSeg: number;
};

/** Contrato para implementações locais ou partilhadas. */
export interface RateLimiter {
  verificar(chave: string, agora?: number): ResultadoLimite;
  registarFalha(chave: string, agora?: number): void;
  limparSucesso(chave: string): void;
}

const JANELA_MS = 15 * 60 * 1000;
const LIMITE = 5;

type Tentativa = { em: number };

/** Janela deslizante em memória, com limpeza oportunista. */
export class LimitadorMemoria implements RateLimiter {
  private readonly tentativas = new Map<string, Tentativa[]>();

  verificar(chave: string, agora = Date.now()): ResultadoLimite {
    const anteriores = this.tentativas.get(chave) ?? [];
    const ativas = anteriores.filter((t) => t.em > agora - JANELA_MS);
    if (ativas.length !== anteriores.length) {
      if (ativas.length === 0) this.tentativas.delete(chave);
      else this.tentativas.set(chave, ativas);
    }
    const restantes = Math.max(0, LIMITE - ativas.length);
    const maisAntiga = ativas[0]?.em;
    return {
      permitido: restantes > 0,
      restantes,
      reTentarEmSeg: restantes > 0 || !maisAntiga
        ? 0
        : Math.max(1, Math.ceil((maisAntiga + JANELA_MS - agora) / 1000))
    };
  }

  registarFalha(chave: string, agora = Date.now()): void {
    const ativas = (this.tentativas.get(chave) ?? []).filter((t) => t.em > agora - JANELA_MS);
    ativas.push({ em: agora });
    this.tentativas.set(chave, ativas);
  }

  limparSucesso(chave: string): void {
    this.tentativas.delete(chave);
  }
}

/** Instância partilhada pela aplicação. Substituir aqui na migração futura. */
export const limitador: RateLimiter = new LimitadorMemoria();

/**
 * Constrói uma chave opaca e sem ambiguidade. O hash evita expor o email ou
 * o IP em estruturas internas e mantém o tamanho fixo.
 */
export function chaveLimitador(
  tipo: TipoLimite,
  ip: string,
  identificador: string
): string {
  const bruta = `${tipo}:${ip}:${identificador.trim().toLocaleLowerCase('pt-PT')}`;
  const bytes = new TextEncoder().encode(bruta);
  return `${tipo}:${Array.from(sha256(bytes), (b) => b.toString(16).padStart(2, '0')).join('')}`;
}

/** Fachadas mantidas para os chamadores existentes. */
export function verificador(chave: string, agora = Date.now()): ResultadoLimite {
  return limitador.verificar(chave, agora);
}

export function registarFalha(chave: string, agora = Date.now()): void {
  limitador.registarFalha(chave, agora);
}

export function limparSucesso(chave: string): void {
  limitador.limparSucesso(chave);
}
