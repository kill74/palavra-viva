/** Migração 006 gerada a partir de db/migrations/006_perfil_acessibilidade.sql. */
export const MIGRACAO_PERFIL_ACESSIBILIDADE = `-- TP2: perfil de acessibilidade por criança e parâmetros configuráveis dos
-- recursos. Todas as colunas são aditivas e têm valores por omissão, pelo que
-- as bases e as cópias antigas continuam válidas.

ALTER TABLE criancas ADD COLUMN perfil TEXT NOT NULL DEFAULT '{}';

ALTER TABLE recursos ADD COLUMN max_tentativas INTEGER NOT NULL DEFAULT 2;

ALTER TABLE recursos ADD COLUMN prototipo_origem TEXT NOT NULL DEFAULT 'palavra-viva';
`;
