#!/usr/bin/env python3
"""Turns the client's confession document into the planner's content files.

    python3 scripts/confession-from-docx.py           write the content files
    python3 scripts/confession-from-docx.py --dump    print what was read (to check the document's shape)

Source: content/confession/source/confession.docx, a snapshot of the client's
Google Doc (File > Download > Microsoft Word, or the Doc's export?format=docx
link). When the client edits the Doc, download it again over this file and
re-run: git then shows exactly what changed. Nothing here fetches from the network.

The document's shape (checked below, so a changed document can't import silently wrong):
  * prose first: the notice, the four steps, the rules of confession, the
    prayer before confession and three Psalms;
  * three parts (God, neighbour, self), found by their heading's text, each
    item a one-row table:
      left cell   "☐ statement", then optionally a second paragraph (a note)
      right cell  "መጽሐፍ ቅዱስ" and the Bible references (may be empty);
  * prose last: the personal-note prompts, the prayer after confession, three
    Psalms and the closing line.

The list is for Single and Married alike. Two parts came separately, each in a
CSV of its own, and are asked first:
  * married people's part, content/confession/married.csv (the client sent it as
    a screenshot, source/married.jpg);
  * church servants' part, content/confession/servants.csv (taken on 2026-12-26
    from the client's Google Doc, a conversion of their PDF, and proofread; the
    Doc's other text matched this document, but its layout can't be read here).

Writes:
  content/confession/questions.csv   one row per item (Amharic from the document;
                                     English kept from the previous CSV for rows
                                     whose Amharic is unchanged)
  src/data/confession/prose.am.json  the prose, by section (notice, steps, rules, prayers,
                                     Psalms); prose.en.json beside it is the hand-written
                                     English with the same shape
  content/confession/refs-to-check.txt   references that can't be right, with their item (for the client)

Before writing, the changes the client approved on top of their document are
applied from content/confession/corrections.json (typo fixes, removed repeats,
support lines, Bible references). The document snapshot itself is never edited.
servants.csv also says which items ask whether a duty was done (asks_duty: yes),
so the app words the answers for a yes/no question.
Then run `npm run import:confession` to regenerate src/data/confession/questions.ts.

Standard library only (a .docx is a zip of XML files).
"""
import csv
import io
import json
import re
import sys
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "content/confession/source/confession.docx"
CSV_PATH = ROOT / "content/confession/questions.csv"
PROSE_PATH = ROOT / "src/data/confession/prose.am.json"
REFS_REPORT = ROOT / "content/confession/refs-to-check.txt"
CORRECTIONS = ROOT / "content/confession/corrections.json"
MARRIED = ROOT / "content/confession/married.csv"
SERVANTS = ROOT / "content/confession/servants.csv"
# The parts that came separately: who gets them (the CSV's "states") and their name in reports
EXTRA_PARTS = {"marriage": ("married", "Married part"), "service": ("servant", "Servants' part")}

W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
CATEGORIES = ["god", "neighbour", "self"]  # the document's parts, in order
# A part heading: its style (Word's "Heading 2", or "3" in the revised document)
# and the start of its text
HEADING_STYLES = {"Heading2", "3"}
PART_TITLES = {"god": "በእግዚአብሔር ላይ", "neighbour": "በባልንጀራ ላይ", "self": "በራስ ላይ"}
EXPECTED = {"god": 25, "neighbour": 69, "self": 29}  # the revised document received 2026-12-22
REFS_HEADING = "መጽሐፍ ቅዱስ"


# ── Reading the document ─────────────────────────────────────────────────────

def paragraph(p):
    """A paragraph's text (line breaks kept), its style, and whether it's all bold."""
    parts, bold_runs, runs = [], 0, 0
    for r in p.iter(f"{W}r"):
        text = ""
        for node in r:
            if node.tag == f"{W}t":
                text += node.text or ""
            elif node.tag == f"{W}br":
                text += "\n"
            elif node.tag == f"{W}tab":
                text += " "
        if text.strip():
            runs += 1
            rpr = r.find(f"{W}rPr")
            b = rpr.find(f"{W}b") if rpr is not None else None
            if b is not None and b.get(f"{W}val") not in ("0", "false"):
                bold_runs += 1
        parts.append(text)
    style = p.find(f"{W}pPr/{W}pStyle")
    return {
        "text": tidy("".join(parts)),
        "style": style.get(f"{W}val") if style is not None else "",
        "bold": runs > 0 and bold_runs == runs,
    }


