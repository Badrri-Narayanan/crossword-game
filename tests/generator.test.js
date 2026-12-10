'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

require('../js/words.js');
require('../js/generator.js');

const { words, generator } = globalThis.CW;
const TOPICS = [...words.TOPICS.map((t) => t.id), 'mixed'];
const DIFFS = Object.keys(generator.DIFFICULTIES);

test('every word bank entry is a usable answer with a clue', () => {
  const seen = new Map();
  words.TOPICS.forEach((topic) => {
    assert.ok(topic.words.length >= 30, `${topic.id} needs at least 30 words`);
    topic.words.forEach((w) => {
      assert.match(w.answer, /^[A-Z]{3,11}$/, `${topic.id}: ${w.display}`);
      assert.ok(w.clue.length > 3, `${w.answer} has no clue`);
      const clueLetters = w.clue.toUpperCase().replace(/[^A-Z]/g, '');
      assert.ok(!clueLetters.includes(w.answer), `clue for ${w.answer} gives the answer away`);
      const key = `${topic.id}:${w.answer}`;
      assert.ok(!seen.has(key), `duplicate ${key}`);
      seen.set(key, true);
    });
  });
});

test('generated puzzles are valid for every topic and difficulty', () => {
  TOPICS.forEach((topic) => {
    DIFFS.forEach((difficulty) => {
      for (let seed = 1; seed <= 15; seed++) {
        const p = generator.createPuzzle({ topic, difficulty, seed }, words);
        assert.deepEqual(generator.validatePuzzle(p), [], p.id);
        const d = generator.DIFFICULTIES[difficulty];
        assert.ok(p.rows <= d.size && p.cols <= d.size, `${p.id} too big`);
        assert.ok(p.words.length >= Math.ceil(d.target * 0.6), `${p.id} only has ${p.words.length} words`);
        const answers = p.words.map((w) => w.answer);
        answers.forEach((a, i) => answers.forEach((b, j) => {
          if (i !== j) assert.ok(!a.includes(b), `${p.id}: ${b} is inside ${a}`);
        }));
      }
    });
  });
});

test('generation is deterministic for the same spec', () => {
  const spec = { topic: 'space', difficulty: 'hard', seed: 42 };
  assert.deepEqual(generator.createPuzzle(spec, words), generator.createPuzzle(spec, words));
  assert.notDeepEqual(
    generator.createPuzzle(spec, words).words,
    generator.createPuzzle({ ...spec, seed: 43 }, words).words
  );
});

test('validator catches the bugs the original hand-made puzzles had', () => {
  const clash = {
    rows: 5, cols: 5,
    words: [
      { num: 1, dir: 'across', row: 0, col: 0, answer: 'PIXEL' },
      { num: 1, dir: 'down', row: 0, col: 0, answer: 'PARSE' },
      { num: 2, dir: 'across', row: 2, col: 0, answer: 'ARRAY' }
    ]
  };
  assert.ok(generator.validatePuzzle(clash).some((e) => e.includes('clashes')));

  const strayRun = {
    rows: 3, cols: 4,
    words: [
      { num: 1, dir: 'across', row: 0, col: 0, answer: 'CAT' },
      { num: 2, dir: 'down', row: 0, col: 3, answer: 'DOG' }
    ]
  };
  assert.ok(generator.validatePuzzle(strayRun).some((e) => e.includes('unclued run')));

  const misnumbered = {
    rows: 3, cols: 3,
    words: [
      { num: 2, dir: 'across', row: 0, col: 0, answer: 'CAT' },
      { num: 1, dir: 'down', row: 0, col: 2, answer: 'TOE' }
    ]
  };
  assert.ok(generator.validatePuzzle(misnumbered).some((e) => e.includes('reading order')));
});

test('puzzle ids round-trip and reject junk', () => {
  assert.deepEqual(generator.parsePuzzleId('space.hard.42'), { topic: 'space', difficulty: 'hard', seed: 42 });
  assert.equal(generator.parsePuzzleId('space.extreme.42'), null);
  assert.equal(generator.parsePuzzleId('<script>.hard.1'), null);
});

test('the daily puzzle changes by date and is mixed/medium', () => {
  const a = generator.dailySpec(new Date(2026, 11, 10));
  const b = generator.dailySpec(new Date(2026, 11, 11));
  assert.equal(a.daily, '2026-12-10');
  assert.equal(a.topic, 'mixed');
  assert.notEqual(a.seed, b.seed);
});
