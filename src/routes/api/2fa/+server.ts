/**
 * Endpoints do segundo fator opcional da professora.
 *
 * GET devolve o estado (ativo e códigos de recuperação restantes).
 * POST aceita três ações: `gerar` (cria um secret sem o ativar), `ativar`
 * (confirma um código da app e entrega os códigos de recuperação) e
 * `desativar`. Todas exigem uma sessão de professora.
 */
import { error } from '@sveltejs/kit';
import { eModoServidor } from '#lib/ambiente-servidor';
import {
  ativar2fa,
  confirmarPassword,
  desativar2fa,
  estado2fa
} from '../../../../db/autenticacao.ts';
import {
  chaveLimitador,
  consumirTentativa,
  limparSucesso
} from '../../../../db/rate-limit.ts';
import { gerarSecret, uriTotp } from '../../../../db/totp.ts';
import type { RequestHandler } from './$types';

/** Nenhuma resposta deste endpoint pode ficar em cache: inclui segredos 2FA. */
const SEM_CACHE = { 'Cache-Control': 'no-store' };

function professor(locals: App.Locals): string {
  if (!eModoServidor()) error(404, 'Não encontrado');
  if (!locals.utilizador || locals.utilizador.papel !== 'professora') {
    error(403, 'Acesso reservado à professora.');
  }
  return locals.utilizador.id;
}

export const GET: RequestHandler = ({ locals }) => {
  const id = professor(locals);
  return Response.json(estado2fa(id), { headers: SEM_CACHE });
};

export const POST: RequestHandler = async ({ request, locals }) => {
  const id = professor(locals);
  const dados = await request.json().catch(() => null) as {
    acao?: string;
    secret?: string;
    codigo?: string;
    password?: string;
  } | null;
  if (!dados?.acao) error(400, 'Pedido inválido.');

  // Qualquer alteração ao segundo fator exige a palavra-passe atual. Um
  // cookie roubado não pode, por si só, desativar o 2FA ou gerar códigos
  // novos. O limite é por conta (não por IP) para não depender do header.
  const chave = chaveLimitador('2fa', 'conta', id);
  if (!consumirTentativa(chave).permitido) {
    return Response.json(
      { erro: 'Demasiadas tentativas. Espera um pouco antes de tentar outra vez.' },
      { status: 429, headers: { ...SEM_CACHE, 'Retry-After': '900' } }
    );
  }
  if (!dados.password || !(await confirmarPassword(id, dados.password))) {
    return Response.json(
      { erro: 'Palavra-passe incorreta.' },
      { status: 403, headers: SEM_CACHE }
    );
  }
  limparSucesso(chave);

  if (dados.acao === 'gerar') {
    const secret = gerarSecret();
    return Response.json({
      secret,
      uri: uriTotp(secret, locals.utilizador!.email)
    }, { headers: SEM_CACHE });
  }

  if (dados.acao === 'ativar') {
    if (!dados.secret || !dados.codigo) error(400, 'Faltam dados.');
    const r = await ativar2fa(id, dados.secret, dados.codigo);
    if (!r.ok) return Response.json({ erro: r.erro }, { status: 400, headers: SEM_CACHE });
    return Response.json({ ok: true, recuperacoes: r.recuperacoes }, { headers: SEM_CACHE });
  }

  if (dados.acao === 'desativar') {
    desativar2fa(id);
    return Response.json({ ok: true }, { headers: SEM_CACHE });
  }

  error(400, 'Ação inválida.');
};
