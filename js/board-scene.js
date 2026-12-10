/* Phaser scene: draws the grid from CrosswordGame state and plays the animations. */
(function (root) {
  'use strict';

  const SIZE = 1000;
  const PAD = 24;
  const GAP = 5;

  function cssColor(name, fallback) {
    const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    const hex = /^#([0-9a-f]{6})$/i.exec(value);
    return hex ? parseInt(hex[1], 16) : fallback;
  }

  function hexString(n) {
    return `#${n.toString(16).padStart(6, '0')}`;
  }

  class BoardScene extends Phaser.Scene {
    constructor(cw, getSettings) {
      super('board');
      this.cw = cw;
      this.getSettings = getSettings;
      this.tiles = [];
    }

    get animate() {
      return this.getSettings().animations;
    }

    create() {
      this.readTheme();
      this.makeTextures();
      this.board = this.add.container(0, 0);
      this.cursor = this.add.rectangle(0, 0, 10, 10).setStrokeStyle(8, this.theme.cursor).setDepth(5).setVisible(false);
      this.fx = this.add.particles(0, 0, 'confetti', {
        speed: { min: 350, max: 1100 },
        angle: { min: 200, max: 340 },
        gravityY: 1400,
        lifespan: 2400,
        rotate: { start: 0, end: 540 },
        scale: { start: 1.1, end: 0.6 },
        tint: [0xef4444, 0xf59e0b, 0x22c55e, 0x3b82f6, 0xa855f7, 0xec4899],
        emitting: false
      }).setDepth(10);
      this.sparkle = this.add.particles(0, 0, 'spark', {
        speed: { min: 60, max: 220 },
        lifespan: 600,
        scale: { start: 1, end: 0 },
        alpha: { start: 1, end: 0 },
        tint: [0xfbbf24, 0xfde68a, 0xffffff],
        emitting: false
      }).setDepth(10);

      this.input.on('pointerdown', (p) => this.onPointer(p));

      this.cw
        .on('load', () => this.build())
        .on('change', () => this.render())
        .on('letter', (cell) => this.pop(cell))
        .on('wordComplete', (word) => this.wave(word.cells, 0x22c55e))
        .on('wrong', (cells) => this.shake(cells))
        .on('reveal', (cells) => this.sparkleCells(cells))
        .on('solved', () => this.celebrate());

      if (this.cw.puzzle) this.build();
    }

    makeTextures() {
      const g = this.make.graphics({ x: 0, y: 0 }, false);
      g.fillStyle(0xffffff).fillRect(0, 0, 14, 22);
      g.generateTexture('confetti', 14, 22);
      g.clear();
      g.fillStyle(0xffffff).fillCircle(8, 8, 8);
      g.generateTexture('spark', 16, 16);
      g.destroy();
    }

    readTheme() {
      this.theme = {
        cell: cssColor('--cell', 0xffffff),
        cellDone: cssColor('--cell-done', 0xdcfce7),
        word: cssColor('--cell-word', 0xdbeafe),
        select: cssColor('--cell-select', 0xfde047),
        text: cssColor('--cell-text', 0x0f172a),
        num: cssColor('--cell-num', 0x64748b),
        pencil: cssColor('--cell-pencil', 0x94a3b8),
        wrong: cssColor('--wrong', 0xdc2626),
        right: cssColor('--right', 0x2563eb),
        revealed: cssColor('--revealed', 0xd97706),
        cursor: cssColor('--cursor', 0x2563eb)
      };
    }

    applyTheme() {
      this.readTheme();
      if (this.cursor) this.cursor.setStrokeStyle(8, this.theme.cursor);
      this.tiles.flat().forEach((t) => t && t.num && t.num.setColor(hexString(this.theme.num)));
      this.render();
    }

    metrics() {
      const { rows, cols } = this.cw;
      const cell = Math.min((SIZE - PAD * 2) / cols, (SIZE - PAD * 2) / rows);
      return { cell, x0: (SIZE - cell * cols) / 2, y0: (SIZE - cell * rows) / 2 };
    }

    centre(row, col) {
      const { cell, x0, y0 } = this.metrics();
      return { x: x0 + col * cell + cell / 2, y: y0 + row * cell + cell / 2 };
    }

    onPointer(p) {
      if (!this.cw.puzzle) return;
      const { cell, x0, y0 } = this.metrics();
      const col = Math.floor((p.x - x0) / cell);
      const row = Math.floor((p.y - y0) / cell);
      if (this.cw.cellAt(row, col)) {
        this.cw.select(row, col, { toggle: true });
        this.events.emit('cell-tapped');
      }
    }

    build() {
      this.tweens.killAll();
      this.board.removeAll(true);
      const { cell } = this.metrics();
      const tile = cell - GAP;
      this.tiles = Array.from({ length: this.cw.rows }, () => Array(this.cw.cols).fill(null));

      this.cw.forEachCell((c) => {
        const { x, y } = this.centre(c.row, c.col);
        const container = this.add.container(x, y);
        const bg = this.add.rectangle(0, 0, tile, tile, this.theme.cell);
        const letter = this.add.text(0, tile * 0.06, '', {
          fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
          fontSize: `${Math.round(cell * 0.56)}px`,
          fontStyle: 'bold',
          color: hexString(this.theme.text)
        }).setOrigin(0.5);
        const s = tile * 0.26;
        const mark = this.add.triangle(tile / 2 - s, -tile / 2, 0, 0, s, 0, s, s, this.theme.revealed)
          .setOrigin(0, 0).setVisible(false);
        container.add([bg, letter, mark]);
        let num = null;
        if (c.num) {
          num = this.add.text(-tile / 2 + tile * 0.07, -tile / 2 + tile * 0.04, String(c.num), {
            fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
            fontSize: `${Math.max(14, Math.round(cell * 0.24))}px`,
            fontStyle: 'bold',
            color: hexString(this.theme.num)
          });
          container.add(num);
        }
        this.board.add(container);
        this.tiles[c.row][c.col] = { container, bg, letter, mark, num, x, y, shown: '' };

        if (this.animate) {
          container.setScale(0);
          this.tweens.add({ targets: container, scale: 1, duration: 380, ease: 'Back.Out', delay: (c.row + c.col) * 22 });
        }
      });

      this.cursor.setSize(tile + 6, tile + 6);
      this.cursor.setVisible(true);
      const sel = this.centre(this.cw.sel.row, this.cw.sel.col);
      this.cursor.setPosition(sel.x, sel.y);
      this.render();
    }

    render() {
      if (!this.tiles.length || !this.cw.puzzle) return;
      const active = this.cw.activeWord;
      const inActive = (r, c) => active && active.cells.some((p) => p.row === r && p.col === c);
      const t = this.theme;

      this.cw.forEachCell((c) => {
        const tile = this.tiles[c.row] && this.tiles[c.row][c.col];
        if (!tile) return;
        const selected = c.row === this.cw.sel.row && c.col === this.cw.sel.col;
        const done = ['across', 'down'].some((d) => c[d] !== null && this.cw.completed.has(c[d]));

        let fill = t.cell;
        if (selected) fill = t.select;
        else if (inActive(c.row, c.col)) fill = t.word;
        else if (done) fill = t.cellDone;
        tile.bg.setFillStyle(fill);

        if (tile.shown !== c.letter) {
          tile.letter.setText(c.letter);
          tile.shown = c.letter;
        }
        let color = t.text;
        if (c.mark === 'wrong') color = t.wrong;
        else if (c.revealed) color = t.revealed;
        else if (c.mark === 'right') color = t.right;
        else if (c.pencil) color = t.pencil;
        tile.letter.setColor(hexString(color));
        tile.letter.setFontStyle(c.pencil && c.mark !== 'wrong' ? 'italic' : 'bold');

        tile.mark.setVisible(c.revealed || c.mark === 'wrong');
        tile.mark.setFillStyle(c.revealed ? t.revealed : t.wrong);
      });

      const sel = this.centre(this.cw.sel.row, this.cw.sel.col);
      this.cursor.setStrokeStyle(8, this.cw.pencilMode ? t.pencil : t.cursor);
      if (this.animate) {
        this.tweens.killTweensOf(this.cursor);
        this.tweens.add({ targets: this.cursor, x: sel.x, y: sel.y, duration: 110, ease: 'Quad.Out' });
      } else {
        this.cursor.setPosition(sel.x, sel.y);
      }
    }

    tileFor(cell) {
      return this.tiles[cell.row] && this.tiles[cell.row][cell.col];
    }

    pop(cell) {
      const tile = this.tileFor(cell);
      if (!tile || !this.animate) return;
      tile.letter.setScale(1.45);
      this.tweens.add({ targets: tile.letter, scale: 1, duration: 180, ease: 'Back.Out' });
    }

    wave(cells, color, stagger = 55) {
      if (!this.animate) return;
      const { cell } = this.metrics();
      cells.forEach((p, i) => {
        const tile = this.tileFor(p);
        if (!tile) return;
        this.tweens.add({ targets: tile.container, scale: 1.14, duration: 140, yoyo: true, delay: i * stagger, ease: 'Sine.InOut' });
        const flash = this.add.rectangle(tile.x, tile.y, cell - GAP, cell - GAP, color, 0.65).setDepth(4).setAlpha(0);
        this.tweens.add({
          targets: flash, alpha: { from: 0.7, to: 0 }, duration: 520, delay: i * stagger,
          onComplete: () => flash.destroy()
        });
      });
    }

    shake(cells) {
      if (!this.animate) return;
      cells.forEach((p) => {
        const tile = this.tileFor(p);
        if (!tile) return;
        this.tweens.killTweensOf(tile.container);
        tile.container.setPosition(tile.x, tile.y);
        this.tweens.add({
          targets: tile.container, x: tile.x + 9, duration: 45, yoyo: true, repeat: 3, ease: 'Sine.InOut',
          onComplete: () => tile.container.setPosition(tile.x, tile.y)
        });
      });
    }

    sparkleCells(cells) {
      if (!this.animate) return;
      cells.slice(0, 40).forEach((p) => {
        const tile = this.tileFor(p);
        if (tile) this.sparkle.explode(8, tile.x, tile.y);
      });
      this.wave(cells, 0xf59e0b, 25);
    }

    celebrate() {
      if (!this.animate) return;
      const all = [];
      this.cw.forEachCell((c) => all.push(c));
      all.sort((a, b) => a.row + a.col - (b.row + b.col));
      this.wave(all, 0x22c55e, 18);
      [0.2, 0.5, 0.8].forEach((fx, i) => {
        this.time.delayedCall(150 + i * 220, () => this.fx.explode(70, SIZE * fx, SIZE * 0.85));
      });
      this.time.delayedCall(900, () => this.fx.explode(120, SIZE / 2, SIZE * 0.6));
    }
  }

  function createBoard(parent, cw, getSettings) {
    const scene = new BoardScene(cw, getSettings);
    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent,
      width: SIZE,
      height: SIZE,
      transparent: true,
      banner: false,
      audio: { noAudio: true },
      input: { keyboard: false },
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
      scene
    });
    return { game, scene };
  }

  root.CW = root.CW || {};
  root.CW.createBoard = createBoard;
})(typeof self !== 'undefined' ? self : globalThis);
