import { mkdir, copyFile } from 'node:fs/promises';
const source = 'node_modules/stockfish/bin';
const target = 'public/engine';
await mkdir(target, { recursive: true });
for (const file of ['stockfish-19-lite-single.js', 'stockfish-19-lite-single.wasm']) {
  await copyFile(`${source}/${file}`, `${target}/${file}`);
}
console.log('Stockfish 19 Lite engine copied into public/engine.');