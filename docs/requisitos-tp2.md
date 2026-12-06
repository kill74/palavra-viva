# Requisitos do TP2 → implementação e evidência

Este mapa fecha a rastreabilidade entre o enunciado do TP2 e o código entregue.
Cada linha indica onde o requisito está implementado e como pode ser verificado.
A versão narrativa, com as decisões pedagógicas, está em `/metodo` e no relatório.

## Percursos e conteúdo

| Requisito | Implementação | Verificação |
| --- | --- | --- |
| Percurso distinto para professora e criança | `src/routes/professor/`, `src/routes/crianca/`, `src/lib/components/Cabecalho.svelte` | Testes funcionais: entrada, escolha de criança, sessão e regresso ao perfil |
| Jogo didático extra de construção silábica | `src/routes/crianca/aventura/+page.svelte`, `src/lib/utils/aventura.ts` | Usa até cinco palavras com recursos aprovados na sequência do método; suporta teclado, áudio repetível, pista contabilizada e regista tentativas/ajudas |
| Oito tipos de atividade | `src/lib/data/tipos.ts`, `src/lib/utils/gerador.ts`, `src/routes/crianca/sessao/+page.svelte` | `NOMES_TIPO`; casos de reconhecimento, sílabas, ordem, rima, ditado e frase |
| Instrução curta e áudio repetível nos oito tipos | `AUDIO_INSTRUCAO` em `src/routes/crianca/sessao/+page.svelte`, `static/audio/instrucoes/` | `deno task lexico:validar`; botão «Ouvir a instrução» em todas as atividades |
| Sequência das 28 palavras | `src/lib/data/palavras.ts`, `src/lib/data/metodo.ts`, `/metodo#sequencia` | `scripts/lexico-validar.ts`; `palavraSegueSequencia` em `validacao.ts` |
| Geração com Gemini, chave temporária, prompt e modelo registados | `src/lib/ia/gemini.ts`, `src/routes/api/ia/gerar/+server.ts`, `src/routes/professor/criar/+page.svelte` | Chave enviada apenas no pedido; endpoint de professora, limite de pedidos, saída JSON validada pelo léxico e revisão obrigatória; sem chave, mantém-se a geração local |
| Revisão e aprovação antes da criança | `src/lib/utils/validacao.ts`, `src/lib/components/ListaValidacao.svelte`, `src/routes/professor/biblioteca/+page.svelte` | Seis verificações `ok`; teste funcional de aprovar/devolver |
| Distratores por similaridade fónica | `src/lib/utils/similaridade.ts`, `src/lib/utils/gerador.ts` | Testes de `rimasDe` e `distratoresFonicos`; validação do recurso |
| Registo de tentativas e ajudas | `src/lib/data/tipos.ts`, `src/lib/stores/dados.svelte.ts`, `src/routes/professor/sessoes/+page.svelte` | Teste funcional de resposta errada, ajuda e conclusão; CSV |
| Distinção entre resposta autónoma e apoiada | `Resposta.acertouPrimeira`, `ajudas`, `usouAudio`, `usouDica`, `revelou` | Página de registos e exportação CSV |

## Acessibilidade e inclusão

| Requisito | Implementação | Verificação |
| --- | --- | --- |
| Perfil de acessibilidade por criança | `PerfilAcessibilidade` em `src/lib/data/tipos.ts`, `src/lib/components/CamposPerfil.svelte`, `src/routes/professor/crianca/+page.svelte` | Teste funcional de persistência após recarregar |
| Aplicação do perfil ao documento | `src/routes/+layout.svelte`, `src/app.css` | `data-contraste`, `data-espacamento`, `data-botao`, `data-movimento` e `data-perfil` no `<html>` |
| Alternativa ao arrastar | `src/routes/crianca/sessao/+page.svelte`, `src/lib/components/MesaSilabas.svelte` | Dois testes funcionais só com teclado: construir e ordenar sílabas |
| Instruções áudio em falta no TP1 | `static/audio/instrucoes/{rima,ditado,ordem}.mp3` | Ficheiros presentes e usados por `AUDIO_INSTRUCAO` |
| Tentativas configuráveis por recurso | `maxTentativasDe` em `src/lib/data/tipos.ts`, `src/lib/components/CamposRecurso.svelte`, migração `006` | Teste unitário de limites 1–4; campo no estúdio |
| Revelação contabilizada como ajuda | `src/routes/crianca/sessao/+page.svelte` | Estado da sessão após esgotar tentativas; teste funcional |
| Critérios WCAG com evidência | `src/lib/data/acessibilidade.ts`, `/metodo#acessibilidade` | `scripts/auditar-acessibilidade.mjs`: 22 combinações, 0 violações |
| Movimento reduzido | `src/app.css`, `src/routes/+layout.svelte` | Preferência do sistema e opção explícita do perfil |

## Dados, segurança e operação

| Requisito | Implementação | Verificação |
| --- | --- | --- |
| Modo de demonstração sem servidor | `src/lib/repositorios/local.ts`, `localStorage` | Build estática e testes funcionais |
| Modo com servidor e base SQLite | `src/lib/repositorios/db.ts`, `db/migrations/`, `src/routes/api/` | `deno task build:server`, testes de base de dados |
| Migração aditiva do perfil | `db/migrations/006_perfil_acessibilidade.sql`, `db/schema6.ts`, `db/migracoes.ts` | Dados antigos continuam a carregar; testes de repositório |
| Autenticação, CSRF, rate limit e 2FA | `db/autenticacao.ts`, `db/rate-limit.ts`, `db/totp.ts`, `src/lib/seguranca/` | `deno task test` e `deno task test:seguranca` |
| Proteção de dados pessoais | `db/protecao-dados.ts`, política de retenção e auditoria | Testes de proteção de dados e inventário de tabelas |
| Service worker sem cache de dados privados | `static/sw.js`, `static/sw.test.ts` | Teste de navegação offline e exclusão de `/professor`, `/crianca` e `/api` |
| Cabeçalhos e CSP sem `unsafe-inline` em scripts | `vite.config.ts`, `servidor/` | Build com servidor e testes de segurança |

## Verificação final

```bash
deno task check
deno task test
deno task build
deno task build:server
deno task lexico:validar
deno task verificar:demo
deno task audit
```

Com `deno task preview --port 4173`:

```bash
CHROME_PATH=/usr/bin/chromium node scripts/testes-funcionais.mjs
CHROME_PATH=/usr/bin/chromium node scripts/auditar-acessibilidade.mjs
CHROME_PATH=/usr/bin/chromium node scripts/auditar-desempenho.mjs
```

Resultados versionados em `docs/verificacao/`.
