# Auditoria de segurança — Palavra Viva

Data: 2026-11-30. Âmbito: **apenas instância local** (`127.0.0.1`) com base de
dados SQLite descartável e dados falsos do seed. Nenhum teste contra produção,
hosts externos ou dados reais de alunos/professora.

Inventário da superfície: `docs/superficie.md`. Scripts de ataque: `/tmp/opencode/`
(fora do repositório, não commitados). Todos os achados têm teste de regressão
que falhava antes e passa depois.

## Achados corrigidos

### [Alto] Enumeração de utilizadores por tempo de resposta no login
- **Onde:** `db/autenticacao.ts:entrar()` (linhas ~140-147 antes da correção); rota `POST /api/entrar?tipo=entrar`.
- **Como reproduzir:** medir o tempo de `entrar()` para um email existente e outro inexistente com a mesma password. Script: `/tmp/opencode/confirmar-timing.mjs`.
- **Impacto:** um atacante podia enumerar emails de contas de crianças mesmo com mensagens de erro idênticas, facilitando phishing e vigilância de menores (RGPD).
- **Correção:** commit `d6968c2`. Hash Argon2id "fantasma" com os mesmos parâmetros, calculado uma vez por processo, para contas inexistentes. Nunca gravado na BD.
- **Teste:** `db/autenticacao.test.ts` — "entrar: nao permite enumeracao de contas por tempo de resposta".
- **Medição:** existente 190,9x mais lento antes (196 ms vs 1 ms); depois 0,9x (189,6 ms vs 216,6 ms).

### [Alto] CSRF em pedidos JSON que alteram estado
- **Onde:** `src/hooks.server.ts`; rotas `POST /api/sessoes`, `PUT /api/estado`, `POST /api/copia`, `POST /api/2fa`.
- **Como reproduzir:** com um cookie de sessão válido, enviar `fetch(url, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json', Origin: 'https://atacante.exemplo.pt' }, body: '{}' })`. Script: `/tmp/opencode/confirmar-csrf-json.mjs`.
- **Impacto:** um site externo terminava todas as sessões da professora (negação de serviço) e podia alterar dados pedagógicos. O SvelteKit só verificava `Origin` em pedidos de formulário; `SameSite=Lax` não cobre todos os fluxos de `fetch` com credenciais.
- **Correção:** commit `3d984aa`. Guarda global no `handle` para `POST`/`PUT`/`PATCH`/`DELETE`, comparando `Origin` com a origem configurada em `ORIGIN`.
- **Teste:** `src/lib/seguranca/csrf.test.ts` (4 casos).
- **Medição:** `/api/sessoes` com Origin externo devolvia 200 e encerrava a sessão; agora devolve 403 e a sessão permanece válida.

### [Médio] Escrita sem `If-Match` sobrescrevia estado concurrentemente
- **Onde:** `src/lib/utils/revisao.ts:correspondeEtag()`; rota `PUT /api/estado`.
- **Como reproduzir:** enviar `PUT /api/estado` sem cabeçalho `If-Match` com um estado modificado. Script: `/tmp/opencode/confirmar-etag.mjs`.
- **Impacto:** perda silenciosa de alterações feitas por outra aba; quebra da garantia de 412 documentada no sistema.
- **Correção:** commits `196d527` e `f2e53e5`. Cabeçalho ausente ou vazio devolve 412 com o estado vencedor e nada é gravado.
- **Teste:** `src/lib/utils/revisao.test.ts`.
- **Medição:** antes 200 com gravação; depois 412 sem alteração do estado.

### [Médio] Service worker cacheava páginas autenticadas e servia versões antigas
- **Onde:** `static/sw.js` (navegações e assets).
- **Como reproduzir:** registar o SW na build estática e navegar para `/professor/`; o handler chamava `caches.put()` com o HTML. Teste automatizado com `self` falso.
- **Impacto:** HTML com dados pessoais podia ficar retido no browser se o mesmo domínio passasse a servir a build com servidor; atualizações de segurança podiam ser servidas de cache indefinidamente.
- **Correção:** commit `8ccac3a`. Rotas privadas e API nunca passam pelo SW; respostas com `Set-Cookie` ou `Cache-Control: no-store|private` não são cacheadas; navegações vão sempre à rede sem fallback de cache antigo.
- **Teste:** `static/sw.test.ts` (3 casos).

