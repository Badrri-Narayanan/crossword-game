/* Sound effects synthesised with WebAudio, so the game ships no audio files and works offline. */
(function (root) {
  'use strict';

  let ctx = null;
  let master = null;
  let enabled = true;

  function context() {
    if (!ctx) {
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.25;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, { start = 0, duration = 0.12, type = 'sine', gain = 0.6, slideTo = null } = {}) {
    const ac = context();
    if (!ac) return;
    const t0 = ac.currentTime + start;
    const osc = ac.createOscillator();
    const env = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + duration);
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(gain, t0 + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(env).connect(master);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  const NOTES = { C5: 523.25, E5: 659.25, G5: 783.99, A5: 880, C6: 1046.5, E6: 1318.5, G6: 1568 };

  const SOUNDS = {
    key: () => tone(620 + Math.random() * 60, { duration: 0.05, type: 'triangle', gain: 0.35 }),
    erase: () => tone(330, { duration: 0.06, type: 'triangle', gain: 0.3 }),
    toggle: () => tone(900, { duration: 0.04, type: 'square', gain: 0.12 }),
    word: () => [NOTES.C5, NOTES.E5, NOTES.G5].forEach((f, i) => tone(f, { start: i * 0.07, duration: 0.18, gain: 0.4 })),
    wrong: () => tone(220, { duration: 0.22, type: 'sawtooth', gain: 0.18, slideTo: 140 }),
    right: () => tone(NOTES.A5, { duration: 0.12, gain: 0.3 }),
    hint: () => [NOTES.E6, NOTES.G6].forEach((f, i) => tone(f, { start: i * 0.05, duration: 0.12, gain: 0.25 })),
    victory: () => {
      [NOTES.C5, NOTES.E5, NOTES.G5, NOTES.C6].forEach((f, i) => tone(f, { start: i * 0.12, duration: 0.25, gain: 0.45 }));
      [NOTES.C5, NOTES.E5, NOTES.G5, NOTES.C6].forEach((f) => tone(f, { start: 0.55, duration: 0.9, gain: 0.25, type: 'triangle' }));
    },
    gaveUp: () => tone(392, { duration: 0.5, type: 'triangle', gain: 0.3, slideTo: 196 })
  };

  const Sound = {
    setEnabled(on) {
      enabled = on;
    },
    /** Browsers only allow audio after a user gesture; call this from one. */
    unlock() {
      if (enabled) context();
    },
    play(name) {
      if (!enabled || !SOUNDS[name]) return;
      try {
        SOUNDS[name]();
      } catch (e) {
        // Audio is decoration; never let it break the game.
      }
    }
  };

  root.CW = root.CW || {};
  root.CW.Sound = Sound;
})(typeof self !== 'undefined' ? self : globalThis);
