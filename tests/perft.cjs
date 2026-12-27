'use strict';
const Engine = require('../chess-engine.cjs');
function perft(state, depth) {
  if (depth === 0) return 1;
  let nodes = 0;
  for (const move of Engine.legalMoves(state)) nodes += perft(Engine.applyMove(state, move), depth - 1);
  return nodes;
}
const expected = [null, 20, 400, 8902, 197281];
for (let depth = 1; depth <= 4; depth++) {
  const actual = perft(Engine.START(), depth);
  if (actual !== expected[depth]) throw new Error(`Perft depth ${depth}: expected ${expected[depth]}, received ${actual}`);
  process.stdout.write(`Perft depth ${depth}: ${actual} ✓\n`);
}