### [Alto] Race condition e credential stuffing no rate limit
- **Onde:** `db/rate-limit.ts`, `src/routes/api/entrar/+server.ts`, `src/routes/api/recuperar/+server.ts`.
- **Como reproduzir:** 30 logins em simultâneo para a mesma conta; 10 logins com a mesma password em contas不同 desde o mesmo IP. Script: `/tmp/opencode/concorrencia.mjs`.
- **Impacto:** brute force paralelo e credential stuffing contornavam o bloqueio; pico de 30 hashes Argon2id em simultâneo (embora a fila limitasse a memória a ~76 MiB).
- **Correção:** commit `d957d37`. `consumirTentativa()` verifica e regista atomicamente; nova chave `login-ip` com limite de 20 por 15 min que não é limpa em login bem-sucedido. Recuperação usa a mesma operação atómica.
- **Teste:** `db/rate-limit.test.ts` (2 casos novos).
- **Medição:** 30 logins concorrentes: 0 → 25 bloqueados (5 permitidos), 5,4 s → 1,0 s; stuffing 10 contas: 0 → 10 bloqueadas.

## Testado sem encontrar problemas

- **Cabeçalhos de segurança:** CSP com nonce e sem `unsafe-inline` em `script-src`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, HSTS apenas em HTTPS — `scripts/testes-seguranca.mjs` (22/22).
- **Cookies:** `HttpOnly`, `SameSite=Lax`, `Secure` em HTTPS, `Path=/`, expiração de 7 dias; rotação do token após login (session fixation) verificada.
- **Autorização/IDOR:** sem sessão → 401; criança em rotas de professora → 403; histórico de recursos de outra turma → 403; `contexto` sempre derivado da sessão.
- **Mass assignment:** campos `role`, `id`, `owner` enviados em `PUT /api/estado` não persistem.
- **Injeção:** nenhuma concatenação de input em SQL; XSS refletido com `<script>`, `javascript:`, aspas e `'; DROP TABLE` não é devolvido ao HTML; nenhum `{@html}`/`innerHTML` no código.
- **Path traversal:** `/.env`, `/.git/config`, `*.sqlite` e `../etc/passwd` devolvem 404.
- **Corpo/JSON:** >5 MB devolve 413; JSON malformado devolve 400 (nunca 500).
- **Recuperação:** resposta idêntica para conta existente e inexistente; token de uso único e expiração de 30 min; rate limit com `Retry-After`; injeção de cabeçalhos SMTP removida por `seguroCabecalho`.
- **Build com servidor:** código `1234` e credenciais de demo ausentes; isolamento demo/servidor verificado por `deno task verificar:demo`.
- **Segredos:** nenhum `.env` ou `*.db` versionado; nenhum segredo no working tree ou no histórico git (`git log --all` + `git grep` por commit); apenas placeholders em `.env.example`.
- **Dependências:** `deno.lock` commitado, imports com versão fixa, CI sem segredos e com `permissions: contents: read`.

## Não foi possível testar

- Envio SMTP real (sem credenciais); foi usado transporte falso e um servidor SMTP local descartável.
- Múltiplas réplicas: rate limit e fila de hashes são em memória (ver `docs/adr/0001-escala-horizontal.md`).
- Host header poisoning no link de recuperação com `ORIGIN` ausente: o adapter Node exige `ORIGIN` válido e recusa arrancar sem ele; o fallback para `url.origin` em `linkRedefinicao` continua a existir para chamadas internas.
- Consentimento, base legal e prazos de retenção de dados de menores — decisão da escola, fora do âmbito técnico.

## Riscos residuais

- **Rate limit e fila de hashes em memória:** não são partilhados entre réplicas; atrás de várias instâncias, um atacante pode distribuir pedidos. Mitigação futura: Redis/SQLite partilhado (a interface `RateLimiter`/`HashQueue` já o permite).
- **`ORIGIN` é obrigatório em produção:** se for omitido, os cookies perdem `Secure` e o HSTS não é enviado. O deploy deve sempre defini-lo com HTTPS.
- **`PALAVRA_VIVA_DEV=1`:** imprime o token de recuperação no console (agora com aviso explícito e email mascarado). Nunca deve ser ativado em produção; o `.env.example` já o deixa comentado com aviso.
- **Limite por IP partilhado:** configurável por `PALAVRA_VIVA_LIMITE_IP` (padrão 20/15 min); em redes com NAT muito partilhado pode ser necessário aumentar o valor, o que reduce a proteção contra stuffing distribuído.
- **Métricas agregadas:** o código verifica que não contêm identificadores, mas grupos muito pequenos de crianças podem permitir reidentificação por dedução; política de divulgação a definir pela escola.
- **`SameSite=Lax`:** a guarda de `Origin` acrescentada cobre pedidos com `credentials`, mas browsers antigos sem suporte a `Origin` em `fetch` dependem apenas do `SameSite`.

