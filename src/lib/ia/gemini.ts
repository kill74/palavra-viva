export const MODELO_GEMINI = 'gemini-4-neon';

export type ConteudoGemini = {
  opcoes: string[];
  respostaCorreta: string;
  frase: string;
  feedbackCerto: string;
  feedbackErrado: string;
  modelo: string;
};

export class ErroGemini extends Error {
  constructor(readonly status: number) {
    super('Falha no pedido ao Gemini.');
  }
}

function objeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null;
}

export function validarConteudoGemini(valor: unknown): ConteudoGemini | null {
  if (!objeto(valor)) return null;
  const { opcoes, respostaCorreta, frase, feedbackCerto, feedbackErrado } = valor;
  if (
    !Array.isArray(opcoes) ||
    opcoes.length > 4 ||
    !opcoes.every((opcao) => typeof opcao === 'string' && opcao.trim().length > 0 && opcao.length <= 80) ||
    typeof respostaCorreta !== 'string' ||
    respostaCorreta.trim().length === 0 ||
    respostaCorreta.length > 80 ||
    typeof frase !== 'string' ||
    frase.trim().length === 0 ||
    frase.length > 240 ||
    typeof feedbackCerto !== 'string' ||
    feedbackCerto.trim().length === 0 ||
    feedbackCerto.length > 240 ||
    typeof feedbackErrado !== 'string' ||
    feedbackErrado.trim().length === 0 ||
    feedbackErrado.length > 240
  ) {
    return null;
  }
  return {
    opcoes,
    respostaCorreta,
    frase,
    feedbackCerto,
    feedbackErrado,
    modelo: typeof valor.modelo === 'string' ? valor.modelo : MODELO_GEMINI
  };
}

export function extrairConteudoGemini(resposta: unknown): ConteudoGemini {
  if (!objeto(resposta) || !Array.isArray(resposta.candidates)) {
    throw new Error('O Gemini não devolveu uma proposta utilizável.');
  }
  const candidato = resposta.candidates[0];
  if (!objeto(candidato) || !objeto(candidato.content) || !Array.isArray(candidato.content.parts)) {
    throw new Error('O Gemini não devolveu uma proposta utilizável.');
  }
  const texto = candidato.content.parts
    .filter(objeto)
    .map((parte) => parte.text)
    .find((parte): parte is string => typeof parte === 'string');
  if (!texto) throw new Error('O Gemini não devolveu uma proposta utilizável.');

  let conteudo: unknown;
  try {
    conteudo = JSON.parse(texto);
  } catch {
    throw new Error('O Gemini devolveu uma proposta num formato inválido.');
  }
  const validado = validarConteudoGemini(conteudo);
  if (!validado) throw new Error('O Gemini devolveu uma proposta incompleta.');
  return validado;
}

export async function gerarConteudoGemini(
  chave: string,
  prompt: string,
  opcoesDisponiveis: string[],
  numeroOpcoes: number,
  tipo: string
): Promise<ConteudoGemini> {
  const quantidadeGerada = tipo === 'silabas' || tipo === 'ordem'
    ? Math.max(2, numeroOpcoes - 1)
    : numeroOpcoes;
  const instrucoes = `${prompt}

OPÇÕES DISPONÍVEIS (usa apenas valores exatos desta lista):
${JSON.stringify(opcoesDisponiveis)}

FORMATO E LIMITES
- Devolve apenas JSON válido com: opcoes (lista de strings), respostaCorreta, frase, feedbackCerto e feedbackErrado.
- Usa exatamente ${quantidadeGerada} opções${quantidadeGerada === 0 ? ' (lista vazia)' : ''}.
- Tipo de atividade: ${tipo}.
- Mantém palavra, sílabas e frase de referência. Nunca alteres a ortografia nem a divisão silábica.
- Nas atividades de imagem, opcoes contém os identificadores da lista, não os nomes.
- Na rima, respostaCorreta deve ser uma opção que rime; não incluas a palavra-alvo.
- No reconhecimento, o áudio de apoio nunca pode revelar a palavra escrita.
- Escreve feedback curto, em português europeu, adequado a uma criança. O feedback de erro não revela a solução.
- Não acrescentes campos fora do formato pedido.`;

  let resposta: Response;
  try {
    resposta = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODELO_GEMINI}:generateContent`,
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-goog-api-key': chave
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: instrucoes }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: 'OBJECT',
              properties: {
                opcoes: { type: 'ARRAY', items: { type: 'STRING' } },
                respostaCorreta: { type: 'STRING' },
                frase: { type: 'STRING' },
                feedbackCerto: { type: 'STRING' },
                feedbackErrado: { type: 'STRING' }
              },
              required: ['opcoes', 'respostaCorreta', 'frase', 'feedbackCerto', 'feedbackErrado']
            },
            temperature: 0.6,
            maxOutputTokens: 1200
          }
        }),
        signal: AbortSignal.timeout(45_000)
      }
    );
  } catch (erro) {
    if (erro instanceof DOMException && erro.name === 'TimeoutError') {
      throw new ErroGemini(504);
    }
    throw new ErroGemini(502);
  }

  if (!resposta.ok) throw new ErroGemini(resposta.status);
  let dados: unknown;
  try {
    dados = await resposta.json();
  } catch {
    throw new Error('O Gemini devolveu uma resposta inválida.');
  }
  const conteudo = extrairConteudoGemini(dados);
  if (
    conteudo.opcoes.length !== quantidadeGerada ||
    conteudo.opcoes.some((opcao) => !opcoesDisponiveis.includes(opcao)) ||
    new Set(conteudo.opcoes).size !== conteudo.opcoes.length
  ) {
    throw new Error('O Gemini devolveu opções diferentes das pedidas.');
  }
  return { ...conteudo, modelo: MODELO_GEMINI };
}
