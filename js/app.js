/* Page wiring: controls, clue lists, dialogs, keyboard input, timer, persistence and PWA hooks. */
(function () {
  'use strict';

  const { words, generator, CrosswordGame, Storage, Sound, createBoard } = window.CW;
  const $ = (id) => document.getElementById(id);
  const TOPIC_IDS = words.TOPICS.map((t) => t.id);
  const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
  const coarseQuery = window.matchMedia('(pointer: coarse)');

  let settings = Storage.getSettings();
  const cw = new CrosswordGame(generator);
  let board = null;
  let paused = false;
  let saveTimer = null;
  let lastTick = performance.now();
  let lastActiveWord = null;
  let startedMarked = false;
  let installPrompt = null;
  let lastSummary = null;

  function formatTime(ms) {
    const total = Math.floor(ms / 1000);
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = String(total % 60).padStart(2, '0');
    return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
  }

  function todayKey() {
    return generator.localDateKey(new Date());
  }

  function yesterdayKey() {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return generator.localDateKey(d);
  }

  function prettyDate(key) {
    return new Date(`${key}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
  }

  function randomSeed() {
    return 1 + Math.floor(Math.random() * 999999);
  }

  function vibrate(pattern) {
    if (settings.haptics && navigator.vibrate) navigator.vibrate(pattern);
  }

  let toastTimer = null;
  function toast(message, { action = null, duration = 2600 } = {}) {
    const el = $('toast');
    el.textContent = message;
    if (action) {
      const btn = document.createElement('button');
      btn.textContent = action.label;
      btn.addEventListener('click', () => {
        el.classList.remove('show');
        action.run();
      });
      el.appendChild(btn);
    }
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), action ? 10000 : duration);
  }

  function describeSpec(spec) {
    const diff = generator.DIFFICULTIES[spec.difficulty].label;
    if (spec.daily) return `📅 Daily · ${prettyDate(spec.daily)} · ${diff}`;
    const topic = spec.topic === 'mixed' ? words.MIXED : words.getTopic(spec.topic);
    return `${topic.icon} ${topic.name} · ${diff} · #${spec.seed}`;
  }

  function loadSpec(spec, { fresh = false } = {}) {
    let puzzle;
    try {
      puzzle = generator.createPuzzle(spec, words);
    } catch (err) {
      console.error(err);
      toast('Sorry, that puzzle could not be built.');
      return;
    }
    const saved = fresh ? null : Storage.getSave(puzzle.id);
    hideAnagram();
    lastActiveWord = null;
    startedMarked = Boolean(saved && saved.started);
    cw.load(puzzle, saved);
    $('topic-select').value = spec.daily ? 'mixed' : spec.topic;
    $('difficulty-select').value = spec.difficulty;
    $('puzzle-label').textContent = describeSpec(puzzle.spec);
    renderClueLists();
    updateUrl();
    setPaused(false);
    saveNow();
    updateDailyButton();
  }

  function newPuzzle(topic, difficulty) {
    loadSpec({ topic, difficulty, seed: randomSeed() }, { fresh: true });
  }

  function loadDaily(dateKey) {
    const key = dateKey && dateKey <= todayKey() ? dateKey : todayKey();
    loadSpec(generator.dailySpec(new Date(`${key}T12:00:00`)));
  }

  function specFromHash() {
    const hash = decodeURIComponent(location.hash.slice(1));
    const daily = /^daily=(\d{4}-\d{2}-\d{2})$/.exec(hash);
    if (daily) return { daily: daily[1] };
    const p = /^p=(.+)$/.exec(hash);
    if (!p) return null;
    const spec = generator.parsePuzzleId(p[1]);
    if (!spec || (spec.topic !== 'mixed' && !words.getTopic(spec.topic))) return null;
    return spec;
  }

  function loadFromHash() {
    const spec = specFromHash();
    if (!spec) return false;
    if (spec.daily) loadDaily(spec.daily);
    else loadSpec(spec);
    return true;
  }

  function startup() {
    if (new URLSearchParams(location.search).has('daily')) {
      // Home-screen shortcut ("./?daily"): open today's puzzle and drop the query string.
      history.replaceState(null, '', location.pathname);
      loadDaily();
      return;
    }
    if (loadFromHash()) return;
    const lastId = Storage.lastPuzzleId();
    const last = lastId && Storage.getSave(lastId);
    if (last && last.spec && !last.solved && !last.gaveUp) {
      loadSpec(last.spec);
      return;
    }
    const daily = generator.dailySpec();
    const dailySave = Storage.getSave(generator.puzzleId(daily));
    if (dailySave && (dailySave.solved || dailySave.gaveUp)) newPuzzle('mixed', 'medium');
    else loadDaily();
  }

  function shareUrl() {
    const base = location.href.split('#')[0];
    const spec = cw.puzzle.spec;
    return spec.daily ? `${base}#daily=${spec.daily}` : `${base}#p=${cw.puzzle.id}`;
  }

  function updateUrl() {
    const spec = cw.puzzle.spec;
    const hash = spec.daily ? `#daily=${spec.daily}` : `#p=${cw.puzzle.id}`;
    if (location.hash !== hash) history.replaceState(null, '', hash);
  }

  function saveNow() {
    clearTimeout(saveTimer);
    saveTimer = null;
    if (cw.puzzle) Storage.putSave(cw.serialize());
  }

  function saveSoon() {
    if (!saveTimer) saveTimer = setTimeout(saveNow, 400);
  }

  function renderClueLists() {
    ['across', 'down'].forEach((dir) => {
      const list = $(`${dir}-list`);
      list.textContent = '';
      cw.words.filter((w) => w.dir === dir).forEach((w) => {
        const li = document.createElement('li');
        li.className = 'clue-item';
        li.dataset.index = w.index;
        const n = document.createElement('span');
        n.className = 'n';
        n.textContent = w.num;
        const t = document.createElement('span');
        t.className = 't';
        t.textContent = w.clue + ' ';
        const len = document.createElement('span');
        len.className = 'len';
        len.textContent = w.enumeration;
        t.appendChild(len);
        li.append(n, t);
        li.addEventListener('click', () => {
          Sound.unlock();
          cw.selectWord(w.index);
        });
        list.appendChild(li);
      });
    });
    updateClueStates();
  }

  function updateClueStates() {
    if (!cw.puzzle) return;
    const active = cw.activeWord;
    const cell = cw.selectedCell;
    const crossDir = cw.dir === 'across' ? 'down' : 'across';
    const cross = cell && cell[crossDir] !== null ? cell[crossDir] : -1;

    document.querySelectorAll('.clue-item').forEach((li) => {
      const index = Number(li.dataset.index);
      li.classList.toggle('active', Boolean(active) && active.index === index);
      li.classList.toggle('cross', index === cross);
      li.classList.toggle('solved', cw.completed.has(index));
    });

    if (active && active.index !== lastActiveWord) {
      if (lastActiveWord !== null) hideAnagram();
      lastActiveWord = active.index;
      scrollClueIntoView(active.index);
    }

    const bar = $('clue-bar');
    bar.classList.toggle('solved', cw.solved);
    if (cw.solved) {
      $('clue-bar-ref').textContent = '🎉';
      $('clue-bar-text').textContent = `Solved in ${formatTime(cw.elapsed)}!`;
    } else if (cw.gaveUp) {
      $('clue-bar-ref').textContent = '🏳️';
      $('clue-bar-text').textContent = 'Puzzle revealed. Try another!';
    } else if (active) {
      $('clue-bar-ref').textContent = `${active.num}${active.dir === 'across' ? 'A' : 'D'}`;
      $('clue-bar-text').textContent = `${active.clue} ${active.enumeration}`;
    }
  }

  function scrollClueIntoView(index) {
    const box = document.querySelector('.clues');
    const li = box.querySelector(`.clue-item[data-index="${index}"]`);
    if (!li || box.scrollHeight <= box.clientHeight) return;
    const top = li.offsetTop;
    if (top < box.scrollTop + 30 || top + li.offsetHeight > box.scrollTop + box.clientHeight) {
      box.scrollTo({ top: top - box.clientHeight / 3, behavior: settings.animations ? 'smooth' : 'auto' });
    }
  }

  function showAnagram(letters) {
    const el = $('anagram');
    el.textContent = '';
    letters.split('').forEach((ch, i) => {
      const span = document.createElement('span');
      span.textContent = ch;
      span.style.animationDelay = `${i * 50}ms`;
      el.appendChild(span);
    });
    el.hidden = false;
  }

  function hideAnagram() {
    $('anagram').hidden = true;
  }

  function onStarted() {
    if (startedMarked) return;
    startedMarked = true;
    Storage.markStarted(cw.puzzle.id);
  }

  function bindGameEvents() {
    cw
      .on('change', () => {
        updateClueStates();
        const { ratio } = cw.progress();
        $('progress-bar').style.width = `${Math.round(ratio * 100)}%`;
        $('btn-pencil').setAttribute('aria-pressed', String(cw.pencilMode));
        saveSoon();
      })
      .on('letter', () => {
        onStarted();
        Sound.play('key');
        vibrate(8);
      })
      .on('clear', () => Sound.play('erase'))
      .on('wordComplete', () => {
        Sound.play('word');
        vibrate([15, 30, 15]);
      })
      .on('wrong', () => {
        Sound.play('wrong');
        vibrate([40, 40, 40]);
      })
      .on('reveal', () => {
        onStarted();
        Sound.play('hint');
      })
      .on('solved', onSolved)
      .on('gaveUp', () => {
        Sound.play('gaveUp');
        saveNow();
        toast('Puzzle revealed. It won’t count towards your stats.');
      });
  }

  function onSolved(summary) {
    saveNow();
    const { unlocked, newBest } = Storage.recordSolve(summary, {
      topics: TOPIC_IDS,
      dateKey: generator.localDateKey
    });
    lastSummary = summary;
    setTimeout(() => Sound.play('victory'), 250);
    vibrate([30, 50, 30, 50, 80]);
    updateStreak();
    updateDailyButton();
    setTimeout(() => showVictory(summary, unlocked, newBest), settings.animations ? 1700 : 300);
  }

  function emojiGrid() {
    const lines = [];
    for (let r = 0; r < cw.rows; r++) {
      let line = '';
      for (let c = 0; c < cw.cols; c++) {
        const cell = cw.cells[r][c];
        line += !cell ? '⬛' : cell.revealed ? '🟨' : '🟩';
      }
      lines.push(line);
    }
    return lines.join('\n');
  }

  function resultText(summary) {
    const spec = summary.spec;
    const title = spec.daily
      ? `🧩 Crossword Daily ${spec.daily}`
      : `🧩 Crossword · ${words.topicName(spec.topic)} · ${generator.DIFFICULTIES[spec.difficulty].label}`;
    const hints = summary.hints === 1 ? '1 hint' : `${summary.hints} hints`;
    const line = `⏱ ${formatTime(summary.elapsed)} · 💡 ${hints}${summary.perfect ? ' · 💎 Flawless' : ''}`;
    return `${title}\n${line}\n${emojiGrid()}`;
  }

  async function share({ title, text, url }) {
    if (navigator.share) {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url ? `${text}\n${url}` : text);
      toast('Copied to clipboard 📋');
    } catch (err) {
      toast('Sharing isn’t available in this browser.');
    }
  }

  function showVictory(summary, unlocked, newBest) {
    const titles = ['Solved!', 'Brilliant!', 'Nailed it!', 'Well played!', 'Superb!'];
    $('victory-title').textContent = summary.perfect ? 'Flawless! 💎' : titles[Math.floor(Math.random() * titles.length)];
    const body = $('victory-body');
    body.textContent = '';

    const big = document.createElement('div');
    big.className = 'big';
    big.textContent = summary.perfect ? '🏆' : '🎉';
    body.appendChild(big);

    const tiles = document.createElement('div');
    tiles.className = 'tiles';
    [
      [formatTime(summary.elapsed), newBest ? 'New best! ⭐' : 'Time'],
      [summary.hints, 'Hints'],
      [summary.checks, 'Checks']
    ].forEach(([value, label]) => tiles.appendChild(tile(value, label)));
    body.appendChild(tiles);

    if (unlocked.length) {
      const h = document.createElement('h3');
      h.textContent = 'Achievements unlocked';
      body.appendChild(h);
      const grid = document.createElement('div');
      grid.className = 'badges';
      unlocked.forEach((a) => grid.appendChild(badge(a, true, true)));
      body.appendChild(grid);
    }

    const pre = document.createElement('div');
    pre.className = 'share-grid';
    pre.textContent = emojiGrid();
    body.appendChild(pre);

    $('dlg-victory').showModal();
  }

  function tile(value, label) {
    const el = document.createElement('div');
    el.className = 'tile';
    const b = document.createElement('b');
    b.textContent = value;
    const s = document.createElement('span');
    s.textContent = label;
    el.append(b, s);
    return el;
  }

  function badge(a, unlocked, isNew = false) {
    const el = document.createElement('div');
    el.className = `badge${unlocked ? '' : ' locked'}${isNew ? ' new' : ''}`;
    el.title = a.desc;
    const ic = document.createElement('span');
    ic.className = 'ic';
    ic.textContent = a.icon;
    const txt = document.createElement('div');
    const name = document.createElement('b');
    name.textContent = a.name;
    const desc = document.createElement('div');
    desc.className = 'muted';
    desc.textContent = a.desc;
    txt.append(name, desc);
    el.append(ic, txt);
    return el;
  }

  function showStats() {
    const s = Storage.getStats();
    const body = $('stats-body');
    body.textContent = '';

    const tiles = document.createElement('div');
    tiles.className = 'tiles';
    const rate = s.started ? Math.round((s.solved / s.started) * 100) : 0;
    [
      [s.started, 'Played'],
      [s.solved, 'Solved'],
      [`${rate}%`, 'Solve rate'],
      [Storage.currentStreak(s, todayKey(), yesterdayKey()), 'Streak 🔥'],
      [s.daily.best, 'Best streak'],
      [s.perfect, 'Flawless']
    ].forEach(([v, l]) => tiles.appendChild(tile(v, l)));
    body.appendChild(tiles);

    const h1 = document.createElement('h3');
    h1.textContent = 'Times';
    body.appendChild(h1);
    const times = document.createElement('div');
    times.className = 'tiles';
    Object.values(generator.DIFFICULTIES).forEach((d) => {
      const rec = s.byDifficulty[d.id];
      const value = rec && rec.best !== null ? formatTime(rec.best) : '–';
      const avg = rec && rec.solved ? ` · avg ${formatTime(rec.totalTime / rec.solved)}` : '';
      times.appendChild(tile(value, `${d.label} best${avg}`));
    });
    body.appendChild(times);

    const h2 = document.createElement('h3');
    h2.textContent = 'Topics solved';
    body.appendChild(h2);
    const bars = document.createElement('div');
    bars.className = 'bars';
    const topics = [words.MIXED, ...words.TOPICS];
    const max = Math.max(1, ...topics.map((t) => s.byTopic[t.id] || 0));
    topics
      .map((t) => ({ t, n: s.byTopic[t.id] || 0 }))
      .sort((a, b) => b.n - a.n)
      .forEach(({ t, n }) => {
        const row = document.createElement('div');
        row.className = 'bar-row';
        const label = document.createElement('span');
        label.textContent = `${t.icon} ${t.id === 'mixed' ? 'Mixed' : t.name}`;
        const track = document.createElement('div');
        track.className = 'bar-track';
        const fill = document.createElement('div');
        fill.className = 'bar-fill';
        fill.style.width = `${(n / max) * 100}%`;
        track.appendChild(fill);
        const count = document.createElement('b');
        count.textContent = n;
        row.append(label, track, count);
        bars.appendChild(row);
      });
    body.appendChild(bars);

    const h3 = document.createElement('h3');
    const got = Storage.ACHIEVEMENTS.filter((a) => s.achievements[a.id]).length;
    h3.textContent = `Achievements · ${got}/${Storage.ACHIEVEMENTS.length}`;
    body.appendChild(h3);
    const grid = document.createElement('div');
    grid.className = 'badges';
    Storage.ACHIEVEMENTS.forEach((a) => grid.appendChild(badge(a, Boolean(s.achievements[a.id]))));
    body.appendChild(grid);

    $('dlg-stats').showModal();
  }

  function updateStreak() {
    const n = Storage.currentStreak(Storage.getStats(), todayKey(), yesterdayKey());
    const el = $('streak');
    el.hidden = n < 1;
    el.textContent = `🔥 ${n}`;
  }

  function updateDailyButton() {
    const save = Storage.getSave(generator.puzzleId(generator.dailySpec()));
    $('btn-daily').querySelector('.long').textContent = save && save.solved ? ' Daily ✓' : ' Daily';
  }

  function tick() {
    const now = performance.now();
    const delta = now - lastTick;
    lastTick = now;
    if (!cw.puzzle || paused || document.visibilityState !== 'visible' || document.querySelector('dialog[open]')) return;
    cw.tick(delta);
    $('timer').textContent = formatTime(cw.elapsed);
  }

  function setPaused(value) {
    paused = value && !cw.isOver;
    $('pause-overlay').hidden = !paused;
    document.querySelector('.board-frame').classList.toggle('paused', paused);
    document.querySelector('.clues').style.filter = paused ? 'blur(6px)' : '';
    $('clue-bar-body').style.filter = paused ? 'blur(6px)' : '';
    $('btn-pause').textContent = paused ? '▶' : '⏸';
    $('btn-pause').setAttribute('aria-label', paused ? 'Resume' : 'Pause');
    $('timer').textContent = formatTime(cw.elapsed || 0);
    if (paused) saveNow();
  }

  function applySettings() {
    Sound.setEnabled(settings.sound);
    cw.settings.skipFilled = settings.skipFilled;
    cw.settings.autoCheck = settings.autoCheck;
    $('timer').style.visibility = settings.showTimer ? 'visible' : 'hidden';
    applyTheme();
    updateKeyboardVisibility();
  }

  function applyTheme() {
    const theme = settings.theme === 'auto' ? (darkQuery.matches ? 'dark' : 'light') : settings.theme;
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]').setAttribute('content', theme === 'dark' ? '#0f172a' : '#2563eb');
    if (board && board.scene.theme) board.scene.applyTheme();
  }

  function openSettings() {
    document.querySelectorAll('[data-setting]').forEach((input) => {
      const value = settings[input.dataset.setting];
      if (input.type === 'checkbox') input.checked = Boolean(value);
      else input.value = value;
    });
    $('dlg-settings').showModal();
  }

  function bindSettings() {
    document.querySelectorAll('[data-setting]').forEach((input) => {
      input.addEventListener('change', () => {
        settings[input.dataset.setting] = input.type === 'checkbox' ? input.checked : input.value;
        Storage.saveSettings(settings);
        applySettings();
        if (input.dataset.setting === 'sound' && input.checked) {
          Sound.unlock();
          Sound.play('word');
        }
      });
    });
    $('btn-reset-stats').addEventListener('click', () => {
      if (confirm('Reset all statistics and achievements? This cannot be undone.')) {
        Storage.resetStats();
        updateStreak();
        toast('Statistics reset');
      }
    });
    darkQuery.addEventListener('change', applyTheme);
  }

  function buildKeyboard() {
    const kb = $('keyboard');
    const rows = [
      'QWERTYUIOP'.split(''),
      'ASDFGHJKL'.split(''),
      ['DIR', ...'ZXCVBNM'.split(''), 'DEL']
    ];
    rows.forEach((keys) => {
      const row = document.createElement('div');
      row.className = 'kb-row';
      keys.forEach((k) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'kb-key';
        btn.dataset.key = k;
        if (k === 'DIR') {
          btn.textContent = '⇅';
          btn.classList.add('wide');
          btn.setAttribute('aria-label', 'Switch direction');
        } else if (k === 'DEL') {
          btn.textContent = '⌫';
          btn.classList.add('wide');
          btn.setAttribute('aria-label', 'Delete');
        } else {
          btn.textContent = k;
        }
        row.appendChild(btn);
      });
      kb.appendChild(row);
    });

    kb.addEventListener('pointerdown', (e) => {
      const btn = e.target.closest('.kb-key');
      if (!btn) return;
      e.preventDefault();
      Sound.unlock();
      btn.classList.add('pressed');
      setTimeout(() => btn.classList.remove('pressed'), 120);
      if (paused || !cw.puzzle) return;
      const k = btn.dataset.key;
      if (k === 'DEL') cw.backspace();
      else if (k === 'DIR') {
        cw.toggleDirection();
        Sound.play('toggle');
      } else cw.type(k);
    });
  }

  function updateKeyboardVisibility() {
    const show = settings.keyboard === 'always' || (settings.keyboard === 'auto' && coarseQuery.matches);
    const kb = $('keyboard');
    kb.hidden = !show;
    document.body.classList.toggle('kb-open', show);
    document.documentElement.style.setProperty('--kb-height', show ? `${kb.offsetHeight}px` : '0px');
  }

  function bindKeyboard() {
    document.addEventListener('keydown', (e) => {
      if (e.defaultPrevented || document.querySelector('dialog[open]')) return;
      const target = e.target;
      if (target.closest && target.closest('input, select, textarea, [contenteditable="true"]')) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        setPaused(!paused);
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey || !cw.puzzle) return;
      const onControl = target.closest && target.closest('button, summary, a');
      if (onControl && (e.key === 'Enter' || e.key === ' ')) return;
      if (paused) return;

      Sound.unlock();
      const k = e.key;
      if (/^[a-zA-Z]$/.test(k)) cw.type(k);
      else if (k === 'Backspace' || k === 'Delete') cw.backspace();
      else if (k === 'ArrowUp') cw.move(-1, 0);
      else if (k === 'ArrowDown') cw.move(1, 0);
      else if (k === 'ArrowLeft') cw.move(0, -1);
      else if (k === 'ArrowRight') cw.move(0, 1);
      else if (k === ' ') {
        cw.toggleDirection();
        Sound.play('toggle');
      } else if (k === 'Enter') cw.nextWord(e.shiftKey ? -1 : 1);
      else if (k === 'Tab' && !onControl) cw.nextWord(e.shiftKey ? -1 : 1);
      else if (k === '.') togglePencil();
      else return;
      e.preventDefault();
    });
  }

  function togglePencil() {
    const on = cw.togglePencil();
    Sound.play('toggle');
    toast(on ? '✏️ Pencil on: letters are marked as guesses' : 'Pencil off', { duration: 1400 });
  }

  function runAction(action) {
    Sound.unlock();
    if (!cw.puzzle) return;
    if (cw.isOver && action !== 'reveal-puzzle') {
      toast('This puzzle is finished. Start a new one!');
      return;
    }
    switch (action) {
      case 'reveal-letter':
        if (!cw.revealLetter()) toast('This word is already correct');
        break;
      case 'reveal-word':
        if (!cw.revealWord()) toast('This word is already correct');
        break;
      case 'anagram': {
        const letters = cw.anagram();
        if (letters) {
          showAnagram(letters);
          Sound.play('hint');
        }
        break;
      }
      case 'reveal-puzzle':
        if (!cw.isOver && confirm('Reveal the whole puzzle? It won’t count as solved.')) cw.revealPuzzle();
        break;
      case 'check-word':
      case 'check-puzzle': {
        const { wrong, right } = cw.check(action === 'check-word' ? 'word' : 'puzzle');
        if (!wrong.length && !right.length) toast('Nothing to check yet');
        else if (wrong.length) toast(`${wrong.length} square${wrong.length > 1 ? 's' : ''} wrong`);
        else {
          Sound.play('right');
          toast(`All ${right.length} filled square${right.length > 1 ? 's are' : ' is'} correct ✓`);
        }
        break;
      }
      default:
        break;
    }
  }

  function populateTopics() {
    const select = $('topic-select');
    [words.MIXED, ...words.TOPICS].forEach((t) => {
      const opt = document.createElement('option');
      opt.value = t.id;
      opt.textContent = `${t.icon} ${t.name}`;
      select.appendChild(opt);
    });
  }

  function bindControls() {
    $('topic-select').addEventListener('change', (e) => newPuzzle(e.target.value, $('difficulty-select').value));
    $('difficulty-select').addEventListener('change', (e) => newPuzzle($('topic-select').value, e.target.value));
    $('btn-new').addEventListener('click', () => newPuzzle($('topic-select').value, $('difficulty-select').value));
    $('btn-daily').addEventListener('click', () => loadDaily());
    $('btn-surprise').addEventListener('click', () => {
      const topics = ['mixed', ...TOPIC_IDS];
      const diffs = Object.keys(generator.DIFFICULTIES);
      newPuzzle(topics[Math.floor(Math.random() * topics.length)], diffs[Math.floor(Math.random() * diffs.length)]);
    });

    $('btn-pause').addEventListener('click', () => setPaused(!paused));
    $('btn-resume').addEventListener('click', () => setPaused(false));
    $('btn-stats').addEventListener('click', showStats);
    $('btn-help').addEventListener('click', () => $('dlg-help').showModal());
    $('btn-settings').addEventListener('click', openSettings);
    $('btn-pencil').addEventListener('click', togglePencil);
    $('btn-prev-clue').addEventListener('click', () => cw.nextWord(-1));
    $('btn-next-clue').addEventListener('click', () => cw.nextWord(1));
    $('btn-share').addEventListener('click', () => share({
      title: 'Crossword',
      text: `Try this crossword: ${describeSpec(cw.puzzle.spec)}`,
      url: shareUrl()
    }));
    $('btn-reset').addEventListener('click', () => {
      if (cw.started && !confirm('Clear the grid and restart the timer?')) return;
      hideAnagram();
      startedMarked = false;
      cw.reset();
      saveNow();
    });

    $('btn-victory-share').addEventListener('click', () => {
      if (lastSummary) share({ title: 'Crossword', text: resultText(lastSummary), url: shareUrl() });
    });
    $('btn-victory-next').addEventListener('click', () => {
      $('dlg-victory').close();
      const spec = cw.puzzle.spec;
      if (spec.daily) newPuzzle('mixed', 'medium');
      else newPuzzle(spec.topic, spec.difficulty);
    });

    // Hint/check dropdowns: run the action, then close; only one menu open at a time.
    document.querySelectorAll('.menu').forEach((menu) => {
      menu.addEventListener('toggle', () => {
        if (menu.open) document.querySelectorAll('.menu').forEach((m) => { if (m !== menu) m.open = false; });
      });
      menu.querySelectorAll('[data-action]').forEach((btn) => {
        btn.addEventListener('click', () => {
          menu.open = false;
          runAction(btn.dataset.action);
        });
      });
    });
    document.addEventListener('click', (e) => {
      document.querySelectorAll('.menu[open]').forEach((m) => { if (!m.contains(e.target)) m.open = false; });
    });

    // Close dialogs by clicking the backdrop.
    document.querySelectorAll('dialog').forEach((dlg) => {
      dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
    });

    document.addEventListener('pointerdown', () => Sound.unlock(), { once: true });
    window.addEventListener('hashchange', loadFromHash);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') saveNow();
      lastTick = performance.now();
    });
    window.addEventListener('pagehide', saveNow);
    window.addEventListener('resize', updateKeyboardVisibility);
  }

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloading) return;
      reloading = true;
      saveNow();
      location.reload();
    });
    navigator.serviceWorker.register('sw.js').then((reg) => {
      const offerUpdate = (worker) => toast('A new version is available.', {
        action: { label: 'Update', run: () => worker.postMessage({ type: 'SKIP_WAITING' }) }
      });
      if (reg.waiting && navigator.serviceWorker.controller) offerUpdate(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const worker = reg.installing;
        worker.addEventListener('statechange', () => {
          if (worker.state === 'installed' && navigator.serviceWorker.controller) offerUpdate(worker);
          else if (worker.state === 'activated' && !navigator.serviceWorker.controller) toast('Ready to play offline ✈️');
        });
      });
    }).catch((err) => console.warn('Service worker registration failed', err));
  }

  function setupInstall() {
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      installPrompt = e;
      $('btn-install').hidden = false;
    });
    $('btn-install').addEventListener('click', async () => {
      if (!installPrompt) return;
      installPrompt.prompt();
      await installPrompt.userChoice;
      installPrompt = null;
      $('btn-install').hidden = true;
    });
    window.addEventListener('appinstalled', () => {
      $('btn-install').hidden = true;
      toast('Installed! Find Crossword on your home screen.');
    });
  }

  populateTopics();
  buildKeyboard();
  bindControls();
  bindSettings();
  bindKeyboard();
  bindGameEvents();
  applySettings();
  board = createBoard($('board'), cw, () => settings);
  startup();
  updateStreak();
  setInterval(tick, 250);
  registerServiceWorker();
  setupInstall();
})();
