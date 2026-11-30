import { assertEquals, assertStringIncludes } from 'jsr:@std/assert';
import type { Crianca, RegistoEscrita, Sessao } from '../data/tipos.ts';
import { relatorioDaTurma } from './relatorio.ts';

const crianca = (id: string, nome: string, fase: 1 | 2 | 3): Crianca => ({
  id,
  nome,
  idade: 6,
  fase,
  cor: 'coral',
  nota: 'Nota privada que não deve aparecer no PDF',
  palavrasTrabalhadas: ['gato', 'bola']
});

const sessao = (criancaId: string, acertos: boolean[]): Sessao => ({
  id: `s-${criancaId}`,
  criancaId,
  inicio: '2026-11-30T09:00:00.000Z',
  fim: '2026-11-30T09:10:00.000Z',
  respostas: acertos.map((acertouPrimeira) => ({
    recursoId: 'r',
    palavra: 'gato',
    tipo: 'cartao' as const,
    tentativas: 1,
    ajudas: 0,
    acertouPrimeira,
    tempoMs: 1000,
    usouAudio: false,
    usouDica: false,
    revelou: false
  }))
});

Deno.test('relatorioDaTurma: agrega progresso por criança e pela turma', () => {
  const relatorio = relatorioDaTurma(
    [crianca('c1', 'Alice', 2), crianca('c2', 'João', 3)],
    [sessao('c1', [true, false, true]), sessao('c2', [true, true])],
    [{ id: 'e1', criancaId: 'c1', palavraId: 'gato', data: '2026-11-30', nota: 'x' }],
    '2026-11-30T12:00:00.000Z'
  );

  assertEquals(relatorio.geradoEm, '2026-11-30T12:00:00.000Z');
  assertEquals(relatorio.criancas.length, 2);
  assertEquals(relatorio.criancas[0].nome, 'Alice');
  assertEquals(relatorio.criancas[0].nomeFase, 'Sem apoio');
  assertEquals(relatorio.criancas[0].respostas, 3);
  assertEquals(relatorio.criancas[0].autonomas, 2);
  assertEquals(relatorio.criancas[0].percentagemAutonoma, 67);
  assertEquals(relatorio.criancas[0].escritas, 1);
  assertEquals(relatorio.totalPalavras, 4);
  assertEquals(relatorio.totalSessoes, 2);
  assertEquals(relatorio.totalRespostas, 5);
  assertEquals(relatorio.percentagemAutonoma, 80);
  assertEquals(relatorio.faseMedia, 3);
});

Deno.test('relatorioDaTurma: marca crianças sem registos e trata turma vazia', () => {
  const relatorio = relatorioDaTurma(
    [crianca('c1', 'Alice', 1)], [], [], '2026-11-30T12:00:00.000Z'
  );
  assertEquals(relatorio.criancas[0].semRegistos, true);
  assertEquals(relatorio.percentagemAutonoma, 0);

  const vazio = relatorioDaTurma([], [], []);
  assertEquals(vazio.criancas, []);
  assertEquals(vazio.faseMedia, 0);
});

Deno.test('relatorioDaTurma: não inclui notas nem emails no relatório', () => {
  const relatorio = relatorioDaTurma(
    [crianca('c1', 'Alice', 1)], [], [], '2026-11-30T12:00:00.000Z'
  );
  const texto = JSON.stringify(relatorio);
  assertEquals(texto.includes('Nota privada'), false);
  assertEquals(texto.includes('@'), false);
  assertStringIncludes(texto, 'Alice');
});
