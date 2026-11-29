# ADR 0001 — Estado atual e opções para escala horizontal

- Data: 2026-11-29
- Estado: **aceite — Opção A, com interfaces preparadas para migração**

## Contexto

A build com servidor corre com `adapter-node` e guarda sessões e dados
pedagógicos num ficheiro SQLite local (`db/cliente.ts`). Dois mecanismos de
segurança são **locais ao processo**:

- `db/rate-limit.ts`: `Map` em memória, janela fixa de 15 minutos, limite de 5.
- `db/seguranca.ts`: fila de hashes Argon2id com concorrência limitada por
  `PALAVRA_VIVA_HASH_MAX` (padrão 4).

Com mais de uma réplica, cada processo tem o seu próprio contador e a sua
própria fila: o limite efetivo multiplica-se pelo número de réplicas e o pico
de memória para hashing também. Além disso, SQLite em ficheiro partilhado por
várias réplicas tem um único escritor e não é seguro sem coordenação.

A concorrência otimista (`ETag`/`If-Match`, `src/routes/api/estado/+server.ts`)
e o histórico de versões (`historico_recursos`) assumem um escritor coerente:
o ETag é calculado a partir do estado lido e o histórico é gravado numa
transação local antes do `INSERT OR REPLACE`.

## Opções consideradas

### Opção A — Réplica única com failover

Manter uma única instância ativa; as restantes ficam em espera. Rate limit e
fila de hashes continuam em memória.

- **Vantagens:** mais simples; SQLite, ETag e histórico continuam corretos;
  sem nova dependência nem serviço externo.
- **Desvantagens:** sem escala horizontal real; recuperação depende do failover;
  o limite é perdido no reinício.

### Opção B — Deno KV (ou serviço KV auto-hospedado equivalente)

Guardar contadores com TTL e a fila de hashes num KV partilhado.

- **Vantagens:** chaves com TTL naturais; boa correspondência com janelas
  deslizantes; sem servidor próprio se usado o serviço gerido.
- **Desvantagens:** o projeto corre em Node (`adapter-node`), não em Deno, em
  produção; exigiria um cliente e um serviço KV disponíveis; dependência de um
  serviço externo com impacto na disponibilidade da autenticação.

### Opção C — Redis auto-hospedado

Usar Redis para contadores TTL e fila de trabalhos.

- **Vantagens:** primitivas maduras (`INCR`, `EXPIRE`, listas); fácil de testar
  com duas instâncias; latência baixa.
- **Desvantagens:** novo serviço e nova dependência, com superfície de ataque,
  licença e manutenção adicionais; exige decisão sobre persistência e
  disponibilidade.

### Opção D — Base de dados de servidor (PostgreSQL)

Migrar sessões, estado e histórico para PostgreSQL, com `RateLimiter` e
`HashQueue` apoiados na mesma base.

- **Vantagens:** escritor coerente, transações reais, escala horizontal genuína;
  `ETag`/`If-Match` e histórico passam a ter garantias fortes.
- **Desvantagens:** migração grande e arriscada; sai do princípio de simplicidade
  do projeto; exige planeamento de dados de menores e de backup.

## Riscos a decidir explicitamente

1. **SQLite com várias réplicas:** qualquer opção que não resolva isto continua
   a ter escrita não coordenada. A Opção A evita o problema por desenho.
2. **Serviço partilhado indisponível:** por omissão, falhar fechado nas rotas de
   autenticação com mensagem clara em pt-PT, sem revelar detalhes do serviço.
3. **Janela deslizante:** o contador atual é janela fixa. Passar a deslizante
   muda o comportamento e precisa de testes de fronteira.
4. **Dados de menores:** chaves de rate limit incluem email; com serviço
   partilhado, isso passa a existir fora do processo. Usar hash da chave ou
   identificador opaco se a opção escolhida o permitir.

## Decisão

**Adotar a Opção A (réplica única com failover)**, mantendo o limite e a fila em
memória, mas encapsulados nas interfaces `RateLimiter` e `HashQueue`.

Rationale: é a opção que cumpre simultaneamente o invariante 1 (nenhum dado
pessoal sai do processo — as chaves passam a ser hashed), o invariante 6 (sem
novas dependências) e a correção do `ETag`/histórico (um único escritor SQLite).
As opções B, C e D seriam escolhas razoáveis se existisse necessidade real de
várias réplicas, mas nesse momento introduzem um serviço partilhado, nova
superfície de ataque e risco de consistência sem benefício imediato.

Impacto:
- `ETag`/`If-Match` e `historico_recursos` continuam corretos por desenho.
- Rate limit e fila continuam em memória e são perdidos no reinício — documentado.
- Se no futuro surgir necessidade de escala, a implementação partilhada entra
  através das interfaces, sem alterar os chamadores.

Segurança das chaves: `chaveLimitador` passa a devolver um hash da tupla
`tipo:ip:identificador`, pelo que nem o email nem o IP ficam em claro em
estruturas de debug, logs ou métricas.
