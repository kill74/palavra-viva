import { error } from '@sveltejs/kit';
import type { Crianca } from '#lib/data/tipos';
import { normalizarPerfil } from '#lib/data/tipos';
import {
  atualizarContaCrianca,
  criarContaCrianca,
  validarPassword
} from '../../../../db/autenticacao.ts';
import { RepositorioDb } from '#lib/repositorios/db';
import { contextoDaProfessora } from '#lib/autorizacao/contexto';
import { base } from '../../../../db/cliente.ts';
import { normalizarEmail } from '../../../../db/seguranca.ts';
import type { RequestHandler } from './$types';

/** Só professoras, e apenas crianças da sua própria turma. */
async function autorizar(locals: App.Locals, criancaId?: string): Promise<string> {
  const contexto = contextoDaProfessora(locals);
  const repositorio = new RepositorioDb();
  const estado = await repositorio.carregar(contexto);
  const daMinhaTurma = estado.criancas.some((c) => c.id === criancaId);
  if (criancaId && !daMinhaTurma) {
    // O id pode pertencer a outra turma: não podemos permitir que esta
    // professora o reutilize e sobrescreva os dados de outrem.
    const existente = base().prepare('SELECT id FROM criancas WHERE id = ?').get(criancaId);
    if (existente) error(403, 'Esta criança pertence a outra turma.');
  }
  return contexto.professoraId;
}

/** Grava a criança na BD da professora (sem depender da store do navegador). */
async function gravarCrianca(
  professoraId: string,
  crianca: Crianca
): Promise<{ nome: string; utilizadorId: string | null }> {
  const db = base();
  const existente = db.prepare('SELECT utilizador_id FROM criancas WHERE id = ?')
    .get(crianca.id) as { utilizador_id: string | null } | undefined;

  if (existente) {
    db.prepare(`UPDATE criancas SET nome=?, idade=?, fase=?, cor=?, nota=?,
      palavras_trabalhadas=?, perfil=? WHERE id=?`)
      .run(crianca.nome, crianca.idade, crianca.fase, crianca.cor, crianca.nota,
        JSON.stringify(crianca.palavrasTrabalhadas),
        JSON.stringify(normalizarPerfil(crianca.perfil)), crianca.id);
    return { nome: crianca.nome, utilizadorId: existente.utilizador_id };
  }

  // A coluna utilizador_id é obrigatória; associamos primeiro à professora
  // e `criarContaCrianca` troca pelo id da conta da criança.
  db.prepare(`INSERT INTO criancas
    (id, utilizador_id, turma_id, nome, idade, fase, cor, nota, palavras_trabalhadas, perfil)
    VALUES (?, ?, (SELECT id FROM turmas WHERE professora_id = ? LIMIT 1), ?, ?, ?, ?, ?, ?, ?)`)
    .run(crianca.id, professoraId, professoraId, crianca.nome, crianca.idade,
      crianca.fase, crianca.cor, crianca.nota, JSON.stringify(crianca.palavrasTrabalhadas),
      JSON.stringify(normalizarPerfil(crianca.perfil)));
  return { nome: crianca.nome, utilizadorId: null };
}

export const POST: RequestHandler = async ({ request, locals }) => {
  const dados = await request.json().catch(() => null) as {
    crianca?: Crianca;
    email?: string;
    password?: string;
  } | null;

  if (!dados?.crianca?.id || !dados.crianca.nome || !dados.email || !dados.password) {
    return Response.json({ erro: 'Faltam dados da criança ou da conta.' }, { status: 400 });
  }
  // Validar a conta ANTES de gravar a criança: se a validação falhar depois,
  // ficaria um registo órfão sem utilizador associado.
  const errosConta = validarPassword(dados.password);
  const email = normalizarEmail(dados.email);
  if (errosConta.length > 0 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return Response.json(
      { erro: errosConta.join(' ') || 'Escreve um email válido.' },
      { status: 400 }
    );
  }
  if (base().prepare('SELECT id FROM utilizadores WHERE email = ?').get(email)) {
    return Response.json({ erro: 'Já existe uma conta com esse email.' }, { status: 400 });
  }

  const professorId = await autorizar(locals, dados.crianca.id);
  const alvo = await gravarCrianca(professorId, dados.crianca);

  if (alvo.utilizadorId) {
    const erros = await atualizarContaCrianca({
      utilizadorId: alvo.utilizadorId,
      email: dados.email,
      password: dados.password
    });
    if (erros.length > 0) return Response.json({ erro: erros.join(' ') }, { status: 400 });
    return Response.json({ ok: true });
  }

  const resultado = await criarContaCrianca({
    email: dados.email,
    nome: alvo.nome,
    password: dados.password,
    criancaId: dados.crianca.id
  });
  if (!resultado.utilizadorId) {
    return Response.json({ erro: resultado.erros.join(' ') }, { status: 400 });
  }
  return Response.json({ ok: true, utilizadorId: resultado.utilizadorId });
};
