import { ENTRADAS_LEXICO } from '../data/lexico.ts';
import type { Recurso } from '../data/tipos.ts';

export type EtapaAventura = {
  recursoId: string;
  palavraId: string;
};

/** Produz até cinco etapas únicas, mantendo a ordem do léxico do método. */
export function etapasDaAventura(recursos: Recurso[]): EtapaAventura[] {
  const porPalavra = new Map<string, Recurso>();
  for (const recurso of recursos) {
    if (!porPalavra.has(recurso.palavraId)) porPalavra.set(recurso.palavraId, recurso);
  }

  return ENTRADAS_LEXICO.flatMap((palavra) => {
    const recurso = porPalavra.get(palavra.id);
    return recurso ? [{ recursoId: recurso.id, palavraId: palavra.id }] : [];
  }).slice(0, 5);
}
