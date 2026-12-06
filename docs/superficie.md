# Superfície de ataque — Palavra Viva

Mapa criado na Fase 0 da auditoria de segurança (`SECURITY_AUDIT.md`).
Serve de inventário para os scripts de ataque em `/tmp/opencode/` e para o
relatório em `docs/auditoria.md`. Não contém segredos nem dados reais.

## 1. Builds

| Build | Arranque | Dados | Autenticação |
| --- | --- | --- | --- |
| Estática (demo) | `deno task build` | `localStorage` | código `1234`, sem servidor |
| Com servidor | `deno task build:server && deno task start` | SQLite (`PALAVRA_VIVA_DB`) | Argon2id + sessão em BD + opcional 2FA/TOTP |

A distinção é feita por `MODO_SERVIDOR=1` (`src/lib/ambiente-servidor.ts`).
Os endpoints `api/*` devolvem 404 na build estática. O service worker só é
registado na build estática (`src/lib/utils/service-worker.ts`).

## 2. Rotas HTTP

Guarda global em `src/hooks.server.ts`: valida `pv_sessao`, preenche
`locals.utilizador`, redireciona `/professor*` e `/perfil*` para professora e
`/crianca*` para criança. Acrescenta CSP (via `vite.config.ts`, nonce por
pedido), `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`,
`Permissions-Policy` e `Cross-Origin-Opener-Policy`. HSTS só com `ORIGIN=https`.

| Rota | Método | Input | Autorização | Efeito / resposta |
| --- | --- | --- | --- | --- |
| `/entrar/` | GET | — | pública | formulário |
| `/api/entrar?tipo=entrar` | POST | `email`, `password`, `codigo2fa`, `destino` (form) | rate limit por `ip+email` | cria sessão, cookie `pv_sessao`, redirect validado por `destinoSeguro` |
| `/api/entrar?tipo=registar` | POST | `email`, `nome`, `password`, `papel`, `codigo` (form) | rate limit por IP + `politicaRegisto` | cria professora (primeira conta ou convite); criança recusada |
| `/sair` | POST | — | pública | apaga cookie de sessão |
| `/api/sessoes` | POST | — | sessão válida | `terminarTodasSessoes(id)` |
| `/api/recuperar?tipo=pedir` | POST | `email` (form) | rate limit partilhado por IP com `tipo=redefinir` | token 30 min, email SMTP se configurado; resposta idêntica sempre |
| `/api/recuperar?tipo=redefinir` | POST | `token`, `password` (form) | mesmo limite do pedido (novo token não repõe) | troca password, marca token usado, apaga sessões |
| `/redefinir/` | GET | `token` | pública | formulário |
| `/esqueci-me/` | GET | — | pública | formulário |
| `/api/estado` | GET | — | `contextoDoUtilizador` | estado da turma/criança, `Cache-Control: no-store`, ETag |
| `/api/estado` | PUT | JSON completo, `If-Match` | `contextoDoUtilizador` + ETag | 412 com estado atual se conflito; guarda no escopo da sessão; body ≤ 5 MB |
| `/api/copia` | GET | — | `contextoDaProfessora` | exportação da turma |
| `/api/copia` | POST | JSON completo | `contextoDaProfessora` | importação; exige exatamente as crianças da turma; body ≤ 5 MB |
| `/api/criancas` | POST | `{crianca, email, password}` | `contextoDaProfessora` + checagem de turma | cria/atualiza conta de criança da turma |
| `/api/recursos/[id]/historico` | GET | `id` no path | `contextoDaProfessora` + `idsPermitidos` | até 30 versões do recurso, `no-store` |
| `/api/2fa` | GET | — | sessão de professora | estado do 2FA (sem segredo), `no-store` |
| `/api/2fa` | POST | `acao=gerar|ativar|desativar`, `secret`, `codigo`, `password` | sessão de professora + password atual + limite por conta | gera/ativa/desativa TOTP |
| `/api/ia/gerar` | POST | chave Gemini, prompt, tipo e opções candidatas (≤ 32 KB) | sessão de professora + 5 pedidos por conta/15 min | encaminha ao Gemini via `x-goog-api-key`; chave não persistida; resposta `no-store` |
| `/perfil/`, `/professor/`, `/professor/crianca/`, `/crianca/`, `/crianca/sessao/` | GET | — | guarda por papel em `hooks.server.ts` | páginas |

## 3. Cookies

| Nome | Flags | Finalidade |
| --- | --- | --- |
| `pv_sessao` | HttpOnly, SameSite=Lax, Secure se HTTPS, Path=/, Max-Age 7 d | token opaco da sessão |
| `pv_aviso` | HttpOnly, SameSite=Lax, Secure se HTTPS, Path=/, Max-Age 60 s | mensagem flash (evita token na query string) |

Configuração centralizada em `db/cookies.ts`.

## 4. Base de dados e escopo

Tabelas (migrações em `db/migrations/`): `utilizadores`, `turmas`, `criancas`,
`recursos`, `sessoes_login`, `tokens_recuperacao`, `codigos_recuperacao`,
`historico_recursos`, `auditoria`, entre outras. Ver `db/schema.ts`.

- Todas as queries usam placeholders `?`; nenhuma concatenação de input do
  cliente em SQL foi encontrada na leitura inicial (confirmar com grep na Fase 1).
- `db/escopo.ts` + `src/lib/autorizacao/contexto.ts`: o escopo vem sempre da
  sessão; IDs de turma/criança vindos do cliente são rejeitados ou comparados.
- Sessões: `id` = `crypto.randomUUID()` (122 bits), expiração 7 dias, limpeza
  oportunista no login, `sair()` e `terminarTodasSessoes()`.
- Tokens de recuperação: `id` = UUID, validade 30 min, `usado_em`, apagados
  em novo pedido; guardados em claro na BD (avaliar na Fase 1 se é achado).

## 5. Pontos de input

- `request.formData()`: `/api/entrar`, `/api/recuperar`.
- `request.json()`: `/api/estado` (via `validarCopia`), `/api/copia`,
  `/api/criancas`, `/api/2fa`, `/api/ia/gerar`.
- `url.searchParams`: `tipo`, `destino`, `token` (redefinir).
- `params.id`: histórico de recursos.
- `getClientAddress()`: chaves de rate limit (verificar confiança em headers
  `X-Forwarded-For`/`X-Real-IP` no adapter na Fase 1).
- `url.origin` + `ORIGIN`: link de recuperação (`db/servico-recuperacao.ts`).

## 6. Dependências e permissões

- `deno.json`: imports fixados com versão, `deno.lock` versionado. Tarefas de
  desenvolvimento usam `-A`; produção usa `node servidor/index.js` (adapter
  Node). `scripts/deploy-servidor.sh` a rever na Fase 1.
- `package.json`: `@noble/hashes` 2.4.0, `@sveltejs/adapter-node` 6.0.6,
  `nodemailer` `^10.6.1` (caret — verificar lock).
- CI em `.github/workflows/ci.yml` e `pages.yml` a rever na Fase 1.

## 7. Fora de escopo / não testável localmente

- SMTP real (sem credenciais; usar transporte falso em testes).
- Várias réplicas (rate limit e fila de hashes são em memória — risco conhecido,
  documentado em `docs/adr/0001-escala-horizontal.md`).
- Dados reais de alunos/professora: apenas dados falsos do seed.
