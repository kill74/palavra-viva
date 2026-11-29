# Proteção de dados — Palavra Viva

Este documento descreve os mecanismos técnicos. A decisão sobre consentimento,
prazos e responsável pelo tratamento é da escola.

## Inventário de dados pessoais

| Tabela | Campos | Finalidade | Local |
| :--- | :--- | :--- | :--- |
| `utilizadores` | email, nome, password_hash | autenticação | SQLite |
| `criancas` | nome, idade, nota | percurso e acompanhamento | SQLite |
| `recursos` | palavra, frase, prompt, validação | atividades pedagógicas | SQLite |
| `sessoes` | respostas | registo de leitura | SQLite |
| `escritas` | palavra_id, nota | registo de escrita | SQLite |
| `historico_recursos` | dados (JSON) | histórico de versões | SQLite |
| `sessoes_login` | id de sessão | autenticação | SQLite |
| `tokens_recuperacao` | id do token | recuperação de password | SQLite |

As métricas agregadas da área da professora não contêm identificadores de
crianças, nomes nem texto livre. O service worker nunca cacheia `/api/`.

## Mecanismos disponíveis

- `deno task dados:purgar` — apaga sessões, escritas, histórico e sessões de
  login mais antigos que `PALAVRA_VIVA_RETENCAO_DIAS` (padrão 365). Agendar
  conforme a política da escola.
- Exportação e apagamento por criança e por turma em `db/protecao-dados.ts`
  (`exportarCrianca`, `exportarTurma`, `apagarCrianca`, `apagarTurma`). O
  apagamento inclui o histórico de versões e as contas associadas.
- Registo de auditoria em `auditoria_dados`: apenas operação, tipo de alvo,
  contagem e data. Nunca contém nomes, emails ou identificadores.

## Checklist para a escola (preencher antes de usar com turmas reais)

- [ ] Base legal e consentimento dos encarregados de educação definidos.
- [ ] Responsável pelo tratamento identificado e contacto publicado.
- [ ] Prazo de retenção definido e `PALAVRA_VIVA_RETENCAO_DIAS` ajustado.
- [ ] Purga agendada e testada.
- [ ] Subcontratantes (alojamento, email SMTP) identificados e contratualizados.
- [ ] Procedimento de exportação e apagamento a pedido documentado.
- [ ] Acesso ao servidor e à base de dados restrito às pessoas autorizadas.

## Fora do código

A definição destas decisões não é feita pela aplicação. O código fornece só os
mecanismos para as aplicar e auditar.