def tidy(text):
    """Spaces tidied (incl. no-break spaces), single line breaks kept."""
    text = text.replace(" ", " ")
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r" *\n *", "\n", text)
    text = re.sub(r"\n{2,}", "\n", text)
    return text.strip()


def blocks(path):
    """The document body in order: ("p", paragraph) or ("table", [cells → [paragraphs]])."""
    with zipfile.ZipFile(path) as z:
        root = ET.fromstring(z.read("word/document.xml"))
    for child in root.find(f"{W}body"):
        if child.tag == f"{W}p":
            yield "p", paragraph(child)
        elif child.tag == f"{W}tbl":
            rows = child.findall(f"{W}tr")
            cells = [[paragraph(p) for p in tc.findall(f"{W}p")] for tc in rows[0].findall(f"{W}tc")]
            yield "table", {"rows": len(rows), "cells": cells}


# ── Bible references ─────────────────────────────────────────────────────────

# Amharic book abbreviations used in the document → English name and chapter count
BOOKS = {
    "ዘፍ": ("Genesis", 50), "ዘፀ": ("Exodus", 40), "ዘጸ": ("Exodus", 40), "ዘጻ": ("Exodus", 40), "ዘጽ": ("Exodus", 40),
    "ዘሌ": ("Leviticus", 27), "ሌዋ": ("Leviticus", 27), "ዘሌዋ": ("Leviticus", 27),
    "ዘኁ": ("Numbers", 36), "ዘኊ": ("Numbers", 36), "ዘዳ": ("Deuteronomy", 34), "ኢያ": ("Joshua", 24),
    "1 ሳሙ": ("1 Samuel", 31), "1 ዜና": ("1 Chronicles", 29), "2 ዜና": ("2 Chronicles", 36),
    "ዕዝ": ("Ezra", 10), "መዝ": ("Psalms", 150), "ምሳ": ("Proverbs", 31), "መክ": ("Ecclesiastes", 12),
    "ኢሳ": ("Isaiah", 66), "ኤር": ("Jeremiah", 52), "ሕዝ": ("Ezekiel", 48), "ኢል": ("Joel", 3), "ኢዩ": ("Joel", 3),
    "ዘካ": ("Zechariah", 14), "ሚል": ("Malachi", 4),
    "ማቴ": ("Matthew", 28), "ማር": ("Mark", 16), "ሉቃ": ("Luke", 24), "ዮሐ": ("John", 21),
    "ሐዋ": ("Acts", 28), "ሮሜ": ("Romans", 16), "1 ቆሮ": ("1 Corinthians", 16), "2 ቆሮ": ("2 Corinthians", 13),
    "1 ቆር": ("1 Corinthians", 16), "2 ቆር": ("2 Corinthians", 13),
    "ገላ": ("Galatians", 6), "ኤፌ": ("Ephesians", 6), "ፊሊ": ("Philippians", 4), "ፊልጵ": ("Philippians", 4),
    "ቆላ": ("Colossians", 4),
    "1 ተሰ": ("1 Thessalonians", 5), "2 ተሰ": ("2 Thessalonians", 3), "1 ጢሞ": ("1 Timothy", 6),
    "2 ጢሞ": ("2 Timothy", 4), "ቲቶ": ("Titus", 3), "ዕብ": ("Hebrews", 13), "ያዕ": ("James", 5),
    "1 ጴጥ": ("1 Peter", 5), "2 ጴጥ": ("2 Peter", 3), "1 ዮሐ": ("1 John", 5), "3 ዮሐ": ("3 John", 1),
    "ይሁ": ("Jude", 1), "ራእ": ("Revelation", 22), "ራዕ": ("Revelation", 22),
}
LETTER = "ሀ-ፚ"  # Ethiopic syllables (not the punctuation ፡ ፣ ፤)
REF = re.compile(
    rf"^(?P<book>(?:[123]\s*(?:ኛ\s*)?)?[{LETTER}]+)\s*[፡:]?\s*(?P<ch>\d+)\s*[፡:፥]\s*(?P<vs>[\d\s\-–,]+)$"
)


# Verse counts for chapters the document cites past their end (checked by hand,
# 2026-11-21). Other chapters are only checked against the book's chapter count.
VERSES = {
    ("Matthew", 3): 17, ("Matthew", 8): 34, ("Mark", 2): 28,
    ("Galatians", 2): 21, ("Galatians", 5): 26, ("Ephesians", 6): 24,
}

