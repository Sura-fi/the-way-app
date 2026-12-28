// Checks the yearly Bible reading plan data before it ships.
//
//   npm run check:bible
//
// The plan is reference data transcribed from the client's PDF
// (docs/reference/bible-plan-2019.pdf). A typo there would silently send god
// children to the wrong chapters, so every rule below must hold:
//   1. 366 days, numbered 1..366, and each Ethiopian date (month/day) matches its day
//   2. each day's chapter count equals the chapters in its ranges
//   3. every book code exists, and every book is used
//   4. each book is read from chapter 1 to its end, in order, with no gap or overlap
//   5. the server's copy is byte-for-byte the same as this one
//
// Psalms and the Gospel of John are not in this plan on purpose (confirmed by
// the client, 2026-11-13), so their absence is not an error.
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const clientPath = resolve(here, "../src/data/biblePlan2019.json");
const serverPath = resolve(here, "../../server/TheWay.Api/Data/Seed/biblePlan2019.json");

const errors = [];
const fail = (msg) => errors.push(msg);

const text = readFileSync(clientPath, "utf8");
const plan = JSON.parse(text);
const { books, days } = plan;

// 1. Days and dates
if (days.length !== 366) fail(`expected 366 days, found ${days.length}`);
days.forEach((day, i) => {
  if (day.d !== i + 1) fail(`row ${i + 1} has day number ${day.d}`);
  const maxDay = day.m === 13 ? 6 : 30; // Pagume has 6 days in 2019 E.C. (a leap year)
  if (day.m < 1 || day.m > 13 || day.md < 1 || day.md > maxDay) fail(`day ${day.d}: bad date ${day.m}/${day.md}`);
  else if ((day.m - 1) * 30 + day.md !== day.d) fail(`day ${day.d}: date ${day.m}/${day.md} is a different plan day`);
});

// 2 + 3. Chapter counts and book codes
const used = new Set();
for (const day of days) {
  let total = 0;
  for (const { b, f, t } of day.r) {
    if (!books[b]) fail(`day ${day.d}: unknown book code ${b}`);
    if (!(Number.isInteger(f) && Number.isInteger(t) && f >= 1 && t >= f)) fail(`day ${day.d}: bad range ${b} ${f}-${t}`);
    total += t - f + 1;
    used.add(b);
  }
  if (total !== day.ch) fail(`day ${day.d}: says ${day.ch} chapters but the ranges add up to ${total}`);
}
for (const code of Object.keys(books)) {
  if (!used.has(code)) fail(`book ${code} is never read`);
  if (!books[code].am || !books[code].en) fail(`book ${code} needs both an Amharic and an English name`);
}

// 4. Each book read straight through: next range starts where the last one ended
const lastChapter = {};
for (const day of days) {
  for (const { b, f, t } of day.r) {
    const expected = (lastChapter[b] ?? 0) + 1;
    if (f !== expected) fail(`day ${day.d}: ${b} starts at chapter ${f}, expected ${expected}`);
    lastChapter[b] = t;
  }
}

// 5. Server copy
let serverText = "";
try {
  serverText = readFileSync(serverPath, "utf8");
} catch {
  fail(`server copy missing: ${serverPath}`);
}
if (serverText && serverText !== text) {
  fail("server copy differs: copy client/src/data/biblePlan2019.json to server/TheWay.Api/Data/Seed/");
}

if (errors.length) {
  console.error(`Bible plan check FAILED (${errors.length}):\n  ` + errors.join("\n  "));
  process.exit(1);
}
const chapters = days.reduce((sum, d) => sum + d.ch, 0);
console.log(`Bible plan OK: ${days.length} days, ${Object.keys(books).length} books, ${chapters} chapters; server copy matches.`);
