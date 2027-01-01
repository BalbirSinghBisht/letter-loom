import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildShareText, fillRow, getAchievements, getAnalyticsSummary, getDailyChallenge, hintLimit, letterHints, calculatePoints, formatHint, isCrazyGamesHost, isMeaningfulWord, normalizeSavedRound, parseWordResults, reachedCelebrationMilestone, scoreGuess, trackEvent } from "./game.js";

test("scores exact, present, and absent letters", () => {
  assert.deepEqual(scoreGuess("crane", "candy"), ["exact", "absent", "present", "present", "absent"]);
  assert.deepEqual(scoreGuess("cat", "car"), ["exact", "exact", "absent"]);
});

test("does not over-credit repeated letters", () => {
  assert.deepEqual(scoreGuess("eerie", "serve"), ["absent", "exact", "exact", "absent", "exact"]);
  assert.deepEqual(scoreGuess("bloom", "cabin"), ["present", "absent", "absent", "absent", "absent"]);
});

test("points reward fewer guesses and faster solves", () => {
  assert.ok(calculatePoints(2, 20, 0) > calculatePoints(5, 20, 0));
  assert.ok(calculatePoints(2, 20, 0) > calculatePoints(2, 120, 0));
  assert.ok(calculatePoints(2, 20, 3) > calculatePoints(2, 20, 0));
});

test("only a meaningful streak triggers the platform celebration", () => {
  assert.equal(reachedCelebrationMilestone(1), false);
  assert.equal(reachedCelebrationMilestone(5), true);
  assert.equal(reachedCelebrationMilestone(6), false);
});

test("CrazyGames SDK loads only on CrazyGames hosts", () => {
  assert.equal(isCrazyGamesHost("crazygames.com"), true);
  assert.equal(isCrazyGamesHost("games.crazygames.com"), true);
  assert.equal(isCrazyGamesHost("letter-loom.vercel.app"), false);
  assert.equal(isCrazyGamesHost("crazygames.com.example.org"), false);
});

test("dictionary results keep safe five-letter words with useful hints", () => {
  const words = parseWordResults([
    { word: "crane", defs: ["n\tA crane is a lifting machine"], tags: ["f:8.2"] },
    { word: "New York", defs: ["n\tA place"], tags: ["f:8"] },
    { word: "smith", defs: ["n\tA surname"], tags: ["f:7"] },
    { word: "chuff", defs: ["n\tA vulgar term"], tags: ["f:1"] }
  ]);
  assert.deepEqual(words, [{ word: "crane", hint: "Noun: A the answer is a lifting machine", frequency: 8.2 }]);
  assert.equal(formatHint("v\tTo shine with a bright light", "shine"), "Verb: To the answer with a bright light");
});

test("hints preserve the complete dictionary definition", () => {
  const definition = "A complete definition that is deliberately longer than one hundred and twelve characters so every useful clue remains visible to the player on every platform.";
  assert.equal(formatHint(`n\t${definition}`, "ocean"), `Noun: ${definition}`);
});

test("dictionary results honor the selected word length", () => {
  const response = [{ word: "sun", defs: ["n\tThe star seen in daytime"], tags: ["f:95"] }];
  assert.deepEqual(parseWordResults(response, 3), [{ word: "sun", hint: "Noun: The star seen in daytime", frequency: 95 }]);
  assert.deepEqual(parseWordResults(response, 5), []);
});

test("guess validation accepts meaningful words and rejects random letters", () => {
  const response = [{ word: "taste", defs: ["n\tThe sensation of flavor"], tags: ["f:18.4"] }];
  assert.equal(isMeaningfulWord(response, "taste"), true);
  assert.equal(isMeaningfulWord([{ word: "top", defs: ["n\tThe highest point", "n\tA vulgar secondary sense"], tags: ["f:250"] }], "top"), true);
  assert.equal(isMeaningfulWord(response, "vgfdg"), false);
  assert.equal(isMeaningfulWord([], "abcde"), false);
});

