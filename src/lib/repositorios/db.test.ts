import { assertEquals, assertRejects } from 'jsr:@std/assert';
import { base } from '../../../db/cliente.ts';
import type { Crianca } from '../data/tipos.ts';
import { RepositorioDb } from './db.ts';
import type { EstadoDados } from './tipo.ts';

const IDS = {
  profA: 'p-repo-a', profB: 'p-repo-b',
  turmaA: 't-repo-a', turmaB: 't-repo-b',
  utilA: 'u-repo-a', utilB: 'u-repo-b',
  criancaA: 'c-repo-a', criancaB: 'c-repo-b'
};

function estadoComRecurso(criancaId: string): EstadoDados {
  const crianca: Crianca = {
    id: criancaId, nome: criancaId, idade: 6, fase: 1,
    cor: 'coral', nota: '', palavrasTrabalhadas: [],
    perfil: {
      contraste: 'alto',
      espacamento: 'amplo',
      tamanhoBotao: 'grande',
      velocidadeAudio: 1.2,
      reduzirMovimento: true
    }
  };
  return {
    versao: 1,
    criancas: [crianca],
    recursos: [{
      id: `rec-${criancaId}`, criancaId, palavraId: 'uva', palavra: 'uva',
      silabas: ['u', 'va'], frase: 'A uva é doce.', tipo: 'cartao', fase: 1,
      opcoes: [], apoios: { imagem: true, audio: true, silabas: false },
      estado: 'aprovado', origem: 'manual', prompt: '', modelo: '',
      criadoEm: '2026-01-01T00:00:00.000Z', feedbackCerto: 'Bem!',
      feedbackErrado: 'Tenta.', validacao: [],
      maxTentativas: 3, prototipoOrigem: 'letrinhas'
    }],
    sessoes: [],
    escritas: []
  };
}

Deno.test('RepositorioDb: edições guardam versões anteriores no histórico', async () => {
  const db = base();
  const ctx = { professoraId: 'p-hist' };
  const agora = new Date().toISOString();
  try {
    db.prepare(`INSERT INTO utilizadores (id, email, nome, papel, password_hash, criado_em)
      VALUES (?, ?, ?, 'professora', ?, ?)`)
      .run('p-hist', 'hist@teste.pt', 'Hist', 'x', agora);
    db.prepare(`INSERT INTO turmas (id, nome, professora_id, criado_em)
      VALUES (?, ?, ?, ?)`)
      .run('t-hist', 'Histórico', 'p-hist', agora);
    db.prepare(`INSERT INTO utilizadores (id, email, nome, papel, password_hash, criado_em)
      VALUES (?, ?, ?, 'crianca', ?, ?)`)
      .run('u-hist', 'crianca-hist@teste.pt', 'Criança Histórico', 'x', agora);
    db.prepare(`INSERT INTO criancas (id, utilizador_id, turma_id, nome, idade, fase, cor)
      VALUES (?, ?, ?, ?, 6, 1, 'coral')`)
      .run('c-hist', 'u-hist', 't-hist', 'Histórico');

    const repositorio = new RepositorioDb();
    const estado = estadoComRecurso('c-hist');
    await repositorio.guardar(estado, ctx);
    assertEquals(db.prepare('SELECT COUNT(*) AS n FROM historico_recursos WHERE recurso_id = ?')
      .get('rec-c-hist'), { n: 0 });

    // O perfil e os parâmetros do TP2 fazem a viagem de ida e volta pela BD.
    const guardado = await repositorio.carregar(ctx);
    assertEquals(guardado.criancas[0].perfil, estado.criancas[0].perfil);
    assertEquals(guardado.recursos[0].maxTentativas, 3);
    assertEquals(guardado.recursos[0].prototipoOrigem, 'letrinhas');

    const editado = structuredClone(estado);
    editado.recursos[0].frase = 'A uva está na mesa.';
    await repositorio.guardar(editado, ctx);
    const versoes = db.prepare(`SELECT estado, dados FROM historico_recursos
      WHERE recurso_id = ? ORDER BY id DESC`).all('rec-c-hist') as Array<{
        estado: string;
        dados: string;
      }>;
    assertEquals(versoes.length, 1);
    assertEquals(versoes[0].estado, 'aprovado');
    assertEquals((JSON.parse(versoes[0].dados) as { frase: string }).frase, 'A uva é doce.');

    // Gravar o mesmo estado outra vez não cria snapshot repetido.
    await repositorio.guardar(editado, ctx);
    assertEquals((db.prepare('SELECT COUNT(*) AS n FROM historico_recursos WHERE recurso_id = ?')
      .get('rec-c-hist') as { n: number }).n, 1);
  } finally {
    db.prepare('DELETE FROM historico_recursos WHERE crianca_id = ?').run('c-hist');
    db.prepare('DELETE FROM recursos WHERE crianca_id = ?').run('c-hist');
    db.prepare('DELETE FROM criancas WHERE id = ?').run('c-hist');
    db.prepare('DELETE FROM turmas WHERE id = ?').run('t-hist');
    db.prepare('DELETE FROM utilizadores WHERE id IN (?, ?)').run('p-hist', 'u-hist');
  }
});

