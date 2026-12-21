# Final QA checklist

Mark every unchecked item in the CrazyGames Preview/QA tool before submission.

## Build (prepared locally)

- [x] `index.html` is at the ZIP root.
- [x] Only release files are in the ZIP; tests, repository files, and submission notes are excluded.
- [x] Bundled file paths are relative.
- [x] Build size and file count are below CrazyGames limits.
- [x] CrazyGames HTML5 SDK v3 is loaded before `game.js`.
- [x] No external ads, purchases, login, custom fullscreen button, or cross-promotion are present.
- [x] Keyboard, mouse, and touch controls are implemented.
- [x] Mobile safe-area and text-selection protections are implemented.
- [x] Active round, settings, and statistics survive refresh through localStorage.

## Automated/local verification

- [x] `npm test` passes (9/9 tests on 17 December 2026).
- [x] ZIP integrity test passes; it contains four files with `index.html` at the root.
- [x] Desktop screenshot at 907×510 has no clipped controls or unreadable text.
- [x] Phone portrait screenshot at 390×844 has no clipped controls or unreadable text.
- [x] Cover image dimensions are correct (1920×1080, 800×1200, and 800×800).
- [x] Preview videos are silent H.264, 15.2 seconds, 30 fps, correctly sized, and below 50 MB.

## CrazyGames Preview/QA tool — must be done in your account

- [ ] Build loads without a blank screen in Chrome.
- [ ] Build loads without a blank screen in Edge.
- [ ] The first word becomes playable within 20 seconds on a normal connection.
- [ ] `gameplayStart` is detected when the word is ready.
- [ ] Help/Statistics/result pauses produce the expected gameplay stop/start behavior.
- [ ] Platform `muteAudio` overrides the in-game sound toggle.
- [ ] No SDK errors remain in the preview console.
- [ ] Datamuse requests succeed from the CrazyGames preview and game origin.
- [ ] A Datamuse failure falls back to an offline answer and never consumes a turn for a failed validation request.
- [ ] 3-, 4-, 5-, 6-, and 7-letter modes each show the same number of rows/tries as letters.
- [ ] A valid word is accepted; random letters are rejected without using a try.
- [ ] The word description is readable and never truncated.
- [ ] Refresh during an active round restores the answer, guesses, current letters, hint state, score, streak, and timer.
- [ ] Dark and light themes are readable.
- [ ] Help contains complete instructions before the player needs them.
- [ ] No horizontal page scroll, blocked controls, accidental text selection, or unsafe-area overlap on mobile.
- [ ] The game is playable at 907×510, fullscreen desktop, portrait phone, and landscape phone.
- [ ] All metadata, artwork, rights, content, and privacy declarations have been reviewed by the account owner.

## Gameplay smoke test

1. Start a 3-letter round.
2. Enter two random/non-words and confirm the try count remains 3.
3. Enter a recognized word and confirm the row is consumed and colors reveal correctly.
4. Tap Hint and check that a letter appears in place, the description stays visible, and the toast clears the button.
5. Refresh and confirm the same round returns.
6. Finish the round, start another, and verify score/streak/statistics.
7. Change to 7 letters and verify exactly 7 columns and 7 turns.
