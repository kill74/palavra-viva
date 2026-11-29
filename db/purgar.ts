/** Tarefa de purga por retenção. Uso: deno task dados:purgar */
import { purgaPorRetencao, prazoRetencao } from './protecao-dados.ts';
import { fecharBase } from './cliente.ts';

const removidos = purgaPorRetencao();
console.log(`Purga concluída: ${removidos} registo(s) removido(s) com prazo de ${prazoRetencao()} dias.`);
fecharBase();
