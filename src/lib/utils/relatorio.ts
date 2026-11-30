/**
 * Agregação do progresso da turma para o relatório imprimível.
 *
 * Função pura: recebe os dados já carregados pela store e devolve apenas
 * o que a professora precisa de ver. Não inclui emails, identificadores
 * internos nem texto livre (notas) — o PDF pode ser mostrado aos pais
 * sem revelar dados de outras crianças.
 */
import { FASES, type Crianca, type RegistoEscrita, type Sessao } from '../data/tipos.ts';

export type ProgressoCrianca = {
  nome: string;
  fase: number;
  nomeFase: string;
  palavras: number;
  sessoes: number;
  respostas: number;
  autonomas: number;
  percentagemAutonoma: number;
  escritas: number;
  /** True quando não há qualquer registo de atividade. */
  semRegistos: boolean;
};

export type RelatorioTurma = {
  geradoEm: string;
  criancas: ProgressoCrianca[];
  totalPalavras: number;
  totalSessoes: number;
  totalRespostas: number;
  percentagemAutonoma: number;
  /** Fase média arredondada, para o título do relatório. */
  faseMedia: number;
};

function percentagem(parte: number, total: number): number {
  return total === 0 ? 0 : Math.round((parte / total) * 100);
}

/**
 * Constrói o relatório. Aceita listas já ordenadas; não as altera.
 * Crianças sem sessões aparecem na mesma, marcadas como `semRegistos`,
 * para que a professora não esqueça ninguém.
 */
export function relatorioDaTurma(
  criancas: Crianca[],
  sessoes: Sessao[],
  escritas: RegistoEscrita[],
  geradoEm: string = new Date().toISOString()
): RelatorioTurma {
  const progressos = criancas.map((crianca): ProgressoCrianca => {
    const respostas = sessoes
      .filter((s) => s.criancaId === crianca.id)
      .flatMap((s) => s.respostas);
    const autonomas = respostas.filter((r) => r.acertouPrimeira).length;
    const sessoesDaCrianca = sessoes.filter((s) => s.criancaId === crianca.id);

    return {
      nome: crianca.nome,
      fase: crianca.fase,
      nomeFase: FASES.find((f) => f.numero === crianca.fase)?.nome ?? '',
      palavras: crianca.palavrasTrabalhadas.length,
      sessoes: sessoesDaCrianca.length,
      respostas: respostas.length,
      autonomas,
      percentagemAutonoma: percentagem(autonomas, respostas.length),
      escritas: escritas.filter((e) => e.criancaId === crianca.id).length,
      semRegistos: sessoesDaCrianca.length === 0 && respostas.length === 0
    };
  });

  const totalRespostas = progressos.reduce((soma, p) => soma + p.respostas, 0);
  const totalAutonomas = progressos.reduce((soma, p) => soma + p.autonomas, 0);
  const faseMedia = criancas.length === 0
    ? 0
    : Math.round(criancas.reduce((soma, c) => soma + c.fase, 0) / criancas.length);

  return {
    geradoEm,
    criancas: progressos,
    totalPalavras: progressos.reduce((soma, p) => soma + p.palavras, 0),
    totalSessoes: progressos.reduce((soma, p) => soma + p.sessoes, 0),
    totalRespostas,
    percentagemAutonoma: percentagem(totalAutonomas, totalRespostas),
    faseMedia
  };
}
