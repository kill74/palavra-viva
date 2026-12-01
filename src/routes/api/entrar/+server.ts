import { redirect } from '@sveltejs/kit';
import { entrar, politicaRegisto, registarUtilizador } from '../../../../db/autenticacao.ts';
import { definirAviso, definirSessao } from '../../../../db/cookies.ts';
import {
  chaveLimitador,
  consumirTentativa,
  limparSucesso
} from '../../../../db/rate-limit.ts';
import { destinoSeguro } from '#lib/utils/destino';
import type { RequestHandler } from './$types';

/** Endpoint de autenticação, usado apenas na build com servidor. */
export const POST: RequestHandler = async ({ request, cookies, url, getClientAddress }) => {
  const tipo = url.searchParams.get('tipo') ?? 'entrar';
  const dados = await request.formData();
  const email = String(dados.get('email') ?? '');
  const password = String(dados.get('password') ?? '');
  const codigo2fa = String(dados.get('codigo2fa') ?? '').trim();
  const destino = String(dados.get('destino') ?? '');

  const ip = getClientAddress();
  // O registo é limitado por IP (não por email): um atacante pode rodar
  // emails diferentes e contornar uma chave que inclua o email.
  const chaveRegisto = chaveLimitador('registo', ip, 'ip');
  const chaveLogin = chaveLimitador('login', ip, email);
  // Limite adicional por IP: sem ele, um atacante rodava uma password comum
  // em centenas de contas不同 e nunca batia na chave por email (stuffing).
  const chaveLoginIp = chaveLimitador('login-ip', ip, 'ip');

  if (tipo === 'registar') {
    if (!consumirTentativa(chaveRegisto).permitido) {
      definirAviso(cookies, 'Demasiados pedidos. Espera um pouco antes de tentar outra vez.');
      redirect(303, '/entrar/');
    }
    const nome = String(dados.get('nome') ?? '');
    const papel = String(dados.get('papel') ?? 'professora');
    const codigo = String(dados.get('codigo') ?? '');

    // Nunca permitir registo público de criança: essas contas são criadas pela professora.
    if (papel !== 'professora') {
      definirAviso(cookies, 'Só a professora pode criar contas de criança.');
      redirect(303, '/entrar/');
    }
    const politica = politicaRegisto(codigo);
    if (!politica.permitido) {
      definirAviso(cookies, politica.erro ?? 'Registo não permitido.');
      redirect(303, '/entrar/');
    }
    const resultado = await registarUtilizador({ email, nome, password, papel: 'professora' });
    if (!resultado.utilizador) {
      definirAviso(cookies, resultado.erros.join(' '));
      redirect(303, '/entrar/');
    }
    limparSucesso(chaveRegisto);
    redirect(303, '/entrar/?registado=1');
  }

  const permitidoLogin = consumirTentativa(chaveLogin).permitido;
  const permitidoIp = consumirTentativa(chaveLoginIp).permitido;
  if (!permitidoLogin || !permitidoIp) {
    definirAviso(cookies, 'Demasiadas tentativas. Espera um pouco antes de tentar outra vez.');
    redirect(303, '/entrar/');
  }

  const resultado = await entrar(email, password, codigo2fa || undefined);

  // O segundo fator tem o seu próprio limitador: conhecer a password não
  // pode permitir testar milhões de códigos TOTP sem bloqueio. Quando a
  // password estava correta, repomos o contador por conta: um ataque ao
  // código 2FA não pode deixar a vítima trancada fora da própria conta.
  if (resultado.passwordCorreta) limparSucesso(chaveLogin);
  if (resultado.utilizadorId && (resultado.requer2fa || resultado.erro?.includes('verificação'))) {
    const chave2fa = chaveLimitador('2fa', ip, resultado.utilizadorId);
    if (!consumirTentativa(chave2fa).permitido) {
      definirAviso(cookies, 'Demasiadas tentativas de verificação. Espera um pouco.');
      redirect(303, '/entrar/');
    }
    if (resultado.erro) {
      definirAviso(cookies, resultado.erro);
      redirect(303, '/entrar/');
    }
    limparSucesso(chave2fa);
  }

  if (resultado.requer2fa) {
    return Response.json({ requer2fa: true }, { status: 200 });
  }
  if (!resultado.token || !resultado.utilizador) {
    definirAviso(cookies, resultado.erro ?? 'Não foi possível entrar.');
    redirect(303, '/entrar/');
  }

  limparSucesso(chaveLogin);
  definirSessao(cookies, resultado.token);

  const seguro = destinoSeguro(destino, resultado.utilizador.papel);
  redirect(
    303,
    seguro ?? (resultado.utilizador.papel === 'professora' ? '/professor/' : '/crianca/')
  );
};
