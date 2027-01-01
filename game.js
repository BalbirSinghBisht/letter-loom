export const scoreGuess = (guess, answer) => {
  const result = Array(answer.length).fill("absent");
  const remaining = {};

  for (let index = 0; index < answer.length; index += 1) {
    if (guess[index] === answer[index]) result[index] = "exact";
    else remaining[answer[index]] = (remaining[answer[index]] || 0) + 1;
  }

  for (let index = 0; index < answer.length; index += 1) {
    const letter = guess[index];
    if (result[index] !== "exact" && remaining[letter] > 0) {
      result[index] = "present";
      remaining[letter] -= 1;
    }
  }

  return result;
};

export const calculatePoints = (guessCount, elapsedSeconds, streak, timeLimit = 240) =>
  Math.max(100, 700 - (guessCount - 1) * 90 - Math.round(Math.min(elapsedSeconds, timeLimit) / Math.max(1, timeLimit) * 200)) + Math.min(streak, 10) * 25;

export const reachedCelebrationMilestone = (streak) => streak === 5;

const partNames = { n: "Noun", v: "Verb", adj: "Adjective", adv: "Adverb", u: "Clue" };

export function formatHint(definition, answer) {
  const [part, rawText = part] = definition.split("\t");
  const redacted = rawText.replace(new RegExp(`\\b${answer}\\b`, "gi"), "the answer").replace(/\s+/g, " ").trim();
  return `${partNames[part] || "Clue"}: ${redacted}`;
}

const blockedWords = new Set(["bitch", "boobs", "dicks", "penis", "pussy", "sluts", "whore"]);
const unsafeDefinition = /\b(surname|given name|proper noun|vulgar|racial slur|vagina|penis|anus|fuck|slang|derogatory|offensive|pejorative)\b/i;

export function isMeaningfulWord(results, guess) {
  if (!Array.isArray(results)) return false;
  return results.some((entry) => {
    const frequency = Number(entry?.tags?.find((tag) => tag.startsWith("f:"))?.slice(2));
    return String(entry?.word || "").toLowerCase() === guess
      && entry?.defs?.length
      && Number.isFinite(frequency)
      && frequency >= .05
      && !blockedWords.has(guess)
      && !unsafeDefinition.test(entry.defs[0]);
  });
}

export function parseWordResults(results, wordLength = 5, minFrequency = 5) {
  if (!Array.isArray(results)) return [];
  return results.flatMap((entry) => {
    const word = String(entry?.word || "").toLowerCase();
    const definition = entry?.defs?.[0];
    const frequency = Number(entry?.tags?.find((tag) => tag.startsWith("f:"))?.slice(2));
    if (!/^[a-z]+$/.test(word) || word.length !== wordLength || !definition || entry.defHeadword || blockedWords.has(word) || !Number.isFinite(frequency) || frequency < minFrequency) return [];
    if (unsafeDefinition.test(definition) || /\b(obsolete|archaic|dialect|abbr\.|abbreviation|acronym|initialism|symbol for)\b/i.test(definition)) return [];
    return [{ word, hint: formatHint(definition, word), frequency }];
  });
}

export const hintLimit = (length) => Math.floor(length / 2);

export function letterHints(answer, guesses, revealed) {
  const pattern = [...answer].map((letter, i) =>
    revealed.includes(i) || guesses.some(guess => guess[i] === letter) ? letter : "_");
  const remaining = hintLimit(answer.length) - revealed.length;
  let next = pattern.indexOf("_");
  for (const guess of guesses) {
    const result = scoreGuess(guess, answer);
    const misplaced = [...guess].find((letter, i) => {
      if (result[i] !== "present") return false;
      const matches = [...guess].filter((ch, j) => ch === letter && result[j] !== "absent").length;
      return matches > pattern.filter(ch => ch === letter).length;
    });
    if (misplaced) {
      next = [...answer].findIndex((letter, i) => letter === misplaced && pattern[i] === "_");
      break;
    }
  }
  return { pattern: pattern.join("").toUpperCase(), remaining, next: remaining > 0 ? next : -1 };
}

const levels = [
  { name: "Easy", lengths: [3, 4], seconds: 300 },
  { name: "Medium", lengths: [5], seconds: 240 },
  { name: "Hard", lengths: [6, 7], seconds: 180 }
];

const levelFor = length => levels.find(level => level.lengths.includes(length));

export function normalizeSavedRound(saved, now = Date.now()) {
  const wordLength = Number(saved?.wordLength);
  const answer = String(saved?.answer || "").toLowerCase();
  const guesses = saved?.guesses;
  const current = String(saved?.current || "").toLowerCase();
  const validWord = (word) => /^[a-z]+$/.test(word) && word.length === wordLength;
  if (!Number.isInteger(wordLength) || wordLength < 3 || wordLength > 7 || !validWord(answer)) return null;
  if (!Array.isArray(guesses) || guesses.length >= wordLength || !guesses.every(validWord) || guesses.includes(answer)) return null;
  if (!/^[a-z]*$/.test(current) || current.length > wordLength || typeof saved.hint !== "string" || !saved.hint) return null;
  const revealed = saved.revealed ?? [];
  if (!Array.isArray(revealed) || revealed.length > hintLimit(wordLength) || new Set(revealed).size !== revealed.length ||
      !revealed.every(i => Number.isInteger(i) && i >= 0 && i < wordLength)) return null;
  const seconds = Math.floor((now - saved.startedAt) / 1000);
  if (!Number.isSafeInteger(saved.startedAt) || seconds >= levelFor(wordLength).seconds) return null;
  const numbers = [saved.round, saved.score, saved.streak, seconds];
  if (!numbers.every((value) => Number.isInteger(value) && value >= 0) || saved.round < 1) return null;
  return {
    wordLength, answer, guesses: [...guesses], current,
    round: saved.round, score: saved.score, streak: saved.streak, startedAt: saved.startedAt, seconds,
    hint: saved.hint, revealed
  };
}

