import { error } from '@sveltejs/kit';
import {
  chaveLimitador,
  limparSucesso,
  registarFalha,
  verificador
} from '../../../../db/rate-limit.ts';
import { eModoServidor } from '#lib/ambiente-servidor';
import { redefinirPassword } from '../../../../db/autenticacao.ts';
import { pedirComEmail } from '../../../../db/servico-recuperacao.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request, url, getClientAddress }) => {
  if (!eModoServidor()) error(404, 'Não encontrado');
  const tipo = url.searchParams.get('tipo') ?? 'pedir';
  const dados = await request.formData();
  const email = String(dados.get('email') ?? 'ip');
  // Pedidos inválidos com emails diferentes não podem contornar o limite.
  const emailValido = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
  const chave = chaveLimitador(
    'recuperacao',
    getClientAddress(),
    emailValido ? email : 'ip'
  );

  if (tipo === 'pedir') {
    const estadoLimite = verificador(chave);
    if (!estadoLimite.permitido) {
      return Response.json(
        { erro: 'Demasiados pedidos. Espera um pouco antes de tentar outra vez.' },
        { status: 429, headers: { 'Retry-After': String(estadoLimite.reTentarEmSeg) } }
      );
    }
    // Um email vazio ou malformado é abuso: conta como tentativa falhada.
    // Um pedido válido, mesmo para conta inexistente, não deve bloquear a
    // professora legítima — a resposta é sempre idêntica.
    if (!emailValido) {
      registarFalha(chave);
    } else {
      limparSucesso(chave);
    }
    await pedirComEmail(email, url);
    // Mensagem idêntica quer a conta exista quer não.
    return Response.json({ ok: true, mensagem: 'Se a conta existir, foi criado um pedido de recuperação.' });
  }

  if (tipo === 'redefinir') {
    const token = String(dados.get('token') ?? '');
    const password = String(dados.get('password') ?? '');
    const chaveToken = chaveLimitador('recuperacao', getClientAddress(), token);
    const estadoToken = verificador(chaveToken);
    if (!estadoToken.permitido) {
      return Response.json(
        { erro: 'Demasiadas tentativas. Espera um pouco.' },
        { status: 429, headers: { 'Retry-After': String(estadoToken.reTentarEmSeg) } }
      );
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