## Segunda ronda (endurecimento)

Revisão independente realizada após as correções acima. Nenhum achado Crítico.

### [Alto] Recuperação permitia adivinhar passwords sem limite

- **Onde:** `src/routes/api/recuperar/+server.ts`.
- **Como reproduzir:** pedir um token com email válido (o contador era limpo), provar 5 passwords com `tipo=redefinir` (chave por token, nova cada vez), repetir. Cada ciclo dava 5 tentativas Argon2id novas — contornava por completo o limite de login.
- **Correção:** o fluxo inteiro (pedido + redefinição) usa uma única chave por IP (`recuperacao:...:fluxo`), sem `limparSucesso`. O contador já não é reposto ao gerar novo token.
- **Teste:** `db/rate-limit.test.ts` e caso 3b em `tests/security/integracao.test.mjs` (19/24 pedidos bloqueados ao repetir 4 ciclos).

### [Alto] 2FA podia ser desativado sem reautenticação

- **Onde:** `src/routes/api/2fa/+server.ts`, `db/autenticacao.ts`.
- **Como reproduzir:** com um cookie de sessão roubado (válido 7 dias), `POST /api/2fa` com `{"acao":"desativar"}` desligava o segundo fator sem password nem código; `gerar`/`ativar` substituía o segredo e entregava os códigos de recuperação ao atacante.
- **Correção:** `confirmarPassword()` verifica a palavra-passe atual em todas as alterações ao 2FA, com limite por conta. O segredo TOTP deixou de ser devolvido por `GET /api/2fa` / `estado2fa()`, e o endpoint passou a enviar `Cache-Control: no-store`.
- **Teste:** `db/autenticacao.test.ts` (confirmação correta/incorreta e ausência de `secret` no estado).

### [Médio] Códigos TOTP reutilizáveis e bloqueio por login incompleto

- **Onde:** `db/totp.ts`, `src/routes/api/entrar/+server.ts`.
- **Correção:** o contador por conta é reposto quando a password estava correta mas o segundo fator falhou ou não foi fornecido (`passwordCorreta` em `ResultadoLogin`); o limite dedicado `2fa` continua a travar a adivinhação de códigos. O código de convite passou a ser comparado em tempo constante (`comparaConstanteTexto`).
- **Nota residual:** a janela TOTP de ±1 período continua a aceitar um código observado durante ~90 s; corrigi-la exigiria migração e invalidaria sessões 2FA atuais.

## Melhorias pós-auditoria (defesa em profundidade)

| Ref. | Mudança | Commit |
| --- | --- | --- |
| Tokens de recuperação guardados apenas como SHA-256; migração 005 invalida tokens pendentes | `b4f6aeb` |
| `linkRedefinicao` falha fechado: exige `ORIGIN`, nunca usa o `Host` do pedido | `bb43aca` |
| `PALAVRA_VIVA_LIMITE_IP` torna configurável o limite por IP (padrão 20) | `bdd6be9` |
| Log de desenvolvimento usa `console.warn`, aviso explícito e email mascarado | `1c808d8` |
| Testes de integração HTTP das quatro regressões passaram a correr no CI | `aa754dc` |
| Validação fail-closed de configuração no arranque; CSRF sem fallback para `Host`; headers CORP e X-Permitted-Cross-Domain-Policies | ronda 2 |
| Whitelist de redirecionamento partilhada entre cliente e servidor (`destinoSeguro`) | ronda 2 |

## Conclusão

- Zero achados Críticos ou Altos em aberto.
- Brute force local: 5 aceites em 40 tentativas sequenciais; 5 em 30 tentativas concorrentes (antes: 30/30), com bloqueio mensurável e `Retry-After`.
- Recuperação: ciclos repetidos de pedido de token + 5 tentativas deixaram de repor o limite (19/24 bloqueados).
- Nenhum segredo no repositório ou histórico; nenhum dado pessoal em logs de produção, respostas ou cache do service worker.
- Suite final: `deno task test` (7 + 3 + 32 + 52 = 94 testes), `deno task check` (0 erros/0 avisos), `deno task test:seguranca` (22 verificações + 5 de integração HTTP), `deno task verificar:demo` (isolamento OK), `deno task audit` (sem vulnerabilidades).
