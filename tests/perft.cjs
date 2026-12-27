'use strict';
const assert = require('node:assert/strict');
const E = require('../chess-engine.cjs');
function perft(state, depth) {
  if (depth === 0) return 1;
  let nodes = 0;
  for (const move of E.legalMoves(state)) nodes += perft(E.applyMove(state, move), depth - 1);
  return nodes;
}
const expected = [1, 20, 400, 8902, 197281];
for (let depth=0; depth<=4; depth++) {
  const actual=perft(E.START(),depth);
  assert.equal(actual,expected[depth],`Perft depth ${depth}`);
  console.log(`Perft depth ${depth}: ${actual}`);
}
assert.equal(typeof E.insufficientMaterial,'function');
console.log('Chess engine smoke tests passed.');
