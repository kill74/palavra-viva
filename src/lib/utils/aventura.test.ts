import { assertEquals } from 'jsr:@std/assert';
import { ENTRADAS_LEXICO } from '../data/lexico.ts';
import type { Recurso } from '#lib/data/tipos';
import { etapasDaAventura } from './aventura.ts';

function recurso(id: string, palavraId: string): Recurso {
  return {
    id,
    criancaId: 'aluna',
    palavraId,
    palavra: palavraId,
    silabas: [],
    frase: '',
    tipo: 'silabas',
    fase: 3,
    opcoes: [],
    apoios: { imagem: false, audio: false, silabas: false },
    estado: 'aprovado',
    origem: 'ia-previa',
    prompt: '',
    modelo: '',
    criadoEm: '',
    feedbackCerto: '',
    feedbackErrado: '',
    validacao: []
  };
}

Deno.test('etapasDaAventura: usa palavras aprovadas sem duplicar e respeita a sequência', () => {
  const etapas = etapasDaAventura([
    recurso('uva-a', 'uva'),
    recurso('menina', 'menina'),
    recurso('uva-b', 'uva')
  ]);
  const ordem = ENTRADAS_LEXICO.map((entrada) => entrada.id);
  assertEquals(etapas.map((etapa) => etapa.palavraId), ordem.filter((id) => ['menina', 'uva'].includes(id)));
  assertEquals(etapas[1].recursoId, 'uva-a');
});

Deno.test('etapasDaAventura: limita uma aventura a cinco palavras disponíveis', () => {
  const etapas = etapasDaAventura([
    recurso('1', 'menina'),
    recurso('2', 'menino'),
    recurso('3', 'uva'),
    recurso('4', 'sapato'),
    recurso('5', 'bota'),
    recurso('6', 'leque')
  ]);
  assertEquals(etapas.length, 5);
  assertEquals(etapas.map((etapa) => etapa.palavraId), [
    'menina', 'menino', 'uva', 'sapato', 'bota'
  ]);
});