test("saved active rounds are validated before restoration", () => {
  const saved = { startedAt: Date.now() - 37000, wordLength: 3, answer: "sun", guesses: ["cat"], current: "to", round: 4, score: 900, streak: 2, seconds: 37, hint: "Noun: A star.", revealed: [1] };
  assert.deepEqual(normalizeSavedRound(saved, saved.startedAt + 37000), saved);
  assert.equal(normalizeSavedRound({ ...saved, startedAt: undefined }), null);
  for (const [answer, minutes] of [["sun",5], ["tree",5], ["crane",4], ["planet",3], ["rainbow",3]]) {
    const round = { ...saved, answer, wordLength: answer.length, guesses: [] };
    const end = saved.startedAt + minutes * 60000;
    assert.equal(normalizeSavedRound(round, end - 1).seconds, minutes * 60 - 1);
    assert.equal(normalizeSavedRound(round, end), null);
  }
  assert.deepEqual(normalizeSavedRound({ ...saved, revealed: undefined, hintUsed: true }).revealed, []);
  for (const revealed of [[3], [-1], [0, 1], "a"]) assert.equal(normalizeSavedRound({ ...saved, revealed }), null);
  assert.equal(normalizeSavedRound({ ...saved, current: "toolong" }), null);
  assert.equal(normalizeSavedRound({ ...saved, guesses: ["sun"] }), null);
});

