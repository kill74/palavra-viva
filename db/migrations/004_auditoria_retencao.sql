-- Registo de auditoria de operações de dados. Nunca contém dados pessoais:
-- apenas a operação, contagens e a data.
CREATE TABLE IF NOT EXISTS auditoria_dados (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  operacao   TEXT NOT NULL,
  alvo_tipo  TEXT NOT NULL,
  registos   INTEGER NOT NULL DEFAULT 0,
  executado_em TEXT NOT NULL
);
