/** Migração 005 gerada a partir de db/migrations/005_tokens_hash.sql. */
export const MIGRACAO_TOKENS_HASH = `-- Guarda apenas o hash do token de recuperação, nunca o token em claro.
-- Os tokens pendentes são invalidados: quem os tinha pode pedir um novo.
-- É uma janela de 30 minutos e a invalidação é desejável numa atualização
-- de segurança (evita que um token antigo em claro continue a servir).

ALTER TABLE tokens_recuperacao ADD COLUMN token_hash TEXT;

DELETE FROM tokens_recuperacao;

CREATE UNIQUE INDEX IF NOT EXISTS idx_recuperacao_token_hash
  ON tokens_recuperacao(token_hash);
`;
