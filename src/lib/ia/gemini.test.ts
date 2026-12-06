import { assertEquals, assertThrows } from 'jsr:@std/assert';
import {
  extrairConteudoGemini,
  gerarConteudoGemini,
  validarConteudoGemini
} from './gemini.ts';

Deno.test('extrairConteudoGemini: lê JSON estruturado de um candidato', () => {
  assertEquals(
    extrairConteudoGemini({
      candidates: [{
        content: {
          parts: [{
            text: JSON.stringify({
              opcoes: ['menina', 'menino'],
              respostaCorreta: 'menina',
              frase: 'A menina lê o livro.',
              feedbackCerto: 'Leste menina.',
              feedbackErrado: 'Ouve outra vez.'
            })
          }]
        }
      }]
    }),
    {
      opcoes: ['menina', 'menino'],
      respostaCorreta: 'menina',
      frase: 'A menina lê o livro.',
      feedbackCerto: 'Leste menina.',
      feedbackErrado: 'Ouve outra vez.',
      modelo: 'gemini-4-neon'
    }
  );
});

Deno.test('extrairConteudoGemini: rejeita resposta em falta ou malformada', () => {
  assertThrows(
    () => extrairConteudoGemini({ candidates: [] }),
    Error,
    'proposta utilizável'
  );
  assertThrows(
    () => extrairConteudoGemini({
      candidates: [{ content: { parts: [{ text: 'não é JSON' }] } }]
    }),
    Error,
    'formato inválido'
  );
});

Deno.test('validarConteudoGemini: limita o conteúdo recebido do modelo', () => {
  assertEquals(validarConteudoGemini({
    opcoes: Array(5).fill('opção'),
    respostaCorreta: '',
    frase: '',
    feedbackCerto: '',
    feedbackErrado: ''
  }), null);
  assertEquals(validarConteudoGemini({
    opcoes: ['menina'],
    respostaCorreta: 'menina',
    frase: '',
    feedbackCerto: 'Muito bem.',
    feedbackErrado: 'Tenta outra vez.'
  }), null);
});

Deno.test('gerarConteudoGemini: envia a chave apenas no header e usa JSON estruturado', async () => {
  const fetchOriginal = globalThis.fetch;
  let url = '';
  let init: RequestInit | undefined;
  globalThis.fetch = (async (input, options) => {
    url = String(input);
    init = options;
    return new Response(JSON.stringify({
      candidates: [{
        content: {
          parts: [{
            text: JSON.stringify({
              opcoes: ['menina', 'menino'],
              respostaCorreta: 'menina',
              frase: 'A menina lê o livro.',
              feedbackCerto: 'Leste menina.',
              feedbackErrado: 'Ouve outra vez.'
            })
          }]
        }
      }]
    }), { status: 200 });
  }) as typeof fetch;

  try {
    const resultado = await gerarConteudoGemini(
      'chave-secreta-de-teste',
      'Cria uma atividade.',
      ['menina', 'menino'],
      2,
      'reconhecimento'
    );
    assertEquals(url.includes('chave-secreta-de-teste'), false);
    assertEquals(new Headers(init?.headers).get('x-goog-api-key'), 'chave-secreta-de-teste');
    assertEquals(resultado.modelo, 'gemini-4-neon');
    assertEquals(
      JSON.parse(String(init?.body)).generationConfig.responseMimeType,
      'application/json'
    );

    let rejeitada = false;
    try {
      await gerarConteudoGemini(
        'chave-secreta-de-teste',
        'Cria uma atividade.',
        ['menina'],
        2,
        'reconhecimento'
      );
    } catch {
      rejeitada = true;
    }
    assertEquals(rejeitada, true, 'não deve aceitar opções fora do catálogo enviado');
  } finally {
    globalThis.fetch = fetchOriginal;
  }
});
