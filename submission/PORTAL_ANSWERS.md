# Portal answers

Use these answers in the closest matching fields. Portal labels can change over time.

## Game identity

**Title**  
Letter Loom

**Game type / engine**  
HTML5 / JavaScript

**Version**  
1.0.0

**Language**  
English

**Primary category**  
Puzzle

**Secondary category**  
Word

**Suggested tags**  
Word, Logic, Brain, Casual, Endless

**Players**  
Single player

**Mobile support**  
Yes

**Supported orientation**  
Landscape and portrait

## Descriptions

**Short description**  
Weave hidden words in fast, colorful 3–7 letter puzzles with unlimited rounds.

**Full description**  
Letter Loom is a colorful endless word puzzle. Choose a word length from 3 to 7, then find the hidden English word in the same number of tries. Every valid guess reveals exact, misplaced, and unused letters. Read the description and use limited hints to place letters, build a winning streak, and chase a higher score across unlimited rounds. Invalid letter combinations do not consume a turn, and the active round and statistics are saved on the device so players can continue after refreshing.

**How to play / instructions**  
Choose a word length from 3 to 7. The selected length is also the number of tries: a 3-letter game gives 3 tries. Enter a recognized English word of that length and press Enter. Green letters are correct and in the right position, gold letters are in the word but in another position, and gray letters are not in the word. Invalid entries show a message and do not use a try. Hint reveals a letter in place, prioritizing gold letters. You get one hint per two letters, rounded down. Solve quickly and in fewer guesses to earn more points.

**Controls**  
Keyboard: press A–Z to enter letters, Enter to submit, and Backspace to delete. Mouse or touch: use the on-screen keyboard. Use the lightbulb button for a hint, the moon/sun button to change theme, the speaker button for sound, the chart button for statistics, and the question-mark button for instructions.

## Platform and content answers

**Does the game contain external advertising?**  
No.

**Does the game contain in-app purchases?**  
No.

**Does the game contain external login or account creation?**  
No.

**Does the game contain links or cross-promotion?**  
No.

**Does the game collect personal data?**  
The game does not request names, email addresses, login details, precise location, or other directly identifying data. Gameplay state, theme, and statistics are stored locally in the player's browser. Anonymous word and definition queries are sent to Datamuse. See `EXTERNAL_SERVICES.md` and answer the portal's current legal wording truthfully.

**Age/content declaration**  
Designed for a general audience aged 13+ and intended to be PEGI 3 / Everyone-style content. It contains no violence, gambling, sexual content, drugs, profanity, chat, or user-generated content. Confirm the exact rating using the questionnaire displayed in your account; do not claim a formal rating unless CrazyGames assigns it.

**Monetization**  
No ads are requested by this build. CrazyGames monetization is expected to be disabled during Basic Launch. If CrazyGames later approves Full Launch monetization, ad calls must be integrated and retested before enabling them.

**Save system**  
Browser localStorage on the current device. No cloud/account save is implemented.

**External domains / allowlist, if requested**

- `https://sdk.crazygames.com` — official CrazyGames HTML5 SDK v3
- `https://api.datamuse.com` — word selection, validation, and definition clues
- `https://fonts.googleapis.com` — Google Fonts stylesheet
- `https://fonts.gstatic.com` — Google Fonts files

## Review notes

The game opens directly into a playable round and supports keyboard, mouse, and touch. It uses CrazyGames HTML5 SDK v3, reports gameplay start/stop, respects the platform mute setting, and treats a five-win streak as its meaningful completion/celebration milestone. The layout is responsive at the documented 907×510 desktop iframe size and on mobile. It has no custom fullscreen control, external ads, purchases, login, cross-promotion, or personal-data form. If Datamuse is unavailable, answer selection falls back to a small safe offline set; online guess validation displays a retry message rather than consuming a turn.

## Developer-only fields

Fill these yourself with truthful account information:

- Developer/studio legal name
- Contact email and country
- Website or company details, if applicable
- Rights/ownership declaration
- Terms acceptance
- Tax and payment details
- Revenue-share agreement
- Any portal-generated questionnaire or declaration not listed above
