# Correções ao relatório após a integração

Este ficheiro regista, de forma revisável, as diferenças entre o relatório original do
TP1 (`relatorio/Relatorio_Palavra_Viva_Detalhado.docx`) e o estado atual do código
para o TP2. O relatório de grupo do TP2 substitui-o; aqui ficam as evidências das
correções e dos números recalculados.

## 1. Bugs e funcionalidades corrigidas no código

| Achado original | Correção | Evidência |
| --- | --- | --- |
| Editar a palavra num recurso de `silabas`/`ordem` mantinha a resposta antiga | `mudarPalavra()` atualiza `respostaCorreta` e as sílabas extra | `src/lib/components/CamposRecurso.svelte` |
| Perfil de acessibilidade não existia por criança | Contraste, espaçamento, tamanho de botão, velocidade do áudio e movimento reduzido guardados na criança e aplicados ao `<html>` | `src/lib/data/tipos.ts`, `src/lib/components/CamposPerfil.svelte`, `src/routes/+layout.svelte`, `src/app.css` |
| Arrastar sílabas era a única forma de as ordenar | Botões de mover/remover e operações por teclado com anúncio em `aria-live` | `src/routes/crianca/sessao/+page.svelte`, `src/lib/components/MesaSilabas.svelte` |
| Número de tentativas era fixo e a revelação não contava como ajuda | `maxTentativas` por recurso, com 1–4 tentativas e ajuda contabilizada | `src/lib/data/tipos.ts`, `src/lib/components/CamposRecurso.svelte`, `src/routes/crianca/sessao/+page.svelte` |
| Três instruções de atividade não tinham áudio | `rima`, `ditado` e `ordem` passaram a ter MP3 em pt-PT | `static/audio/instrucoes/`, `src/routes/crianca/sessao/+page.svelte` |
| Origem dos protótipos do TP1 não era visível no produto | Campo `prototipoOrigem` e selo na pré-visualização | `src/lib/data/tipos.ts`, `src/lib/components/PreviaRecurso.svelte`, `docs/integracao-prototipos.md` |
| Botão «Ouvir a instrução» falhava `label-content-name-mismatch` | Nome acessível passou a começar pelo texto visível | `src/routes/crianca/sessao/+page.svelte` |
| `textoDasOpcoes()` chamava `tiposPalavra` antes da inicialização (erro em runtime) | Constantes e funções declaradas antes dos estados | `src/lib/components/CamposRecurso.svelte` |
| Ditado ignorava o nº de opções pedido (sempre 4) | `slice(0, quantidade)` em `distratoresFonicos()` | `src/lib/utils/gerador.ts` |
| Sílabas extra podiam gerar apenas 1 opção e falhar a validação | Mínimo de 2 sílabas extra | `src/lib/utils/gerador.ts` |
| Fallback de rima misturava `Palavra` e `string` | Fallback tipado a partir do catálogo | `src/lib/utils/gerador.ts` |
| Rima com apenas 1 opção e vogais finais acentuadas sem assonância | Mínimo 2 opções e `ultimaVogal()` sem diacriticos | `src/lib/utils/gerador.ts`, `src/lib/utils/similaridade.ts` |
| `uva` em ditado e `funil` em rima geravam propostas inválidas (sem parónimos/rimas no léxico) | O estúdio não oferece essas combinações; a validação continua a bloqueá-las | `src/routes/professor/criar/+page.svelte` |
| Seed incluía `Date.now()` — o "determinismo" era falso | Seed sem timestamp | `src/lib/utils/gerador.ts` |
| `recursoValido`, `aprovarRecurso`, `devolverARascunho` e `palavraSegueSequencia` eram código morto | Passaram a ser usados na aprovação, na store e no aviso de sequência | `src/lib/utils/validacao.ts`, `src/lib/stores/dados.svelte.ts`, `src/routes/professor/{criar,biblioteca}/+page.svelte` |
| Reconhecimento prometia áudio após a resposta e não o tinha | Botão de áudio da palavra após a primeira tentativa | `src/routes/crianca/sessao/+page.svelte` |
| 7 dos 9 áudios de instrução nunca eram usados | Mapa por formato + feedback e ecrã final | `src/routes/crianca/sessao/+page.svelte`, `src/routes/professor/sessoes/+page.svelte` |
| Oficina de sílabas não permitia arrastar | `draggable` + `dragstart`/`drop`, mantendo o toque | `src/lib/components/MesaSilabas.svelte` |
| Cartões de criança não mostravam `NOMES_TIPO` | Tipo da primeira atividade aprovada no cartão | `src/routes/crianca/+page.svelte` |
| `repor()` não tinha interface | Botão «Repor demonstração» no painel | `src/routes/professor/+page.svelte` |
| Erro de texto em `DESCRICAO_TIPO.ordem` | «colocar» em vez de «colocas» | `src/lib/data/tipos.ts` |
| 28 botões do mural falhavam `label-content-name-mismatch` | Rótulo passou a incluir o número visível | `src/lib/components/MuralPalavras.svelte` |
| README dizia que o áudio na associação não revelava a solução | Corrigido: é a pista principal | `README.md` |

## 2. Números recalculados (com convenção declarada)

| Afirmação original | Valor corrigido | Convenção |
| --- | --- | --- |
| 47 ficheiros de código e configuração | 133 | 115 em `src/` + 10 scripts executáveis + 2 workflows + 6 ficheiros de raiz; `axe.min.js` é vendor, não código |
| 13 839 linhas de código | 24 693 | `src/`, scripts executáveis, workflows, `deno.json`, `package.json`, `tsconfig.json`, `vite.config.ts` e `README.md` |
| 36/36 categorias Lighthouse "nos dois temas" | 32 pontuações, mínimo 96 e 30 valores a 100 | 4 rotas públicas × 4 categorias × 2 perfis; as áreas reservadas redirecionam sem sessão e o erro é verificado por axe/testes funcionais |
| 29 ícones SVG | 28 | removeu-se o ícone «faisca» na fase de UI |
| quatro tarefas em `deno.json` | 15 | `dev`, `build`, `preview`, `sync`, `check`, `test`, `db:seed`, `conta:senha`, `dados:purgar`, `build:server`, `start`, `test:seguranca`, `verificar:demo`, `lexico:validar`, `audit` |

## 3. Evidências versionadas

- `scripts/testes-funcionais.mjs` → `docs/verificacao/testes-funcionais.json` (17/17 casos).
- `scripts/auditar-acessibilidade.mjs` → `docs/verificacao/axe-core.json` (22 combinações, 0 violações).
- `scripts/auditar-desempenho.mjs` → `docs/verificacao/lighthouse.json` (32 pontuações).
  A página de erro foi excluída da matriz Lighthouse: um 404 correto é `noindex`, o que o
  Lighthouse penaliza em SEO. Ela continua coberta por axe-core e testes funcionais.

Para reproduzir:

```sh
npx vite build
node scripts/testes-funcionais.mjs      # com vite preview em :4173
node scripts/auditar-acessibilidade.mjs # com vite preview em :4173
CHROME_PATH=/usr/bin/chromium node scripts/auditar-desempenho.mjs
```

O `axe.min.js` está vendorizado em `scripts/vendor/` para a auditoria não depender de rede.
O Lighthouse é invocado via `npx` e não é dependência do projeto.
