/*
 * Deterministic free-form crossword generator.
 * The same (topic, difficulty, seed) always yields the same puzzle, which is what makes
 * daily puzzles, shareable links and saved progress possible.
 */
(function (root) {
  'use strict';

  const DIFFICULTIES = {
    easy: { id: 'easy', label: 'Easy', size: 9, target: 8, attempts: 30 },
    medium: { id: 'medium', label: 'Medium', size: 11, target: 12, attempts: 30 },
    hard: { id: 'hard', label: 'Hard', size: 13, target: 17, attempts: 36 }
  };

  const DIRS = { across: [0, 1], down: [1, 0] };
  const MIN_LEN = 3;

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function next() {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hashString(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function shuffle(arr, rng) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function wordCells(word) {
    const [dr, dc] = DIRS[word.dir];
    return Array.from({ length: word.answer.length }, (_, i) => ({ row: word.row + dr * i, col: word.col + dc * i }));
  }

  function createLayout(size) {
    return { size, grid: Array.from({ length: size }, () => Array(size).fill(null)), placed: [], crossings: 0 };
  }

  function occupied(layout, r, c) {
    return r >= 0 && c >= 0 && r < layout.size && c < layout.size && layout.grid[r][c] !== null;
  }

  /** Returns the number of crossings for a legal placement, or -1 if the word cannot go there. */
  function crossingsFor(layout, answer, row, col, dir) {
    const [dr, dc] = DIRS[dir];
    const len = answer.length;
    const endR = row + dr * (len - 1);
    const endC = col + dc * (len - 1);
    if (row < 0 || col < 0 || endR >= layout.size || endC >= layout.size) return -1;
    if (occupied(layout, row - dr, col - dc) || occupied(layout, endR + dr, endC + dc)) return -1;

    let crossings = 0;
    for (let i = 0; i < len; i++) {
      const r = row + dr * i;
      const c = col + dc * i;
      const cell = layout.grid[r][c];
      if (cell) {
        if (cell.letter !== answer[i] || cell[dir]) return -1;
        crossings++;
      } else if (occupied(layout, r + dc, c + dr) || occupied(layout, r - dc, c - dr)) {
        // An empty cell may not touch a letter on its sides: that would form an unclued run.
        return -1;
      }
    }
    return crossings < len ? crossings : -1;
  }

  function placeWord(layout, entry, row, col, dir, crossings) {
    const [dr, dc] = DIRS[dir];
    for (let i = 0; i < entry.answer.length; i++) {
      const r = row + dr * i;
      const c = col + dc * i;
      if (!layout.grid[r][c]) layout.grid[r][c] = { letter: entry.answer[i], across: false, down: false };
      layout.grid[r][c][dir] = true;
    }
    layout.placed.push({ entry, row, col, dir });
    layout.crossings += crossings;
  }

  function bestPlacement(layout, entry, rng) {
    const centre = (layout.size - 1) / 2;
    let best = null;
    for (let r = 0; r < layout.size; r++) {
      for (let c = 0; c < layout.size; c++) {
        const cell = layout.grid[r][c];
        if (!cell) continue;
        for (let i = 0; i < entry.answer.length; i++) {
          if (entry.answer[i] !== cell.letter) continue;
          for (const dir of ['across', 'down']) {
            if (cell[dir]) continue;
            const [dr, dc] = DIRS[dir];
            const row = r - dr * i;
            const col = c - dc * i;
            const crossings = crossingsFor(layout, entry.answer, row, col, dir);
            if (crossings < 1) continue;
            const midR = row + (dr * (entry.answer.length - 1)) / 2;
            const midC = col + (dc * (entry.answer.length - 1)) / 2;
            const spread = Math.abs(midR - centre) + Math.abs(midC - centre);
            const score = crossings * 10 - spread * 0.6 + rng() * 4;
            if (!best || score > best.score) best = { row, col, dir, crossings, score };
          }
        }
      }
    }
    return best;
  }

  /** Avoid near-duplicates such as BERLIN and BERLIN WALL in one grid. */
  function overlapsPlaced(layout, entry) {
    return layout.placed.some((p) => p.entry.answer.includes(entry.answer) || entry.answer.includes(p.entry.answer));
  }

  function buildLayout(entries, difficulty, rng) {
    const layout = createLayout(difficulty.size);
    const pool = entries
      .map((e) => ({ e, key: e.answer.length + rng() * 5 }))
      .sort((a, b) => b.key - a.key)
      .map((x) => x.e);

    const first = pool.shift();
    const dir = rng() < 0.5 ? 'across' : 'down';
    const offset = Math.floor((difficulty.size - first.answer.length) / 2);
    const mid = Math.floor(difficulty.size / 2);
    placeWord(layout, first, dir === 'across' ? mid : offset, dir === 'across' ? offset : mid, dir, 0);

    // Two passes: words skipped early often fit once more letters are on the board.
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < pool.length && layout.placed.length < difficulty.target; i++) {
        if (overlapsPlaced(layout, pool[i])) {
          pool.splice(i--, 1);
          continue;
        }
        const spot = bestPlacement(layout, pool[i], rng);
        if (spot) {
          placeWord(layout, pool[i], spot.row, spot.col, spot.dir, spot.crossings);
          pool.splice(i, 1);
          i--;
        }
      }
    }
    return layout;
  }

  function layoutQuality(layout) {
    const cells = layout.placed.flatMap((p) => wordCells({ ...p, answer: p.entry.answer }));
    const rows = cells.map((c) => c.row);
    const cols = cells.map((c) => c.col);
    const area = (Math.max(...rows) - Math.min(...rows) + 1) * (Math.max(...cols) - Math.min(...cols) + 1);
    return layout.placed.length * 100 + layout.crossings * 12 - area * 0.4;
  }

  function numberWords(words) {
    const sorted = words.slice().sort((a, b) => a.row - b.row || a.col - b.col);
    let n = 0;
    let lastKey = null;
    sorted.forEach((w) => {
      const key = `${w.row},${w.col}`;
      if (key !== lastKey) {
        n++;
        lastKey = key;
      }
      w.num = n;
    });
    return words.sort((a, b) => (a.dir === b.dir ? a.num - b.num : a.dir === 'across' ? -1 : 1));
  }

  function toPuzzle(layout) {
    const all = layout.placed.flatMap((p) => wordCells({ ...p, answer: p.entry.answer }));
    const minR = Math.min(...all.map((c) => c.row));
    const minC = Math.min(...all.map((c) => c.col));
    const rows = Math.max(...all.map((c) => c.row)) - minR + 1;
    const cols = Math.max(...all.map((c) => c.col)) - minC + 1;
    const words = layout.placed.map((p) => ({
      answer: p.entry.answer,
      display: p.entry.display,
      enumeration: p.entry.enumeration,
      clue: p.entry.clue,
      topic: p.entry.topic,
      dir: p.dir,
      row: p.row - minR,
      col: p.col - minC
    }));
    return { rows, cols, words: numberWords(words) };
  }

  /** Checks a puzzle from scratch. Returns a list of problems; empty means valid. */
  function validatePuzzle(puzzle) {
    const errors = [];
    const { rows, cols, words } = puzzle;
    const grid = Array.from({ length: rows }, () => Array(cols).fill(null));

    words.forEach((w) => {
      if (!/^[A-Z]+$/.test(w.answer) || w.answer.length < MIN_LEN) errors.push(`${w.answer}: invalid answer`);
      wordCells(w).forEach(({ row, col }, i) => {
        if (row < 0 || col < 0 || row >= rows || col >= cols) {
          errors.push(`${w.answer}: out of bounds`);
          return;
        }
        if (grid[row][col] && grid[row][col] !== w.answer[i]) {
          errors.push(`${w.answer} clashes at (${row},${col}): ${grid[row][col]} vs ${w.answer[i]}`);
        }
        grid[row][col] = w.answer[i];
      });
    });
    if (errors.length) return errors;

    // Every run of 2+ letters must be exactly one clued word, and vice versa.
    const wordKeys = new Set(words.map((w) => `${w.dir}:${w.row}:${w.col}:${w.answer.length}`));
    const runKeys = new Set();
    const scan = (dir, outer, inner, at) => {
      for (let o = 0; o < outer; o++) {
        let start = -1;
        for (let i = 0; i <= inner; i++) {
          const filled = i < inner && at(o, i) !== null;
          if (filled && start < 0) start = i;
          if (!filled && start >= 0) {
            const len = i - start;
            if (len >= 2) {
              const [r, c] = dir === 'across' ? [o, start] : [start, o];
              runKeys.add(`${dir}:${r}:${c}:${len}`);
            }
            start = -1;
          }
        }
      }
    };
    scan('across', rows, cols, (r, c) => grid[r][c]);
    scan('down', cols, rows, (c, r) => grid[r][c]);
    runKeys.forEach((k) => { if (!wordKeys.has(k)) errors.push(`unclued run ${k}`); });
    wordKeys.forEach((k) => { if (!runKeys.has(k)) errors.push(`word not a standalone run ${k}`); });

    // Numbers must follow reading order, and words starting in the same cell share a number.
    const numByCell = new Map();
    words.forEach((w) => {
      const key = `${w.row},${w.col}`;
      if (numByCell.has(key) && numByCell.get(key) !== w.num) errors.push(`mismatched numbers at ${key}`);
      numByCell.set(key, w.num);
    });
    const ordered = [...numByCell.entries()]
      .map(([k, n]) => ({ r: +k.split(',')[0], c: +k.split(',')[1], n }))
      .sort((a, b) => a.r - b.r || a.c - b.c);
    ordered.forEach((s, i) => { if (s.n !== i + 1) errors.push(`clue ${s.n} out of reading order`); });

    return errors;
  }

  function puzzleId(spec) {
    return `${spec.topic}.${spec.difficulty}.${spec.seed}`;
  }

  function parsePuzzleId(id) {
    const m = /^([a-z]+)\.(easy|medium|hard)\.(\d{1,10})$/.exec(id || '');
    if (!m) return null;
    return { topic: m[1], difficulty: m[2], seed: Number(m[3]) };
  }

  /** spec: { topic, difficulty, seed, daily? } */
  function createPuzzle(spec, wordsApi) {
    const difficulty = DIFFICULTIES[spec.difficulty];
    if (!difficulty) throw new Error(`Unknown difficulty ${spec.difficulty}`);
    const rng = mulberry32(hashString(puzzleId(spec)));
    const candidates = wordsApi.wordsFor(spec.topic)
      .filter((w) => w.answer.length >= MIN_LEN && w.answer.length <= difficulty.size);

    let best = null;
    let bestScore = -Infinity;
    for (let attempt = 0; attempt < difficulty.attempts; attempt++) {
      const entries = shuffle(candidates, rng).slice(0, Math.max(difficulty.target * 3, 30));
      const layout = buildLayout(entries, difficulty, rng);
      const score = layoutQuality(layout);
      if (score > bestScore) {
        best = layout;
        bestScore = score;
      }
    }

    const puzzle = toPuzzle(best);
    const errors = validatePuzzle(puzzle);
    if (errors.length) throw new Error(`Generated an invalid puzzle (${puzzleId(spec)}): ${errors.join('; ')}`);
    return { id: puzzleId(spec), spec: { ...spec }, ...puzzle };
  }

  function dailySpec(date) {
    const d = date || new Date();
    const key = localDateKey(d);
    return { topic: 'mixed', difficulty: 'medium', seed: Number(key.replace(/-/g, '')), daily: key };
  }

  function localDateKey(d) {
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  root.CW = root.CW || {};
  root.CW.generator = {
    DIFFICULTIES,
    createPuzzle,
    validatePuzzle,
    wordCells,
    puzzleId,
    parsePuzzleId,
    dailySpec,
    localDateKey,
    hashString,
    mulberry32
  };
})(typeof self !== 'undefined' ? self : globalThis);
