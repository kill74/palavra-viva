<!-- Campos do perfil de acessibilidade, partilhados pelo editor e pela ficha da criança. -->
<script lang="ts">
  import { normalizarPerfil, type PerfilAcessibilidade } from '#lib/data/tipos';

  let {
    perfil,
    onalterar
  }: {
    perfil: PerfilAcessibilidade;
    onalterar: (perfil: PerfilAcessibilidade) => void;
  } = $props();

  function mudar(parcial: Partial<PerfilAcessibilidade>) {
    onalterar(normalizarPerfil({ ...perfil, ...parcial }));
  }
</script>

<div class="perfil-acessibilidade">
  <div class="grelha">
    <label>
      <span>Contraste</span>
      <select
        value={perfil.contraste}
        onchange={(e) => mudar({ contraste: e.currentTarget.value as PerfilAcessibilidade['contraste'] })}
      >
        <option value="padrao">Padrão</option>
        <option value="alto">Alto contraste</option>
      </select>
    </label>

    <label>
      <span>Espaçamento</span>
      <select
        value={perfil.espacamento}
        onchange={(e) => mudar({ espacamento: e.currentTarget.value as PerfilAcessibilidade['espacamento'] })}
      >
        <option value="padrao">Padrão</option>
        <option value="amplo">Amplo</option>
      </select>
    </label>

    <label>
      <span>Tamanho dos botões</span>
      <select
        value={perfil.tamanhoBotao}
        onchange={(e) => mudar({ tamanhoBotao: e.currentTarget.value as PerfilAcessibilidade['tamanhoBotao'] })}
      >
        <option value="padrao">Padrão</option>
        <option value="grande">Maior</option>
      </select>
    </label>

    <label>
      <span>Velocidade do áudio</span>
      <select
        value={String(perfil.velocidadeAudio)}
        onchange={(e) => mudar({ velocidadeAudio: Number(e.currentTarget.value) })}
      >
        <option value="0.8">Lenta</option>
        <option value="1">Normal</option>
        <option value="1.2">Rápida</option>
        <option value="1.4">Muito rápida</option>
      </select>
    </label>
  </div>

  <label class="caixa">
    <input
      type="checkbox"
      checked={perfil.reduzirMovimento}
      onchange={(e) => mudar({ reduzirMovimento: e.currentTarget.checked })}
    />
    Reduzir animações e transições
  </label>

  <p class="nota">
    As adaptações acompanham esta criança em todas as atividades e não alteram as dos colegas.
  </p>
</div>

<style>
  .perfil-acessibilidade {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  .grelha {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.6rem 0.85rem;
  }

  label {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    color: var(--tinta-suave);
    font-size: var(--texto-s);
    font-weight: 700;
  }

  select {
    min-height: 40px;
    padding: 0.35rem 0.5rem;
    border: 1.5px solid var(--linha-forte);
    border-radius: var(--raio-botao);
    background: var(--papel-alto);
    color: var(--tinta);
    font: inherit;
    font-weight: 500;
  }

  .caixa {
    flex-direction: row;
    align-items: center;
    gap: 0.45rem;
    font-weight: 600;
  }

  .caixa input {
    width: 18px;
    height: 18px;
    accent-color: var(--cobalto);
  }

  .nota {
    margin: 0;
    color: var(--tinta-fraca);
    font-size: var(--texto-xs);
    line-height: 1.4;
  }

  @media (max-width: 520px) {
    .grelha {
      grid-template-columns: 1fr;
    }
  }
</style>