# Books that come in numbered parts: "1 ቆሮ", "2 ጢሞ", "3 ዮሐ"
NUMBERED = {name.split(" ", 1)[1] for name in BOOKS if name[0] in "123"}


def starts_numbered_book(text):
    m = re.match(rf"([123])\s*(?:ኛ\s*)?([{LETTER}]+)", text)
    return bool(m) and m[2] in NUMBERED


def split_refs(text):
    """
    The references in a cell. The document separates them with ፤ ፣ ; or a new
    line, but also writes ፤ for chapter:verse ("ፊሊ 2፤3-4"), sometimes leaves the
    separator out ("ዮሐ 14፡6 ምሳ3፡5"), and adds verses of the same chapter on
    their own ("ኤፌ 4፡25፣ 29 ማር 2፡42").
    """
    text = text.replace(REFS_HEADING, "")
    text = re.sub(rf"([{LETTER}]\s*\d+)\s*፤\s*(?=\d)", r"\1፡", text)  # ፤ as chapter:verse
    # A new reference straight after a verse number, with no separator
    text = re.sub(rf"([፡:]\s*\d+(?:\s*[-–]\s*\d+)?)\s+(?=(?:[123]\s*(?:ኛ\s*)?)?[{LETTER}])", r"\1\n", text)
    refs = []
    for part in re.split(r"[፤፣;\n]", text):
        part = part.strip(" .")
        while part:
            verses = re.match(r"(\d+(?:\s*[-–]\s*\d+)?)(?:\s+|$)(.*)", part)
            if verses and refs and not starts_numbered_book(part):
                refs[-1] += f"፣ {verses[1]}"  # more verses of the previous reference
                part = verses[2].strip(" .")
                continue
            refs.append(part)
            break
    return refs


def english_ref(ref):
    """("Galatians 5:20", None) or (None, why it can't be right)."""
    m = REF.match(re.sub(r"(\d)\s*ና\s*", r"\1, ", ref.replace("፣", ",")))  # "6ና 10" = 6 and 10
    if not m:
        return None, "not a reference I can read"
    book = re.sub(r"^([123])\s*(?:ኛ\s*)?", r"\1 ", m["book"]).strip()
    if book not in BOOKS:
        return None, f'unknown book "{m["book"]}"'
    name, chapters = BOOKS[book]
    ch = int(m["ch"])
    if not 1 <= ch <= chapters:
        return None, f"{name} has {chapters} chapter{'s' if chapters > 1 else ''}"
    verses = re.sub(r"\s+", "", m["vs"]).replace("-", "–").replace(",", ", ")
    last = max(int(v) for v in re.findall(r"\d+", verses))
    if (name, ch) in VERSES and last > VERSES[(name, ch)]:
        return None, f"{name} {ch} has {VERSES[(name, ch)]} verses"
    return f"{name} {ch}:{verses}", None


# ── Turning blocks into content ──────────────────────────────────────────────

def read(path):
    errors, before, after, items = [], [], [], []
    category = None
    for kind, block in blocks(path):
        if kind == "p":
            p = block
            if p["style"] in HEADING_STYLES and p["text"]:
                found = [c for c, title in PART_TITLES.items() if p["text"].startswith(title)]
                if category is None:
                    expected = CATEGORIES[0]
                elif category == CATEGORIES[-1]:
                    expected = None  # a fourth part
                else:
                    expected = CATEGORIES[CATEGORIES.index(category) + 1]
                if found != [expected]:
                    errors.append(f'a part heading that isn\'t the next part ({expected}): "{p["text"]}"')
                category = found[0] if found else category
                continue
            if not p["text"] or set(p["text"]) <= {"_"}:  # blank lines and "____" writing lines
                continue
            (after if category else before).append({"text": p["text"], "bold": p["bold"]})
            continue

        table = block
        if category is None:
            errors.append("an item table before the first part heading")
            continue
        if table["rows"] != 1 or len(table["cells"]) != 2:
            errors.append(f"item {len(items) + 1}: expected 1 row × 2 cells, got {table['rows']} × {len(table['cells'])}")
            continue
        left = [p["text"] for p in table["cells"][0] if p["text"]]
        right = "\n".join(p["text"] for p in table["cells"][1] if p["text"])
        if not left or not left[0].startswith("☐"):
            errors.append(f'item {len(items) + 1}: doesn\'t start with ☐: "{(left or [""])[0][:40]}"')
            continue
        question = left[0].lstrip("☐ ").strip()
        note = "\n".join(left[1:])
        if question.startswith("ሀ)"):  # an item in lettered parts: ሀ) … ለ) … stay together
            question, note = "\n".join([question, *left[1:]]), ""
        position = sum(1 for i in items if i["category"] == category) + 1
        items.append({"category": category, "position": position, "question": question, "note": note,
                      "refs": split_refs(right), "refs_cell": " ".join(right.replace(REFS_HEADING, "").split())})

    counts = {c: sum(1 for i in items if i["category"] == c) for c in CATEGORIES}
    if counts != EXPECTED:
        errors.append(f"expected {EXPECTED} items, read {counts}: check the document, then EXPECTED")
    return items, before, after, errors


