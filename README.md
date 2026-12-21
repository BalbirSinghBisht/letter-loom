# Letter Loom

A dependency-free HTML5 word game built for CrazyGames. Players choose a 3–7 letter word length and receive the same number of turns, earning points for fast, efficient solves across unlimited rounds. Easy answers, guess validation, and word descriptions come from Datamuse instead of a fixed bundled list, with small offline fallbacks. Invalid letter combinations do not consume a try.

Active rounds, settings, and statistics are stored in browser local storage so a refresh resumes the same game.

## Run locally

Serve this directory on `localhost` so the CrazyGames SDK uses its local environment:

```sh
python3 -m http.server 8080
```

Open `http://localhost:8080`. Run logic tests with `npm test`.

## CrazyGames submission notes

- Upload all files with `index.html` at the archive root.
- The game uses CrazyGames HTML5 SDK v3 and reports gameplay start/stop, a five-win completion milestone, happy time at that milestone, and platform mute changes.
- No external ads, analytics, login, purchases, cross-promotion, custom fullscreen button, or personal-data collection are included. The game reads anonymous word data from Datamuse.
- The UI supports keyboard, mouse, touch, mobile safe areas, reduced motion, and the documented desktop/mobile iframe sizes.
- All asset and code paths inside the bundle are relative. Remote requests are limited to CrazyGames' official SDK and Datamuse word data.

Suggested portal instructions:

> Choose a word length from 3 to 7. That number is also your turn limit. Enter a recognized English word of that length, then press Enter. Invalid words do not use a try. Green letters are correct and in the right place, gold letters appear elsewhere in the word, and gray letters are not used. Read the description and use limited hints to reveal letters.

Suggested controls:

> Keyboard: A–Z to enter letters, Enter to submit, Backspace to delete. Mouse/touch: use the on-screen keyboard. Use the ? button for full instructions and the speaker button to control sound.

Before submission, create original cover images/video in the Developer Portal and test the uploaded build with CrazyGames' QA tool.
