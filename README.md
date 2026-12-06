# Palavra Viva

[![Deno](https://img.shields.io/badge/Deno-2.9-000000?logo=deno&logoColor=white&style=flat-square)](https://deno.com/)
[![Svelte](https://img.shields.io/badge/Svelte-5-FF3E00?logo=svelte&logoColor=white&style=flat-square)](https://svelte.dev/)
[![SvelteKit](https://img.shields.io/badge/SvelteKit-3-FF3E00?style=flat-square)](https://svelte.dev/docs/kit)
[![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white&style=flat-square)](https://www.typescriptlang.org/)
[![Lighthouse](https://img.shields.io/badge/Lighthouse-%E2%89%A595-3e7c6a?style=flat-square)](https://developer.chrome.com/docs/lighthouse/overview)
[![CI](https://github.com/kill74/palavra-viva/actions/workflows/ci.yml/badge.svg)](https://github.com/kill74/palavra-viva/actions/workflows/ci.yml)
[![Site](https://img.shields.io/badge/site-online-3e7c6a?style=flat-square)](https://kill74.github.io/palavra-viva/)

```text
╭─────────────────────────────────────────────────────────────────────────────────────────────╮
│                                                                                             │
│ ██████╗  █████╗ ██╗      █████╗ ██╗   ██╗██████╗  █████╗    ██╗   ██╗██╗  ██╗   ██╗ █████╗  │
│ ██╔══██╗██╔══██╗██║     ██╔══██╗██║   ██║██╔══██╗██╔══██╗   ██║   ██║██║  ██║   ██║██╔══██╗ │
│ ██████╔╝███████║██║     ███████║██║   ██║██████╔╝███████║   ██║   ██║██║  ██║   ██║███████║ │
│ ██╔═══╝ ██╔══██║██║     ██╔══██║╚██╗ ██╔╝██╔══██╗██╔══██║   ╚██╗ ██╔╝██║  ╚██╗ ██╔╝██╔══██║ │
│ ██║     ██║  ██║███████╗██║  ██║ ╚████╔╝ ██║  ██║██║  ██║    ╚████╔╝ ██║   ╚████╔╝ ██║  ██║ │
│ ╚═╝     ╚═╝  ╚═╝╚══════╝╚═╝  ╚═╝  ╚═══╝  ╚═╝  ╚═╝╚═╝  ╚═╝     ╚═══╝  ╚═╝    ╚═══╝  ╚═╝  ╚═╝ │
│                                                                                             │
│                   método das 28 palavras · svelte 5 · deno · offline-first                  │
╰─────────────────────────────────────────────────────────────────────────────────────────────╯
```

Protótipo funcional para o Trabalho Prático 2 de **Design de Sistemas Interativos**:
um sistema interativo com IA generativa para aprender a ler pelo **Método das 28 Palavras**.

A aplicação separa dois percursos que se encontram numa revisão obrigatória:

1. **A professora prepara.** Escolhe a criança, a palavra, a fase, o tipo de atividade e o
   número de opções. Recebe uma proposta com prompt, campos editáveis e seis verificações.
2. **A criança aprende.** Só vê recursos aprovados. Ouve, lê, escolhe, constrói sílabas e
   resolve frases curtas, com feedback imediato e nova tentativa.

> **Duas formas de executar:** a demonstração pública, pré-renderizada, com nomes e
> sessões fictícios guardados no browser; e uma build com servidor, SQLite e contas
> reais, destinada a uso escolar. Guia:
> [Instalar no servidor da escola](#instalar-no-servidor-da-escola-guia-para-professores).

**Demonstração pública:** https://kill74.github.io/palavra-viva/

### Entrar e biblioteca individual

As áreas da professora e da criança são precedidas de uma página de entrada em `/entrar`.

- Na **demonstração estática**, a professora usa o código **1234** e a criança escolhe o
  nome na grelha da turma. A sessão fica em `localStorage` (`palavra-viva:sessao:v1`):
  **não é autenticação real**, serve apenas para separar os dois percursos.
- Na **build com servidor**, o `/entrar` usa contas reais (email, Argon2id, sessão em
  SQLite e cookie `HttpOnly`); as contas das crianças são criadas pela professora.

As páginas `/` e `/metodo` continuam públicas nos dois modos.

A biblioteca de cada criança está em `/professor/crianca?crianca=alice`: mostra as seis
fases do percurso, o que a criança já fez, o que tem aprovado para a próxima sessão e o que
ainda está em rascunho. Pode-se procurar por palavra/tipo e filtrar por fase, e cada recurso
tem «Ver como a criança vê» com a pré-visualização exata. Na área da criança, o bloco
«O meu cantinho» reúne conquistas derivadas das sessões reais e um atalho «Continuar a ler»
para a atividade recomendada; o cabeçalho permite «Mudar» de criança sem sair da sessão.

No painel da professora é possível registar e editar crianças e guardar/carregar uma cópia
completa dos dados em JSON, validada antes de substituir os registos (versão, referências e
identificadores). Na demonstração estática existe ainda o botão «Repor demonstração»; no
servidor esse botão não aparece e a importação substitui apenas os dados da turma
autenticada, preservando contas e sessões de login.

<p align="center">
  <img src="docs/screenshots/home-escuro.webp" alt="Página inicial do Palavra Viva no tema escuro: «Ler começa numa palavra que a criança já conhece.»" width="100%">
</p>

---

## Executar

Pré-requisitos para desenvolvimento e build estático: **Deno 2.9+** e um browser atual.
Não é necessário instalar Node, npm, yarn ou pnpm — as dependências npm são resolvidas
pelo Deno através de `npm:` em `deno.json`. Para a build com servidor é também necessário
**Node ≥ 22.5** (usa `node:sqlite`).

```bash
# desenvolvimento com HMR
deno task dev

# gerar tipos e configuração do SvelteKit (necessário antes do primeiro check)
deno task sync

# verificação de tipos e acessibilidade do compilador Svelte
deno task check

# build estático para ./build
deno task build

# pré-visualizar o build (porta indicada, para testes Lighthouse)
deno task preview --port 4173

# build para GitHub Pages, servido em /palavra-viva/
BASE_PATH=/palavra-viva deno task build

# testes unitários dos utilitários de recomendação e conquistas
deno task test
```

O site é totalmente pré-renderizado com `@sveltejs/adapter-static`. O resultado em `build/`
pode ser servido por qualquer alojamento estático. O fallback `404.html` garante a página de
erro em servidores estáticos.

### Versão com servidor, SQLite e contas reais

Além da demonstração estática, o projeto tem uma build com servidor (adapter-node):

```bash
deno task db:seed          # cria a BD de demonstração (apenas na primeira vez)
deno task build:server     # gera o servidor em servidor/
deno task start            # arranca em http://localhost:3000

# redefinir a password de uma conta sem depender de token por email
deno task conta:senha professora@escola.pt '<palavra-passe-forte>'
```

Contas de demonstração: `professora@palavraviva.pt` / `professora2026!` e
`alice@palavraviva.pt` / `alice2026!` (as restantes seguem o mesmo padrão).
**Não deixes estas contas num servidor acessível à escola.**

Variáveis de ambiente (modelo completo em `.env.example`; copiar para `.env` e
preencher, sem nunca versionar valores reais):

| Variável | Para que serve |
| :--- | :--- |
| `MODO_SERVIDOR=1` | ativa as rotas com base de dados (tem de estar no build **e** no arranque) |
| `ORIGIN` | origem pública de confiança; `https://...` ativa cookie `Secure` e HSTS |
| `PORT` | porta do servidor Node (padrão `3000`) |
| `PALAVRA_VIVA_DB` | caminho **absoluto** do ficheiro SQLite (usado pelo seed e pelo servidor) |
| `CODIGO_CONVITE` | código para registar novas professoras após a primeira |
| `PALAVRA_VIVA_HASH_MAX` | máximo de hashes Argon2id em paralelo (padrão `4`) |
| `PALAVRA_VIVA_DEV=1` | mostra tokens de recuperação no console — **não usar em produção** |
| `SMTP_HOST` | servidor SMTP para enviar emails de recuperação |
| `SMTP_PORTA` | porta SMTP (padrão `465`) |
| `SMTP_SEGURO` | `tls` (padrão), `starttls` ou `texto` — usar `texto` só em redes fechadas |
| `SMTP_USER` / `SMTP_SENHA` | credenciais SMTP (ambas obrigatórias ou nenhuma) |
| `SMTP_DE` | endereço do remetente dos emails de recuperação |

Sem `SMTP_HOST` e `SMTP_DE`, a recuperação continua a funcionar mas não envia email;
com `PALAVRA_VIVA_DEV=1` o token aparece no console. As mensagens são enviadas
apenas para contas existentes e falhas de SMTP nunca são reveladas ao cliente.

No estúdio, a professora pode opcionalmente usar uma chave Gemini própria. A chave é enviada
ao endpoint autenticado apenas durante a geração, não é persistida, e o pedido ao fornecedor
omite nome e idade da criança. O modelo, as opções e o feedback ficam registados no recurso
para revisão; a chave não. A versão estática não inclui esta chamada.

As passwords são guardadas com Argon2id (19 MiB, 3 passagens — mínimo OWASP com uma
passagem extra), as sessões são opacas em
SQLite e o cookie é `HttpOnly` com expiração de 7 dias. A leitura e a escrita de dados
são limitadas à turma da professora autenticada (ou à própria criança): um ID na URL
nunca escolhe os dados de outrem.

O GitHub Pages continua a publicar a build estática (`deno task build`); a build com
servidor é independente. O guia completo para o servidor da escola está em
[Instalar no servidor da escola](#instalar-no-servidor-da-escola-guia-para-professores).

### Publicação

O workflow `.github/workflows/pages.yml` constrói o site com `BASE_PATH=/palavra-viva` e
publica-o no GitHub Pages em cada push para `main`. A demonstração fica em
**https://kill74.github.io/palavra-viva/**. Todas as rotas são geradas como pastas com
`index.html`, para funcionarem sem extensão no alojamento estático.

---

## Instalar no servidor da escola (guia para professores)

Esta secção é para quem vai **usar** a aplicação com turmas reais. Se queres apenas ver
a demonstração, usa o GitHub Pages — não precisas de servidor.

### O que precisas

- Uma máquina Linux com **Deno ≥ 2.9**, **Node ≥ 22.5** (para `node:sqlite`), `git` e
  `sqlite3`.
- Um nome de domínio ou subdomínio da escola, com **HTTPS** (Caddy, Nginx + Let's
  Encrypt, ou equivalent).
- Permissão de escrita numa pasta fora do código, por exemplo
  `/var/lib/palavra-viva/`, para o ficheiro SQLite e os backups.

### 1. Preparar a base de dados e as variáveis

Usa sempre um caminho **absoluto** e o mesmo valor no seed e no servidor. O código usa
`import.meta.dirname` para o caminho por omissão, que é diferente no seed e no bundle —
definir `PALAVRA_VIVA_DB` evita essa divergência.

```bash
export APP_DIR=/srv/palavra-viva
export PALAVRA_VIVA_DB=/var/lib/palavra-viva/palavra-viva.sqlite
export ORIGIN=https://palavra-viva.escola.pt
export PORT=3000
export MODO_SERVIDOR=1
export CODIGO_CONVITE='<codigo-para-outras-professoras>'

sudo mkdir -p "$(dirname "$PALAVRA_VIVA_DB")" "$APP_DIR"
sudo chown -R www-data:www-data "$(dirname "$PALAVRA_VIVA_DB")"
cd "$APP_DIR" && git clone <url-do-repositorio> . && deno install --frozen
```

### 2. Criar a primeira conta de professora

Não é preciso seed para começar: a primeira professora regista-se em `/entrar/`. O
registo público só permite o perfil «professora»; quando já existe uma conta, passa a
ser obrigatório o `CODIGO_CONVITE`. Cada professora recebe uma turma `1.º A` criada
automaticamente, e cria as contas das crianças no painel (email + palavra-passe são
obrigatórios no modo servidor).

O comando `deno task db:seed` é **opcional** e destina-se a testar com a turma
fictícia. Se o usares num servidor acessível, remove depois as contas demo
(`professora@palavraviva.pt`, `alice@palavraviva.pt`, …) e troca as passwords com
`deno task conta:senha <email> '<palavra-passe-forte>'`.

### 3. Construir e arrancar

```bash
cd "$APP_DIR"
deno task sync && deno task check && deno task test   # verificação opcional
MODO_SERVIDOR=1 deno task build:server
MODO_SERVIDOR=1 ORIGIN="$ORIGIN" PORT="$PORT" \
  PALAVRA_VIVA_DB="$PALAVRA_VIVA_DB" CODIGO_CONVITE="$CODIGO_CONVITE" \
  node servidor/index.js
curl -I "http://127.0.0.1:$PORT/entrar/"               # tem de responder
```

Para deixar o serviço sempre ligado, cria uma unidade systemd com
`WorkingDirectory=$APP_DIR`, `ExecStart=/usr/bin/node servidor/index.js` e as mesmas
variáveis de ambiente, depois `sudo systemctl enable --now palavra-viva`.

### 4. Colocar atrás de HTTPS

Exemplo com Caddy (ele trata do certificado):

```text
palavra-viva.escola.pt {
    reverse_proxy 127.0.0.1:3000
    encode gzip
}
```

Com Nginx, acrescenta `proxy_set_header Host $host;` e
`proxy_set_header X-Forwarded-Proto $scheme;`. O `ORIGIN` tem de ser o URL público
`https://...`: é ele que ativa o cookie `Secure`, o HSTS e a verificação de origem dos
formulários.

### 5. Backup e restauro

```bash
# backup diário (cron das 03:00, por exemplo)
sqlite3 "$PALAVRA_VIVA_DB" ".backup '/var/lib/palavra-viva/backups/$(date +%F).sqlite'"

# restaurar: parar o serviço, copiar o ficheiro, reiniciar
sudo systemctl stop palavra-viva
cp /var/lib/palavra-viva/backups/2026-11-27.sqlite "$PALAVRA_VIVA_DB"
sudo systemctl start palavra-viva
```

A aplicação também permite exportar/importar uma cópia JSON por turma em
`/professor/`. A importação substitui apenas os recursos, sessões e escritas **da
turma da professora autenticada**; nunca apaga contas, turmas de colegas nem sessões
de login.

### 6. Atualizar o código

```bash
cd "$APP_DIR" && git pull && deno install --frozen
MODO_SERVIDOR=1 deno task build:server
sudo systemctl restart palavra-viva
```

**Não apagues o ficheiro SQLite ao atualizar.** As migrações são aplicadas
automaticamente na primeira abertura.

### Capacidade para 30 utilizadores em simultâneo

A build com servidor foi desenhada para uma única instância com 30 utilizadores:

- Os assets (incluindo os áudios) somam ~1,5 MB e são servidos com cache pelo proxy.
- Cada pedido autenticado faz uma consulta pequena à SQLite (WAL ativo). 1–2 vCPU e
  2 GB de RAM são suficientes para 30 utilizadores.
- Argon2id reserva ~19 MB por hash e é limitado pela CPU: cada hash demora cerca de
  1 s nesta máquina. 30 logins **exatamente ao mesmo segundo** podem por isso
  demorar ~30 s para o último (os alunos chegam normalmente ao longo de minutos).
  `PALAVRA_VIVA_HASH_MAX` (padrão `4`) limita o pico de memória a ~80 MB; num único
  processo não aumenta a taxa de hashing. Para paralelismo real seriam precisos
  vários processos ou um KDF nativo. Contas antigas (64 MB) continuam a verificar.
- O limitador de tentativas de login está em memória: protege uma instância, mas
  reinicia com o processo. Para várias réplicas seria preciso movê-lo para a BD ou
  Redis — nesse caso, aumenta também `PALAVRA_VIVA_HASH_MAX` por réplica.

### Limitações operacionais a conhecer

- A recuperação de palavra-passe por email ainda não está ligada a um provedor SMTP.
  Em produção usa `deno task conta:senha` para redefinir contas;
  `PALAVRA_VIVA_DEV=1` só deve ser usado num ambiente fechado.
- Alterações feitas em **duas abas da mesma conta** podem sobrescrever-se entre si
  (última gravação ganha). Usa uma aba por conta para evitar.
- O seed e os testes de segurança usam contas fictícias; não são adequados para um
  servidor público.
- Antes de usar com dados de menores, a escola precisa de definir consentimento,
  retenção e responsável pelo tratamento dos dados.

Existe um modelo comentado com todos estes passos em
`scripts/deploy-servidor.sh`: copia-o, preenche os valores e descomenta o que precisas.

### Stack

- **Deno 2.9** como runtime e gestor de tarefas (`deno task`).
- **Svelte 5** com runes (`$state`, `$derived`, `$effect`, `$props`).
- **SvelteKit 3** com `adapter-static` e pré-renderização de todas as rotas.
- **TypeScript 6** em modo `strict`, verificado por `svelte-check`.
- **Vite 8** para desenvolvimento e build.
- Na build estática não há backend: o estado vive em `localStorage`, o código de
  demonstração é `1234` e um aviso permanente diz que não há segurança real.
  Na build com servidor, `adapter-node` + SQLite guardam os dados por conta, com
  Argon2id, sessões em cookies `HttpOnly` e autorização por perfil
  (`src/lib/repositorios/`). O código e o aviso da demonstração não são
  empacotados nesta build — verificado por `deno task verificar:demo`.
- Imports internos com subpath imports (`#lib/...`), configurados em `package.json` e
  `tsconfig.json`, sem aliases deprecados do SvelteKit.

### Limpar os dados da demonstração

A turma, os recursos e as sessões são guardados em `localStorage`. Para voltar ao estado
inicial, abrir a consola do browser e executar:

```js
localStorage.removeItem('palavra-viva:dados:v1');
localStorage.removeItem('palavra-viva:tema');
location.reload();
```

---

## Percurso de demonstração (3 minutos)

1. **`/entrar`** — escolher «Sou professora» e escrever o código `1234`.
2. **`/`** — conhecer a proposta, a sequência das 28 palavras e a oficina de sílabas.
3. **`/professor`** — ver a turma fictícia, registar ou editar crianças e rever a fila.
4. **`/professor/crianca?crianca=alice`** — percorrer a biblioteca individual da Alice.
5. **`/professor/criar`** — pedir um recurso para a Alice, escolher palavra, fase e tipo;
   observar o prompt, a proposta, as seis verificações e aprovar.
6. **`/professor/biblioteca?recurso=rec-alice-galinha`** — abrir um rascunho preparado,
   corrigir campos, confirmar a validação e aprovar.
7. **`/crianca`** — escolher a Alice, ver «O meu cantinho» e entrar numa atividade aprovada.
8. **`/crianca/sessao?crianca=alice`** — ouvir, responder, errar, tentar outra vez, usar
   ajuda e concluir a sessão.
9. **`/professor/sessoes`** — consultar tentativas, ajudas, respostas autónomas/apoiadas,
   registar uma ficha de escrita em papel e exportar CSV.

Atalhos úteis:

- `/professor/biblioteca?recurso=rec-alice-galinha` — rascunho de associação som–imagem.
- `/professor/sessoes?crianca=alice` — registos filtrados por criança.
- `/crianca/sessao?crianca=alice&recurso=rec-alice-menina` — abrir uma atividade concreta.
- `/crianca/sessao?crianca=alice&recurso=rec-alice-ditado` — ditado com parónimos e áudio.
- `/crianca/sessao?crianca=alice&recurso=rec-alice-rima` — rima sem a palavra da pergunta nas opções.
- `/crianca/sessao?crianca=alice&recurso=rec-alice-ordem` — sílabas sem a palavra escrita.

---

## Capturas

**Tema claro e biblioteca.** A mesma página no tema claro e a área onde a professora revê,
corrige e aprova cada recurso antes de o mostrar à criança.

| Página inicial (tema claro) | Biblioteca de recursos |
| :---: | :---: |
| ![Página inicial no tema claro](docs/screenshots/home-claro.webp) | ![Biblioteca de recursos com o rascunho da palavra «galinha»](docs/screenshots/biblioteca.webp) |

**Sessão da criança.** Instruções curtas, botões grandes, áudio repetível e progresso visível
num ecrã mobile.

<p align="center">
  <img src="docs/screenshots/sessao-mobile.webp" alt="Sessão da criança num ecrã mobile, com botão de áudio e opções de resposta" width="320">
</p>

---

## O que está implementado

### Área da professora

- Visão da turma, fase de cada criança, palavras trabalhadas e autonomia das respostas.
- Fila de propostas por aprovar e atalhos para criação, biblioteca e registos.
- **Estúdio de criação** com criança, palavra, fase, tipo, número de opções e apoios.
- Prompt completo e visível, proposta editável, feedback e seis verificações.
- Oito formatos em três grupos (descoberta, reconhecimento e construção), com sugestões de
  apoios e opções por fase.
- Marcação automática de rascunho; aprovação, devolução a rascunho e eliminação.
- Biblioteca com procura, filtros por estado e tipo, pré-visualização e exportação CSV.
- Registo de sessões com tentativas, ajudas, áudio, dica, resposta autónoma/apoiada e tempo.
- Registo da conclusão de uma ficha de cópia em papel (`RegistoEscrita`), sem substituir a
  escrita manual por uma atividade digital.

### Área da criança

- Escolha de criança e lista de atividades **apenas aprovadas**.
- Instruções curtas, botões grandes, foco visível e áudio repetível.
- **Cartão** de palavra com imagem e áudio.
- **Reconhecimento** da palavra escrita entre 2–4 opções, com posição variável.
- **Associação** som–imagem: a palavra escrita e o áudio no topo, com o áudio como pista principal.
- **Sílabas**: ouvir cada parte, reconstruir a palavra e ouvir o resultado.
- **Frase curta**: ler e escolher a imagem correspondente.
- **Rima**: ouvir a palavra e escolher outra que termina da mesma forma.
- **Ditado com áudio**: ouvir e escolher a forma escrita entre parónimos, sem imagem.
- **Ordem de sílabas**: reconstruir a palavra apenas com imagem e áudio, sem a ver escrita.
- Feedback imediato, nova tentativa, ajuda registada e conclusão da sessão.
- Distinção explícita entre resposta **autónoma** (certa à primeira) e **apoiada**.

### Método e conteúdo

- Sequência adotada: **menina, menino, uva, sapato, bota, mamã, leque, casa, janela,
  telhado, escada, chave, galinha, gema, rato, cenoura, girafa, palhaço, zebra, peixe,
  bandeira, funil, árvore, quadro, passarinho, cigarra, fogueira, flor.**
- A variante «dedo/ovo» é reconhecida na página de método, mas não é misturada com a
  sequência principal.
- Seis palavras derivadas para recombinação: **mesa, pato, nave, bola, gato, mala**.
- 28 fichas nucleares + 6 derivadas, com ilustração, sílabas, frase de referência e áudio.
- Áudio sintetizado em **português europeu** (voz Piper `pt_PT-tugão`), pré-gerado.
- Ilustrações SVG originais, sem dependências de terceiros em tempo de execução.

### IA generativa e validação

Sem chave, a proposta é composta localmente a partir do léxico validado. Na versão com
servidor, a professora pode introduzir uma chave Gemini no estúdio; o servidor envia o pedido
ao modelo `gemini-4-neon` e devolve opções e feedback estruturados. A chave só existe durante
o pedido, não é guardada no browser, na base de dados nem nos registos do recurso. A rota exige
uma sessão de professora e limita as gerações a cinco por 15 minutos.

O nome e a idade da criança são retirados antes do envio. A palavra, a fase, o tipo e o catálogo
de opções seguem para o Google; por isso, usa apenas uma chave tua e considera a política de
privacidade da escola. A demonstração estática do GitHub Pages não pode chamar o Gemini: usa a
proposta local. As propostas Gemini continuam em rascunho e passam pelas mesmas verificações
locais e aprovação humana.

A escolha de distratores usa **similaridade fónica** (`src/lib/utils/similaridade.ts`):
parónimos com a mesma sílaba inicial ou final são preferidos a opções aleatórias, o que torna
o reconhecimento e o ditado mais exigentes. Nas rimas, a resposta é retirada do léxico validado
pela sílaba final e a palavra da pergunta nunca aparece entre as opções.

As seis verificações automáticas estão em `src/lib/utils/validacao.ts`:

1. **Ortografia** — a forma existe no léxico do método.
2. **Divisão silábica** — as sílabas juntas reconstroem exatamente a palavra.
3. **Palavra–imagem** — a ilustração pertence ao mesmo registo da palavra.
4. **Pronúncia** — existe áudio pt-PT validado para a forma.
5. **Opções** — quantidade, unicidade, inclusão da resposta e distratores adequados.
6. **Frase** — tamanho, pontuação, palavra-alvo, ligações conhecidas e coerência com o áudio.

A aprovação fica bloqueada enquanto qualquer verificação falhar. O recurso permanece em
rascunho e não aparece à criança.

---

## Decisões de design

### Identidade «Palavra Viva»

- **Metáfora:** uma oficina de papel, com fichas de trabalho, carimbos e sílabas móveis.
- **Paleta:** papel (`#f4efe3`), tinta (`#1b2a4a`), cobalto (`#2457e6`), coral (`#f05a47`),
  sol (`#f6c445`) e verde (`#3e7c6a`). O tema escuro troca o papel pelo azul-noite, mas as
  fichas continuam claras para preservar contraste e a sensação de papel.
- **Tipografia:** Bricolage Grotesque nos títulos, Atkinson Hyperlegible no texto. Ambas são
  auto-alojadas em WOFF2, com licenças OFL em `static/fonts/`.
- **Elemento memorável:** a **Oficina de sílabas** — peças de cartão que se arrastam, se
  ouvem e se voltam a juntar. É o momento de movimento orquestrado do percurso.
- **Linguagem:** português europeu, frases curtas, sem infantilizar a professora nem
  transformar a criança num «utilizador de teste».

### Interação

- Estrutura em duas passagens: **a IA propõe, a professora revê, a criança recebe**.
- O áudio é sempre repetível e tem rótulo textual; nunca é a única forma de aceder à
  informação.
- Na tarefa de reconhecimento, o áudio não revela a solução. Na associação, o áudio é a
  pista principal.
- As opções são baralhadas de forma determinística por pedido, para variar a posição.
- Feedback claro, sem elogios vazios; o erro dá uma pista concreta e permite nova tentativa.
- A autonomia é registada por resposta, não convertida numa nota.

### Acessibilidade

- HTML semântico, um `h1` por página, marcos de navegação e ligação «Saltar para o conteúdo».
- Foco visível com contraste reforçado, navegação por teclado e fecho do menu com `Escape`.
- `prefers-reduced-motion` desativa transições e View Transitions.
- Contraste WCAG 2.1 AA verificado em todos os percursos, nos temas claro e escuro.
- Estados de erro, vazio, carregamento e sucesso anunciados com `role="status"`/`role="alert"`.
- Formulários com etiquetas explícitas; botões com nomes acessíveis; imagens com `alt`
  descritivo ou `alt=""` quando decorativas.

### Desempenho

- A demonstração estática não faz pedidos de API em tempo de execução; a integração Gemini só
  existe na build com servidor e após ação explícita da professora.
- Fontes auto-alojadas e pré-carregadas; ilustrações SVG; áudio só é pedido quando usado.
- Sem bibliotecas de UI, sem ícones remotos e sem fontes do Google.
- Animações limitadas a `transform` e `opacity`.
- Layout estável: dimensões explícitas em imagens; `CLS` zero na maioria das rotas e no máximo 0,097 nas medições atuais.

---

## Validação

### Integração contínua

O workflow `.github/workflows/ci.yml` corre em cada push para `main`, em pull requests e
manualmente. Instala as dependências com `deno install --frozen`, gera os tipos com
`deno task sync`, executa `deno task check`, constrói o site com `deno task build` e guarda
`build/` como artefacto durante sete dias.

### Tipos e build

```text
deno task check  → 0 erros, 0 avisos
deno task build  → site estático escrito em build/
```

### Testes funcionais

Script: `scripts/testes-funcionais.mjs`. Executados com Playwright contra o build de
pré-visualização; resultado em `docs/verificacao/testes-funcionais.json` (17/17):

- alternância e persistência do tema claro/escuro;
- menu móvel, foco e fecho com `Escape`;
- entrada pelos perfis simulados (professora e criança);
- escolha de criança e entrada numa sessão;
- resposta certa, resposta errada, nova tentativa, ajuda e conclusão;
- gravação da sessão e atualização dos registos;
- construção e ordenação de sílabas só com teclado, incluindo reordenar;
- regra do áudio em reconhecimento: a palavra só toca depois da primeira tentativa;
- perfil de acessibilidade persistido e aplicado ao documento da criança;
- regresso ao perfil da professora;
- aprovação e devolução de recursos na biblioteca;
- criação, validação e aprovação de um recurso no estúdio;
- exportação CSV;
- página 404;
- navegação offline pelo service worker;
- ausência de erros na consola.

Testes unitários: `deno task test` cobre 52 testes de normalização, velocidade do áudio,
recomendação, relatórios, cópias importadas, segurança, base de dados e proteção de dados.

### Acessibilidade

Auditoria axe-core (WCAG 2 A/AA + 2.1 A/AA) em 11 rotas, nos temas claro e escuro
(22 combinações, **0 violações**). Script: `scripts/auditar-acessibilidade.mjs`;
resultado em `docs/verificacao/axe-core.json`. Cada combinação usa um contexto isolado
com a sessão simulada adequada, para auditar as páginas reais e não o redirecionamento.

```text
claro  início · entrar · método · professor · criar · biblioteca · sessões · biblioteca da criança · criança · sessão · erro  → ok
escuro início · entrar · método · professor · criar · biblioteca · sessões · biblioteca da criança · criança · sessão · erro  → ok
```

0 violações de contraste, nomes acessíveis, estrutura ou teclado.

### Lighthouse

Lighthouse 13.6.0, Chromium do sistema, build de produção. Script:
`scripts/auditar-desempenho.mjs`; resultado completo em `docs/verificacao/lighthouse.json`
(32 pontuações: 4 rotas públicas × 4 categorias × 2 perfis). As áreas reservadas
redirecionam sem sessão e por isso não entram nesta matriz; a página de erro também fica
de fora porque um 404 deve ser `noindex` — o Lighthouse penaliza-o em SEO — e é verificada
por axe-core e testes funcionais. Mobile usa a simulação padrão (Slow 4G, CPU 4×);
desktop usa `--preset=desktop` e o Chrome corre com `--disable-gpu`.

| Rota | Performance | Acessibilidade | Boas práticas | SEO | LCP | CLS |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `/` mobile | 98 | 100 | 100 | 100 | 1.7 s | 0 |
| `/` desktop | 100 | 100 | 100 | 100 | 0.4 s | 0 |
| `/metodo` mobile | 100 | 100 | 100 | 100 | 1.5 s | 0 |
| `/metodo` desktop | 100 | 100 | 100 | 100 | 0.4 s | 0 |
| `/crianca` mobile | 100 | 100 | 100 | 100 | 1.5 s | 0 |
| `/crianca` desktop | 96 | 100 | 100 | 100 | 0.4 s | 0.128 |
| `/entrar` mobile | 100 | 100 | 100 | 100 | 1.2 s | 0 |
| `/entrar` desktop | 100 | 100 | 100 | 100 | 0.5 s | 0 |

Das 32 pontuações, **30 são 100**. As exceções são o desempenho mobile da página inicial
(98) e o desempenho desktop da área da criança (96), este último por CLS associado às
fichas e ao mural. Acessibilidade, boas práticas e SEO são 100 em todas as rotas e perfis.
O objetivo principal do trabalho é a qualidade da interação, não um orçamento de
desempenho definido no enunciado.

Para repetir:

```bash
deno task build
deno task preview --port 4173
cd /tmp/opencode
CHROME_PATH=/usr/bin/chromium npx --yes lighthouse@13.6.0 \
  http://127.0.0.1:4173/ \
  --quiet \
  --chrome-flags="--headless --no-sandbox --disable-gpu" \
  --only-categories=performance,accessibility,best-practices,seo \
  --output=json --output-path=./lighthouse.json
```

O `npx` é usado apenas para executar a ferramenta de auditoria; **não** é usado para gerir
o projeto.

---

## Requisito → ficheiro

O mapa detalhado, com a verificação de cada requisito, está em
[`docs/requisitos-tp2.md`](docs/requisitos-tp2.md). A tabela seguinte resume os
ficheiros principais.

| Requisito do enunciado | Onde está |
| --- | --- |
| Geração local ou Gemini com chave temporária | `src/lib/utils/gerador.ts`, `src/lib/ia/gemini.ts`, `src/routes/api/ia/gerar/+server.ts`, `src/routes/professor/criar/+page.svelte` |
| Input: palavra, fase, tipo e número de opções | `src/routes/professor/criar/+page.svelte`, `src/lib/components/CamposRecurso.svelte`, `src/lib/data/tipos.ts` |
| Revisão, correção e aprovação antes da criança | `src/routes/professor/biblioteca/+page.svelte`, `src/lib/utils/validacao.ts`, `src/lib/components/ListaValidacao.svelte` |
| Pelo menos dois tipos de recurso | `src/routes/crianca/sessao/+page.svelte` (cartão, reconhecimento, associação, sílabas, frase, rima, ditado e ordem), `src/lib/data/tipos.ts` |
| Distratores por similaridade fónica | `src/lib/utils/similaridade.ts`, `src/lib/utils/gerador.ts` (`distratoresFonicos`, `rimasDe`) |
| Rima, ditado e ordem de sílabas | `src/lib/data/tipos.ts`, `src/lib/utils/gerador.ts`, `src/lib/utils/validacao.ts`, `src/routes/crianca/sessao/+page.svelte` |
| Área da professora e área da criança | `src/routes/professor/`, `src/routes/crianca/`, `src/lib/components/Cabecalho.svelte` |
| Instruções curtas e áudio repetível | `src/routes/crianca/sessao/+page.svelte`, `src/lib/components/BotaoAudio.svelte`, `src/lib/utils/audio.ts` |
| Botões legíveis e interação simples | `src/app.css`, `src/lib/components/`, `src/routes/crianca/` |
| Validar ortografia e divisão silábica | `src/lib/utils/validacao.ts` (regras 1 e 2), `src/lib/data/palavras.ts` |
| Validar palavra–imagem | `src/lib/utils/validacao.ts` (regra 3), `src/lib/data/palavras.ts`, `src/lib/components/Ilustracao.svelte` |
| Validar pronúncia em pt-PT | `src/lib/utils/validacao.ts` (regra 4), `static/audio/`, `src/lib/data/prompts.ts` |
| Reconhecimento com número variável de opções | `src/lib/utils/gerador.ts` (`numeroOpcoesSugerido`, `distratoresDePalavra`), `src/routes/crianca/sessao/+page.svelte` |
| Imagens e áudio em português europeu | `static/palavras/`, `static/audio/`, `src/lib/data/palavras.ts` |
| Associação palavra–imagem–áudio | atividade `associacao` em `src/routes/crianca/sessao/+page.svelte` (`Ilustracao`); `MuralPalavras.svelte` é o mural da sequência na página inicial |
| Segmentação e reconstrução de sílabas | `src/lib/components/MesaSilabas.svelte`, atividade `silabas` em `src/routes/crianca/sessao/+page.svelte` |
| Formação de novas palavras | `src/lib/data/palavras.ts` (derivadas), `src/lib/components/MesaSilabas.svelte`, `/metodo#fases` |
| Leitura de frases curtas | atividade `frase` em `src/routes/crianca/sessao/+page.svelte`, `src/lib/data/palavras.ts` |
| Correção automática, feedback e nova tentativa | `src/lib/utils/gerador.ts` (`feedbackCerto`/`feedbackErrado`), `src/routes/crianca/sessao/+page.svelte` |
| Registar resultados, tentativas e ajudas | `src/lib/stores/dados.svelte.ts`, `src/routes/professor/sessoes/+page.svelte` |
| Distinguir respostas autónomas de apoiadas | `src/lib/data/tipos.ts` (`Resposta.acertouPrimeira`), `src/lib/stores/dados.svelte.ts` (`estatisticas`), `/professor` e `/professor/sessoes` |
| Escrita manual complementar | `src/lib/data/tipos.ts` (`RegistoEscrita`), `src/routes/professor/sessoes/+page.svelte` |
| Sequência das 28 palavras | `src/lib/data/palavras.ts`, `/metodo#sequencia` |
| Dados fictícios | `src/lib/data/demo.ts`, avisos em `/`, `/professor` e `/crianca` |
| Tema claro/escuro persistente | `src/lib/stores/tema.svelte.ts`, `src/app.html`, `src/app.css` |
| Perfil de acessibilidade por criança | `src/lib/data/tipos.ts` (`PerfilAcessibilidade`), `src/lib/components/CamposPerfil.svelte`, `src/routes/professor/crianca/+page.svelte`, `src/routes/+layout.svelte`, `src/app.css` |
| Tentativas configuráveis por recurso | `src/lib/data/tipos.ts` (`maxTentativasDe`), `src/lib/components/CamposRecurso.svelte`, `src/routes/crianca/sessao/+page.svelte`, `db/migrations/006_perfil_acessibilidade.sql` |
| Origem dos protótipos do TP1 | `src/lib/data/tipos.ts` (`OrigemPrototipo`), `src/lib/components/PreviaRecurso.svelte`, `docs/integracao-prototipos.md` |
| Mapa de critérios WCAG com evidência | `src/lib/data/acessibilidade.ts`, `/metodo#acessibilidade` |
| View Transitions e movimento reduzido | `src/routes/+layout.svelte`, `src/app.css` |
| SEO, Open Graph, favicon e manifest | `src/app.html`, `src/routes/+layout.svelte`, `static/favicon.svg`, `static/og.png`, `static/manifest.webmanifest` |
| Página 404 e estados de erro | `src/routes/+error.svelte`, `src/error.html`, `build/404.html` |
| README e decisões | este ficheiro |

---

## Estrutura

```text
.github/
  workflows/ci.yml           verificação, builds e testes de segurança
  workflows/pages.yml        publicação no GitHub Pages
db/
  cliente.ts                 ligação SQLite partilhada, WAL e migrações
  escopo.ts                  permissões por turma / criança
  autenticacao.ts            contas, sessões, 2FA e recuperação
  seguranca.ts               Argon2id com fila de hashes
  seed.ts                    turma fictícia (opcional)
  redefinir-password.ts      redefinição de conta pela linha de comandos
  migrations/                esquema versionado
scripts/
  deploy-servidor.sh         modelo de deploy comentado
  testes-seguranca.mjs       testes contra a build com servidor
src/
  app.css                    tokens, tipografia, componentes globais, temas
  app.html                   head base, tema sem flash, fontes, metadados
  error.html                 fallback estático de erro
  lib/
    components/              UI reutilizável (fichas, áudio, sílabas, validação...)
    data/
      palavras.ts            léxico, sílabas, frases, derivadas
      demo.ts                turma, recursos, sessões e escritas fictícias
      prompts.ts             prompts, modelo declarado e exemplos de revisão
      tipos.ts               tipos e nomes de fases/tipos
      metodo.ts              texto metodológico, limites, decisões e referências
    repositorios/
      local.ts               localStorage (demonstração estática)
      db.ts                  SQLite com escopo por conta
      servidor.ts            sincronização pela API no modo servidor
      tipo.ts                contrato comum de persistência
    autorizacao/
      contexto.ts            transforma a sessão no escopo de dados
    stores/
      dados.svelte.ts        estado da turma (local ou servidor)
      sessao.svelte.ts       perfil (simulado ou cookie)
      tema.svelte.ts         tema claro/escuro persistente
    utils/
      gerador.ts             composição determinística de propostas
      similaridade.ts        proximidade fónica, rimas e parónimos
      validacao.ts           seis regras de validação
      audio.ts               reprodução e estados de áudio
      consulta.ts            leitura de query params só no cliente
      formato.ts             datas, percentagens e plurais
      recomendacao.ts        próxima atividade, resumo e conquistas
      recomendacao.test.ts   testes unitários da recomendação
      backup.ts              cópia completa em JSON e validação de esquema
      backup.test.ts         testes unitários da cópia
  routes/
    +page.svelte             visão geral e oficina de sílabas
    entrar/                  escolha de perfil e código de demonstração
    metodo/                  método, sequência, IA, testes e referências
    professor/               painel, criar, biblioteca, sessões, biblioteca individual
    crianca/                 escolha, cantinho e sessão de atividades
    api/estado/              leitura e escrita do estado no modo servidor
    api/copia/               exportação e importação por turma
    api/criancas/            registo de criança com conta
    api/entrar/, sair/       autenticação, registo e logout
    api/recuperar/, 2fa/     recuperação e segundo fator
    perfil/, esqueci-me/, redefinir/
static/
  audio/                     160 MP3 pt-PT pré-gerados
  palavras/                  34 ilustrações SVG originais
  fonts/                     Bricolage + Atkinson (WOFF2, OFL)
```

---

## Limitações e melhorias possíveis

- **Geração externa opcional.** A geração Gemini requer chave própria, ligação à Internet e
  disponibilidade/quota do fornecedor. O catálogo de imagens e áudio continua finito; a
  professora tem de rever sempre as propostas antes de as aprovar.
- **Sem reconhecimento de leitura oral.** A correção é por regras em respostas fechadas.
  A oralidade continua a ser observada pela professora.
- **A demonstração estática não protege nada.** O código `1234` e o `localStorage` servem
  apenas para separar os dois percursos. Para contas reais usa a build com servidor
  (Argon2id, sessões em SQLite, cookies `HttpOnly` e autorização por perfil).
- **Recuperação de palavra-passe por email.** Com SMTP configurado, a professora recebe
  um link válido durante 30 minutos. Sem SMTP, redefine contas com
  `deno task conta:senha`; `PALAVRA_VIVA_DEV=1` mostra tokens no console e não deve ser
  usado em produção.
- **Concorrência entre abas da mesma conta.** A sincronização usa o estado completo da
  aba, mas agora protege a última gravação com `ETag`/`If-Match`: se outra aba guardou
  entretanto, recebe 412, vê os dados vencedores e um aviso. Para várias réplicas do
  servidor, o rate limit em memória e a fila de hashes têm de passar para
  um serviço partilhado.
- **Dados de menores.** A escola tem de definir consentimento, prazos de retenção e
  responsável pelo tratamento antes de usar com turmas reais.
- **Voz sintetizada.** Consistente em pt-PT, mas não substitui entoação, afeto e correção
  humana.
- **LCP mobile simulado.** A pontuação de desempenho cumpre ≥95 nas rotas públicas.
  O LCP mobile medido é 1,1–2,1 s (média das rotas públicas), influenciado pela
  simulação Slow 4G. As áreas reservadas não entram na matriz do Lighthouse:
  sem sessão redirecionam para `/entrar/` e mediria o redirect, não a página.
- **Modo offline/PWA.** A versão estática regista um service worker: palavras,
  ilustrações, áudios e páginas já visitadas abrem sem rede. As rotas `/api/` e a
  área reservada com base de dados nunca são cacheadas.
- **Dados de menores.** Inventário, retenção configurável com purga agendável,
  exportação e apagamento por criança/turma e auditoria sem dados pessoais em
  `docs/protecao-de-dados.md`. A escola define consentimento, prazos e
  responsável antes de usar com turmas reais.
- **Escala horizontal.** Decisão registada em `docs/adr/0001-escala-horizontal.md`:
  réplica única com failover, com `RateLimiter` e `HashQueue` encapsulados para
  migração futura. As chaves de limite são hashed (sem IP ou email em claro),
  a janela é deslizante, as respostas 429 incluem `Retry-After` e a fila de
  hashes tem concorrência limitada, timeout e contrapressão.
- **Métricas de campo.** A área da professora mostra tempos (médio, mediano e 90.º
  percentil) e uso de ajudas, agregados e sem identificadores de crianças. Não há
  envio para serviços externos nem recolha de dados pessoais.
- **Léxico com manifesto e validação.** Cada palavra tem proveniência, licença e
  estado de validação num manifesto tipado. `deno task lexico:validar` falha em CI
  se faltar um ficheiro, houver duplicados após normalização NFC, falta texto
  alternativo ou licença, ou uma entrada `pendente` entrar em produção. A
  pré-cache do service worker é gerada a partir do manifesto.
- **Histórico de versões dos recursos.** Cada alteração guarda a versão anterior
  em SQLite; a biblioteca da professora permite consultar e reverter. O histórico
  respeita o escopo da turma e não entra na cópia JSON.
- **Melhorias prioritárias:** concluídas, com a ressalva de que novas palavras
  com áudio sintetizado exigem o modelo Piper `pt_PT-tugão-medium` e revisão
  humana antes de passarem a `validado`.

---

## Créditos

- Tipografia: **Bricolage Grotesque** e **Atkinson Hyperlegible**, SIL Open Font License.
  Textos das licenças em `static/fonts/`.
- Voz: Piper `pt_PT-tugão`, utilizada apenas para gerar os áudios de demonstração.
- Ilustrações SVG e composição visual: produzidas para este projeto.
- Referências metodológicas: Colégio de São José, *Ensinar é Voar*, Manual do 1.º ano; e
  L. A. L. Duarte, *Ensino da leitura a alunos com dificuldades de aprendizagem através do
  Método das 28 Palavras*, 2018.