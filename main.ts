// make.fun bounty: "Last Cookie Excuse: A One-Line Comedy Bout"
//
// Deliverable: a single line of at most 120 characters at ${MAKEFUN_OUTPUT_DIR}/entry.txt,
// defaulting to /output. Node 22 type-stripping, stdlib only, no network, no randomness:
// the same input always produces the same bytes on disk.
//
// The entry is held once, verbatim, and every rule below is checked against that exact
// string before anything is written. If a rule fails the program throws and writes nothing.

// ---------------------------------------------------------------------------
// Gate map: every guard below exists to protect one of the judge's criteria,
// listed in the brief's order of precedence.
//
//   criterion 1 (a funny one-line excuse for eating the last Christmas cookie)
//     - beats-in-order .......... "crying" -> "tin" -> "last one" -> "humane thing"
//                                 keeps the scene a cookie in a tin, not a generic joke
//     - single-line ............. the joke is delivered in one breath, not a paragraph
//     - not-blank ............... there is an actual excuse to grade
//
//   criterion 2 (funny on the first read; a clear surprising turn)
//     - sting-last .............. the turn must land on the final words, uncontested
//     - beats-in-order .......... the mercy reading is set up before the punchline
//
//   criterion 3 (original, not a stock line with "cookie" swapped in)
//     - no-stock-phrase ......... naughty list / Santa / ho ho ho / tis the season /
//                                 sugar rush are banned outright, so drift is impossible
//
//   criterion 4 (short and well timed, nothing spare)
//     - length .................. local ceiling 118, two under the 120 gate
//     - no-doubled-space ........ no stray whitespace eating the rhythm
//     - no-edge-whitespace ...... the line starts and stops on a word
//     - single-line ............. no CR/LF stealing the timing
//
//   criterion 5 (family-friendly plain English, no brands, no links)
//     - printable-ascii ......... plain keyboard text only; no emoji, no smart quotes,
//                                 no accented brand names, no URL-looking glyphs
//     - no-stock-phrase ......... keeps the register plain rather than catchphrase-y
//
// Why the sting sits last: the entry's whole mechanism is that the excuse arrives as
// a mercy instead of a confession. "I heard it crying in the tin about being the last
// one left." sets up the personification and the reader's sympathy; the second
// sentence then spends that sympathy on the narrator's appetite. "So I did the humane
// thing." is the deadpan admission -- it never says "I ate it", it lets the reader
// complete the thought, and that completion is the laugh. Move the sting earlier, bury
// it mid-sentence, or append one more clause after it and the reader gets the ending
// handed to them twice; the joke deflates from a turn into an explanation. Ending on
// the period after "thing" is the timing, so the guard enforces it byte for byte.
// ---------------------------------------------------------------------------

import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { join } from "node:path";

/** The graded entry. Byte-for-byte fixed; do not reword, rewrap, or re-punctuate. */
const ENTRY =
  "I heard it crying in the tin about being the last one left. So I did the humane thing.";

/** Local ceiling sitting two characters under the 120-character gate. */
const CHAR_CEILING = 118;

/** The gate's absolute limit, kept for the error text only. */
const GATE_LIMIT = 120;

/** Story beats that carry the joke, in the order the narrative must deliver them. */
const BEATS: readonly string[] = ["crying", "tin", "last one", "humane thing"];

/** The deadpan sting; the entry has to stop here and nowhere else. */
const STING = "humane thing.";

/**
 * Recycled December material. Criterion 3 asks for an original line, not a stock
 * card phrase with "cookie" dropped into it, so any of these appearing anywhere in
 * the entry is a hard failure rather than a warning.
 */
const STOCK_PHRASES: readonly string[] = [
  "naughty list",
  "Santa",
  "ho ho ho",
  "tis the season",
  "'tis the season",
  "sugar rush",
];

type Guard = {
  /** Short label used in the thrown message. */
  readonly name: string;
  /** Returns null when the text passes, or a human-readable reason when it fails. */
  readonly inspect: (text: string) => string | null;
};

/** Code-point length, so a stray astral character cannot undercount the gate. */
function charCount(text: string): number {
  return [...text].length;
}