const STORAGE_KEY = "letterLoom.stats.v1";
const THEME_KEY = "letterLoom.theme.v1";
const ROUND_KEY = "letterLoom.round.v1";
const DAILY_KEY = "letterLoom.daily.v1";
const PREFS_KEY = "letterLoom.prefs.v1";
const ANALYTICS_KEY = "letterLoom.analytics.v1";
const RECENT_KEY = "letterLoom.recent.v1";
const MAX_RECENT = 25;
const WORD_API = "https://api.datamuse.com/words";
const WORD_STARTS = "aaaabbbbccccddddeeeeffffgggghhhhiiiillllmmmmnnnnoooopppprrrrssssttttuuuuvvvvwwww";
const fallbackWords = {
  3: [
    { word: "cat", hint: "Noun: A small domesticated feline." }, { word: "sun", hint: "Noun: The star at the center of our solar system." },
    { word: "map", hint: "Noun: A drawing that shows where places are." }, { word: "red", hint: "Adjective: The color of a ripe tomato." },
    { word: "cup", hint: "Noun: A small open container used for drinking." }, { word: "hat", hint: "Noun: A covering worn on the head." },
    { word: "key", hint: "Noun: A shaped piece of metal used to open a lock." }, { word: "pen", hint: "Noun: An instrument for writing or drawing with ink." },
    { word: "box", hint: "Noun: A container with flat sides and a lid." }, { word: "ice", hint: "Noun: Frozen water." },
    { word: "gem", hint: "Noun: A precious or semiprecious cut stone." }, { word: "oak", hint: "Noun: A large hardwood tree that bears acorns." }
  ],
  4: [
    { word: "moon", hint: "Noun: Earth's natural satellite." }, { word: "tree", hint: "Noun: A tall plant with a trunk and branches." },
    { word: "book", hint: "Noun: Written pages bound together." }, { word: "fish", hint: "Noun: An animal that lives and swims in water." },
    { word: "lamp", hint: "Noun: A device that produces light." }, { word: "wind", hint: "Noun: The natural movement of air." },
    { word: "snow", hint: "Noun: Soft white frozen water crystals falling from clouds." }, { word: "gold", hint: "Noun: A bright yellow precious metal." },
    { word: "ship", hint: "Noun: A large vessel for traveling across water." }, { word: "rain", hint: "Noun: Water droplets falling from the sky." },
    { word: "bell", hint: "Noun: A hollow metal cup that rings when struck." }, { word: "door", hint: "Noun: A hinged barrier used to enter a room." }
  ],
  5: [
    { word: "crane", hint: "Noun: A tall machine used for lifting heavy objects." }, { word: "flame", hint: "Noun: The glowing, hot part of a fire." },
    { word: "ocean", hint: "Noun: A vast body of salt water." }, { word: "piano", hint: "Noun: A keyboard instrument with strings." },
    { word: "spark", hint: "Noun: A tiny fiery particle thrown off by fire." }, { word: "stone", hint: "Noun: A hard solid piece of mineral matter." },
    { word: "cloud", hint: "Noun: A visible mass of condensed water vapor in the sky." }, { word: "river", hint: "Noun: A large natural stream of flowing water." },
    { word: "crown", hint: "Noun: A circular ornamental headdress worn by a monarch." }, { word: "trail", hint: "Noun: A beaten path through rough country." },
    { word: "light", hint: "Noun: The natural agent that makes things visible." }, { word: "brick", hint: "Noun: A small rectangular block of baked clay." },
    { word: "globe", hint: "Noun: A spherical model of the Earth." }, { word: "prism", hint: "Noun: A transparent solid that splits white light into colors." }
  ],
  6: [
    { word: "cipher", hint: "Noun: A secret or disguised way of writing a message." }, { word: "beacon", hint: "Noun: A bright guiding light or signal on a coast or hill." },
    { word: "quartz", hint: "Noun: A hard crystalline mineral used in clocks and glass." }, { word: "velvet", hint: "Noun: A closely woven fabric with a soft, short pile." },
    { word: "bridge", hint: "Noun: A structure carrying a path or road across an obstacle." }, { word: "silver", hint: "Noun: A shiny gray-white precious metal." },
    { word: "forest", hint: "Noun: A large area covered chiefly with trees." }, { word: "harbor", hint: "Noun: A sheltered place on the coast where ships dock." },
    { word: "castle", hint: "Noun: A large fortified building from medieval times." }, { word: "meadow", hint: "Noun: A field of grass and wildflowers." },
    { word: "anchor", hint: "Noun: A heavy metal object dropped to moor a ship." }, { word: "compass", hint: "Noun: Wait—seven letters; use magnet instead." }
  ].filter(w => w.word.length === 6).concat([{ word: "magnet", hint: "Noun: A piece of iron that attracts other iron objects." }]),
  7: [
    { word: "alchemy", hint: "Noun: An ancient practice seeking to turn base metals into gold." }, { word: "glacier", hint: "Noun: A slow-moving river of dense, ancient ice." },
    { word: "phantom", hint: "Noun: A ghostly figure or illusion." }, { word: "lantern", hint: "Noun: A portable lamp with a protective glass enclosure." },
    { word: "compass", hint: "Noun: An instrument with a magnetized needle showing north." }, { word: "orchard", hint: "Noun: A piece of land planted with fruit trees." },
    { word: "horizon", hint: "Noun: The line where the earth's surface and sky appear to meet." }, { word: "diamond", hint: "Noun: A precious stone of pure crystallized carbon." },
    { word: "voyager", hint: "Noun: A person who goes on a long journey by sea or space." }, { word: "gallery", hint: "Noun: A room or building for displaying works of art." },
    { word: "thunder", hint: "Noun: A loud rumbling sound following a flash of lightning." }, { word: "crystal", hint: "Noun: A clear, transparent mineral with flat faces." }
  ]
};
const defaultStats = { played: 0, wins: 0, bestStreak: 0, bestScore: 0, fastestSolve: null, dailyStreak: 0, bestDailyStreak: 0, lastDailyDate: "", totalGuesses: 0, perfectSolves: 0, noHintWins: 0, sevenLetterWins: 0 };

export function getDailyChallenge(date = new Date()) {
  const dateKey = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
  let hash = 0;
  for (let i = 0; i < dateKey.length; i += 1) hash = (hash * 31 + dateKey.charCodeAt(i)) >>> 0;
  const pool = fallbackWords[5];
  return { dateKey, entry: pool[hash % pool.length], pool: pool.map(item => item.word) };
}

export function getAchievements(stats) {
  return [
    { id: "perfect", label: "First Perfect Solve", earned: (stats.perfectSolves || 0) >= 1 },
    { id: "daily5", label: "5-Day Streak", earned: (stats.bestDailyStreak || 0) >= 5 },
    { id: "master", label: "Word Master", earned: (stats.wins || 0) >= 10 },
    { id: "nohint", label: "No-Hint Champion", earned: (stats.noHintWins || 0) >= 1 },
    { id: "seven", label: "Seven-Letter Expert", earned: (stats.sevenLetterWins || 0) >= 1 }
  ];
}

export function trackEvent(name, meta = {}, storage = globalThis.localStorage) {
  try {
    const events = JSON.parse(storage?.getItem(ANALYTICS_KEY) || "[]");
    const next = [...(Array.isArray(events) ? events : []), { name, meta, at: Date.now() }].slice(-50);
    storage?.setItem(ANALYTICS_KEY, JSON.stringify(next));
    return next;
  } catch { return []; }
}

export function getAnalyticsSummary(storage = globalThis.localStorage) {
  try {
    const events = JSON.parse(storage?.getItem(ANALYTICS_KEY) || "[]");
    if (!Array.isArray(events)) return { total: 0, counts: {} };
    const counts = events.reduce((acc, e) => { acc[e.name] = (acc[e.name] || 0) + 1; return acc; }, {});
    return { total: events.length, counts };
  } catch { return { total: 0, counts: {} }; }
}

export function buildShareText({ mode, dateKey, guesses, answer, won, seconds, score }) {
  const header = mode === "daily" ? `Letter Loom Daily (${dateKey})` : `Letter Loom (${answer.length}-letter)`;
  const tries = won ? `${guesses.length}/${answer.length}` : `X/${answer.length}`;
  const grid = guesses.map(g => scoreGuess(g, answer).map(s => (s === "exact" ? "🟩" : s === "present" ? "🟨" : "⬜")).join("")).join("\n");
  return `${header} · ${tries} · ${seconds}s · ${score} pts\n${grid}`;
}
const keyboardRows = ["QWERTYUIOP", "ASDFGHJKL", ["ENTER", ..."ZXCVBNM", "DELETE"]];
const statusPriority = { absent: 1, present: 2, exact: 3 };
export const isCrazyGamesHost = (hostname) => /(^|\.)crazygames\.com$/i.test(hostname);

const state = {
  answer: "",
  wordLength: 5,
  guesses: [],
  current: "",
  pattern: "",
  round: 1,
  score: 0,
  streak: 0,
  seconds: 0,
  startedAt: 0,
  pauseStartedAt: 0,
  timerId: 0,
  locked: false,
  soundEnabled: true,
  platformMuted: false,
  theme: "dark",
  wordTheme: "classic",
  mode: "endless",
  dailyDateKey: "",
  lastRoundPoints: 0,
  colorblind: false,
  reducedMotion: false,
  recentWords: [],
  keyStates: {},
  hint: "",
  revealed: [],
  wordPool: [],
  stats: { ...defaultStats },
  sdkReady: false,
  gameplayActive: false,
  audioContext: null,
  loadToken: 0
};

const elements = {};

function loadStats() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && typeof saved === "object") state.stats = { ...defaultStats, ...saved };
  } catch { /* A blocked or corrupt local store should never block play. */ }
}

function saveStats() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state.stats)); } catch { /* Storage is optional. */ }
}