test("public information pages and crawler files remain available", () => {
  for (const page of ["index.html", "about.html", "privacy.html", "terms.html", "contact.html"]) {
    const html = readFileSync(page, "utf8");
    assert.match(html, /<title>[^<]+<\/title>/);
    assert.match(html, /href="privacy\.html"/);
    assert.match(html, /href="contact\.html"/);
  }
  assert.deepEqual(readFileSync("ads.txt", "utf8").split(/\r?\n/).filter(line => line && !line.startsWith("#")), [
    "google.com, pub-4049662098933376, DIRECT, f08c47fec0942fa0",
  ]);
  assert.match(readFileSync("robots.txt", "utf8"), /User-agent: \*\s+Allow: \//);
});

test("hints prioritize misplaced letters and skip known positions", () => {
  assert.deepEqual([3, 4, 5, 6, 7].map(hintLimit), [1, 2, 2, 3, 3]);
  assert.deepEqual(letterHints("crane", ["reach"], []), { pattern: "__A__", remaining: 2, next: 1 });
  assert.deepEqual(letterHints("crane", ["crate"], []), { pattern: "CRA_E", remaining: 2, next: 3 });
  assert.deepEqual(letterHints("crane", [], [0, 1]), { pattern: "CR___", remaining: 0, next: -1 });
  assert.equal(letterHints("apple", ["plump"], [1]).next, 2);
  assert.equal(letterHints("apple", ["pound"], [1]).next, 0);
  assert.equal(letterHints("cat", ["car", "bat"], []).next, -1);
});

test("fixed boxes keep their positions over partial or restored guesses", () => {
  assert.equal(fillRow("_RA_E", ""), "_ra_e");
  assert.equal(fillRow("_RA_E", "cl"), "cra_e");
  assert.equal(fillRow("_RA_E", "cran"), "crane");
  assert.equal(fillRow("_____", "cl"), "cl___");
});

test("portal pause leaves the SDK toolbar available and excludes paused time", async () => {
  const { runInNewContext } = await import("node:vm");
  const source = readFileSync("game.js", "utf8");
  let now = 1000;
  const sandbox = { window: {}, Date: { now: () => now } };
  const { state, elements, openDialog, closeDialog } = runInNewContext(
    source.replace(/^export /gm, "") + "\n({state, elements, openDialog, closeDialog})",
    sandbox
  );
  elements.main = {};
  state.locked = false;
  state.startedAt = 100;
  const dialog = { show() { this.open = true; }, close() { this.open = false; } };
  sandbox.document = { querySelector: selector => selector === "script[data-game-id]" };
  openDialog(dialog);
  assert.equal(elements.main.inert, true);
  now += 5000;
  closeDialog(dialog);
  assert.equal(elements.main.inert, false);
  assert.equal(state.startedAt, 5100);
  assert.equal(state.pauseStartedAt, 0);
});

test("dashboard waits for Play before binding gameplay or starting a puzzle", async () => {
  const { runInNewContext } = await import("node:vm");
  const source = readFileSync("game.js", "utf8").replace(/^export /gm, "");
  const calls = [];
  let start;
  const button = { addEventListener(type, callback) { start = callback; } };
  const puzzle = { hidden: true, focus() {} };
  const document = { querySelector: selector => selector === "#difficulty" ? { value: "Medium", addEventListener() {} } : selector === "#start-game" ? button : selector === ".play-area" ? puzzle : {} };
  const sandbox = { window: {}, document, calls, clearTimeout };
  runInNewContext(source.replace('if (typeof document !== "undefined")', `
    cacheElements = loadTheme = initializeSdk = () => {};
    bindEvents = () => calls.push("bind");
    newRound = () => calls.push("play");
    if (true)`), sandbox);
  assert.deepEqual(calls, []);
  assert.equal(puzzle.hidden, true);
  start();
  assert.deepEqual(calls, ["bind", "play"]);
  assert.equal(puzzle.hidden, false);
});

test("daily challenge is deterministic for a given date", () => {
  const d1 = getDailyChallenge(new Date("2026-12-31T01:00:00Z"));
  const d2 = getDailyChallenge(new Date("2026-12-31T23:59:00Z"));
  const d3 = getDailyChallenge(new Date("2027-01-01T00:01:00Z"));
  assert.equal(d1.dateKey, "2026-12-31");
  assert.equal(d1.entry.word, d2.entry.word);
  assert.equal(d1.entry.word.length, 5);
  assert.notEqual(d1.entry.word, d3.entry.word);
});

test("scoring scales time penalty across full round duration", () => {
  assert.ok(calculatePoints(2, 200, 0, 300) > calculatePoints(2, 280, 0, 300));
  assert.ok(calculatePoints(2, 180, 0, 300) > calculatePoints(2, 180, 0, 180));
});

test("achievements and share text reflect player progress", () => {
  const earned = getAchievements({ wins: 10, perfectSolves: 1, noHintWins: 1, sevenLetterWins: 1, bestDailyStreak: 5 });
  assert.equal(earned.every(a => a.earned), true);
  assert.deepEqual(earned.map(a => a.label), ["First Perfect Solve", "5-Day Streak", "Word Master", "No-Hint Champion", "Seven-Letter Expert"]);
  const share = buildShareText({ mode: "daily", dateKey: "2026-12-31", guesses: ["cater", "crane"], answer: "crane", won: true, seconds: 24, score: 610 });
  assert.match(share, /Letter Loom Daily \(2026-12-31\) · 2\/5 · 24s · 610 pts/);
  assert.match(share, /🟩🟩🟩🟩🟩/);
});

test("analytics tracks events and summarizes counts", () => {
  const store = new Map();
  const mockStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  trackEvent("round_start", { wordLength: 5 }, mockStorage);
  trackEvent("round_win", { guesses: 3 }, mockStorage);
  trackEvent("round_start", { wordLength: 4 }, mockStorage);
  const summary = getAnalyticsSummary(mockStorage);
  assert.equal(summary.total, 3);
  assert.deepEqual(summary.counts, { round_start: 2, round_win: 1 });
});

test("tick ignores uninitialized rounds and does not open a phantom timeout", async () => {
  const { runInNewContext } = await import("node:vm");
  const source = readFileSync("game.js", "utf8").replace(/^export /gm, "");
  let finished = false;
  const sandbox = { window: {}, Date: { now: () => 2000000000000 } };
  const { state, tick } = runInNewContext(
    source + "\nfinishRound = () => { finished = true; }; ({state, tick})",
    sandbox
  );
  state.startedAt = 0;
  state.answer = "";
  assert.equal(tick(), true);
  assert.equal(finished, false);
});
