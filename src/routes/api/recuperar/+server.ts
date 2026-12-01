import { error } from '@sveltejs/kit';
import { chaveLimitador, consumirTentativa } from '../../../../db/rate-limit.ts';
import { eModoServidor } from '#lib/ambiente-servidor';
import { redefinirPassword } from '../../../../db/autenticacao.ts';
import { pedirComEmail } from '../../../../db/servico-recuperacao.ts';
import type { RequestHandler } from './$types';

/**
 * Limite partilhado por todo o fluxo de recuperação (pedido + redefinição),
 * por IP. Não pode ser reposto ao gerar um novo token: um atacante podia
 * pedir um token novo a cada 5 tentativas e adivinhar passwords sem fim.
 * A resposta continua idêntica quer a conta exista quer não, para não
 * permitir enumeração.
 */
function chaveRecuperacao(ip: string): string {
  return chaveLimitador('recuperacao', ip, 'fluxo');
}

function limiteExcedido(reTentarEmSeg: number, mensagem: string) {
  return Response.json(
    { erro: mensagem },
    { status: 429, headers: { 'Retry-After': String(reTentarEmSeg) } }
  );
}

export const POST: RequestHandler = async ({ request, url, getClientAddress }) => {
  if (!eModoServidor()) error(404, 'Não encontrado');
  const tipo = url.searchParams.get('tipo') ?? 'pedir';
  const dados = await request.formData();
  const chave = chaveRecuperacao(getClientAddress());
  const estado = consumirTentativa(chave);

  if (!estado.permitido) {
    return limiteExcedido(
      estado.reTentarEmSeg,
      'Demasiados pedidos. Espera um pouco antes de tentar outra vez.'
    );
  }

  if (tipo === 'pedir') {
    const email = String(dados.get('email') ?? '');
    await pedirComEmail(email, url);
    // Mensagem idêntica quer a conta exista quer não.
    return Response.json({ ok: true, mensagem: 'Se a conta existir, foi criado um pedido de recuperação.' });
  }

  if (tipo === 'redefinir') {
    const token = String(dados.get('token') ?? '');
    const password = String(dados.get('password') ?? '');
    const erros = await redefinirPassword(token, password);
    if (erros.length > 0) {
      return Response.json({ erro: erros.join(' ') }, { status: 400 });
    }
    return Response.json({ ok: true });
  }

  error(400, 'Pedido inválido.');
};