function loadRound() {
  try {
    const saved = normalizeSavedRound(JSON.parse(localStorage.getItem(ROUND_KEY)));
    if (saved) return saved;
    localStorage.removeItem(ROUND_KEY);
  } catch { /* A corrupt or blocked store starts a clean round. */ }
  return null;
}

function saveRound() {
  if (!state.answer) return;
  if (state.mode === "daily") { saveDailyState(false, false, 0); return; }
  try {
    localStorage.setItem(ROUND_KEY, JSON.stringify({
      wordLength: state.wordLength, answer: state.answer, guesses: state.guesses, current: state.current,
      round: state.round, score: state.score, streak: state.streak, startedAt: state.startedAt,
      hint: state.hint, revealed: state.revealed
    }));
  } catch { /* Round persistence is optional when storage is blocked. */ }
}

function clearSavedRound() {
  try { localStorage.removeItem(ROUND_KEY); } catch { /* Storage is optional. */ }
}

function saveDailyState(finished = false, won = false, points = 0) {
  if (state.mode !== "daily" || !state.dailyDateKey) return;
  try {
    localStorage.setItem(DAILY_KEY, JSON.stringify({
      dateKey: state.dailyDateKey,
      guesses: state.guesses,
      current: state.current,
      startedAt: state.startedAt,
      seconds: state.seconds,
      revealed: state.revealed,
      finished,
      won,
      points
    }));
  } catch { /* Daily persistence is optional. */ }
}

function loadDailyState(dateKey) {
  try {
    const saved = JSON.parse(localStorage.getItem(DAILY_KEY));
    if (saved && saved.dateKey === dateKey && Array.isArray(saved.guesses)) return saved;
  } catch { /* Storage is optional. */ }
  return null;
}

function applyPrefs() {
  if (document.documentElement?.dataset) {
    document.documentElement.dataset.colorblind = String(state.colorblind);
    document.documentElement.dataset.reducedMotion = String(state.reducedMotion);
  }
  if (elements.colorblindToggle) {
    elements.colorblindToggle.textContent = `Colorblind: ${state.colorblind ? "On" : "Off"}`;
    elements.colorblindToggle.setAttribute("aria-pressed", String(state.colorblind));
  }
  if (elements.motionToggle) {
    elements.motionToggle.textContent = `Reduced motion: ${state.reducedMotion ? "On" : "Off"}`;
    elements.motionToggle.setAttribute("aria-pressed", String(state.reducedMotion));
  }
}

function loadPrefs() {
  try {
    const saved = JSON.parse(localStorage.getItem(PREFS_KEY));
    if (saved && typeof saved === "object") {
      state.colorblind = Boolean(saved.colorblind);
      state.reducedMotion = Boolean(saved.reducedMotion);
    }
  } catch { /* Preferences are optional. */ }
  applyPrefs();
}

function savePrefs() {
  try { localStorage.setItem(PREFS_KEY, JSON.stringify({ colorblind: state.colorblind, reducedMotion: state.reducedMotion })); } catch { /* Optional. */ }
}

function applyTheme(theme) {
  state.theme = theme;
  document.documentElement.dataset.theme = theme;
  for (const btn of [elements.themeButton, elements.dashThemeButton]) {
    if (!btn) continue;
    btn.setAttribute("aria-label", `Switch to ${theme === "dark" ? "light" : "dark"} theme`);
    btn.title = `${theme === "dark" ? "Light" : "Dark"} theme`;
  }
  elements.themeColor.content = theme === "dark" ? "#14130F" : "#FDF9F1";
}

function loadTheme() {
  let saved;
  try { saved = localStorage.getItem(THEME_KEY); } catch { /* Use the system theme when storage is blocked. */ }
  applyTheme(saved === "dark" || saved === "light" ? saved : matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
}

function toggleTheme() {
  applyTheme(state.theme === "dark" ? "light" : "dark");
  try { localStorage.setItem(THEME_KEY, state.theme); } catch { /* Theme still works for this session. */ }
}

function randomIndex(length) {
  const random = globalThis.crypto?.getRandomValues
    ? crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296
    : Math.random();
  return Math.floor(random * length);
}

async function requestWords(parameters) {
  const query = new URLSearchParams(parameters);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    const response = await fetch(`${WORD_API}?${query}`, { signal: controller.signal });
    if (!response.ok) throw new Error(`Word service returned ${response.status}`);
    return response.json();
  } finally {
    clearTimeout(timeout);
  }
}

function loadRecentWords() {
  try {
    const saved = JSON.parse(localStorage.getItem(RECENT_KEY));
    if (Array.isArray(saved)) state.recentWords = saved.filter(w => typeof w === "string").slice(-MAX_RECENT);
  } catch { /* Storage is optional. */ }
}

function recordRecentWord(word) {
  if (!word) return;
  state.recentWords = [...state.recentWords.filter(w => w !== word), word].slice(-MAX_RECENT);
  try { localStorage.setItem(RECENT_KEY, JSON.stringify(state.recentWords)); } catch { /* Storage is optional. */ }
}

function pickFreshEntry(candidates) {
  const recentSet = new Set(state.recentWords);
  const fresh = candidates.filter(item => item.word !== state.answer && !recentSet.has(item.word));
  if (fresh.length) return fresh[randomIndex(fresh.length)];
  const notLast = candidates.filter(item => item.word !== state.answer);
  const pool = notLast.length ? notLast : candidates;
  return [...pool].sort((a, b) => state.recentWords.indexOf(a.word) - state.recentWords.indexOf(b.word))[0];
}

async function chooseAnswer(wordLength) {
  const start = WORD_STARTS[randomIndex(WORD_STARTS.length)];
  const levelName = levelFor(wordLength)?.name || "Medium";
  const minFreq = levelName === "Easy" ? 12 : levelName === "Hard" ? 1.5 : 5;

  try {
    const pattern = `${start}${"?".repeat(wordLength - 1)}`;
    const pool = parseWordResults(await requestWords({ sp: pattern, md: "df", max: "500" }), wordLength, minFreq).sort((a, b) => b.frequency - a.frequency);
    if (pool.length < 6) throw new Error("Word service returned too few matching words");
    const sliceStart = levelName === "Easy" ? 0 : levelName === "Hard" ? Math.floor(pool.length * 0.35) : Math.min(6, Math.floor(pool.length * 0.15));
    const sliceEnd = levelName === "Easy" ? Math.min(pool.length, 20) : levelName === "Hard" ? Math.min(pool.length, 90) : Math.min(pool.length, 45);
    const band = pool.slice(sliceStart, Math.max(sliceStart + 1, sliceEnd));
    return { entry: pickFreshEntry(band), pool: pool.map(({ word }) => word) };
  } catch (error) {
    console.warn("Online word service unavailable; using an offline word", error);
    const offlineWords = fallbackWords[wordLength];
    return { entry: pickFreshEntry(offlineWords), pool: offlineWords.map(({ word }) => word) };
  }
}

async function validateGuess(guess) {
  if (guess === state.answer || verifiedWords.has(guess) || state.wordPool.includes(guess)) return true;
  try {
    const valid = isMeaningfulWord(await requestWords({ sp: guess, md: "df", max: "10" }), guess);
    if (valid) verifiedWords.add(guess);
    return valid;
  } catch (error) {
    console.warn("Dictionary offline; using local word fallback", error);
    return /[aeiouy]/.test(guess);
  }
}

function buildBoard() {
  elements.board.replaceChildren();
  elements.board.style.setProperty("--word-length", state.wordLength);
  for (let row = 0; row < state.wordLength; row += 1) {
    const rowElement = document.createElement("div");
    rowElement.className = "board-row";
    rowElement.setAttribute("role", "row");
    for (let column = 0; column < state.wordLength; column += 1) {
      const tile = document.createElement("div");
      tile.className = "tile";
      tile.setAttribute("role", "gridcell");
      tile.setAttribute("aria-label", `Row ${row + 1}, letter ${column + 1}, empty`);
      rowElement.append(tile);
    }
    elements.board.append(rowElement);
  }
}

