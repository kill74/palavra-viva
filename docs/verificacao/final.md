# Verificação final — Palavra Viva v2.0

Data: 2026-12-02. Repositório: `/home/guilhermesales/Documents/Universidade/DSI`.
Branch: `feat/tp2-v2`.

## Matriz local

| Verificação | Comando | Resultado |
| --- | --- | --- |
| Tipos e Svelte | `deno task check` | 0 erros, 0 avisos |
| Testes unitários | `deno task test` | 52 passaram, 0 falharam |
| Build estático | `deno task build` | `build/` escrito com `adapter-static` |
| Build com servidor | `deno task build:server` | `servidor/` escrito com `adapter-node` |
| Léxico, áudio e SVG | `deno task lexico:validar` | 34 entradas, 185 recursos; pré-cache com 190 |
| Isolamento da demo | `deno task verificar:demo` | demo e servidor separados |
| Dependências | `deno task audit` | nenhuma vulnerabilidade conhecida |
| Testes funcionais | `node scripts/testes-funcionais.mjs` | 17/17 casos |
| Acessibilidade | `node scripts/auditar-acessibilidade.mjs` | 22 combinações, 0 violações |
| Desempenho | `node scripts/auditar-desempenho.mjs` | 32 pontuações, mínimo 96, 30 a 100 |
| Segurança | `deno task test:seguranca` | 22/22 + 5/5 verificações |

## Evidência versionada

- `docs/verificacao/testes-funcionais.json`
- `docs/verificacao/axe-core.json`
- `docs/verificacao/lighthouse.json`
- `docs/requisitos-tp2.md` (requisito → ficheiro → teste)
- `docs/integracao-prototipos.md` (origem, decisão e justificação)

## Critérios de aceitação

- [x] Oito atividades com instrução áudio e botão de repetição.
- [x] Sílabas reconstruíveis e reordenáveis apenas com teclado.
- [x] Áudio da palavra em reconhecimento só depois da primeira tentativa.
- [x] Perfil de acessibilidade por criança, persistido nos dois modos.
- [x] Campo `maxTentativas` (1–4) e revelação contabilizada como ajuda.
- [x] Origem do protótipo (`palavra-viva`, `letrinhas`, `outro`) visível na pré-visualização.
- [x] 0 violações axe nas 22 combinações.
- [x] Nenhum recurso aprovado com uma verificação em falta.
- [x] Nenhuma chave de API no bundle do browser.
- [x] Nenhum dado privado no cache do service worker.

## Pendente para a entrega

- Relatório de grupo em PDF com as seis secções e referências IEEE.
- Testes de usabilidade com participantes reais ou limites declarados.
- Vídeo de demonstração e ZIP com os nomes do grupo.
