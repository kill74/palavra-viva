import { assertEquals } from 'jsr:@std/assert';
import { MANIFESTO, type EntradaManifesto } from '../src/lib/data/manifesto.ts';
import { validarMetadados } from './lexico-validar.ts';

/** Cópia de uma entrada real, para alterar só o campo em teste. */
function base(): EntradaManifesto {
  return structuredClone(MANIFESTO[0]);
}

function regras(entrada: EntradaManifesto): string[] {
  return validarMetadados([entrada]).map((p) => p.regra);
}

Deno.test('léxico: o catálogo atual passa sem problemas', () => {
  assertEquals(validarMetadados(MANIFESTO), []);
});

Deno.test('léxico: deteta palavras duplicadas após normalização NFC', () => {
  const a = base();
  const b = base();
  b.dados.id = 'outra';
  b.dados.palavra = a.dados.palavra.normalize('NFD');
  b.normalizada = 'palavra-normalizada-igual';
  a.normalizada = 'palavra-normalizada-igual';
  const problemas = validarMetadados([a, b]);
  assertEquals(problemas.some((p) => p.regra === 'duplicado'), true);
});

Deno.test('léxico: exige texto alternativo', () => {
  const entrada = base();
  entrada.dados.alt = '   ';
  assertEquals(regras(entrada).includes('alt'), true);
});

Deno.test('léxico: exige licença', () => {
  const entrada = base();
  entrada.licenca = '';
  assertEquals(regras(entrada).includes('licenca'), true);
});

Deno.test('léxico: exige origem', () => {
  const entrada = base();
  // Campo obrigatório: ausência é detetada pela validação de tipo em runtime.
  Object.assign(entrada, { origem: undefined });
  assertEquals(regras(entrada).includes('origem'), true);
});

Deno.test('léxico: exige ferramenta quando não é gravado', () => {
  const entrada = base();
  entrada.origem = 'sintetizado';
  entrada.ferramenta = '';
  assertEquals(regras(entrada).includes('ferramenta'), true);
});

Deno.test('léxico: rejeita entradas pendentes em produção', () => {
  const entrada = base();
  entrada.estado = 'pendente';
  Deno.env.set('MODO_PRODUCAO', '1');
  try {
    assertEquals(regras(entrada).includes('pendente'), true);
  } finally {
    Deno.env.delete('MODO_PRODUCAO');
  }
});

Deno.test('léxico: aceita entradas pendentes em desenvolvimento', () => {
  const entrada = base();
  entrada.estado = 'pendente';
  assertEquals(regras(entrada).includes('pendente'), false);
});