function buildKeyboard() {
  elements.keyboard.replaceChildren();
  keyboardRows.forEach((row) => {
    const rowElement = document.createElement("div");
    rowElement.className = "key-row";
    [...row].forEach((label) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `key${label.length > 1 ? " wide" : ""}`;
      button.dataset.key = label;
      button.textContent = label === "DELETE" ? "⌫" : label;
      button.setAttribute("aria-label", label === "DELETE" ? "Delete letter" : label);
      button.addEventListener("click", () => handleKey(label));
      rowElement.append(button);
    });
    elements.keyboard.append(rowElement);
  });
}

function renderSavedRound() {
  state.guesses.forEach((guess, rowIndex) => {
    const result = scoreGuess(guess, state.answer);
    [...elements.board.children[rowIndex].children].forEach((tile, column) => {
      tile.textContent = guess[column];
      tile.classList.add(result[column]);
      tile.setAttribute("aria-label", `${guess[column]}, ${result[column]}`);
      setKeyStatus(guess[column].toUpperCase(), result[column]);
    });
  });
}

export function fillRow(pattern, current) {
  return [...pattern.toLowerCase()].map((letter, i) => letter === "_" ? current[i] || "_" : letter).join("");
}

function updateBoard() {
  const currentRow = state.guesses.length;
  const letters = fillRow(state.pattern, state.current);
  [...elements.board.children[currentRow].children].forEach((tile, column) => {
    const fixed = state.pattern[column] !== "_";
    const letter = letters[column] === "_" ? "" : letters[column];
    const wasEmpty = !tile.textContent;
    tile.textContent = letter;
    tile.classList.toggle("exact", fixed);
    tile.classList.toggle("filled", !fixed && Boolean(letter));
    if (wasEmpty && letter && !fixed) {
      tile.classList.remove("pop");
      requestAnimationFrame(() => tile.classList.add("pop"));
    }
    tile.setAttribute("aria-label", `Row ${currentRow + 1}, letter ${column + 1}, ${letter || "empty"}${fixed ? ", correct" : ""}`);
  });
}

function updateHeader() {
  elements.round.textContent = state.round;
  elements.score.textContent = state.score.toLocaleString();
  elements.streak.textContent = state.streak;
  const level = levelFor(state.wordLength);
  const left = level.seconds - state.seconds;
  elements.timer.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
  elements.level.textContent = level.name;
  elements.attemptsLeft.textContent = state.wordLength - state.guesses.length;
  elements.wordLength.value = state.wordLength;
  elements.wordLengthCopy.textContent = `${state.wordLength}-letter`;
}

function updateStats() {
  elements.statPlayed.textContent = state.stats.played;
  elements.statWins.textContent = state.stats.wins;
  elements.statRate.textContent = `${state.stats.played ? Math.round(state.stats.wins / state.stats.played * 100) : 0}%`;
  elements.statBest.textContent = state.stats.bestStreak;
  elements.statScore.textContent = state.stats.bestScore.toLocaleString();
  if (elements.statFastest) elements.statFastest.textContent = Number.isInteger(state.stats.fastestSolve) ? `${state.stats.fastestSolve}s` : "—";
  if (elements.statAvgGuesses) elements.statAvgGuesses.textContent = state.stats.wins ? (state.stats.totalGuesses / state.stats.wins).toFixed(1) : "—";
  if (elements.statDailyStreak) elements.statDailyStreak.textContent = state.stats.dailyStreak || 0;
  if (elements.achievementsList) {
    elements.achievementsList.replaceChildren(...getAchievements(state.stats).map((ach) => {
      const span = document.createElement("span");
      span.className = `ach-badge${ach.earned ? " earned" : ""}`;
      span.textContent = `${ach.earned ? "✓ " : ""}${ach.label}`;
      return span;
    }));
  }
}

function showToast(message, isError = false) {
  elements.toast.textContent = message;
  elements.toast.className = `toast visible${isError ? " error" : ""}`;
  clearTimeout(showToast.timeout);
  showToast.timeout = setTimeout(() => { elements.toast.className = "toast"; }, 1800);
}

function updateHints() {
  const { pattern, remaining, next } = letterHints(state.answer, state.guesses, state.revealed);
  elements.hintText.hidden = !state.hint;
  elements.hintText.textContent = state.hint;
  state.pattern = pattern;
  if (pattern) updateBoard();
  elements.hintCount.textContent = `${remaining} left`;
  elements.hintButton.setAttribute("aria-label", `Reveal a letter. ${remaining} hints left`);
  elements.wordLength.disabled = elements.pauseButton.disabled = state.locked;
  elements.hintButton.disabled = state.locked || next < 0;
}

function useHint() {
  if (state.locked || !tick()) return;
  const { next } = letterHints(state.answer, state.guesses, state.revealed);
  if (next < 0) return;
  state.revealed.push(next);
  trackEvent("hint_used", { wordLength: state.wordLength });
  updateHints();
  showToast(`Letter ${next + 1} is ${state.answer[next].toUpperCase()}`);
  saveRound();
  playTone(520, .1);
}

function shakeRow() {
  const row = elements.board.children[state.guesses.length];
  row.classList.remove("shake");
  requestAnimationFrame(() => row.classList.add("shake"));
}

