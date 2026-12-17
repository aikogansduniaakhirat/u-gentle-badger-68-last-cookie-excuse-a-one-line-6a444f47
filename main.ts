// make.fun — "Last Cookie Excuse: A One-Line Comedy Bout"
// Gate: /output/entry.txt, UTF-8, 1..120 characters, not whitespace-only.
// Judge brief, in order (from competition.yaml):
//   1. must be a funny one-line excuse for eating the last Christmas cookie
//   2. really funny on the first read — a clear, surprising turn, not a mild smile
//   3. original, not a stock line with a cookie swapped in
//   4. short and well timed, nothing spare
//   5. family-friendly plain English, no brands, no links
//
// anchor: the cookie is being personified in the tin, the ordinary December
//         scene (tin, last one, Christmas) — keeps criterion 1 and 5 on the floor.
// turn:   it is *crying* about being left last, so eating it is a mercy, not theft.
// sting:  "I did the humane thing" — the excuse arrives as a favour done, deadpan.
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { join } from "node:path";

const PARTS = {
  anchor: "I heard it crying in the tin about being the last one left.",
  turn: "So I did the humane thing.",
} as const;

const LIMIT = 118; // local ceiling, 2 under the 120 gate

function compose(): string {
  return `${PARTS.anchor} ${PARTS.turn}`;
}

function chars(s: string): number {
  return [...s].length;
}

function check(text: string): void {
  if (text !== text.trim()) throw new Error("leading or trailing space");
  if (text.includes("\n") || text.includes("\r")) throw new Error("not one line");
  if (/\s{2,}/.test(text)) throw new Error("doubled space");
  if (chars(text) < 1) throw new Error("whitespace only");
  if (chars(text) > LIMIT) throw new Error(`over local ceiling: ${chars(text)}`);
  if (Buffer.byteLength(text, "utf8") !== chars(text)) throw new Error("non-ASCII text");
}

const text = compose();
check(text);

const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
mkdirSync(outDir, { recursive: true });
const target = join(outDir, "entry.txt");
writeFileSync(target, text, "utf8");

const back = readFileSync(target, "utf8");
if (back !== text) throw new Error("bytes on disk differ from the entry text");
console.log(`${chars(text)} chars -> ${target}`);
