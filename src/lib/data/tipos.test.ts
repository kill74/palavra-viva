import { assertEquals } from 'jsr:@std/assert';
import {
  MAX_TENTATIVAS_PADRAO,
  normalizarCrianca,
  normalizarPerfil,
  normalizarRecurso,
  maxTentativasDe,
  prototipoDe,
  type Crianca,
  type Recurso
} from './tipos.ts';

const crianca = (): Crianca => ({
  id: 'c1',
  nome: 'Alice',
  idade: 6,
  fase: 1,
  cor: 'coral',
  palavrasTrabalhadas: [],
  nota: ''
});

const recurso = (): Recurso => ({
  id: 'r1',
  criancaId: 'c1',
  palavraId: 'menina',
  palavra: 'menina',
  silabas: ['me', 'ni', 'na'],
  frase: 'A menina lê.',
  tipo: 'reconhecimento',
  fase: 1,
  opcoes: ['menina', 'menino', 'uva'],
  apoios: { imagem: true, audio: true, silabas: false },
  estado: 'rascunho',
  origem: 'manual',
  prompt: '',
  modelo: 'demo',
  criadoEm: '2026-12-02T00:00:00.000Z',
  feedbackCerto: 'Boa.',
  feedbackErrado: 'Quase.',
  validacao: []
});

Deno.test('normalizarPerfil: dados antigos recebem o perfil neutro', () => {
  assertEquals(normalizarPerfil(undefined), {
    contraste: 'padrao',
    espacamento: 'padrao',
    tamanhoBotao: 'padrao',
    velocidadeAudio: 1,
    reduzirMovimento: false
  });
  assertEquals(normalizarPerfil({}), normalizarPerfil(null));
});

Deno.test('normalizarPerfil: valores inválidos caem nos defaults', () => {
  const perfil = normalizarPerfil({
    contraste: 'inventado' as never,
    espacamento: 'muito' as never,
    tamanhoBotao: 'gigante' as never,
    velocidadeAudio: 99,
    reduzirMovimento: 'sim' as never
  });
  assertEquals(perfil.contraste, 'padrao');
  assertEquals(perfil.espacamento, 'padrao');
  assertEquals(perfil.tamanhoBotao, 'padrao');
  assertEquals(perfil.velocidadeAudio, 1);
  assertEquals(perfil.reduzirMovimento, false);
});

Deno.test('normalizarPerfil: mantém opções válidas e arredonda a velocidade', () => {
  const perfil = normalizarPerfil({
    contraste: 'alto',
    espacamento: 'amplo',
    tamanhoBotao: 'grande',
    velocidadeAudio: 1.234,
    reduzirMovimento: true
  });
  assertEquals(perfil, {
    contraste: 'alto',
    espacamento: 'amplo',
    tamanhoBotao: 'grande',
    velocidadeAudio: 1.23,
    reduzirMovimento: true
  });
});

Deno.test('normalizarCrianca: garante perfil sem alterar os restantes campos', () => {
  const original = crianca();
  const normalizada = normalizarCrianca(original);
  assertEquals(normalizada.perfil, normalizarPerfil(null));
  assertEquals(normalizada.id, original.id);
  assertEquals(normalizada.nome, original.nome);
});

Deno.test('maxTentativasDe: default 2 e limites 1–4', () => {
  assertEquals(MAX_TENTATIVAS_PADRAO, 2);
  assertEquals(maxTentativasDe({}), 2);
  assertEquals(maxTentativasDe({ maxTentativas: 1 }), 1);
  assertEquals(maxTentativasDe({ maxTentativas: 4 }), 4);
  assertEquals(maxTentativasDe({ maxTentativas: 0 }), 2);
  assertEquals(maxTentativasDe({ maxTentativas: 5 }), 2);
  assertEquals(maxTentativasDe({ maxTentativas: 1.5 }), 2);
  assertEquals(maxTentativasDe({ maxTentativas: Number.NaN }), 2);
});

Deno.test('prototipoDe: origem por omissão é Palavra Viva', () => {
  assertEquals(prototipoDe({}), 'palavra-viva');
  assertEquals(prototipoDe({ prototipoOrigem: 'letrinhas' }), 'letrinhas');
  assertEquals(prototipoDe({ prototipoOrigem: 'outro' }), 'outro');
});

Deno.test('normalizarRecurso: preenche os campos do TP2 sem perder os existentes', () => {
  const original = recurso();
  const normalizado = normalizarRecurso(original);
  assertEquals(normalizado.maxTentativas, 2);
  assertEquals(normalizado.prototipoOrigem, 'palavra-viva');
  assertEquals(normalizado.palavra, original.palavra);
  assertEquals(normalizado.opcoes, original.opcoes);
});
