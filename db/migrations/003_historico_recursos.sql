-- Histórico de versões dos recursos pedagógicos.
-- Cada gravação que altera um recurso guarda uma cópia imutável anterior.
CREATE TABLE IF NOT EXISTS historico_recursos (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  recurso_id  TEXT NOT NULL,
  crianca_id  TEXT NOT NULL REFERENCES criancas(id) ON DELETE CASCADE,
  estado      TEXT NOT NULL,
  criado_em   TEXT NOT NULL,
  dados       TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_historico_recurso
  ON historico_recursos(recurso_id, id DESC);
