/**
 * Repositório usado na build com servidor.
 *
 * A store continua a chamar `guardar()` após cada alteração; aqui essas
 * chamadas são enviadas ao servidor e serializadas para que duas alterações
 * rápidas não cheguem pela ordem errada (ex.: aprovar e depois eliminar).
 * Cada escrita usa o ETag do último carregamento: se outra aba guardou
 * entretanto, o servidor responde 412 e o chamador pode recarregar.
 */
import type { EstadoDados, Repositorio } from './tipo.ts';

/** Sinaliza que outra aba venceu a escrita. O estado vencedor vem no erro. */
export class ConflitoGravacao extends Error {
  constructor(readonly estado: EstadoDados) {
    super('Outra aba guardou alterações entretanto.');
    this.name = 'ConflitoGravacao';
  }
}

export class RepositorioServidor implements Repositorio {
  private fila: Promise<unknown> = Promise.resolve();
  private etag: string | null = null;

  private serializar<T>(tarefa: () => Promise<T>): Promise<T> {
    const resultado = this.fila.then(tarefa, tarefa);
    this.fila = resultado.then(() => undefined, () => undefined);
    return resultado;
  }

  private async lerJson<T>(resposta: Response): Promise<T> {
    if (!resposta.ok) {
      const detalhe = await resposta.json().catch(() => ({})) as {
        erro?: string;
        estado?: EstadoDados;
      };
      if (resposta.status === 412 && detalhe.estado) {
        throw new ConflitoGravacao(detalhe.estado);
      }
      throw new Error(detalhe.erro ?? `Falha no servidor (${resposta.status}).`);
    }
    return await resposta.json() as T;
  }

  carregar(): Promise<EstadoDados> {
    return this.serializar(async () => {
      const resposta = await fetch('/api/estado', {
        headers: { Accept: 'application/json' }
      });
      const estado = await this.lerJson<EstadoDados>(resposta);
      this.etag = resposta.headers.get('etag');
      return estado;
    });
  }

  guardar(estado: EstadoDados): Promise<void> {
    return this.serializar(async () => {
      const resposta = await fetch('/api/estado', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(this.etag ? { 'If-Match': this.etag } : {})
        },
        body: JSON.stringify(estado)
      });
      const resultado = await this.lerJson<{ ok: boolean }>(resposta);
      const novo = resposta.headers.get('etag');
      this.etag = novo ?? this.etag;
      // O servidor devolve 200 sem etag; calculamos a seguir no carregamento.
      return resultado;
    }).then(() => undefined);
  }

  repor(estado: EstadoDados): Promise<void> {
    return this.serializar(async () => {
      await this.lerJson(await fetch('/api/copia', {
        method: 'POST',
        body: JSON.stringify(estado)
      }));
      this.etag = null; // A cópia altera os dados: próximo carregamento atualiza.
    });
  }
}
