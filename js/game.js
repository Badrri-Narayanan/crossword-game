/*
 * Game state and rules: no DOM and no Phaser, so it can be unit-tested in Node.
 * The board scene and the page UI listen to its events and render from its state.
 */
(function (root) {
  'use strict';

  const FLAG_PENCIL = 1;
  const FLAG_REVEALED = 2;
  const FLAG_WRONG = 4;
  const FLAG_RIGHT = 8;

  class CrosswordGame {
    constructor(generator) {
      this.generator = generator;
      this.listeners = {};
      this.settings = { skipFilled: true, autoCheck: false };
      this.puzzle = null;
    }

    on(event, fn) {
      (this.listeners[event] = this.listeners[event] || []).push(fn);
      return this;
    }

    emit(event, payload) {
      (this.listeners[event] || []).forEach((fn) => fn(payload));
    }

    load(puzzle, saved) {
      this.puzzle = puzzle;
      this.rows = puzzle.rows;
      this.cols = puzzle.cols;
      this.cells = Array.from({ length: this.rows }, () => Array(this.cols).fill(null));
      this.words = puzzle.words.map((w, index) => ({ ...w, index, cells: this.generator.wordCells(w) }));

      this.words.forEach((w) => {
        w.cells.forEach(({ row, col }, i) => {
          if (!this.cells[row][col]) {
            this.cells[row][col] = {
              row, col, solution: w.answer[i], letter: '', pencil: false, revealed: false, mark: null,
              num: null, across: null, down: null
            };
          }
          this.cells[row][col][w.dir] = w.index;
        });
        this.cells[w.row][w.col].num = w.num;
      });

      this.hintsUsed = 0;
      this.checksUsed = 0;
      this.elapsed = 0;
      this.solved = false;
      this.gaveUp = false;
      this.pencilMode = false;
      this.started = false;

      const first = this.words[0];
      this.dir = first.dir;
      this.sel = { row: first.row, col: first.col };

      if (saved && saved.id === puzzle.id) this.restore(saved);
      this.completed = new Set(this.words.filter((w) => this.isWordCorrect(w)).map((w) => w.index));

      this.emit('load');
      this.emit('change');
    }

    restore(saved) {
      let i = 0;
      this.forEachCell((cell) => {
        const letter = saved.letters[i] || ' ';
        const flags = parseInt(saved.flags[i] || '0', 16) || 0;
        cell.letter = /[A-Z]/.test(letter) ? letter : '';
        cell.pencil = Boolean(flags & FLAG_PENCIL);
        cell.revealed = Boolean(flags & FLAG_REVEALED);
        cell.mark = flags & FLAG_WRONG ? 'wrong' : flags & FLAG_RIGHT ? 'right' : null;
        i++;
      });
      this.hintsUsed = saved.hints || 0;
      this.checksUsed = saved.checks || 0;
      this.elapsed = saved.elapsed || 0;
      this.solved = Boolean(saved.solved);
      this.gaveUp = Boolean(saved.gaveUp);
      this.started = Boolean(saved.started);
      if (saved.sel && this.cellAt(saved.sel.row, saved.sel.col)) {
        this.sel = { row: saved.sel.row, col: saved.sel.col };
        this.dir = saved.sel.dir === 'down' ? 'down' : 'across';
        if (!this.wordAt(this.sel.row, this.sel.col, this.dir)) this.dir = this.otherDir();
      }
    }

    serialize() {
      let letters = '';
      let flags = '';
      this.forEachCell((cell) => {
        letters += cell.letter || ' ';
        const f = (cell.pencil ? FLAG_PENCIL : 0) | (cell.revealed ? FLAG_REVEALED : 0) |
          (cell.mark === 'wrong' ? FLAG_WRONG : 0) | (cell.mark === 'right' ? FLAG_RIGHT : 0);
        flags += f.toString(16);
      });
      return {
        id: this.puzzle.id,
        spec: this.puzzle.spec,
        letters,
        flags,
        hints: this.hintsUsed,
        checks: this.checksUsed,
        elapsed: Math.round(this.elapsed),
        solved: this.solved,
        gaveUp: this.gaveUp,
        started: this.started,
        sel: { row: this.sel.row, col: this.sel.col, dir: this.dir },
        savedAt: Date.now()
      };
    }

    forEachCell(fn) {
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          if (this.cells[r][c]) fn(this.cells[r][c]);
        }
      }
    }

    cellAt(row, col) {
      if (row < 0 || col < 0 || row >= this.rows || col >= this.cols) return null;
      return this.cells[row][col];
    }

    wordAt(row, col, dir) {
      const cell = this.cellAt(row, col);
      return cell && cell[dir] !== null ? this.words[cell[dir]] : null;
    }

    otherDir() {
      return this.dir === 'across' ? 'down' : 'across';
    }

    get activeWord() {
      return this.wordAt(this.sel.row, this.sel.col, this.dir);
    }

    get selectedCell() {
      return this.cellAt(this.sel.row, this.sel.col);
    }

    get isOver() {
      return this.solved || this.gaveUp;
    }

    isLocked(cell) {
      return cell.revealed || cell.mark === 'right';
    }

    isWordCorrect(word) {
      return word.cells.every(({ row, col }) => this.cells[row][col].letter === this.cells[row][col].solution);
    }

    isWordFilled(word) {
      return word.cells.every(({ row, col }) => this.cells[row][col].letter);
    }

    progress() {
      let filled = 0;
      let total = 0;
      this.forEachCell((cell) => {
        total++;
        if (cell.letter) filled++;
      });
      return { filled, total, ratio: total ? filled / total : 0 };
    }

    select(row, col, { toggle = false } = {}) {
      const cell = this.cellAt(row, col);
      if (!cell) return;
      const same = this.sel.row === row && this.sel.col === col;
      if (toggle && same && this.wordAt(row, col, this.otherDir())) this.dir = this.otherDir();
      this.sel = { row, col };
      if (!this.wordAt(row, col, this.dir)) this.dir = this.otherDir();
      this.emit('select');
      this.emit('change');
    }

    selectWord(index, { preferEmpty = true } = {}) {
      const word = this.words[index];
      if (!word) return;
      const target = (preferEmpty && word.cells.find(({ row, col }) => !this.cells[row][col].letter)) || word.cells[0];
      this.dir = word.dir;
      this.select(target.row, target.col);
    }

    toggleDirection() {
      if (this.wordAt(this.sel.row, this.sel.col, this.otherDir())) {
        this.dir = this.otherDir();
        this.emit('select');
        this.emit('change');
      }
    }

    /** Arrow keys: a perpendicular arrow turns the cursor, a parallel one moves it, jumping gaps. */
    move(dr, dc) {
      const dir = dr === 0 ? 'across' : 'down';
      if (dir !== this.dir && this.wordAt(this.sel.row, this.sel.col, dir)) {
        this.dir = dir;
        this.emit('select');
        this.emit('change');
        return;
      }
      let r = this.sel.row + dr;
      let c = this.sel.col + dc;
      while (r >= 0 && c >= 0 && r < this.rows && c < this.cols) {
        if (this.cells[r][c]) {
          this.dir = dir;
          this.select(r, c);
          return;
        }
        r += dr;
        c += dc;
      }
    }

    nextWord(delta = 1) {
      const current = this.activeWord ? this.activeWord.index : 0;
      const n = this.words.length;
      this.selectWord((current + delta + n) % n);
    }

    advanceAfterInput() {
      const word = this.activeWord;
      if (!word) return;
      const idx = word.cells.findIndex(({ row, col }) => row === this.sel.row && col === this.sel.col);
      const isOpen = ({ row, col }) => !this.cells[row][col].letter;

      let target = null;
      if (this.settings.skipFilled) {
        target = word.cells.slice(idx + 1).find(isOpen) || word.cells.slice(0, idx).find(isOpen);
      } else if (idx < word.cells.length - 1) {
        target = word.cells[idx + 1];
      }
      if (target) {
        this.sel = { row: target.row, col: target.col };
        return;
      }
      if (this.isWordFilled(word)) {
        for (let step = 1; step <= this.words.length; step++) {
          const next = this.words[(word.index + step) % this.words.length];
          const open = next.cells.find(isOpen);
          if (open) {
            this.dir = next.dir;
            this.sel = { row: open.row, col: open.col };
            return;
          }
        }
      }
    }

    type(letter) {
      if (this.isOver) return;
      const cell = this.selectedCell;
      if (!cell) return;
      const ch = letter.toUpperCase();
      if (!/^[A-Z]$/.test(ch)) return;

      if (!this.isLocked(cell)) {
        cell.letter = ch;
        cell.pencil = this.pencilMode;
        cell.mark = null;
        this.started = true;
        if (this.settings.autoCheck && ch !== cell.solution) {
          cell.mark = 'wrong';
          this.emit('wrong', [cell]);
        }
        this.emit('letter', cell);
        this.afterLetterChange([cell]);
      }
      this.advanceAfterInput();
      this.emit('select');
      this.emit('change');
      this.checkSolved();
    }

    backspace() {
      if (this.isOver) return;
      const cell = this.selectedCell;
      if (cell.letter && !this.isLocked(cell)) {
        this.clearCell(cell);
      } else {
        const word = this.activeWord;
        const idx = word.cells.findIndex(({ row, col }) => row === this.sel.row && col === this.sel.col);
        if (idx > 0) {
          const prev = word.cells[idx - 1];
          this.sel = { row: prev.row, col: prev.col };
          const prevCell = this.cells[prev.row][prev.col];
          if (prevCell.letter && !this.isLocked(prevCell)) this.clearCell(prevCell);
        }
      }
      this.emit('select');
      this.emit('change');
    }

    clearCell(cell) {
      cell.letter = '';
      cell.pencil = false;
      cell.mark = null;
      this.emit('clear', cell);
      this.afterLetterChange([cell]);
    }

    togglePencil() {
      this.pencilMode = !this.pencilMode;
      this.emit('change');
      return this.pencilMode;
    }

    /** Fires wordComplete for words that just became correct. */
    afterLetterChange(cells) {
      const touched = new Set();
      cells.forEach((cell) => ['across', 'down'].forEach((d) => { if (cell[d] !== null) touched.add(cell[d]); }));
      touched.forEach((index) => {
        const word = this.words[index];
        const correct = this.isWordCorrect(word);
        if (correct && !this.completed.has(index)) {
          this.completed.add(index);
          this.emit('wordComplete', word);
        } else if (!correct) {
          this.completed.delete(index);
        }
      });
    }

    checkSolved() {
      if (this.isOver) return;
      let done = true;
      this.forEachCell((cell) => { if (cell.letter !== cell.solution) done = false; });
      if (!done) return;
      this.solved = true;
      this.emit('solved', this.summary());
      this.emit('change');
    }

    summary() {
      return {
        id: this.puzzle.id,
        spec: this.puzzle.spec,
        elapsed: this.elapsed,
        hints: this.hintsUsed,
        checks: this.checksUsed,
        words: this.words.length,
        perfect: this.hintsUsed === 0 && this.checksUsed === 0 && !this.settings.autoCheck,
        usedPencil: this.cells.flat().some((c) => c && c.pencil)
      };
    }

    revealCells(cells) {
      cells.forEach((cell) => {
        cell.letter = cell.solution;
        cell.revealed = true;
        cell.pencil = false;
        cell.mark = null;
      });
      this.started = true;
      this.emit('reveal', cells);
      this.afterLetterChange(cells);
    }

    needsHelp(cell) {
      return cell.letter !== cell.solution;
    }

    revealLetter() {
      if (this.isOver) return false;
      let cell = this.selectedCell;
      if (!this.needsHelp(cell)) {
        const word = this.activeWord;
        const pos = word.cells.find(({ row, col }) => this.needsHelp(this.cells[row][col]));
        if (!pos) return false;
        cell = this.cells[pos.row][pos.col];
        this.sel = { row: cell.row, col: cell.col };
      }
      this.hintsUsed++;
      this.revealCells([cell]);
      this.emit('change');
      this.checkSolved();
      return true;
    }

    revealWord() {
      if (this.isOver) return false;
      const cells = this.activeWord.cells.map(({ row, col }) => this.cells[row][col]).filter((c) => this.needsHelp(c));
      if (!cells.length) return false;
      this.hintsUsed++;
      this.revealCells(cells);
      this.emit('change');
      this.checkSolved();
      return true;
    }

    /** A scrambled version of the active answer; never equal to the answer when that is avoidable. */
    anagram(rng = Math.random) {
      const word = this.activeWord;
      if (!word || this.isOver) return null;
      const letters = word.answer.split('');
      let scrambled = word.answer;
      const distinct = new Set(letters).size > 1;
      for (let tries = 0; tries < 20 && (scrambled === word.answer && distinct); tries++) {
        for (let i = letters.length - 1; i > 0; i--) {
          const j = Math.floor(rng() * (i + 1));
          [letters[i], letters[j]] = [letters[j], letters[i]];
        }
        scrambled = letters.join('');
      }
      this.hintsUsed++;
      this.emit('change');
      return scrambled;
    }

    check(scope) {
      if (this.isOver) return { wrong: [], right: [] };
      const cells = scope === 'word'
        ? this.activeWord.cells.map(({ row, col }) => this.cells[row][col])
        : this.cells.flat().filter(Boolean);
      const wrong = [];
      const right = [];
      cells.forEach((cell) => {
        if (!cell.letter || cell.revealed) return;
        if (cell.letter === cell.solution) {
          cell.mark = 'right';
          cell.pencil = false;
          right.push(cell);
        } else {
          cell.mark = 'wrong';
          wrong.push(cell);
        }
      });
      this.checksUsed++;
      if (wrong.length) this.emit('wrong', wrong);
      this.emit('checked', { wrong, right });
      this.emit('change');
      return { wrong, right };
    }

    revealPuzzle() {
      if (this.isOver) return;
      const cells = this.cells.flat().filter((c) => c && this.needsHelp(c));
      this.revealCells(cells);
      this.gaveUp = true;
      this.emit('gaveUp');
      this.emit('change');
    }

    reset() {
      this.load(this.puzzle, null);
    }

    tick(ms) {
      if (!this.isOver) this.elapsed += ms;
    }
  }

  root.CW = root.CW || {};
  root.CW.CrosswordGame = CrosswordGame;
})(typeof self !== 'undefined' ? self : globalThis);