Deno.test('RepositorioDb: leitura, escrita e reposição ficam presas à turma', async () => {
  const db = base();
  const agora = new Date().toISOString();
  const ctxA = { professoraId: IDS.profA };
  const ctxB = { professoraId: IDS.profB };

  try {
    for (const [id, papel, email] of [
      [IDS.profA, 'professora', 'repo-a@teste.pt'],
      [IDS.profB, 'professora', 'repo-b@teste.pt'],
      [IDS.utilA, 'crianca', 'repo-crianca-a@teste.pt'],
      [IDS.utilB, 'crianca', 'repo-crianca-b@teste.pt']
    ]) {
      db.prepare(`INSERT INTO utilizadores
        (id, email, nome, papel, password_hash, criado_em) VALUES (?, ?, ?, ?, ?, ?)`)
        .run(id, email, id, papel, 'hash-teste', agora);
    }
    db.prepare('INSERT INTO turmas (id, nome, professora_id, criado_em) VALUES (?, ?, ?, ?)')
      .run(IDS.turmaA, 'A', IDS.profA, agora);
    db.prepare('INSERT INTO turmas (id, nome, professora_id, criado_em) VALUES (?, ?, ?, ?)')
      .run(IDS.turmaB, 'B', IDS.profB, agora);
    for (const [id, util, turma] of [
      [IDS.criancaA, IDS.utilA, IDS.turmaA],
      [IDS.criancaB, IDS.utilB, IDS.turmaB]
    ]) {
      db.prepare(`INSERT INTO criancas
        (id, utilizador_id, turma_id, nome, idade, fase, cor, palavras_trabalhadas)
        VALUES (?, ?, ?, ?, 6, 1, 'coral', '[]')`).run(id, util, turma, id);
    }
    db.prepare(`INSERT INTO sessoes_login (id, utilizador_id, criado_em, expira_em)
      VALUES (?, ?, ?, ?)`).run('sess-repo-a', IDS.profA, agora, '2099-01-01T00:00:00.000Z');

    const repositorio = new RepositorioDb();
    const estadoA = estadoComRecurso(IDS.criancaA);
    const estadoB = estadoComRecurso(IDS.criancaB);

    assertEquals((await repositorio.carregar(ctxA)).criancas.map((c) => c.id), [IDS.criancaA]);
    assertEquals((await repositorio.carregar(ctxB)).criancas.map((c) => c.id), [IDS.criancaB]);

    await repositorio.guardar(estadoA, ctxA);
    assertEquals((await repositorio.carregar(ctxA)).recursos.length, 1);
    assertEquals((await repositorio.carregar(ctxB)).recursos.length, 0);

    // Uma professora não pode introduzir a criança da outra na sua cópia.
    const misto: EstadoDados = {
      ...estadoA,
      criancas: [...estadoA.criancas, ...estadoB.criancas]
    };
    await assertRejects(() => repositorio.guardar(misto, ctxA));

    // Repor a turma A não apaga dados da turma B nem sessões de login.
    await repositorio.repor(estadoA, ctxA);
    assertEquals((await repositorio.carregar(ctxB)).recursos.length, 0);
    assertEquals((await repositorio.carregar(ctxA)).recursos.length, 1);
    assertEquals(db.prepare('SELECT id FROM sessoes_login WHERE id = ?').get('sess-repo-a'),
      { id: 'sess-repo-a' });
  } finally {
    db.prepare('DELETE FROM sessoes_login WHERE id = ?').run('sess-repo-a');
    db.prepare('DELETE FROM sessoes WHERE crianca_id IN (?, ?)').run(IDS.criancaA, IDS.criancaB);
    db.prepare('DELETE FROM escritas WHERE crianca_id IN (?, ?)').run(IDS.criancaA, IDS.criancaB);
    db.prepare('DELETE FROM recursos WHERE crianca_id IN (?, ?)').run(IDS.criancaA, IDS.criancaB);
    db.prepare('DELETE FROM criancas WHERE id IN (?, ?)').run(IDS.criancaA, IDS.criancaB);
    db.prepare('DELETE FROM turmas WHERE id IN (?, ?)').run(IDS.turmaA, IDS.turmaB);
    db.prepare('DELETE FROM utilizadores WHERE id IN (?, ?, ?, ?)')
      .run(IDS.profA, IDS.profB, IDS.utilA, IDS.utilB);
  }
});
