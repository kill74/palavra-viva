import { error } from '@sveltejs/kit';
import {
  chaveLimitador,
  limparSucesso,
  registarFalha,
  verificador
} from '../../../../db/rate-limit.ts';
import { eModoServidor } from '#lib/ambiente-servidor';
import { pedirRecuperacao, redefinirPassword } from '../../../../db/autenticacao.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request, url, getClientAddress }) => {
  if (!eModoServidor()) error(404, 'Não encontrado');
  const tipo = url.searchParams.get('tipo') ?? 'pedir';
  const dados = await request.formData();
  const email = String(dados.get('email') ?? '');
  const chave = chaveLimitador('recuperacao', getClientAddress(), email);

  if (tipo === 'pedir') {
    if (!verificador(chave).permitido) {
      return Response.json(
        { erro: 'Demasiados pedidos. Espera um pouco antes de tentar outra vez.' },
        { status: 429 }
      );
    }
    await pedirRecuperacao(email);
    registarFalha(chave);
    // Mensagem idêntica quer a conta exista quer não.
    return Response.json({ ok: true, mensagem: 'Se a conta existir, foi criado um pedido de recuperação.' });
  }

  if (tipo === 'redefinir') {
    const token = String(dados.get('token') ?? '');
    const password = String(dados.get('password') ?? '');
    const chaveToken = chaveLimitador('recuperacao', getClientAddress(), token);
    if (!verificador(chaveToken).permitido) {
      return Response.json({ erro: 'Demasiadas tentativas. Espera um pouco.' }, { status: 429 });
    }
    const erros = await redefinirPassword(token, password);
    if (erros.length > 0) {
      registarFalha(chaveToken);
      return Response.json({ erro: erros.join(' ') }, { status: 400 });
    }
    limparSucesso(chaveToken);
    return Response.json({ ok: true });
  }

  error(400, 'Pedido inválido.');
};
