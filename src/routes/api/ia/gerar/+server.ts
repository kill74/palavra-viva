import { error } from '@sveltejs/kit';
import { eModoServidor } from '#lib/ambiente-servidor';
import { chaveLimitador, consumirTentativa } from '../../../../../db/rate-limit.ts';
import {
  ErroGemini,
  gerarConteudoGemini
} from '#lib/ia/gemini';
import type { RequestHandler } from './$types';

const SEM_CACHE = { 'Cache-Control': 'no-store' };
const TAMANHO_MAXIMO = 32 * 1024;
const TIPOS = new Set([
  'cartao', 'reconhecimento', 'associacao', 'silabas',
  'frase', 'rima', 'ditado', 'ordem'
]);

function obterProfessor(locals: App.Locals): string {
  if (!eModoServidor()) error(404, 'Não encontrado.');
  if (!locals.utilizador || locals.utilizador.papel !== 'professora') {
    error(403, 'Acesso reservado à professora.');
  }
  return locals.utilizador.id;
}

function pedidoValido(valor: unknown): valor is {
  chave: string;
  prompt: string;
  tipo: string;
  numeroOpcoes: number;
  opcoesDisponiveis: string[];
} {
  if (typeof valor !== 'object' || valor === null) return false;
  const pedido = valor as Record<string, unknown>;
  return (
    typeof pedido.chave === 'string' &&
    pedido.chave.trim().length >= 8 &&
    pedido.chave.length <= 512 &&
    !/[\r\n]/.test(pedido.chave) &&
    typeof pedido.prompt === 'string' &&
    pedido.prompt.length > 0 &&
    pedido.prompt.length <= 12_000 &&
    typeof pedido.tipo === 'string' &&
    TIPOS.has(pedido.tipo) &&
    typeof pedido.numeroOpcoes === 'number' &&
    Number.isInteger(pedido.numeroOpcoes) &&
    (pedido.tipo === 'cartao'
      ? pedido.numeroOpcoes === 0
      : pedido.numeroOpcoes >= 2 && pedido.numeroOpcoes <= 4) &&
    Array.isArray(pedido.opcoesDisponiveis) &&
    pedido.opcoesDisponiveis.length <= 100 &&
    pedido.opcoesDisponiveis.every(
      (opcao) => typeof opcao === 'string' && opcao.trim().length > 0 && opcao.length <= 80
    ) &&
    new Set(pedido.opcoesDisponiveis).size === pedido.opcoesDisponiveis.length
  );
}

async function lerCorpoLimitado(request: Request): Promise<string> {
  const leitor = request.body?.getReader();
  if (!leitor) return '';

  const blocos: Uint8Array[] = [];
  let tamanho = 0;
  try {
    while (true) {
      const { done, value } = await leitor.read();
      if (done) break;
      tamanho += value.byteLength;
      if (tamanho > TAMANHO_MAXIMO) {
        await leitor.cancel();
        error(413, 'O pedido excede o tamanho permitido.');
      }
      blocos.push(value);
    }
  } finally {
    leitor.releaseLock();
  }

  const bytes = new Uint8Array(tamanho);
  let deslocamento = 0;
  for (const bloco of blocos) {
    bytes.set(bloco, deslocamento);
    deslocamento += bloco.byteLength;
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    error(400, 'Pedido inválido.');
  }
}

export const POST: RequestHandler = async ({ request, locals }) => {
  const professorId = obterProfessor(locals);
  const contentLength = request.headers.get('content-length');
  if (contentLength !== null) {
    if (!/^\d+$/.test(contentLength)) error(400, 'Pedido inválido.');
    const tamanho = Number(contentLength);
    if (!Number.isSafeInteger(tamanho) || tamanho > TAMANHO_MAXIMO) {
      error(413, 'O pedido excede o tamanho permitido.');
    }
  }

  const texto = await lerCorpoLimitado(request);
  let dados: unknown;
  try {
    dados = JSON.parse(texto);
  } catch {
    error(400, 'Pedido inválido.');
  }
  if (!pedidoValido(dados)) error(400, 'Faltam dados ou existem campos inválidos.');

  const limite = consumirTentativa(chaveLimitador('ia', 'conta', professorId));
  if (!limite.permitido) {
    return Response.json(
      { erro: 'Limite de geração atingido. Tenta novamente mais tarde.' },
      {
        status: 429,
        headers: { ...SEM_CACHE, 'Retry-After': String(limite.reTentarEmSeg) }
      }
    );
  }

  try {
    const resultado = await gerarConteudoGemini(
      dados.chave,
      dados.prompt,
      dados.opcoesDisponiveis,
      dados.numeroOpcoes,
      dados.tipo
    );
    return Response.json(resultado, { headers: SEM_CACHE });
  } catch (erroGemini) {
    if (erroGemini instanceof ErroGemini) {
      const status = erroGemini.status === 401 || erroGemini.status === 403
        ? 401
        : erroGemini.status === 400
        ? 400
        : erroGemini.status === 429
        ? 429
        : erroGemini.status === 504
        ? 504
        : 502;
      const mensagem = status === 401
        ? 'A chave Gemini é inválida ou não tem autorização.'
        : status === 400
        ? 'O Gemini rejeitou o pedido. Confirma a chave e os limites da tua conta.'
        : status === 429
        ? 'A quota do Gemini foi excedida. Verifica os limites da tua conta.'
        : status === 504
        ? 'O Gemini demorou demasiado tempo a responder. Tenta novamente.'
        : 'Não foi possível contactar o Gemini. Tenta novamente.';
      return Response.json({ erro: mensagem }, { status, headers: SEM_CACHE });
    }
    return Response.json(
      { erro: erroGemini instanceof Error ? erroGemini.message : 'Resposta Gemini inválida.' },
      { status: 502, headers: SEM_CACHE }
    );
  }
};
