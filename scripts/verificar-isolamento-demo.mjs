/**
 * Verifica que a build com servidor não empacota o código de demonstração.
 * O código «1234» e a dica que o mostra só podem existir na build estática.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const RAIZ = new URL('..', import.meta.url).pathname;
const alvos = [
  { pasta: join(RAIZ, 'servidor/client'), obrigatorio: true },
  { pasta: join(RAIZ, 'servidor/server'), obrigatorio: true }
];

function ficheiros(pasta) {
  const saida = [];
  for (const nome of readdirSync(pasta)) {
    const caminho = join(pasta, nome);
    if (statSync(caminho).isDirectory()) saida.push(...ficheiros(caminho));
    else saida.push(caminho);
  }
  return saida;
}

const MARCADORES = ['1234', 'não há segurança real'];
let falhas = 0;
for (const { pasta, obrigatorio } of alvos) {
  let encontrados = [];
  try {
    encontrados = ficheiros(pasta).filter((caminho) => {
      if (caminho.endsWith('.map')) return false; // mapas de debug não são servidos
      try {
        const texto = readFileSync(caminho, 'utf8');
        return MARCADORES.some((marcador) => texto.includes(marcador));
      } catch { return false; }
    });
  } catch {
    if (obrigatorio) { console.error(`Falta a pasta ${pasta}.`); falhas++; }
    continue;
  }
  if (encontrados.length > 0) {
    console.error(`Conteúdo da demonstração encontrado na build com servidor: ${encontrados.join(', ')}`);
    falhas++;
  }
}

// A build estática tem de continuar a conter a demonstração.
const estatica = join(RAIZ, 'build/_app/immutable');
const temDemo = ficheiros(estatica).some((caminho) => {
  try { return readFileSync(caminho, 'utf8').includes('1234'); }
  catch { return false; }
});
if (!temDemo) {
  console.error('A build estática perdeu o código de demonstração.');
  falhas++;
}

// O aviso tem de estar visível no HTML prerenderizado da demonstração.
try {
  const html = readFileSync(join(RAIZ, 'build/index.html'), 'utf8');
  if (!html.includes('não há segurança real')) {
    console.error('Falta o aviso de demonstração na página inicial estática.');
    falhas++;
  }
} catch {
  console.error('Não foi possível verificar o aviso na build estática.');
  falhas++;
}

if (falhas > 0) process.exitCode = 1;
else console.log('Isolamento demo/servidor verificado.');
