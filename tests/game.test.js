'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

require('../js/words.js');
require('../js/generator.js');
require('../js/game.js');

const { generator, CrosswordGame } = globalThis.CW;

// A tiny hand-checked grid:   C A T
//                             . . O
//                             . . E
const PUZZLE = {
  id: 'test.easy.1',
  spec: { topic: 'test', difficulty: 'easy', seed: 1 },
  rows: 3,
  cols: 3,
  words: [
    { num: 1, dir: 'across', row: 0, col: 0, answer: 'CAT', clue: 'Feline', enumeration: '(3)' },
    { num: 2, dir: 'down', row: 0, col: 2, answer: 'TOE', clue: 'Foot digit', enumeration: '(3)' }
  ]
};

function newGame() {
  const game = new CrosswordGame(generator);
  const events = [];
  ['letter', 'wordComplete', 'wrong', 'solved', 'reveal', 'gaveUp'].forEach((e) => game.on(e, (p) => events.push([e, p])));
  game.load(PUZZLE);
  return { game, events };
}

const typeAll = (game, text) => text.split('').forEach((ch) => game.type(ch));
const names = (events) => events.map(([e]) => e);

test('the hand-checked test grid is itself valid', () => {
  assert.deepEqual(generator.validatePuzzle(PUZZLE), []);
});

test('typing fills the word, moves on to the next clue and solves the puzzle', () => {
  const { game, events } = newGame();
  typeAll(game, 'cat');
  assert.equal(game.cells[0][2].letter, 'T');
  assert.ok(names(events).includes('wordComplete'));
  assert.equal(game.dir, 'down');
  assert.deepEqual(game.sel, { row: 1, col: 2 });

  typeAll(game, 'oe');
  assert.ok(game.solved);
  assert.equal(names(events).filter((n) => n === 'solved').length, 1);
  assert.equal(events.find(([e]) => e === 'solved')[1].perfect, true);
});

test('backspace clears, then steps back', () => {
  const { game } = newGame();
  typeAll(game, 'ca');
  game.backspace();
  assert.equal(game.cells[0][1].letter, '');
  assert.deepEqual(game.sel, { row: 0, col: 1 });
  game.backspace();
  assert.equal(game.cells[0][0].letter, '');
  assert.deepEqual(game.sel, { row: 0, col: 0 });
});

test('clicking the selected square again flips direction where a crossing exists', () => {
  const { game } = newGame();
  game.select(0, 2);
  assert.equal(game.dir, 'across');
  game.select(0, 2, { toggle: true });
  assert.equal(game.dir, 'down');
  game.select(0, 0, { toggle: true });
  assert.equal(game.dir, 'across', 'no down word at (0,0), so it stays across');
});

test('perpendicular arrows turn the cursor; parallel arrows move it', () => {
  const { game } = newGame();
  game.select(0, 2);
  game.move(1, 0);
  assert.equal(game.dir, 'down');
  assert.deepEqual(game.sel, { row: 0, col: 2 });
  game.move(1, 0);
  assert.deepEqual(game.sel, { row: 1, col: 2 });
});

test('revealed letters are locked and the solve is not flawless', () => {
  const { game, events } = newGame();
  game.revealLetter();
  assert.equal(game.cells[0][0].letter, 'C');
  assert.ok(game.cells[0][0].revealed);
  game.select(0, 0);
  game.type('x');
  assert.equal(game.cells[0][0].letter, 'C');
  typeAll(game, 'at');
  game.selectWord(1);
  typeAll(game, 'oe');
  assert.ok(game.solved);
  assert.equal(events.find(([e]) => e === 'solved')[1].perfect, false);
});

test('revealing a word reveals only the wrong squares', () => {
  const { game } = newGame();
  typeAll(game, 'cxt');
  game.selectWord(0);
  assert.equal(game.revealWord(), true);
  assert.equal(game.cells[0][0].revealed, false);
  assert.equal(game.cells[0][1].revealed, true);
  assert.equal(game.cells[0][1].letter, 'A');
});

test('check marks right and wrong squares, and right squares lock', () => {
  const { game, events } = newGame();
  typeAll(game, 'cxt');
  const { wrong, right } = game.check('puzzle');
  assert.equal(wrong.length, 1);
  assert.equal(right.length, 2);
  assert.ok(names(events).includes('wrong'));
  game.select(0, 0);
  game.type('z');
  assert.equal(game.cells[0][0].letter, 'C', 'a checked-correct square cannot be overwritten');
});

test('auto-check flags a wrong letter as it is typed', () => {
  const { game, events } = newGame();
  game.settings.autoCheck = true;
  game.type('q');
  assert.equal(game.cells[0][0].mark, 'wrong');
  assert.ok(names(events).includes('wrong'));
});

test('an anagram uses the answer letters in a different order', () => {
  const { game } = newGame();
  const a = game.anagram(() => 0.1);
  assert.notEqual(a, 'CAT');
  assert.deepEqual(a.split('').sort(), ['A', 'C', 'T']);
  assert.equal(game.hintsUsed, 1);
});

test('giving up reveals everything and does not count as solved', () => {
  const { game, events } = newGame();
  game.revealPuzzle();
  assert.ok(game.gaveUp);
  assert.equal(game.solved, false);
  assert.ok(!names(events).includes('solved'));
  game.type('a');
  assert.equal(game.cells[0][0].letter, 'C');
});

test('progress survives a save and reload', () => {
  const { game } = newGame();
  game.togglePencil();
  typeAll(game, 'ca');
  game.elapsed = 12345;
  const saved = JSON.parse(JSON.stringify(game.serialize()));

  const again = new CrosswordGame(generator);
  again.load(PUZZLE, saved);
  assert.equal(again.cells[0][0].letter, 'C');
  assert.equal(again.cells[0][1].pencil, true);
  assert.equal(again.elapsed, 12345);
  assert.deepEqual(again.sel, game.sel);
});

test('the timer stops once the puzzle is over', () => {
  const { game } = newGame();
  game.tick(1000);
  game.revealPuzzle();
  game.tick(1000);
  assert.equal(game.elapsed, 1000);
});