function playTone(frequency, duration = .07) {
  if (!state.soundEnabled || state.platformMuted) return;
  try {
    state.audioContext ||= new AudioContext();
    if (state.audioContext.state === "suspended") state.audioContext.resume();
    const oscillator = state.audioContext.createOscillator();
    const gain = state.audioContext.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(.055, state.audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(.001, state.audioContext.currentTime + duration);
    oscillator.connect(gain).connect(state.audioContext.destination);
    oscillator.start();
    oscillator.stop(state.audioContext.currentTime + duration);
  } catch { /* Sound is a progressive enhancement. */ }
}

function setKeyStatus(letter, status) {
  if ((statusPriority[state.keyStates[letter]] || 0) >= statusPriority[status]) return;
  state.keyStates[letter] = status;
  const key = elements.keyboard.querySelector(`[data-key="${letter}"]`);
  key.classList.remove("absent", "present", "exact");
  key.classList.add(status);
}

function revealGuess(guess, result) {
  const row = elements.board.children[state.guesses.length - 1];
  [...row.children].forEach((tile, index) => {
    setTimeout(async () => {
      if (window.gamePaused) await window.gamePaused;
      tile.classList.remove("filled");
      tile.classList.add("reveal", result[index]);
      tile.setAttribute("aria-label", `${guess[index]}, ${result[index]}`);
      setKeyStatus(guess[index].toUpperCase(), result[index]);
      playTone(result[index] === "exact" ? 620 : result[index] === "present" ? 470 : 300, .09);
    }, index * 160);
  });
}

function resumeAudio() {
  if (!document.querySelector("main").inert && state.audioContext?.state === "suspended") state.audioContext.resume();
}

async function safeInterstitialAd() {
  if (!window.GamePix?.interstitialAd) return;
  try {
    await Promise.race([
      window.GamePix.interstitialAd(),
      new Promise((resolve) => setTimeout(resolve, 6000))
    ]);
  } catch { /* Ad failure should not block gameplay. */ }
}

async function callSdk(method, ...args) {
  if (!state.sdkReady) return;
  try { await window.CrazyGames.SDK.game[method](...args); } catch (error) { console.warn(`CrazyGames ${method} failed`, error); }
}

function gameplayStart() {
  if (state.gameplayActive) return;
  state.gameplayActive = true;
  callSdk("gameplayStart");
}

function gameplayStop() {
  if (!state.gameplayActive) return;
  state.gameplayActive = false;
  callSdk("gameplayStop");
}

function openDialog(dialog) {
  if (dialog.open || (dialog !== elements.resultDialog && (state.locked || !tick()))) return;
  // Native modal dialogs make the platform toolbar inert.
  if (document.querySelector("script[data-game-id]")) {
    dialog.show();
    elements.main.inert = true;
  } else dialog.showModal();
  if (!state.locked && !state.pauseStartedAt) state.pauseStartedAt = Date.now();
  gameplayStop();
}

function closeDialog(dialog) {
  if (!dialog.open || window.gamePaused) return;
  elements.main.inert = false;
  dialog.close();
  if (!state.locked) {
    resumeTimer();
    gameplayStart();
  }
}

function finishRound(won, timedOut = false) {
  state.locked = true;
  state.loadToken += 1;
  elements.pauseButton.disabled = elements.hintButton.disabled = elements.wordLength.disabled = true;
  clearInterval(state.timerId);
  clearSavedRound();
  gameplayStop();
  state.stats.played += 1;
  let points = 0;

  if (won) {
    state.streak += 1;
    points = calculatePoints(state.guesses.length, state.seconds, state.streak - 1, levelFor(state.wordLength).seconds);
    state.score += points;
    state.stats.wins += 1;
    state.stats.totalGuesses = (state.stats.totalGuesses || 0) + state.guesses.length;
    if (state.guesses.length === 1) state.stats.perfectSolves = (state.stats.perfectSolves || 0) + 1;
    if (state.revealed.length === 0) state.stats.noHintWins = (state.stats.noHintWins || 0) + 1;
    if (state.wordLength === 7) state.stats.sevenLetterWins = (state.stats.sevenLetterWins || 0) + 1;
    state.stats.bestStreak = Math.max(state.stats.bestStreak, state.streak);
    const isNewBestScore = state.score > state.stats.bestScore;
    state.stats.bestScore = Math.max(state.stats.bestScore, state.score);
    const isFastest = !Number.isInteger(state.stats.fastestSolve) || state.seconds < state.stats.fastestSolve;
    if (isFastest) state.stats.fastestSolve = state.seconds;
    if (state.mode === "daily" && state.stats.lastDailyDate !== state.dailyDateKey) {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const yKey = getDailyChallenge(yesterday).dateKey;
      state.stats.dailyStreak = state.stats.lastDailyDate === yKey ? (state.stats.dailyStreak || 0) + 1 : 1;
      state.stats.bestDailyStreak = Math.max(state.stats.bestDailyStreak || 0, state.stats.dailyStreak);
      state.stats.lastDailyDate = state.dailyDateKey;
    }
    elements.board.children[state.guesses.length - 1]?.classList.add("win");
    elements.resultEyebrow.textContent = state.mode === "daily" ? "DAILY COMPLETE" : "WORD WOVEN";
    elements.resultTitle.textContent = state.guesses.length <= 3 ? "Masterful weaving!" : "Beautifully woven!";
    elements.resultCopy.textContent = `Solved in ${state.guesses.length} ${state.guesses.length === 1 ? "guess" : "guesses"} and ${state.seconds} seconds.`;
    elements.resultBadge.textContent = "✦";
    if (elements.resultRecord) elements.resultRecord.textContent = isNewBestScore ? "New Best!" : isFastest ? "Fastest!" : `Streak ${state.streak}`;
    if (reachedCelebrationMilestone(state.streak)) {
      callSdk("happytime");
      callSdk("reportGameCompletedPercentage", 100);
      window.GamePix?.happyMoment?.();
    }
    window.GamePix?.updateScore?.(state.score);
    [523, 659, 784].forEach((freq, i) => setTimeout(() => playTone(freq, .18), i * 85));
  } else {
    state.streak = 0;
    elements.resultEyebrow.textContent = state.mode === "daily" ? "DAILY MISSED" : "THREAD LOST";
    elements.resultTitle.textContent = timedOut ? "Time’s up!" : "So close!";
    elements.resultCopy.textContent = "A fresh word is ready when you are.";
    elements.resultBadge.textContent = "↻";
    if (elements.resultRecord) elements.resultRecord.textContent = "Streak 0";
    playTone(210, .3);
  }

  state.lastRoundPoints = points;
  if (elements.resultGuesses) elements.resultGuesses.textContent = `${won ? state.guesses.length : "X"}/${state.wordLength}`;
  if (elements.resultTime) elements.resultTime.textContent = `${Math.floor(state.seconds / 60)}:${String(state.seconds % 60).padStart(2, "0")}`;
  elements.resultAnswer.textContent = state.answer.toUpperCase();
  elements.resultPoints.textContent = `+${points}`;
  if (elements.nextRound) elements.nextRound.textContent = state.mode === "daily" ? "Play Endless" : "Weave another";
  saveDailyState(true, won, points);
  trackEvent(won ? "round_win" : "round_loss", { mode: state.mode, wordLength: state.wordLength, guesses: state.guesses.length, seconds: state.seconds });
  saveStats();
  updateHeader();
  updateStats();
  setTimeout(async () => {
    if (window.gamePaused) await window.gamePaused;
    openDialog(elements.resultDialog);
  }, 900);
}

async function submitGuess() {
  const token = state.loadToken;
  const guess = fillRow(state.pattern, state.current);
  if (guess.includes("_")) {
    showToast(`Enter ${state.wordLength} letters`, true);
    shakeRow();
    playTone(180);
    return;
  }
  state.locked = true;
  elements.wordLength.disabled = elements.pauseButton.disabled = elements.hintButton.disabled = true;
  showToast("Checking word…");

  try {
    const valid = await validateGuess(guess);
    if (token !== state.loadToken || !tick()) return;
    if (!valid) {
      state.locked = false;
      updateHints();
      showToast("Not a recognized English word", true);
      shakeRow();
      playTone(180);
      return;
    }
  } catch (error) {
    if (token !== state.loadToken || !tick()) return;
    console.warn("Unable to validate guess", error);
    state.locked = false;
    updateHints();
    showToast("Dictionary unavailable — try again", true);
    return;
  }

  const result = scoreGuess(guess, state.answer);
  state.guesses.push(guess);
  state.current = "";
  updateHeader();
  revealGuess(guess, result);

  const won = guess === state.answer;
  const lost = state.guesses.length === state.wordLength && !won;
  if (won || lost) {
    clearInterval(state.timerId);
    clearSavedRound();
  } else saveRound();
  setTimeout(async () => {
    if (window.gamePaused) await window.gamePaused;
    if (token !== state.loadToken) return;
    state.locked = won || lost;
    if (won || lost) finishRound(won);
    else updateHints();
  }, 880);
}

function handleKey(input) {
  resumeAudio();
  if (state.locked || document.querySelector("main").inert || document.querySelector("dialog[open]") || !tick()) return;
  const key = input.toUpperCase();
  if (key === "ENTER") return submitGuess();
  if (key === "DELETE" || key === "BACKSPACE") {
    let end = state.current.length - 1;
    while (end >= 0 && state.pattern[end] !== "_") end -= 1;
    if (end < 0) return;
    state.current = state.current.slice(0, end);
    playTone(260, .04);
    updateBoard();
    return saveRound();
  }
  if (/^[A-Z]$/.test(key)) {
    const row = fillRow(state.pattern, state.current);
    const blank = row.indexOf("_");
    if (blank < 0) return;
    state.current = row.slice(0, blank) + key.toLowerCase();
    playTone(390, .035);
    updateBoard();
    saveRound();
  }
}

function tick() {
  if (!state.startedAt || !state.answer) return true;
  const limit = levelFor(state.wordLength).seconds;
  const elapsed = (state.pauseStartedAt || Date.now()) - state.startedAt;
  const seconds = Math.max(0, Math.floor(elapsed / 1000));
  if (seconds === state.seconds) return true;
  state.seconds = Math.min(limit, seconds);
  if (state.seconds === limit) {
    finishRound(false, true);
    return false;
  }
  updateHeader();
  return true;
}

function startTimer() {
  state.startedAt ||= Date.now();
  if (document.querySelector("dialog[open]")) state.pauseStartedAt = Date.now();
  state.timerId = setInterval(tick, 1000);
}

function resumeTimer() {
  if (!state.pauseStartedAt) return;
  state.startedAt += Date.now() - state.pauseStartedAt;
  state.pauseStartedAt = 0;
  if (!state.locked) saveRound();
}

function restoreRound(saved) {
  Object.assign(state, saved, {
    pauseStartedAt: 0, locked: false, keyStates: {}, wordPool: []
  });
  state.loadToken += 1;
  buildBoard();
  buildKeyboard();
  renderSavedRound();
  updateHeader();
  updateHints();
  startTimer();
  showToast("Game restored");
  gameplayStart();
}

const themedWords = {
  animals: {
    3: [{ word: "fox", hint: "Clever bushy-tailed wild canine" }, { word: "owl", hint: "Nocturnal bird with keen night vision" }, { word: "bee", hint: "Pollinating insect that makes honey" }],
    4: [{ word: "wolf", hint: "Pack-hunting wild ancestor of dogs" }, { word: "frog", hint: "Amphibian famous for leaping and croaking" }, { word: "deer", hint: "Graceful forest mammal with antlers" }],
    5: [{ word: "otter", hint: "Playful aquatic mammal that floats on its back" }, { word: "eagle", hint: "Soaring bird of prey with sharp talons" }, { word: "whale", hint: "Largest ocean mammal" }],
    6: [{ word: "falcon", hint: "Fast-diving bird of prey" }, { word: "monkey", hint: "Agile tree-dwelling primate" }, { word: "turtle", hint: "Reptile protected by a hard shell" }],
    7: [{ word: "dolphin", hint: "Intelligent ocean mammal that uses echolocation" }, { word: "penguin", hint: "Flightless tuxedo-patterned seabird" }, { word: "panther", hint: "Stealthy dark-coated big cat" }]
  },
  space: {
    3: [{ word: "sun", hint: "The star at the center of our solar system" }, { word: "sky", hint: "The expanse of atmosphere above Earth" }, { word: "orb", hint: "A spherical celestial body" }],
    4: [{ word: "moon", hint: "Earth's natural rocky satellite" }, { word: "star", hint: "Luminous sphere of plasma in space" }, { word: "mars", hint: "The fourth, red-tinted planet from the Sun" }],
    5: [{ word: "orbit", hint: "Curved gravitational path around a star or planet" }, { word: "comet", hint: "Icy visitor that grows a glowing tail near the Sun" }, { word: "lunar", hint: "Relating to the Moon" }],
    6: [{ word: "planet", hint: "Large world orbiting a star" }, { word: "rocket", hint: "Launch vehicle powered by thrust" }, { word: "nebula", hint: "Giant glowing cloud of cosmic dust and gas" }],
    7: [{ word: "eclipse", hint: "Alignment where one celestial body shadows another" }, { word: "gravity", hint: "Force pulling mass together across space" }, { word: "horizon", hint: "Line where sky appears to meet ground" }]
  },
  food: {
    3: [{ word: "tea", hint: "Warm brewed beverage made from steeped leaves" }, { word: "pie", hint: "Baked dish with a flaky pastry crust" }, { word: "oat", hint: "Nutritious grain used in porridge" }],
    4: [{ word: "cake", hint: "Sweet frosted dessert for celebrations" }, { word: "mint", hint: "Cool aromatic herb used in teas and sweets" }, { word: "soup", hint: "Warm liquid dish simmered in a pot" }],
    5: [{ word: "bread", hint: "Baked staple made from flour and yeast" }, { word: "apple", hint: "Crisp orchard fruit, red or green" }, { word: "spice", hint: "Aromatic seasoning from seeds or bark" }],
    6: [{ word: "butter", hint: "Rich dairy spread churned from cream" }, { word: "cheese", hint: "Aged dairy food sliced or melted" }, { word: "pepper", hint: "Pungent spice or crisp garden vegetable" }],
    7: [{ word: "pancake", hint: "Flat griddle breakfast cake topped with syrup" }, { word: "avocado", hint: "Creamy green fruit with a large central pit" }, { word: "popcorn", hint: "Heated corn kernels that puff into a movie snack" }]
  },
  tech: {
    3: [{ word: "app", hint: "Software program built for a phone or computer" }, { word: "cpu", hint: "Central processor chip of a computer" }, { word: "bot", hint: "Automated software program" }],
    4: [{ word: "code", hint: "Instructions written in a programming language" }, { word: "byte", hint: "Unit of digital data made of eight bits" }, { word: "chip", hint: "Tiny silicon circuit powering electronics" }],
    5: [{ word: "pixel", hint: "Smallest single dot of color on a screen" }, { word: "cloud", hint: "Remote servers accessed over the internet" }, { word: "logic", hint: "Reasoning rules behind circuits and code" }],
    6: [{ word: "server", hint: "Computer that delivers data to other devices" }, { word: "router", hint: "Device directing network traffic" }, { word: "script", hint: "Lightweight program automating tasks" }],
    7: [{ word: "browser", hint: "Application used to explore websites" }, { word: "network", hint: "Interconnected group of computers" }, { word: "battery", hint: "Rechargeable power cell for portable devices" }]
  }
};
const verifiedWords = new Set([
  ...Object.values(fallbackWords).flatMap((words) => words.map(({ word }) => word)),
  ...Object.values(themedWords).flatMap((byLen) => Object.values(byLen).flatMap((words) => words.map(({ word }) => word)))
]);

async function newRound(lengths = levelFor(state.wordLength).lengths, mode = "endless") {
  state.mode = mode;
  state.wordLength = mode === "daily" ? 5 : lengths[randomIndex(lengths.length)];
  const loadToken = ++state.loadToken;
  const wordLength = state.wordLength;
  clearInterval(state.timerId);
  clearSavedRound();
  document.querySelectorAll("dialog[open]").forEach((dialog) => dialog.close());
  elements.main.inert = Boolean(window.gamePaused);
  state.answer = "";
  state.guesses = [];
  state.current = "";
  state.seconds = 0;
  state.startedAt = 0;
  state.pauseStartedAt = 0;
  state.locked = true;
  state.keyStates = {};
  state.hint = "";
  state.revealed = [];
  state.wordPool = [];
  buildBoard();
  buildKeyboard();
  updateHeader();
  updateHints();
  showToast(mode === "daily" ? "Loading today's puzzle…" : "Choosing a fresh word…");
  let entry, pool;
  if (mode === "daily") {
    const daily = getDailyChallenge();
    state.dailyDateKey = daily.dateKey;
    entry = daily.entry;
    pool = daily.pool;
    const savedDaily = loadDailyState(daily.dateKey);
    if (savedDaily) {
      state.answer = entry.word;
      state.hint = entry.hint;
      state.wordPool = pool;
      state.guesses = savedDaily.guesses;
      state.current = savedDaily.current || "";
      state.revealed = savedDaily.revealed || [];
      state.seconds = savedDaily.seconds || 0;
      state.startedAt = savedDaily.startedAt || Date.now();
      if (elements.modeBadge) elements.modeBadge.textContent = `DAILY · ${state.dailyDateKey}`;
      renderSavedRound();
      updateHeader();
      updateHints();
      if (savedDaily.finished) {
        state.locked = true;
        elements.resultAnswer.textContent = state.answer.toUpperCase();
        elements.resultPoints.textContent = `+${savedDaily.points || 0}`;
        elements.resultEyebrow.textContent = "DAILY COMPLETE";
        elements.resultTitle.textContent = savedDaily.won ? "Already woven today!" : "Today's daily complete";
        elements.resultCopy.textContent = "Come back tomorrow (UTC) for a new daily word.";
        openDialog(elements.resultDialog);
      } else {
        state.locked = false;
        startTimer();
        showToast("Daily progress restored");
      }
      return;
    }
  } else {
    state.dailyDateKey = "";
    const themedPool = themedWords[state.wordTheme]?.[wordLength];
    if (themedPool?.length) {
      entry = pickFreshEntry(themedPool);
      pool = themedPool.map(item => item.word);
    } else {
      ({ entry, pool } = await chooseAnswer(wordLength));
    }
  }
  if (elements.modeBadge) {
    elements.modeBadge.textContent = mode === "daily" ? `DAILY · ${state.dailyDateKey}` : "ENDLESS";
  }
  if (window.gamePaused) await window.gamePaused;
  if (loadToken !== state.loadToken) return;
  state.answer = entry.word;
  if (mode !== "daily") recordRecentWord(entry.word);
  state.hint = entry.hint;
  state.wordPool = pool;
  state.locked = false;
  updateHints();
  showToast(state.stats.played === 0 ? "Clue ready — type or tap letters!" : "Word ready");
  startTimer();
  trackEvent("round_start", { mode, wordLength: state.wordLength });
  if (mode !== "daily") saveRound();
  if (!document.querySelector("dialog[open]")) gameplayStart();
}

function abandonRound() {
  if (!state.guesses.length && !state.current) return newRound();
  state.stats.played += 1;
  state.streak = 0;
  saveStats();
  state.round += 1;
  newRound();
}

function resetGame() {
  state.score = 0;
  state.streak = 0;
  state.round = 1;
  clearSavedRound();
  newRound();
  showToast("Game restarted · Score reset");
}

function resetStats() {
  state.stats = { ...defaultStats };
  saveStats();
  updateStats();
  document.querySelector("#home-wins").textContent = state.stats.wins;
  document.querySelector("#home-streak").textContent = state.stats.bestStreak;
  document.querySelector("#home-score").textContent = state.stats.bestScore;
  showToast("All stats reset");
}

function returnToDashboard() {
  clearInterval(state.timerId);
  state.pauseStartedAt = 0;
  callSdk("gameplayStop");
  document.querySelector("#home-wins").textContent = state.stats.wins;
  document.querySelector("#home-streak").textContent = state.stats.bestStreak;
  document.querySelector("#home-score").textContent = state.stats.bestScore;
  document.querySelector(".play-area").hidden = true;
  document.querySelector(".topbar").hidden = true;
  document.querySelector("#dashboard").hidden = false;
}

function syncSoundButtons() {
  const muted = !state.soundEnabled || state.platformMuted;
  for (const btn of [elements.soundButton, elements.dashSoundButton]) {
    if (!btn) continue;
    btn.classList.toggle("is-muted", muted);
    btn.setAttribute("aria-label", state.soundEnabled ? "Mute sound" : "Turn sound on");
    btn.disabled = state.platformMuted;
    btn.title = state.platformMuted ? "Sound muted by platform settings" : "Sound";
  }
}

function toggleSound() {
  state.soundEnabled = !state.soundEnabled;
  syncSoundButtons();
  if (state.soundEnabled) playTone(520);
}

async function initializeSdk() {
  if (window.GamePix) {
    window.GamePix.soundOff = () => {
      state.platformMuted = true;
      state.audioContext?.suspend();
      syncSoundButtons();
    };
    window.GamePix.soundOn = () => {
      state.platformMuted = false;
      resumeAudio();
      syncSoundButtons();
    };
    window.GamePix.pause = () => {
      state.audioContext?.suspend();
      if (state.startedAt && !state.pauseStartedAt) state.pauseStartedAt = Date.now();
      if (!state.locked && elements.pauseDialog && !elements.pauseDialog.open) openDialog(elements.pauseDialog);
    };
    window.GamePix.resume = () => {
      if (elements.pauseDialog?.open) closeDialog(elements.pauseDialog);
      else { resumeAudio(); resumeTimer(); }
    };
    window.GamePix.loaded?.();
  }
  if (!isCrazyGamesHost(location.hostname)) return;
  try {
    await new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://sdk.crazygames.com/crazygames-sdk-v3.js";
      script.onload = resolve;
      script.onerror = reject;
      document.head.append(script);
    });
    await window.CrazyGames.SDK.init();
    state.sdkReady = window.CrazyGames.SDK.environment !== "disabled";
    if (!state.sdkReady) return;
    const applySettings = (settings = {}) => {
      state.platformMuted = Boolean(settings.muteAudio);
      syncSoundButtons();
    };
    applySettings(window.CrazyGames.SDK.game.settings);
    window.CrazyGames.SDK.game.addSettingsChangeListener(applySettings);
    if (state.gameplayActive) callSdk("gameplayStart");
  } catch (error) { console.warn("CrazyGames SDK unavailable; continuing in standalone mode", error); }
}

