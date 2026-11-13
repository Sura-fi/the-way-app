// Turns the confession questions spreadsheet into the app's question file.
//
//   npm run import:confession          content/confession/questions.csv → src/data/confession/questions.ts
//   npm run check:confession           fails if questions.ts is out of date with the CSV
//
// The content (questions, written by the client) is kept apart from the engine
// (the screens). New or corrected questions only need a new CSV: no code changes.
//
// ── The CSV ──
// Save from Excel or Google Sheets as "CSV UTF-8" so Amharic survives.
// One row per question, in the order they are asked. Columns:
//   states          all | any of: single married servant (space- or comma-separated)
//   category        god | neighbour | self
//   topic_en/_am    short heading the list groups by ("Prayer" / "ጸሎት")
//   commandment_en/_am   optional: the commandment it relates to
//   question_en/_am the question ("Have you…?")
//   summary_en/_am  how it reads in the person's list ("I have…")
//   refs_en/_am     Bible references separated by ";", the same number in both languages
//
// Each import gets a new CONTENT_VERSION (a hash of the content). Any session
// on a phone made with different questions is then discarded, so an answer can
// never end up attached to the wrong question.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const csvPath = resolve(here, "../content/confession/questions.csv");
const outPath = resolve(here, "../src/data/confession/questions.ts");
const checkOnly = process.argv.includes("--check");

const STATES = ["single", "married", "servant"];
const CATEGORIES = ["god", "neighbour", "self"];
const COLUMNS = [
  "states", "category", "topic_en", "topic_am", "commandment_en", "commandment_am",
  "question_en", "question_am", "summary_en", "summary_am", "refs_en", "refs_am",
];

/** RFC 4180 CSV: quoted fields may hold commas, quotes ("") and newlines. */
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); rows.push(row); row = []; field = "";
    } else field += c;
  }
  if (field !== "" || row.length > 0) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((cell) => cell.trim() !== ""));
}

const errors = [];
const text = readFileSync(csvPath, "utf8").replace(/^﻿/, ""); // Excel's BOM
const [header, ...rows] = parseCsv(text);
const col = Object.fromEntries(header.map((name, i) => [name.trim(), i]));
for (const name of COLUMNS) if (!(name in col)) errors.push(`missing column "${name}"`);
if (errors.length) finish();

const clean = (s) => (s ?? "").replace(/\s+/g, " ").trim();
const counters = Object.fromEntries(CATEGORIES.map((c) => [c, 0]));
const questions = [];

rows.forEach((cells, i) => {
  const line = i + 2; // +1 for the header, +1 because spreadsheets count from 1
  const get = (name) => clean(cells[col[name]]);
  const where = `row ${line}`;

  const rawStates = get("states").toLowerCase();
  const states = rawStates === "all" ? [...STATES] : rawStates.split(/[\s,]+/).filter(Boolean);
  if (states.length === 0) errors.push(`${where}: "states" is empty`);
  for (const s of states) if (!STATES.includes(s)) errors.push(`${where}: unknown state "${s}"`);

  const category = get("category").toLowerCase();
  if (!CATEGORIES.includes(category)) errors.push(`${where}: unknown category "${category}"`);

  const pair = (name, required = true) => {
    const value = { am: get(`${name}_am`), en: get(`${name}_en`) };
    if (required && (!value.am || !value.en)) errors.push(`${where}: ${name}_am and ${name}_en are both required`);
    if (!required && !value.am !== !value.en) errors.push(`${where}: fill both ${name}_am and ${name}_en, or neither`);
    return value;
  };
  const topic = pair("topic");
  const commandment = pair("commandment", false);
  const question = pair("question");
  const summary = pair("summary");

  const split = (s) => s.split(";").map(clean).filter(Boolean);
  const refsEn = split(get("refs_en"));
  const refsAm = split(get("refs_am"));
  if (refsEn.length !== refsAm.length) {
    errors.push(`${where}: ${refsEn.length} English but ${refsAm.length} Amharic references`);
  }

  if (!CATEGORIES.includes(category)) return;
  counters[category] += 1;
  questions.push({
    id: `${category}-${String(counters[category]).padStart(2, "0")}`,
    states: STATES.filter((s) => states.includes(s)),
    category,
    topic,
    ...(commandment.en ? { commandment } : {}),
    question,
    summary,
    refs: refsEn.map((en, k) => ({ en, am: refsAm[k] ?? "" })),
  });
});

// Every state needs at least one question in every category
for (const state of STATES) {
  for (const category of CATEGORIES) {
    if (!questions.some((q) => q.category === category && q.states.includes(state))) {
      errors.push(`no "${category}" question for "${state}"`);
    }
  }
}
if (errors.length) finish();

// Asked in category order (God → neighbour → self), CSV order within each
questions.sort((a, b) => CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category));

const body = JSON.stringify(questions, null, 2);
const version = createHash("sha256").update(body).digest("hex").slice(0, 12);
const output = `// GENERATED by scripts/import-confession.mjs from content/confession/questions.csv.
// Don't edit by hand: change the CSV, then run \`npm run import:confession\`.
import type { ConfessionQuestion } from "./types";

/** Changes whenever the questions change; older sessions on phones are then discarded. */
export const CONTENT_VERSION = "${version}";

export const QUESTIONS: ConfessionQuestion[] = ${body};
`;

if (checkOnly) {
  let current = "";
  try { current = readFileSync(outPath, "utf8"); } catch { /* missing */ }
  if (current !== output) errors.push("src/data/confession/questions.ts is out of date: run npm run import:confession");
  finish(`Confession questions OK: ${questions.length} questions, version ${version}.`);
} else {
  writeFileSync(outPath, output);
  const perState = STATES.map((s) => `${s} ${questions.filter((q) => q.states.includes(s)).length}`).join(", ");
  finish(`Wrote ${questions.length} questions (${perState}), version ${version}.`);
}

function finish(ok) {
  if (errors.length) {
    console.error(`Confession questions: ${errors.length} problem(s)\n  - ${errors.join("\n  - ")}`);
    process.exit(1);
  }
  console.log(ok);
  process.exit(0);
}
