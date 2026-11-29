/**
 * Métricas de campo agregadas, derivadas das respostas já guardadas.
 *
 * Não recolhem identificadores de crianças, nomes, turmas nem texto livre:
 * apenas contagens e tempos. Não há envio para serviços externos — os dados
 * ficam na base da escola, como o resto do estado pedagógico.
 */
import type { Resposta } from '#lib/data/tipos';

export type MetricasCampo = {
  respostas: number;
  tempoMedioMs: number;
  tempoMedianoMs: number;
  tempoP90Ms: number;
  comAjudas: number;
  comAudio: number;
  primeirasTentativas: number;
  percentagemAjudas: number;
};

/** Arredonda para inteiro, evitando casas decimais irrelevantes na UI. */
function inteiro(valor: number): number {
  return Math.round(valor);
}

/** Percentil por interpolação linear, numa lista já ordenada. */
function percentil(ordenados: number[], fracao: number): number {
  if (ordenados.length === 0) return 0;
  if (ordenados.length === 1) return ordenados[0];
  const posicao = (ordenados.length - 1) * fracao;
  const baixo = Math.floor(posicao);
  const alto = Math.ceil(posicao);
  return ordenados[baixo] + (ordenados[alto] - ordenados[baixo]) * (posicao - baixo);
}

/** Calcula métricas agregadas a partir de respostas anónimas. */
export function metricasDeCampo(respostas: Resposta[]): MetricasCampo {
  const tempos = respostas
    .map((r) => Math.max(0, r.tempoMs))
    .filter((t) => Number.isFinite(t))
    .sort((a, b) => a - b);
  const total = respostas.length;
  const comAjudas = respostas.filter((r) => r.ajudas > 0 || r.usouAudio || r.usouDica).length;
  const primeira = respostas.filter((r) => r.tentativas === 1).length;

  return {
    respostas: total,
    tempoMedioMs: inteiro(tempos.reduce((soma, t) => soma + t, 0) / (tempos.length || 1)),
    tempoMedianoMs: inteiro(percentil(tempos, 0.5)),
    tempoP90Ms: inteiro(percentil(tempos, 0.9)),
    comAjudas,
    comAudio: respostas.filter((r) => r.usouAudio).length,
    primeirasTentativas: primeira,
    percentagemAjudas: total === 0 ? 0 : inteiro((comAjudas / total) * 100)
  };
}

/** Formata durações curtas para a UI, em português de Portugal. */
export function formatarDuracao(ms: number): string {
  if (ms < 1000) return `${ms} ms`;
  const segundos = ms / 1000;
  return `${segundos.toLocaleString('pt-PT', { maximumFractionDigits: 1 })} s`;
}