def structure_prose(before, after, errors):
    """The prose, found by its titles, so a changed document fails here instead of importing wrong."""
    texts = [p["text"] for p in before]

    def at(predicate, what):
        hits = [i for i, t in enumerate(texts) if predicate(t)]
        if len(hits) != 1:
            errors.append(f"expected one {what}, found {len(hits)}")
            return None
        return hits[0]

    def psalms_from(lines, starts, end):
        """Each Psalm: its title and its verses (a paragraph may hold several lines)."""
        return [
            {"title": lines[start], "verses": [v for t in lines[start + 1 : stop] for v in t.split("\n")]}
            for start, stop in zip(starts, starts[1:] + [end])
        ]

    planner = at(lambda t: t.startswith("የንስሐ ማዘጋጃ"), 'title "የንስሐ ማዘጋጃ"')  # the planner's name (the app has its own)
    notice = at(lambda t: t == "ማሳሰቢያ", 'title "ማሳሰቢያ"')
    intro = at(lambda t: t == "መግቢያ", 'title "መግቢያ"')
    rules = at(lambda t: t.startswith("በካህኑ ፊት ሲናዘዙ"), 'title "በካህኑ ፊት ሲናዘዙ…"')
    prayer = at(lambda t: t.startswith("ንስሐ ከመግባት በፊት የሚጸለይ ጸሎት"), "prayer before confession")
    psalms = [i for i, t in enumerate(texts) if re.fullmatch(r"መዝሙር \d+( \(\d+\))?", t)]
    if len(psalms) != 3:
        errors.append(f"expected 3 Psalm titles before the items, found {len(psalms)}")
    if (None in (planner, notice, intro, rules, prayer) or len(psalms) != 3
            or not 0 < planner < notice < intro < rules < prayer < psalms[0]):
        errors.append("the prose before the items isn't in the expected order")
        return None

    # "ለራስ ሕሊና መናዘዝ - እግዚአብሔርን በጸሎት…": a step's name, then what it means
    steps = []
    for t in texts[intro + 2 : rules]:
        name, dash, text = t.partition(" - ")
        if not dash:
            errors.append(f'a step without " - " between its name and its meaning: "{t[:40]}"')
        steps.append({"title": name.strip(), "text": text.strip()})
    rule_items = [re.sub(r"^\d+\.\s*", "", t) for t in texts[rules + 1 : prayer]]
    # The prayer's title, with its text on the next line or in the next paragraph
    title, _, prayer_text = texts[prayer].partition("\n")
    if not prayer_text and prayer + 1 < psalms[0]:
        prayer_text = texts[prayer + 1]
    if not prayer_text or psalms[0] - prayer > 2:
        errors.append("expected the prayer before confession as one paragraph after its title")
    out = {
        "opening": texts[0] if planner == 1 else errors.append("expected one line before the planner's name"),
        "notice": {"title": texts[notice], "paragraphs": texts[notice + 1 : intro]},
        "steps": {"title": texts[intro], "lead": texts[intro + 1], "items": steps},
        "rules": {"title": texts[rules], "items": rule_items},
        "prayerBefore": {"title": title, "text": prayer_text},
        "psalms": psalms_from(texts, psalms, len(texts)),
    }
    if len(out["notice"]["paragraphs"]) != 4 or len(steps) != 4 or len(rule_items) != 7:
        errors.append(f"expected 4 notice paragraphs, 4 steps and 7 rules; found "
                      f"{len(out['notice']['paragraphs'])}, {len(steps)}, {len(rule_items)}")

    # After the items: the personal-note prompts (the app has its own), the
    # prayer after confession, three Psalms, and the closing line
    tail = [p["text"] for p in after]
    after_title = next((i for i, t in enumerate(tail) if re.match(r"ን[ሰስ]ሐ ከተገባ በኋላ", t)), None)
    psalms_after = [i for i, t in enumerate(tail) if re.fullmatch(r"መዝሙረ ዳዊት \d+", t)]
    if (after_title is None or after_title > 3 or len(psalms_after) != 3
            or psalms_after[0] != after_title + 2 or tail[-1] != "ወስብሐት ለእግዚአብሔር"):
        errors.append("expected the note prompts, the prayer after confession, 3 Psalms and "
                      f"\"ወስብሐት ለእግዚአብሔር\" at the end; found {[t[:30] for t in tail]}")
        return None
    out["prayerAfter"] = {"title": tail[after_title], "text": tail[after_title + 1]}
    out["psalmsAfter"] = psalms_from(tail, psalms_after, len(tail) - 1)
    out["closing"] = tail[-1]
    return out


