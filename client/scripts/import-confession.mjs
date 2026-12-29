// Turns the confession questions spreadsheet into the app's question file.
//
//   npm run import:confession          content/confession/questions.csv → src/data/confession/questions.ts
//   npm run check:confession           fails if questions.ts is out of date with the CSV
//
// The content (questions, written by the client) is kept apart from the engine
// (the screens). New or corrected questions only need a new CSV: no code changes.
//
// ── The CSV ──
// Written by scripts/confession-from-docx.py from the client's document, or by
// hand. Save from Excel or Google Sheets as "CSV UTF-8" so Amharic survives.
// One row per question, in the order they are asked. Columns, in any order:
//   states          all | any of: single married servant (space- or comma-separated);
//                   "servant" questions are added for anyone who serves in the church,
//                   on top of Single or Married
//   category        marriage | service | god | neighbour | self (marriage and service: parts
//                   of their own, asked last; Single and Married each have the other three)
//   question_am/_en the item as asked; line breaks are kept (ሀ) ለ) ሐ))
//   refs_am/_en     Bible references separated by ";", the same number in both languages
// Optional columns (fill both languages or neither):
//   note_am/_en     a second line shown smaller under the question
//   support_am/_en  a caring line for a hard item, shown in a callout (where to find help)
//   summary_am/_en  how it reads in the person's list (default: the question itself)
//   topic_am/_en    a heading the list groups by
//   commandment_am/_en   the commandment it relates to
//   asks_duty       "yes" when the item asks whether a duty was done ("Have you kept…?"):
//                   the hints under the two answers are then worded for a yes/no question
//
// A state of life (or serving in the church) with no questions at all is shown as "coming soon".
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
// The states of life a person chooses between; each has the core three parts.
// "servant" is added on top of either, so it only needs its own part.
const BASE_STATES = ["single", "married"];
// The parts, in the order they are asked: "marriage" (married people only) and
// "service" (church servants only) are parts of their own, after the core three.
// Same order as CATEGORIES in src/lib/confession.ts.
const CATEGORIES = ["god", "neighbour", "self", "marriage", "service"];
const CORE = ["god", "neighbour", "self"];
const COLUMNS = ["states", "category", "question_am", "question_en", "refs_am", "refs_en"];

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

// Spaces tidied; single line breaks kept (items with ሀ) ለ) ሐ) parts)
const clean = (s) =>
  (s ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t\u00a0]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{2,}/g, "\n")
    .trim();
const counters = Object.fromEntries(CATEGORIES.map((c) => [c, 0]));
const questions = [];

rows.forEach((cells, i) => {
  const line = i + 2; // +1 for the header, +1 because spreadsheets count from 1
  const get = (name) => (name in col ? clean(cells[col[name]]) : ""); // missing optional column = empty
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
  const question = pair("question");
  const note = pair("note", false);
  const support = pair("support", false);
  const summary = pair("summary", false);
  const topic = pair("topic", false);
  const commandment = pair("commandment", false);
  const asksDuty = get("asks_duty").toLowerCase();
  if (asksDuty && asksDuty !== "yes") errors.push(`${where}: asks_duty is "yes" or empty, not "${asksDuty}"`);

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
    ...(topic.en ? { topic } : {}),
    ...(commandment.en ? { commandment } : {}),
    question,
    ...(asksDuty === "yes" ? { asksDuty: true } : {}),
    ...(note.en ? { note } : {}),
    ...(support.en ? { support } : {}),
    summary: summary.en ? summary : question,
    refs: refsEn.map((en, k) => ({ en, am: refsAm[k] ?? "" })),
  });
});

// A state of life has no questions yet ("coming soon"), or questions in all three core parts
for (const state of BASE_STATES) {
  const own = questions.filter((q) => q.states.includes(state));
  if (own.length === 0) continue;
  for (const category of CORE) {
    if (!own.some((q) => q.category === category)) errors.push(`"${state}" has no "${category}" question`);
  }
}
if (!questions.length) errors.push("no questions at all");

// The prose (prayers, notice, steps, rules): the English must match the Amharic
// line for line, so each English line sits beside the right Amharic one.
const proseAm = JSON.parse(readFileSync(resolve(here, "../src/data/confession/prose.am.json"), "utf8"));
const proseEn = JSON.parse(readFileSync(resolve(here, "../src/data/confession/prose.en.json"), "utf8"));
(function sameShape(a, b, path) {
  if (typeof a === "string") {
    if (typeof b !== "string" || !b.trim()) errors.push(`prose.en.json ${path}: missing English`);
  } else if (Array.isArray(a)) {
    if (!Array.isArray(b) || b.length !== a.length) {
      errors.push(`prose.en.json ${path}: ${a.length} Amharic lines but ${Array.isArray(b) ? b.length : 0} English`);
    } else a.forEach((item, i) => sameShape(item, b[i], `${path}[${i}]`));
  } else {
    for (const key of Object.keys(a)) sameShape(a[key], b?.[key], path ? `${path}.${key}` : key);
  }
})(proseAm, proseEn, "");
if (errors.length) finish();

// Asked in category order (God → neighbour → self → marriage → service), CSV order within each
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
  const perState = STATES.map((s) => {
    const n = questions.filter((q) => q.states.includes(s)).length;
    return `${s} ${n || "coming soon"}`;
  }).join(", ");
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