function cacheElements() {
  Object.assign(elements, {
    main: document.querySelector("main"), pauseButton: document.querySelector("#pause-button"), pauseDialog: document.querySelector("#pause-dialog"), mobileInput: document.querySelector("#mobile-key-input"),
    board: document.querySelector("#board"), keyboard: document.querySelector("#keyboard"), toast: document.querySelector("#toast"), hintButton: document.querySelector("#hint-button"), hintCount: document.querySelector("#hint-count"), hintText: document.querySelector("#hint-text"),
    level: document.querySelector("#level"), round: document.querySelector("#round-number"), score: document.querySelector("#score"), streak: document.querySelector("#streak"), timer: document.querySelector("#timer"), attemptsLeft: document.querySelector("#attempts-left"), wordLength: document.querySelector("#word-length"), wordLengthCopy: document.querySelector("#word-length-copy"),
    soundButton: document.querySelector("#sound-button"), dashSoundButton: document.querySelector("#dash-sound-button"), themeButton: document.querySelector("#theme-button"), dashThemeButton: document.querySelector("#dash-theme-button"), themeColor: document.querySelector("#theme-color"), helpDialog: document.querySelector("#help-dialog"), statsDialog: document.querySelector("#stats-dialog"), resultDialog: document.querySelector("#result-dialog"),
    statPlayed: document.querySelector("#stat-played"), statWins: document.querySelector("#stat-wins"), statRate: document.querySelector("#stat-rate"), statBest: document.querySelector("#stat-best"), statScore: document.querySelector("#stat-score"), statAvgGuesses: document.querySelector("#stat-avg-guesses"), statFastest: document.querySelector("#stat-fastest"), statDailyStreak: document.querySelector("#stat-daily-streak"), achievementsList: document.querySelector("#achievements-list"), colorblindToggle: document.querySelector("#colorblind-toggle"), motionToggle: document.querySelector("#motion-toggle"),
    modeBadge: document.querySelector("#mode-badge"), nextRound: document.querySelector("#next-round"),
    resultBadge: document.querySelector("#result-badge"), resultEyebrow: document.querySelector("#result-eyebrow"), resultTitle: document.querySelector("#result-title"), resultCopy: document.querySelector("#result-copy"), resultAnswer: document.querySelector("#result-answer"), resultPoints: document.querySelector("#result-points"),
    resultGuesses: document.querySelector("#result-guesses"), resultTime: document.querySelector("#result-time"), resultRecord: document.querySelector("#result-record")
  });
}

