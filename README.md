# Crossword

[![Deploy to GitHub Pages](https://github.com/Badrri-Narayanan/crossword-game/actions/workflows/pages.yml/badge.svg)](https://github.com/Badrri-Narayanan/crossword-game/actions/workflows/pages.yml)

An installable crossword game (PWA) built with Phaser 4. It works offline on desktop, tablet and phone.

**▶ Play it: https://badrri-narayanan.github.io/crossword-game/**

To install it, use your browser's **Install** button, or **Add to Home Screen** on iOS and Android. Once installed, it opens like an app and works without a connection.

## Run locally

```sh
npm start          # http://localhost:8080
npm test           # generator and game-logic tests (Node 20+)
```

Service workers need `http://`, so use the bundled server (or any static host). Opening `index.html` directly also works, but without offline support or install.

## Features

- **Endless puzzles.** 15 topics plus General Knowledge (Mixed), in Easy (9×9), Medium (11×11) and Hard (13×13). Grids are generated from a seed, so a puzzle link (`#p=space.hard.42`) always opens the same grid.
- **Daily puzzle.** Everyone gets the same mixed puzzle each day (`#daily=YYYY-MM-DD`), and solving on consecutive days builds a 🔥 streak.
- **Hints.** Reveal a letter, reveal a word, show the answer as a scrambled anagram, or reveal the whole puzzle (doesn't count as a solve).
- **Checking.** Check a word or the whole puzzle. Squares confirmed correct lock in place. Auto-check is optional.
- **Pencil mode.** Grey italic letters for guesses.
- **Stats and achievements.** Solve rate, best and average times per difficulty, solves per topic, and 15 achievements.
- **Sharing.** Share a link to the exact puzzle, or a spoiler-free emoji grid of your result.
- **Sound, animation and haptics.** Sounds are synthesised with WebAudio (no audio files). Board animations use Phaser tweens and particles, and phones vibrate on input. Each can be turned off in Settings. Animations start off for people who have reduced motion turned on.
- **Works on any device.** On-screen keyboard on touch screens, full keyboard controls on desktop, light and dark themes, and progress saved automatically after every move.

## Project layout

```
index.html              page markup
css/styles.css          styles and light/dark theme colours (the board reads these too)
js/words.js             word bank: "ANSWER|Clue" per line, grouped by topic
js/generator.js         seeded grid generator, puzzle checker and clue numbering
js/game.js              game state and rules (no DOM, unit-tested)
js/board-scene.js       Phaser scene: board drawing and animations
js/storage.js           settings, saved progress, stats and achievements (localStorage)
js/audio.js             WebAudio sound effects
js/app.js               page wiring, keyboard, dialogs, timer, PWA hooks
sw.js                   service worker (precaches everything for offline play)
manifest.webmanifest    PWA manifest
vendor/phaser.min.js    Phaser 4.1.0, stored locally so the game works offline
scripts/                icon generator and local server
tests/                  node:test suites
```

## Adding words or topics

Add lines to a topic in `js/words.js` (`ANSWER|Clue`, 3–11 letters; spaces allowed for multi-word answers, which show as `(5,4)`), or add a new topic object. Then run:

```sh
npm test
```

The tests generate puzzles in every topic and difficulty, and check each one for clashing letters, stray unclued runs of letters, clue numbering, near-duplicate answers (e.g. BERLIN with BERLIN WALL), and clues that contain their own answer.

## Deployment

Every push to `main` runs [`.github/workflows/pages.yml`](.github/workflows/pages.yml):

1. **test**: `npm test` on Node 22. If a test fails, nothing is deployed.
2. **deploy**: copies only the files the browser needs (`index.html`, `manifest.webmanifest`, `sw.js`, `css/`, `js/`, `icons/`, `vendor/`) and publishes them to GitHub Pages. Tests, scripts and docs are not published.

This needs the repo's **Settings → Pages → Source** set to **GitHub Actions**. With "Deploy from a branch", GitHub also publishes the whole branch without running the tests.

### Releasing a change

`sw.js` serves files from its cache first. **Bump `VERSION` in `sw.js` whenever a published file changes.** Players then see an "Update" toast, and the new version loads when they tap it. If you add a new file, add it to `ASSETS` too.

To regenerate the icons: `npm run icons`.
