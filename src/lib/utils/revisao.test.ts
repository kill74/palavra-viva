import { assertEquals } from 'jsr:@std/assert';
import type { EstadoDados } from '#lib/repositorios/tipo';
import { correspondeEtag, etagEstado } from './revisao.ts';

const estado: EstadoDados = {
  versao: 1,
  criancas: [],
  recursos: [],
  sessoes: [],
  escritas: []
};

Deno.test('etagEstado: é estável e muda com os dados', () => {
  const primeiro = etagEstado(estado);
  assertEquals(etagEstado(structuredClone(estado)), primeiro);
  const alterado: EstadoDados = {
    ...estado,
    criancas: [{
      id: 'alice',
      nome: 'Alice',
      idade: 6,
      fase: 1,
      cor: 'coral',
      nota: '',
      palavrasTrabalhadas: []
    }]
  };
  assertEquals(etagEstado(alterado) === primeiro, false);
  assertEquals(primeiro.startsWith('"') && primeiro.endsWith('"'), true);
});

Deno.test('correspondeEtag: ausência de If-Match não autoriza a escrita', () => {
  // Regressão: antes, `null` era aceite para compatibilidade com clientes
  // antigos. Isso permitia sobrescrever o estado mesmo depois de outra aba
  // ter alterado os dados, sem devolver 412 nem avisar o utilizador.
  const atual = etagEstado(estado);
  assertEquals(correspondeEtag(null, atual), false);
  assertEquals(correspondeEtag('', atual), false);
  assertEquals(correspondeEtag('*', atual), true);
  assertEquals(correspondeEtag(atual, atual), true);
  assertEquals(correspondeEtag('"outro"', atual), false);
});
