# Submission steps

Requirements checked on 17 December 2026. Recheck the linked documentation if you submit later because CrazyGames can change its portal and rules.

## 1. Create or finish the developer account

1. Open <https://developer.crazygames.com/> and sign in.
2. Complete the developer profile with your real legal/contact details.
3. Read and accept the current developer terms. Confirm that you own or have permission to distribute every part of Letter Loom.

## 2. Create the game entry

1. Choose the option to add or submit a new game.
2. Select **HTML5** as the game type. This project is plain HTML, CSS, and JavaScript, not Unity.
3. Enter the metadata from `PORTAL_ANSWERS.md`.
4. Select both landscape and portrait/mobile support when the portal offers those choices.

## 3. Upload the build

1. Upload `letter-loom-crazygames.zip`.
2. Confirm the portal finds `index.html` at the archive root.
3. Wait for processing; do not upload the whole repository or the `submission/` folder.
4. If the portal asks for external domains, use the list in `PORTAL_ANSWERS.md`.

The build is far below CrazyGames' current limits of 50 MB initial download, 250 MB total, and 1,500 files. All bundled paths are relative.

## 4. Upload store artwork

Upload the files by name:

- Landscape cover: `artwork/covers/letter-loom-landscape-1920x1080.png`
- Portrait cover: `artwork/covers/letter-loom-portrait-800x1200.png`
- Square cover: `artwork/covers/letter-loom-square-800x800.png`
- Landscape preview: `artwork/videos/letter-loom-landscape-1920x1080.mp4`
- Portrait preview: `artwork/videos/letter-loom-portrait-1080x1620.mp4`

The previews are silent H.264 MP4 files, 15.2 seconds long, begin with the matching cover style, contain no cursor, black bars, social icons, app-store marks, or “Play now” text, and stay below 50 MB.

## 5. Run the portal preview and QA tool

1. Launch the uploaded build through CrazyGames' Preview/QA tool; a normal standalone URL is not an adequate SDK test.
2. Test at **907×510** first, then fullscreen, a narrow phone portrait, and phone landscape.
3. Open the browser console. Confirm the SDK initializes and the QA tool detects `gameplayStart` after the word is ready.
4. Open and close Help and Statistics. Confirm gameplay stop/start events appear appropriately.
5. Use the QA mute control. Confirm game sound cannot be re-enabled while the platform mute setting is active.
6. Complete `QA_CHECKLIST.md`, including live Datamuse requests inside the CrazyGames preview origin.
7. Fix every portal error before submission. Warnings should be understood and recorded rather than ignored.

## 6. Submit for review

1. Re-read the final metadata and declarations.
2. Submit the game for review only after the QA checklist passes.
3. Monitor the Developer Portal and your account email for reviewer questions.
4. If rejected, address the exact feedback in this existing game entry when the portal permits it. Do not repeatedly create duplicate submissions.

## 7. After approval

CrazyGames uses a two-stage launch process. Basic Launch measures player response with platform monetization disabled. If invited or moved to Full Launch, follow the current Full Implementation requirements before enabling ads or account features. Upload future releases through the same game entry and rerun preview QA.

## Official references

- Requirements overview: <https://docs.crazygames.com/requirements/intro/>
- Technical requirements: <https://docs.crazygames.com/requirements/technical/>
- Gameplay requirements: <https://docs.crazygames.com/requirements/gameplay/>
- Quality guidelines: <https://docs.crazygames.com/requirements/quality/>
- Game covers and preview videos: <https://docs.crazygames.com/requirements/game-covers/>
- HTML5 SDK v3: <https://docs.crazygames.com/sdk/intro/>
- Game module events/settings: <https://docs.crazygames.com/sdk/game/>