function bindEvents() {
  if (bindEvents.done) return;
  bindEvents.done = true;
  document.addEventListener("keydown", (event) => {
    const dialog = document.querySelector("dialog[open]");
    if (dialog) {
      if (event.key === "Escape") {
        event.preventDefault();
        if (dialog !== elements.resultDialog) closeDialog(dialog);
      }
      return;
    }
    if (event.target instanceof HTMLSelectElement || event.target instanceof HTMLAnchorElement) return;
    if (event.target === elements.hintButton && /^[a-z]$/i.test(event.key)) elements.hintButton.blur();
    if (event.key === "Enter" && event.target instanceof HTMLButtonElement && event.target.matches(":focus-visible")) return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.target === elements.mobileInput && event.key !== "Enter" && event.key !== "Backspace") return;
    if (event.key === "Enter" || event.key === "Backspace" || /^[a-z]$/i.test(event.key)) {
      event.preventDefault();
      handleKey(event.key);
    }
  });
  elements.board.addEventListener("click", () => {
    if (!state.locked && !document.querySelector("dialog[open]")) elements.mobileInput?.focus({ preventScroll: true });
  });
  elements.mobileInput?.addEventListener("beforeinput", (event) => {
    if (event.inputType === "deleteContentBackward") {
      event.preventDefault();
      handleKey("Backspace");
    }
  });
  elements.mobileInput?.addEventListener("input", () => {
    const letters = elements.mobileInput.value.toUpperCase().replace(/[^A-Z]/g, "");
    elements.mobileInput.value = "";
    for (const letter of letters) handleKey(letter);
  });
  document.addEventListener("touchend", resumeAudio, { passive: true });
  elements.pauseButton.addEventListener("click", () => openDialog(elements.pauseDialog));
  document.querySelector("#help-button").addEventListener("click", () => openDialog(elements.helpDialog));
  document.querySelector("#stats-button").addEventListener("click", () => { updateStats(); openDialog(elements.statsDialog); });
  elements.soundButton.addEventListener("click", toggleSound);
  elements.themeButton.addEventListener("click", toggleTheme);
  elements.hintButton.addEventListener("click", useHint);
  elements.wordLength.addEventListener("change", () => {
    state.round += 1;
    newRound([Number(elements.wordLength.value)]);
  });
  elements.colorblindToggle?.addEventListener("click", () => {
    state.colorblind = !state.colorblind;
    applyPrefs();
    savePrefs();
  });
  elements.motionToggle?.addEventListener("click", () => {
    state.reducedMotion = !state.reducedMotion;
    applyPrefs();
    savePrefs();
  });
  document.querySelector("#share-result")?.addEventListener("click", async () => {
    const text = buildShareText({
      mode: state.mode,
      dateKey: state.dailyDateKey,
      guesses: state.guesses,
      answer: state.answer,
      won: state.guesses.includes(state.answer),
      seconds: state.seconds,
      score: state.lastRoundPoints
    });
    try {
      await navigator.clipboard.writeText(text);
      showToast("Result copied to clipboard");
    } catch {
      showToast("Copy unavailable on this device", true);
    }
  });
  document.querySelector("#next-round").addEventListener("click", async () => {
    closeDialog(elements.resultDialog);
    await window.betweenRounds?.();
    await safeInterstitialAd();
    state.round += 1;
    newRound();
  });
  document.querySelector("#stats-new-round").addEventListener("click", abandonRound);
  document.querySelector("#stats-reset")?.addEventListener("click", resetStats);
  document.querySelector("#pause-restart")?.addEventListener("click", async () => {
    await safeInterstitialAd();
    abandonRound();
  });
  document.querySelector("#pause-reset")?.addEventListener("click", resetGame);
  document.querySelector("#pause-menu")?.addEventListener("click", returnToDashboard);
  document.querySelectorAll("[data-close]").forEach((button) => button.addEventListener("click", () => closeDialog(document.querySelector(`#${button.dataset.close}`))));
  for (const dialog of [elements.pauseDialog, elements.helpDialog, elements.statsDialog, elements.resultDialog]) {
    dialog.addEventListener("cancel", event => {
      event.preventDefault();
      if (dialog !== elements.resultDialog) closeDialog(dialog);
    });
    if (dialog !== elements.resultDialog) dialog.addEventListener("click", event => {
      if (event.target === dialog) closeDialog(dialog);
    });
  }
}

