// Copy of functions/src/lib/smell.ts (functions/ is a separate package). A test keeps the two the same.
/**
 * Signs that a text reads like a machine wrote it. Pure, no AI.
 * Used on the model's suggestions (a hit drops the suggestion) and, in the app,
 * on the learner's own text (a hit is a gentle note). People write like this too,
 * so a hit is a hint, never a verdict.
 */

export type SmellKind = "word" | "phrase" | "not_but" | "triples" | "tail" | "dash" | "flat" | "stiff";
export type Smell = { kind: SmellKind; text: string };

/** Words that chat models use far more than people do in daily messages. */
const WORDS =
  /\b(?:delv(?:e|es|ed|ing)|crucial(?:ly)?|pivotal|seamless(?:ly)?|leverag(?:e|es|ed|ing)|utiliz(?:e|es|ed|ing)|foster(?:s|ed|ing)?|underscor(?:e|es|ed|ing)|tapestry|testament|meticulous(?:ly)?|intricate|multifaceted|furthermore|moreover|additionally|showcas(?:e|es|ed|ing)|streamlin(?:e|es|ed|ing)|holistic|paramount|vibrant|embark(?:s|ed|ing)?)\b/gi;

const PHRASES =
  /\b(?:i hope this (?:message|email|note) finds you well|i wanted to reach out|please do(?: not|n't) hesitate to|do not hesitate to|it(?:'s| is) (?:worth noting|important to note) that|in today's (?:fast-paced |digital |modern )?\w+|at the end of the day|in conclusion|to summarize|plays? an? (?:key|vital|important|significant) role|a wide range of|navigat(?:e|ing) the \w+|rest assured|thank you for your understanding and patience)\b/gi;

const NOT_BUT = /\b(?:not (?:just|only|merely|simply)\b[^.!?\n]{2,80}?(?:,|;| but)|(?:is|was)(?:n't| not) (?:just|only|merely)\b[^.!?\n]{2,80}?[,;:] ?(?:it|this|that))/gi;

/** "clear, simple, and useful": one is fine, a habit of it is not. */
const TRIPLE = /\b[\w'-]+(?: [\w'-]+){0,2}, [\w'-]+(?: [\w'-]+){0,2},? and [\w'-]+/gi;

/** ", ensuring a smooth release": models end sentences this way 2 to 5 times more often than people (PNAS 2025). */
const TAIL =
  /, (?:thereby |thus |further )?(?:ensuring|enabling|allowing|highlighting|reflecting|emphasizing|demonstrating|fostering|providing|contributing to|leading to|resulting in|making it)\b[^,.!?\n]*/gi;

/** Built from its code, so the long dash never appears in this source (house rule). */
const LONG_DASH = String.fromCharCode(0x2014);

const wordCount = (s: string) => s.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;

/** True when 5 or more sentences all have nearly the same length. */
function isFlat(text: string): boolean {
  const lengths = text.split(/[.!?]+\s|\n+/).map(wordCount).filter((n) => n > 0);
  if (lengths.length < 5) return false;
  const mean = lengths.reduce((a, b) => a + b, 0) / lengths.length;
  const sd = Math.sqrt(lengths.reduce((a, n) => a + (n - mean) ** 2, 0) / lengths.length);
  return mean >= 8 && sd / mean < 0.18;
}

/** `casual`: a chat message, where never using it's / don't / we'll sounds stiff. */
export function findSmells(raw: string, casual = false): Smell[] {
  const text = raw.replace(/[\u2018\u2019]/g, "'");
  const out: Smell[] = [];
  const add = (kind: SmellKind, re: RegExp) => {
    for (const m of text.matchAll(re)) out.push({ kind, text: m[0] });
  };
  add("word", WORDS);
  add("phrase", PHRASES);
  add("not_but", NOT_BUT);
  add("tail", TAIL);
  const triples = [...text.matchAll(TRIPLE)];
  if (triples.length >= 2) out.push({ kind: "triples", text: triples[1][0] });
  if (text.includes(LONG_DASH)) out.push({ kind: "dash", text: LONG_DASH });
  if (isFlat(text)) out.push({ kind: "flat", text: "" });
  const full = text.match(/\b(?:do|does|did|is|are|was|were|can|could|would|should|will|have|has) not\b|\b(?:I am|it is|we are|they are|that is|I will|we will|I have|we have)\b/gi) ?? [];
  if (casual && full.length >= 3 && !/\b\w+'(?:t|s|re|ve|ll|m|d)\b/i.test(text)) out.push({ kind: "stiff", text: full[0]! });
  return out;
}

/** Smells in `better` that the learner's own `before` did not have. */
export function newSmells(before: string, better: string): Smell[] {
  const had = new Set(findSmells(before).map((s) => `${s.kind}:${s.text.toLowerCase()}`));
  return findSmells(better).filter((s) => !had.has(`${s.kind}:${s.text.toLowerCase()}`));
}