def read_extra(path, category):
    """
    A part the client sent apart from the document: married.csv or servants.csv
    (columns question_am, question_en, refs_am, and optionally asks_duty = "yes").
    Typo fixes in corrections.json apply to them too.
    """
    rows = list(csv.DictReader(io.StringIO(path.read_text(encoding="utf-8-sig"))))
    items = []
    for n, row in enumerate(rows, start=1):
        question = tidy(row["question_am"])
        refs = split_refs(row["refs_am"])
        duty = (row.get("asks_duty") or "").strip().lower()
        if duty not in ("", "yes"):
            sys.exit(f'{path.relative_to(ROOT)} row {n + 1}: asks_duty is "yes" or empty, not "{duty}"')
        items.append({"category": category, "position": n, "question": question, "note": "",
                      "refs": refs, "refs_cell": "; ".join(refs), "asks_duty": duty == "yes",
                      "english": {"question_en": tidy(row["question_en"])}})
    if not items:
        sys.exit(f"{path.relative_to(ROOT)}: no items")
    return items


def load_english():
    """English already written for an item, keyed by its Amharic, from the current CSV."""
    if not CSV_PATH.exists():
        return {}
    rows = csv.DictReader(io.StringIO(CSV_PATH.read_text(encoding="utf-8-sig")))
    return {r.get("question_am", ""): r for r in rows if r.get("question_am")}


def apply_corrections(items, prose):
    """The client's approved changes. Returns (items, prose, notices about corrections that no longer apply)."""
    fixes = json.loads(CORRECTIONS.read_text(encoding="utf-8")) if CORRECTIONS.exists() else {}
    notices = []

    # Typo fixes, everywhere: items, notes and prose
    for fix in fixes.get("replace", []):
        found = 0
        for item in items:
            for key in ("question", "note"):
                found += item[key].count(fix["find"])
                item[key] = item[key].replace(fix["find"], fix["with"])

        def walk(node):
            nonlocal found
            if isinstance(node, str):
                found += node.count(fix["find"])
                return node.replace(fix["find"], fix["with"])
            if isinstance(node, list):
                return [walk(x) for x in node]
            if isinstance(node, dict):
                return {k: walk(v) for k, v in node.items()}
            return node

        prose = walk(prose)
        if not found:
            notices.append(f'"{fix["find"]}" is no longer in the document: remove that correction')

    # Repeated items, removed (matched by their exact text in the document)
    for removal in fixes.get("remove_items", []):
        before = len(items)
        items = [i for i in items if i["original"] != removal["item"]]
        if len(items) == before:
            notices.append(f'item to remove not found: "{removal["item"][:50]}"')

    # Paragraphs of the notice, removed
    for removal in fixes.get("remove_paragraphs", []):
        paragraphs = prose["notice"]["paragraphs"]
        kept = [p for p in paragraphs if p != removal["paragraph"]]
        if len(kept) == len(paragraphs):
            notices.append(f'paragraph to remove not found: "{removal["paragraph"][:50]}"')
        prose["notice"]["paragraphs"] = kept

    # Support lines under an item
    for support in fixes.get("support", []):
        target = next((i for i in items if i["original"] == support["item"]), None)
        if target is None:
            notices.append(f'item for a support line not found: "{support["item"][:50]}"')
        else:
            target["support"] = {"am": support["am"], "en": support["en"]}

    # Bible references corrected (or left out, "with": ""), per item
    for fix in fixes.get("refs", []):
        targets = [i for i in items if fix["item"] in i["original"] or fix["item"] in i["question"]]
        if len(targets) != 1:
            notices.append(f'reference fix: {len(targets)} items match "{fix["item"]}"')
            continue
        refs = targets[0]["refs"]
        if fix["find"] not in refs:
            notices.append(f'"{fix["find"]}" is no longer in "{fix["item"]}": remove that correction')
            continue
        if fix["with"]:
            refs[refs.index(fix["find"])] = fix["with"]
        else:
            refs.remove(fix["find"])

    # The same reference twice in one item: keep it once
    for item in items:
        item["refs"] = list(dict.fromkeys(item["refs"]))
    return items, prose, notices