function isPrintableAscii(text: string): boolean {
  for (const ch of text) {
    const code = ch.codePointAt(0) as number;
    if (code < 0x20 || code > 0x7e) return false;
  }
  return true;
}

/** True when every beat occurs and their first occurrences are strictly increasing. */
function beatsInOrder(text: string): { ok: boolean; detail: string } {
  let cursor = -1;
  for (const beat of BEATS) {
    const at = text.indexOf(beat);
    if (at < 0) return { ok: false, detail: `missing beat "${beat}"` };
    if (at <= cursor) {
      return { ok: false, detail: `beat "${beat}" arrives out of order` };
    }
    cursor = at;
  }
  return { ok: true, detail: BEATS.join(" -> ") };
}

const SHAPE_GUARDS: readonly Guard[] = [
  {
    name: "single-line",
    inspect: (text) =>
      /[\r\n]/.test(text) ? "entry contains a CR or LF and is not one line" : null,
  },
  {
    name: "not-blank",
    inspect: (text) => (text.trim().length === 0 ? "entry is blank or whitespace only" : null),
  },
  {
    name: "printable-ascii",
    inspect: (text) =>
      isPrintableAscii(text) ? null : "entry contains characters outside printable ASCII",
  },
  {
    name: "length",
    inspect: (text) => {
      const n = charCount(text);
      if (n < 1) return "entry is empty";
      if (n > CHAR_CEILING) {
        return `entry is ${n} chars, over the local ceiling of ${CHAR_CEILING} (gate is ${GATE_LIMIT})`;
      }
      return null;
    },
  },
  {
    name: "no-doubled-space",
    inspect: (text) => (/\s{2,}/.test(text) ? "entry contains a doubled space" : null),
  },
];

const CONTENT_GUARDS: readonly Guard[] = [
  {
    name: "no-stock-phrase",
    inspect: (text) => {
      const lowered = text.toLowerCase();
      const hit = STOCK_PHRASES.find((phrase) => lowered.includes(phrase.toLowerCase()));
      return hit === undefined ? null : `entry reuses the stock Christmas phrase "${hit}"`;
    },
  },
  {
    name: "no-edge-whitespace",
    inspect: (text) =>
      text !== text.trim() ? "entry has leading or trailing whitespace" : null,
  },
  {
    name: "beats-in-order",
    inspect: (text) => {
      const { ok, detail } = beatsInOrder(text);
      return ok ? null : `story beats are wrong: ${detail}`;
    },
  },
  {
    name: "sting-last",
    inspect: (text) =>
      text.endsWith(STING) ? null : `entry does not end with "${STING}"`,
  },
];

function applyGuards(stage: string, guards: readonly Guard[], text: string): void {
  for (const guard of guards) {
    const problem = guard.inspect(text);
    if (problem !== null) {
      throw new Error(`[${stage}/${guard.name}] ${problem}`);
    }
  }
}

function verify(text: string): void {
  applyGuards("shape", SHAPE_GUARDS, text);
  applyGuards("content", CONTENT_GUARDS, text);
}

/** Resolve the output directory the same way every run, honouring the override. */
function outputDir(): string {
  const override = process.env.MAKEFUN_OUTPUT_DIR;
  return override === undefined || override.length === 0 ? "/output" : override;
}

function main(): void {
  const text = ENTRY;

  // Everything is checked before the first byte is written, so a bad line never
  // reaches the gate directory.
  verify(text);

  const dir = outputDir();
  mkdirSync(dir, { recursive: true });
  const target = join(dir, "entry.txt");
  writeFileSync(target, text, "utf8");

  // Read the file back as raw bytes and compare against the expected encoding, so the
  // claim "this is what the judge reads" is proven rather than assumed.
  const onDisk = readFileSync(target);
  const expected = Buffer.from(text, "utf8");
  if (Buffer.compare(onDisk, expected) !== 0) {
    throw new Error("bytes on disk do not match the entry constant");
  }
  if (onDisk.toString("utf8") !== text) {
    throw new Error("decoded file contents do not match the entry constant");
  }

  console.log(`${charCount(text)} chars (ceiling ${CHAR_CEILING}, gate ${GATE_LIMIT}) -> ${target}`);
  console.log(text);
}

main();
