# External services and storage

## Network requests

| Domain | Purpose | Required for play |
| --- | --- | --- |
| `sdk.crazygames.com` | Official CrazyGames HTML5 SDK v3 | Required on CrazyGames |
| `api.datamuse.com` | Select easy words, validate guesses, and retrieve word descriptions | Preferred; safe answer fallbacks exist, but online validation needs the service |
| `fonts.googleapis.com` / `fonts.gstatic.com` | Outfit and Space Mono web fonts | No; system fonts remain usable if blocked |

All requests use HTTPS. The game includes no third-party advertising, analytics package, tracking pixel, login, payment, or social integration.

## Browser storage

Letter Loom stores these values in localStorage on the current device:

- Active round: selected length, answer, guesses, current input, hint state, score, streak, round, and elapsed time
- Statistics: played games, wins, best streak, and best score
- Theme: dark or light

The game does not ask for or intentionally store a player's name, email, contact details, precise location, or CrazyGames account information. Clearing site data removes this local progress.

## Reviewer note

Because the answer is stored client-side to support refresh recovery, a technically advanced player can inspect browser storage and reveal it. This affects anti-cheat only; it does not expose personal data or another player's data.