def main():
    items, before, after, errors = read(SOURCE)
    prose = structure_prose(before, after, errors)
    if "--dump" in sys.argv:
        for p in before:
            print(("## " if p["bold"] else "   ") + p["text"][:110].replace("\n", " ⏎ "))
        print(f"\n[items] {len(items)}\n")
        for p in after:
            print(("## " if p["bold"] else "   ") + p["text"][:110].replace("\n", " ⏎ "))
    if errors:
        sys.exit("Confession document: " + str(len(errors)) + " problem(s)\n  - " + "\n  - ".join(errors))
    if "--dump" in sys.argv:
        return

    married = read_extra(MARRIED, "marriage")
    servants = read_extra(SERVANTS, "service")
    extra = {"marriage": len(married), "service": len(servants)}
    items = married + servants + items  # the parts that came separately are asked first
    for item in items:
        item["original"] = item["question"]  # the client's own text, before corrections
    items, prose, notices = apply_corrections(items, prose)

    english = load_english()
    report = []
    out = io.StringIO()
    columns = ["states", "category", "question_am", "question_en", "note_am", "note_en",
               "refs_am", "refs_en", "support_am", "support_en", "asks_duty"]
    writer = csv.DictWriter(out, fieldnames=columns, lineterminator="\r\n")
    writer.writeheader()
    missing = 0
    for item in items:
        refs_en, kept_refs, wrong = [], [], []
        for ref in item["refs"]:
            en, why = english_ref(ref)
            if en:
                refs_en.append(en)
                kept_refs.append(ref)
            else:
                wrong.append(f'      "{ref}": {why}')
        if wrong:
            where = ("{} (sent separately), item {} of {}".format(
                         EXTRA_PARTS[item["category"]][1], item["position"], extra[item["category"]])
                     if item["category"] in EXTRA_PARTS else
                     "Part {}, item {} of {}".format(CATEGORIES.index(item["category"]) + 1, item["position"],
                                                     EXPECTED[item["category"]]))
            report.append(f'{where}\n'
                          f'  {item["question"]}\n'
                          f'  references: {item["refs_cell"]}\n' + "\n".join(wrong) + "\n")
        # English already written: the married or servants' file's own, or found by the corrected
        # text, or by the client's own text
        old = item.get("english") or english.get(item["question"]) or english.get(item["original"]) or {}
        missing += not old.get("question_en")
        support = item.get("support", {})
        writer.writerow({
            "states": EXTRA_PARTS[item["category"]][0] if item["category"] in EXTRA_PARTS else "single married",
            "category": item["category"],
            "question_am": item["question"],
            "question_en": old.get("question_en", ""),
            "note_am": item["note"],
            "note_en": old.get("note_en", "") if item["note"] else "",
            # A reference that can't be read stays out of the app until the client corrects it
            "refs_am": "; ".join(kept_refs),
            "refs_en": "; ".join(refs_en),
            "support_am": support.get("am", ""),
            "support_en": support.get("en", ""),
            "asks_duty": "yes" if item.get("asks_duty") else "",
        })

    CSV_PATH.write_text("﻿" + out.getvalue(), encoding="utf-8")  # BOM: Excel opens it as UTF-8
    PROSE_PATH.write_text(json.dumps(prose, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    REFS_REPORT.write_text(
        "Bible references in the confession document that can't be right.\n"
        "Each is shown with its item; the app leaves the reference out until the document is corrected.\n"
        "Item numbers count the items in each part of the document.\n\n"
        + ("\n".join(report) if report else "None: every reference can be read.\n"),
        encoding="utf-8",
    )
    counts = {c: sum(1 for i in items if i["category"] == c) for c in [*EXTRA_PARTS, *CATEGORIES]}
    print(f"Read {sum(EXPECTED.values())} + {len(married)} married + {len(servants)} servants' items, "
          f"{len(items)} after corrections "
          f"({', '.join(f'{c} {n}' for c, n in counts.items())}); "
          f"{sum(r.count(chr(10) + '      ') for r in report)} reference(s) to check in {len(report)} item(s); "
          f"{missing} item(s) still without English.")
    for notice in notices:
        print("  note: " + notice)


if __name__ == "__main__":
    main()
