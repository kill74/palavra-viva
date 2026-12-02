/**
 * Estado puro da velocidade de reprodução.
 *
 * Fica separado de `audio.ts` para poder ser testado sem o DOM e para deixar
 * claro que só existe uma velocidade ativa em toda a aplicação.
 */

let velocidade = 1;

/** Define a velocidade do áudio, limitada a uma faixa segura (0,75–1,5×). */
export function definirVelocidadeAudio(valor: number): void {
  if (!Number.isFinite(valor)) {
    velocidade = 1;
    return;
  }
  velocidade = Math.min(1.5, Math.max(0.75, Math.round(valor * 100) / 100));
}

/** Devolve a velocidade atualmente aplicada. */
export function velocidadeAudio(): number {
  return velocidade;
}