if (typeof document !== "undefined") {
  cacheElements();
  loadTheme();
  loadPrefs();
  loadStats();
  loadRecentWords();
  elements.dashThemeButton?.addEventListener?.("click", toggleTheme);
  elements.dashSoundButton?.addEventListener?.("click", toggleSound);
  window.onPlatformPause?.(paused => {
    if (paused) {
      state.audioContext?.suspend();
      if (state.startedAt && !state.pauseStartedAt) state.pauseStartedAt = Date.now();
    } else {
      if (document.querySelector("dialog[open]")) {
        elements.main.inert = true;
        return;
      }
      resumeAudio();
      resumeTimer();
    }
  });
  const saved = loadRound();
  document.querySelector("#home-wins").textContent = state.stats.wins;
  document.querySelector("#home-streak").textContent = state.stats.bestStreak;
  document.querySelector("#home-score").textContent = state.stats.bestScore;
  const wordTheme = document.querySelector("#word-theme");
  if (wordTheme) {
    state.wordTheme = wordTheme.value || "classic";
    wordTheme.addEventListener?.("change", () => { state.wordTheme = wordTheme.value; });
  }
  const difficulty = document.querySelector("#difficulty");
  const start = document.querySelector("#start-game");
  if (saved) difficulty.value = levelFor(saved.wordLength).name;
  const syncDiffButtons = () => {
    document.querySelectorAll?.("[data-diff]")?.forEach?.((btn) => {
      const active = btn.dataset.diff === difficulty.value;
      btn.classList.toggle("selected", active);
      btn.setAttribute("aria-pressed", String(active));
    });
  };
  document.querySelectorAll?.("[data-pack]")?.forEach?.((btn) => {
    btn.addEventListener("click", () => {
      state.wordTheme = btn.dataset.pack;
      if (wordTheme) wordTheme.value = btn.dataset.pack;
      document.querySelectorAll("[data-pack]").forEach((b) => {
        const active = b === btn;
        b.classList.toggle("selected", active);
        b.setAttribute("aria-pressed", String(active));
      });
    });
  });
  document.querySelectorAll?.("[data-diff]")?.forEach?.((btn) => {
    btn.addEventListener("click", () => {
      difficulty.value = btn.dataset.diff;
      difficulty.dispatchEvent(new Event("change"));
      syncDiffButtons();
    });
  });
  syncDiffButtons();
  function refreshStart() {
    const active = loadRound();
    start.textContent = active && levelFor(active.wordLength).name === difficulty.value ? "Continue game" : "Start a round";
  }
  difficulty.addEventListener("change", refreshStart);
  refreshStart();
  const expiry = saved && setTimeout(refreshStart, saved.startedAt + levelFor(saved.wordLength).seconds * 1000 - Date.now());
  const dailyBtn = document.querySelector("#start-daily");
  const dailyStatus = document.querySelector("#daily-status");
  const refreshDaily = () => {
    if (!dailyStatus) return;
    const today = getDailyChallenge().dateKey;
    dailyStatus.textContent = state.stats.lastDailyDate === today
      ? `Solved today · ${state.stats.dailyStreak || 1}d streak`
      : "Play today's 5-letter word";
  };
  refreshDaily();
  dailyBtn?.addEventListener?.("click", () => {
    clearTimeout(expiry);
    document.querySelector("#dashboard").hidden = true;
    document.querySelector(".topbar").hidden = false;
    const puzzle = document.querySelector(".play-area");
    puzzle.hidden = false;
    bindEvents();
    newRound([5], "daily");
    puzzle.focus({ preventScroll: true });
  });
  start.addEventListener("click", () => {
    clearTimeout(expiry);
    const launch = () => {
      const savedRound = loadRound();
      const level = levels.find(item => item.name === difficulty.value);
      document.querySelector("#dashboard").hidden = true;
      document.querySelector(".topbar").hidden = false;
      const puzzle = document.querySelector(".play-area");
      puzzle.hidden = false;
      bindEvents();
      if (savedRound && state.wordTheme === "classic" && levelFor(savedRound.wordLength) === level) restoreRound(savedRound);
      else newRound(level.lengths);
      puzzle.focus({ preventScroll: true });
    };
    if (window.GamePix?.interstitialAd) window.GamePix.interstitialAd().catch(() => {}).finally(launch);
    else launch();
  });
  initializeSdk();
}
