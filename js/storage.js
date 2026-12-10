/* Persistence: settings, per-puzzle progress, lifetime stats and achievements (localStorage). */
(function (root) {
  'use strict';

  const PREFIX = 'cw:';
  const MAX_SAVES = 40;

  const DEFAULT_SETTINGS = {
    sound: true,
    haptics: true,
    animations: !(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches),
    autoCheck: false,
    skipFilled: true,
    showTimer: true,
    theme: 'auto',
    keyboard: 'auto'
  };

  const ACHIEVEMENTS = [
    { id: 'first', icon: '🌱', name: 'First Fill', desc: 'Solve your first puzzle' },
    { id: 'flawless', icon: '💎', name: 'Flawless', desc: 'Solve without hints or checks' },
    { id: 'speedy', icon: '⚡', name: 'Speed Demon', desc: 'Solve an Easy puzzle in under 2 minutes' },
    { id: 'heavy', icon: '🏋️', name: 'Heavyweight', desc: 'Solve a Hard puzzle' },
    { id: 'grandmaster', icon: '👑', name: 'Grandmaster', desc: 'Solve a Hard puzzle flawlessly' },
    { id: 'daily', icon: '📅', name: 'Daily Dose', desc: 'Solve a daily puzzle' },
    { id: 'streak3', icon: '🔥', name: 'Habit Forming', desc: 'Reach a 3-day daily streak' },
    { id: 'streak7', icon: '🌋', name: 'Week Warrior', desc: 'Reach a 7-day daily streak' },
    { id: 'explorer', icon: '🧭', name: 'Explorer', desc: 'Solve puzzles in 5 different topics' },
    { id: 'polymath', icon: '🎓', name: 'Polymath', desc: 'Solve a puzzle in every topic' },
    { id: 'ten', icon: '🔟', name: 'Dedicated', desc: 'Solve 10 puzzles' },
    { id: 'fifty', icon: '🏆', name: 'Crossword Addict', desc: 'Solve 50 puzzles' },
    { id: 'night', icon: '🦉', name: 'Night Owl', desc: 'Solve a puzzle between midnight and 5am' },
    { id: 'early', icon: '🐦', name: 'Early Bird', desc: 'Solve the daily before 8am' },
    { id: 'pencil', icon: '✏️', name: 'Sketch Artist', desc: 'Finish a puzzle with pencilled letters on the board' }
  ];

  function read(key, fallback) {
    try {
      const raw = root.localStorage.getItem(PREFIX + key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function write(key, value) {
    try {
      root.localStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch (e) {
      // Storage full or blocked (private mode): the game still works, it just won't remember.
    }
  }

  function emptyStats() {
    return {
      started: 0,
      solved: 0,
      perfect: 0,
      totalTime: 0,
      hintsUsed: 0,
      wordsSolved: 0,
      byDifficulty: {},
      byTopic: {},
      daily: { last: null, streak: 0, best: 0, dates: [] },
      achievements: {},
      startedIds: []
    };
  }

  const Storage = {
    ACHIEVEMENTS,

    getSettings() {
      return { ...DEFAULT_SETTINGS, ...read('settings', {}) };
    },

    saveSettings(settings) {
      write('settings', settings);
    },

    getStats() {
      return { ...emptyStats(), ...read('stats', {}) };
    },

    saveStats(stats) {
      write('stats', stats);
    },

    resetStats() {
      write('stats', emptyStats());
    },

    getSave(id) {
      return read('saves', {})[id] || null;
    },

    putSave(state) {
      const saves = read('saves', {});
      saves[state.id] = state;
      const ids = Object.keys(saves).sort((a, b) => saves[b].savedAt - saves[a].savedAt);
      ids.slice(MAX_SAVES).forEach((id) => delete saves[id]);
      write('saves', saves);
      write('last', state.id);
    },

    lastPuzzleId() {
      return read('last', null);
    },

    /** Counts a puzzle as played the first time the player puts a letter in it. */
    markStarted(id) {
      const stats = this.getStats();
      if (stats.startedIds.includes(id)) return;
      stats.started++;
      stats.startedIds = [id, ...stats.startedIds].slice(0, 500);
      this.saveStats(stats);
    },

    /** Records a solve and returns the achievements it unlocked. */
    recordSolve(summary, { topics, now = new Date(), dateKey }) {
      const stats = this.getStats();
      const { spec } = summary;
      if (!stats.startedIds.includes(summary.id)) {
        stats.started++;
        stats.startedIds = [summary.id, ...stats.startedIds].slice(0, 500);
      }
      stats.solved++;
      stats.totalTime += summary.elapsed;
      stats.hintsUsed += summary.hints;
      stats.wordsSolved += summary.words;
      if (summary.perfect) stats.perfect++;

      const d = stats.byDifficulty[spec.difficulty] || { solved: 0, totalTime: 0, best: null };
      d.solved++;
      d.totalTime += summary.elapsed;
      d.best = d.best === null ? summary.elapsed : Math.min(d.best, summary.elapsed);
      stats.byDifficulty[spec.difficulty] = d;
      stats.byTopic[spec.topic] = (stats.byTopic[spec.topic] || 0) + 1;

      let newBest = d.best === summary.elapsed && d.solved > 1;

      if (spec.daily && !stats.daily.dates.includes(spec.daily)) {
        const yesterday = new Date(`${spec.daily}T12:00:00`);
        yesterday.setDate(yesterday.getDate() - 1);
        const yKey = dateKey(yesterday);
        stats.daily.streak = stats.daily.last === yKey ? stats.daily.streak + 1 : 1;
        stats.daily.best = Math.max(stats.daily.best, stats.daily.streak);
        stats.daily.last = spec.daily;
        stats.daily.dates = [spec.daily, ...stats.daily.dates].slice(0, 400);
      }

      const has = (id) => Boolean(stats.achievements[id]);
      const topicCount = Object.keys(stats.byTopic).filter((t) => t !== 'mixed').length;
      const hour = now.getHours();
      const earned = {
        first: stats.solved >= 1,
        flawless: summary.perfect,
        speedy: spec.difficulty === 'easy' && summary.elapsed < 120000,
        heavy: spec.difficulty === 'hard',
        grandmaster: spec.difficulty === 'hard' && summary.perfect,
        daily: Boolean(spec.daily),
        streak3: stats.daily.streak >= 3,
        streak7: stats.daily.streak >= 7,
        explorer: topicCount >= 5,
        polymath: topics.every((t) => stats.byTopic[t]),
        ten: stats.solved >= 10,
        fifty: stats.solved >= 50,
        night: hour < 5,
        early: Boolean(spec.daily) && hour < 8,
        pencil: summary.usedPencil
      };
      const unlocked = ACHIEVEMENTS.filter((a) => earned[a.id] && !has(a.id));
      unlocked.forEach((a) => { stats.achievements[a.id] = now.getTime(); });

      this.saveStats(stats);
      return { unlocked, stats, newBest };
    },

    /** The streak only counts if the last daily was solved today or yesterday. */
    currentStreak(stats, todayKey, yesterdayKey) {
      const last = stats.daily.last;
      return last === todayKey || last === yesterdayKey ? stats.daily.streak : 0;
    }
  };

  root.CW = root.CW || {};
  root.CW.Storage = Storage;
})(typeof self !== 'undefined' ? self : globalThis);
