import type { Cell, RawTable } from "./types";

/**
 * Removes payment card data from uploaded reports before ParkGrid shows, analyzes or saves them.
 * Same rules as the "data" mode of apps/core/card_guard.py in the backend: a card needs a
 * plausible layout, a known brand and a valid check digit, so ticket and badge numbers survive.
 */
export const CARD_REMOVED = "[CARD REMOVED]";

const MIN = 13;
const MAX = 19;

function luhnOk(digits: string): boolean {
  let total = 0;
  for (let i = 0; i < digits.length; i++) {
    let n = digits.charCodeAt(digits.length - 1 - i) - 48;
    if (i % 2) n = n > 4 ? n * 2 - 9 : n * 2;
    total += n;
  }
  return total % 10 === 0;
}

function brandOk(d: string): boolean {
  const n = d.length;
  const p2 = Number(d.slice(0, 2)), p3 = Number(d.slice(0, 3)), p4 = Number(d.slice(0, 4));
  if (d[0] === "4") return n === 13 || n === 16 || n === 19;
  if ((p2 >= 51 && p2 <= 55) || (p4 >= 2221 && p4 <= 2720)) return n === 16;
  if (p2 === 34 || p2 === 37) return n === 15;
  if (p4 === 6011 || (p3 >= 644 && p3 <= 649) || p2 === 65 || p2 === 62 || (p4 >= 3528 && p4 <= 3589)) return n >= 16;
  if ((p3 >= 300 && p3 <= 305) || p2 === 36 || p2 === 38 || p2 === 39) return n >= 14;
  return false;
}

export function isCardNumber(digits: string): boolean {
  return digits.length >= MIN && digits.length <= MAX && new Set(digits).size > 1 && brandOk(digits) && luhnOk(digits);
}

function plausibleLayout(sizes: number[]): boolean {
  if (sizes.length === 1 || sizes.every((s) => s === 1)) return true;
  const key = sizes.join(",");
  if (["4,6,5", "4,6,4", "8,8", "6,10", "6,13"].includes(key)) return true;
  const last = sizes[sizes.length - 1];
  return sizes[0] >= 2 && sizes[0] <= 4 && sizes.slice(0, -1).every((s) => s === sizes[0]) && last <= sizes[0];
}

const QUICK = /\d(?:[^\p{L}\p{N}_\n:=^;]{0,3}\d){12}/u;
const RUN = /\d+(?:[^\p{L}\p{N}_\n:=^;]{1,3}\d+)*/gu;
const TRACK = /%?[Bb]?\d{13,19}\^[^^\n]{2,30}\^\d{4,}\S*|;?\d{13,19}[=D]\d{4,}\??/g;
const TECHNICAL = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b|\b(?=\d*[a-f])[0-9a-f]{32,}\b/gi;
const SCIENTIFIC = /(?<![\d.])\d\.\d{11,18}[eE]\+?1[2-8](?!\d)/g;
const AFTER_CARD = /\[CARD REMOVED\][ \t,;|/-]{1,3}(?:\d{2}[/-]?\d{2}(?:\d{2})?(?:[ \t,;|/-]{1,3}\d{3,4})?(?![\d:])|\d{3}(?![\d:.]))/g;

/** Full width and other Unicode digits as 0-9, without changing the length of the text. */
function asciiDigits(text: string): string {
  if (!/[\u0080-\uffff]/.test(text)) return text;
  return text.replace(/\p{Nd}/gu, (c) => {
    if (c.length > 1) return c; // outside the basic plane: keep positions stable
    let zero = c.charCodeAt(0);
    while (/\p{Nd}/u.test(String.fromCharCode(zero - 1)) && c.charCodeAt(0) - zero < 9) zero--;
    return String(c.charCodeAt(0) - zero);
  });
}

function scientificDigits(text: string): string {
  const [mantissa, exponent] = text.toLowerCase().split("e");
  const digits = mantissa.replace(".", "");
  const length = Number(exponent.replace("+", "")) + 1;
  return digits.length > length ? digits.slice(0, length) : digits.padEnd(length, "0");
}

function cardSpans(text: string): [number, number][] {
  const spans: [number, number][] = [];
  for (const m of text.matchAll(TRACK)) spans.push([m.index, m.index + m[0].length]);
  for (const m of text.matchAll(SCIENTIFIC)) if (isCardNumber(scientificDigits(m[0]))) spans.push([m.index, m.index + m[0].length]);
  for (const run of text.matchAll(RUN)) {
    const groups = [...run[0].matchAll(/\d+/g)].map((g) => ({ d: g[0], from: run.index + g.index, to: run.index + g.index + g[0].length }));
    for (let i = 0; i < groups.length; ) {
      let digits = "";
      let found = -1;
      const sizes: number[] = [];
      for (let j = i; j < groups.length; j++) {
        digits += groups[j].d;
        sizes.push(groups[j].d.length);
        if (digits.length > MAX) break;
        if (digits.length >= MIN && plausibleLayout(sizes) && isCardNumber(digits)) found = j;
      }
      if (found < 0) i++;
      else {
        spans.push([groups[i].from, groups[found].to]);
        i = found + 1;
      }
    }
  }
  return spans;
}

/** Removes card numbers from one text. */
export function redactCards(text: string): string {
  const plain = asciiDigits(text);
  if (!QUICK.test(plain)) return text;
  const skip = [...plain.matchAll(TECHNICAL)].map((m) => [m.index, m.index + m[0].length]);
  const spans = cardSpans(plain).filter(([a, b]) => !skip.some(([x, y]) => x < b && a < y)).sort((a, b) => a[0] - b[0]);
  if (!spans.length) return text;
  let out = "";
  let pos = 0;
  for (const [from, to] of spans) {
    if (from >= pos) out += text.slice(pos, from) + CARD_REMOVED;
    pos = Math.max(pos, to);
  }
  return (out + text.slice(pos)).replace(AFTER_CARD, CARD_REMOVED);
}

export function redactCell(cell: Cell): Cell {
  if (typeof cell === "string") return redactCards(cell);
  if (typeof cell === "number" && Number.isInteger(cell) && isCardNumber(String(cell))) return CARD_REMOVED;
  return cell;
}

const CODE_HEADER = /^(card\s*)?(cvv2?|cvc2?|cv2|csc|cid|security\s*code|pin)(\s*(code|number|#))?$/i;

/** Cleans a table as soon as it is read, and says how many cells held card data. */
export function cleanTable(table: RawTable): { table: RawTable; removed: number } {
  let removed = 0;
  const codeColumns = table.headers.map((h) => CODE_HEADER.test(h.trim()));
  const clean = (c: Cell, i: number): Cell => {
    if (codeColumns[i]) {
      if (c === null || c === "") return c;
      removed++;
      return null;
    }
    const next = redactCell(c);
    if (next !== c) removed++;
    return next;
  };
  const rows = table.rows.map((r) => r.map(clean));
  const headers = table.headers.map((h) => {
    const next = redactCards(h);
    if (next !== h) removed++;
    return next;
  });
  if (!removed) return { table, removed: 0 };
  return { table: { ...table, headers, rows, propertyHint: table.propertyHint && redactCards(table.propertyHint) }, removed };
}

/** Cleans every text of a record before it is saved. */
export function redactRecord<T extends object>(record: T): T {
  const entries = Object.entries(record).map(([k, v]) => [k, typeof v === "string" || typeof v === "number" ? redactCell(v) : v]);
  return Object.fromEntries(entries) as T;
}
