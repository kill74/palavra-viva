/**
 * Sincronização de estado no modo servidor.
 *
 * A store do navegador usa este endpoint sempre que uma alteração é feita.
 * O corpo é validado como uma cópia completa e gravado dentro do escopo da
 * sessão: nenhum ID de criança ou turma é aceite do cliente.
 *
 * A revisão otimista usa `ETag`/`If-Match`: se outra aba guardou entretanto,
 * devolvemos 412 com o estado atual para o cliente se atualizar.
 */
import { error } from '@sveltejs/kit';
import { RepositorioDb } from '#lib/repositorios/db';
import { contextoDoUtilizador } from '#lib/autorizacao/contexto';
import { validarCopia } from '#lib/utils/backup';
import { etagEstado, correspondeEtag } from '#lib/utils/revisao';
import { exigirTamanho } from '#lib/utils/limite-body';
import type { RequestHandler } from './$types';

function estadoDoCorpo(texto: string) {
  const resultado = validarCopia(texto);
  if (!resultado.dados) error(400, resultado.erros.join(' '));
  return resultado.dados;
}

/** Cabeçalhos de resposta que impedem caches intermédias. */
const SEM_CACHE = { 'Cache-Control': 'no-store' };

export const GET: RequestHandler = async ({ locals }) => {
  const estado = await new RepositorioDb().carregar(contextoDoUtilizador(locals));
  return Response.json(estado, {
    headers: { ...SEM_CACHE, ETag: etagEstado(estado) }
  });
};

export const PUT: RequestHandler = async ({ request, locals }) => {
  const contexto = contextoDoUtilizador(locals);
  const repositorio = new RepositorioDb();
  exigirTamanho(request);
  const estado = estadoDoCorpo(await request.text());
  const atual = await repositorio.carregar(contexto);

  if (!correspondeEtag(request.headers.get('if-match'), etagEstado(atual))) {
    // O cliente vai recarregar: devolvemos o estado vencedor para evitar
    // uma segunda viagem e para não perder a alteração da outra aba.
    return Response.json(
      { erro: 'Outra aba guardou alterações entretanto.', estado: atual },
      { status: 412, headers: { ...SEM_CACHE, ETag: etagEstado(atual) } }
    );
  }

  try {
    await repositorio.guardar(estado, contexto);
  } catch (erro) {
    error(400, erro instanceof Error ? erro.message : 'Não foi possível guardar os dados.');
  }
  return Response.json(
    { ok: true },
    { headers: { ...SEM_CACHE, ETag: etagEstado(estado) } }
  );
};
