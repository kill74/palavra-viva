/**
 * "A minha frase de hoje": compõe uma frase curta a partir das palavras que
 * a criança já leu. Recebe palavras já validadas pelo chamador (vêm das
 * sessões e do léxico), por isso não precisa de importar o catálogo.
 *
 * A escolha é determinística (baseada no número de palavras), nunca
 * aleatória — assim o resultado é estável e testável.
 */

const PADROES = [
  (p: string) => `A criança lê ${p}.`,
  (p: string) => `Eu vejo ${p}.`,
  (p: string) => `${p} é divertido.`,
  (p: string) => `O menino usa ${p}.`
];

/** Devolve a frase do dia para a lista de palavras já lidas. */
export function fraseDoDia(palavras: string[]): string | undefined {
  const validas = palavras.filter((p) => p.trim().length > 0);
  if (validas.length === 0) return undefined;
  const indice = validas.length % PADROES.length;
  return PADROES[indice](validas[validas.length - 1].toLocaleLowerCase('pt-PT'));
}
