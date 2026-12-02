# Integração dos protótipos do TP1

Este documento fecha a rastreabilidade pedida no TP2: cada funcionalidade da
versão 2.0 indica de que protótipo veio, o que foi decidido e porquê. A coluna
«origem» usa os valores guardados em `Recurso.prototipoOrigem`
(`palavra-viva`, `letrinhas`, `outro`) e visíveis no selo da pré-visualização.

## Protótipos de partida

| Protótipo | Tecnologia | Contributo principal |
| --- | --- | --- |
| **Palavra Viva** | Svelte 5, Deno, áudio pré-gerado em pt-PT | Método das 28 palavras, validação pedagógica em seis passos, revisão obrigatória pela professora, funcionamento offline |
| **Letrinhas** | React + Vite, `speechSynthesis`, `localStorage` | Perfis de aluno com progresso, quatro jogos curtos, gerador em rascunho, exportação CSV |
| **Acessibilidade v2** | — | Perfil por criança, alternativa ao arrastar e instruções áudio em falta; não vinha de nenhum dos dois protótipos |

## Funcionalidade → origem → decisão

| Funcionalidade na v2 | Origem | Decisão | Justificação pedagógica / UX / a11y |
| --- | --- | --- | --- |
| Sequência fixa das 28 palavras | Palavra Viva | Mantida como espinha dorsal | Dá progressão estável e permite comparar sessões; a ordem não é uma escala de avaliação |
| Seis verificações antes de aprovar | Palavra Viva | Mantidas e obrigatórias | A professora continua a ser a autoridade pedagógica; nenhum recurso gerado chega à criança sem revisão |
| Áudio de palavras, sílabas e frases | Palavra Viva | Mantido, pré-gerado em pt-PT | Voz consistente e disponível offline; evita a variação de vozes de `speechSynthesis` entre dispositivos |
| Áudio de instrução por atividade | Palavra Viva | Completado para os oito tipos (`rima`, `ditado` e `ordem` incluídos) | Uma criança que ainda não lê não pode depender apenas do texto da instrução |
| Perfis de criança com progresso | Letrinhas + Palavra Viva | Integrado, com autonomia e ajudas em vez de pontuação | A percentagem isolada não mostra se a criança precisou de apoio; tentativas, ajudas e revelação são mais úteis à professora |
| Quatro jogos (reconhecimento, sílabas, associação, frases) | Letrinhas | Reconstruídos e alargados para oito tipos | A criança mantém variedade, mas cada tipo passa a ter validação e registo próprios |
| Ordem estável das opções por semente | Letrinhas (`stableOrder`) | Adotada com semente derivada do id do recurso | Evita que a resposta certa fique sempre na mesma posição e mantém a mesma ordem ao recarregar |
| Gerador com proposta em rascunho | Letrinhas + Palavra Viva | Mantido, com prompt e modelo registados | Torna a origem do conteúdo auditável e permite repetir ou corrigir a geração |
| Exportação CSV | Letrinhas | Mantida e ampliada | Acrescenta autonomia, ajudas, áudio, dica, revelação e tempo, alinhando o relatório com a sessão real |
| Gestão e seleção de crianças | Letrinhas | Mantida, com autenticação e persistência no servidor | Os dados deixam de viver apenas no `localStorage` de um computador |
| Perfil de acessibilidade por criança | Novo na v2 | Contraste, espaçamento, tamanho de botão, velocidade do áudio e movimento reduzido | Fecha o gap de WCAG 2.1: a adaptação acompanha a criança e não o dispositivo |
| Alternativa ao arrastar sílabas | Novo na v2 | Botões de mover e remover, além do arrastar | Cumpre o critério 2.5.7 e permite concluir a atividade só com teclado |
| Repetição do áudio como ajuda contabilizada | Novo na v2 | Cada reprodução ou dica conta uma vez | Distingue leitura autónoma de leitura apoiada sem transformar a ajuda em penalização |
| Identificação da origem do recurso | Novo na v2 | `prototipoOrigem` e selo na pré-visualização | Torna visível no produto a integração exigida pelo enunciado |

## O que foi deliberadamente deixado de fora

| Elemento do TP1 | Motivo |
| --- | --- |
| Pontuação por velocidade e bónus | Introduz competição e ansiedade; a v2 mede autonomia e ajudas, não pontos |
| `speechSynthesis` como voz principal | Voz imprevisível entre sistemas e sem controlo de qualidade em pt-PT; ficou apenas como recurso de áudio pré-gerado |
| Dados apenas em `localStorage` | Não permite contas, recuperação nem uso consistente entre dispositivos; a v2 mantém o modo local para demonstração, mas o servidor é a autoridade |
| Aprovação automática de recursos gerados | Contraria a revisão pedagógica obrigatória do enunciado |

## Como verificar no produto

1. Na biblioteca, abrir «Ver como a criança vê»: o selo **Origem** mostra o
   protótipo associado ao recurso.
2. No estúdio, o campo **Origem do protótipo** permite corrigir essa
   classificação antes de aprovar.
3. Na ficha da criança, o bloco **Adaptações desta criança** guarda o perfil;
   ao entrar na área da criança, o `<html>` recebe os atributos
   `data-contraste`, `data-espacamento`, `data-botao`, `data-movimento` e
   `data-perfil`.
4. Em `/metodo#acessibilidade` está o mapa de critérios WCAG com a evidência
   correspondente.
