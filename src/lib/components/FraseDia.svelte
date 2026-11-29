<!--
  "A minha frase de hoje": frase curta composta a partir das palavras já lidas
  pela criança. O botão de áudio usa a gravação de referência quando existe e
  recorre à síntese de voz do navegador (pt-PT) como alternativa.
-->
<script lang="ts">
  import { obterPalavra } from '#lib/data/palavras';
  import { fraseDoDia } from '#lib/utils/frase-dia';
  import { tocarAudio } from '#lib/utils/audio';
  import Icone from './Icone.svelte';
  import Ilustracao from './Ilustracao.svelte';
  import Pipu from './Pipu.svelte';

  let { palavras }: { palavras: string[] } = $props();

  const frase = $derived(fraseDoDia(palavras));
  const ilustracoes = $derived(
    palavras
      .slice(-3)
      .map((id) => obterPalavra(id))
      .filter((p): p is NonNullable<typeof p> => Boolean(p))
  );
  const audioReferencia = $derived(ilustracoes.at(-1)?.fraseAudio);

  let falando = $state(false);
  let erroAudio = $state('');

  async function ouvir() {
    if (!frase) return;
    erroAudio = '';
    if (audioReferencia) {
      const ok = await tocarAudio(audioReferencia);
      if (ok) return;
    }
    // Fallback: síntese de voz do navegador, apenas se disponível.
    if (typeof speechSynthesis === 'undefined') {
      erroAudio = 'O áudio não está disponível neste navegador.';
      return;
    }
    speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(frase);
    utter.lang = 'pt-PT';
    utter.rate = 0.85;
    utter.onend = () => (falando = false);
    utter.onerror = () => {
      falando = false;
      erroAudio = 'Não foi possível ouvir a frase agora.';
    };
    falando = true;
    speechSynthesis.speak(utter);
  }
</script>

{#if frase}
  <section class="frase" aria-labelledby="frase-titulo">
    <div class="frase__topo">
      <p class="etiqueta"><Icone nome="frase" tamanho={15} /> A minha frase de hoje</p>
      <h2 id="frase-titulo">{frase}</h2>
    </div>

    <div class="frase__corpo">
      <div class="frase__pipu">
        <Pipu estado="acolher" mensagem="Olha só a frase que já sabes ler!" />
      </div>
      {#if ilustracoes.length > 0}
        <ul class="frase__imagens" aria-label="Palavras da frase">
          {#each ilustracoes as palavra (palavra.id)}
            <li><Ilustracao {palavra} /></li>
          {/each}
        </ul>
      {/if}
    </div>

    <div class="frase__acoes">
      <button type="button" class="botao botao--secundario botao--pequeno" onclick={ouvir}>
        <Icone nome="som" tamanho={17} /> {falando ? 'A ouvir…' : 'Ouvir a frase'}
      </button>
      {#if erroAudio}<p class="erro" role="status">{erroAudio}</p>{/if}
    </div>
  </section>
{/if}

<style>
  .frase {
    padding: clamp(1.1rem, 2.5vw, 1.7rem);
    border: 2px solid var(--verde);
    border-radius: var(--raio-ficha);
    background: var(--verde-fundo);
  }

  .etiqueta {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    margin: 0 0 0.4rem;
    color: var(--sucesso);
    font-size: var(--texto-mini);
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }

  h2 {
    margin: 0;
    font-family: var(--fonte-titulo);
    font-size: var(--texto-xl);
    line-height: 1.2;
  }

  .frase__corpo {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    margin-top: 1rem;
  }

  .frase__pipu { flex: 1 1 18rem; }

  .frase__imagens {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .frase__imagens li {
    width: 4.5rem;
    overflow: hidden;
    border: 2px solid var(--linha-forte);
    border-radius: var(--raio-ficha);
    background: var(--papel-ficha);
  }

  .frase__imagens :global(img) { display: block; width: 100%; height: auto; }

  .frase__acoes {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.6rem;
    margin-top: 1rem;
  }

  .erro { margin: 0; color: var(--erro); font-size: var(--texto-s); }
</style>
