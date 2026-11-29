import { assertEquals } from 'jsr:@std/assert';
import type { Resposta } from '#lib/data/tipos';
import { formatarDuracao, metricasDeCampo } from './metricas.ts';

function resposta(tempoMs: number, ajudas = 0, usouAudio = false): Resposta {
  return {
    recursoId: 'rec',
    palavra: 'galinha',
    tipo: 'cartao',
    tentativas: ajudas > 0 ? 2 : 1,
    ajudas,
    acertouPrimeira: ajudas === 0,
    tempoMs,
    usouAudio,
    usouDica: false,
    revelou: false
  };
}

Deno.test('metricasDeCampo: agrega tempos e ajudas sem identificadores', () => {
  const vazias = metricasDeCampo([]);
  assertEquals(vazias.respostas, 0);
  assertEquals(vazias.tempoMedioMs, 0);
  assertEquals(vazias.percentagemAjudas, 0);

  const resultado = metricasDeCampo([
    resposta(1000),
    resposta(2000),
    resposta(3000, 1, true),
    resposta(4000)
  ]);
  assertEquals(resultado.respostas, 4);
  assertEquals(resultado.tempoMedioMs, 2500);
  assertEquals(resultado.tempoMedianoMs, 2500);
  assertEquals(resultado.tempoP90Ms, 3700);
  assertEquals(resultado.comAjudas, 1);
  assertEquals(resultado.comAudio, 1);
  assertEquals(resultado.primeirasTentativas, 3);
  assertEquals(resultado.percentagemAjudas, 25);
});

Deno.test('formatarDuracao: usa unidades e locale pt-PT', () => {
  assertEquals(formatarDuracao(500), '500 ms');
  assertEquals(formatarDuracao(1500), '1,5 s');
});
