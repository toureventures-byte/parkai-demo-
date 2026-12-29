// Run before every build: the build stops if a payment card number gets through.
import assert from "node:assert/strict";
import { CARD_REMOVED, cleanTable, isCardNumber, redactCards, redactCell, redactRecord } from "../src/lib/cardGuard";
import { parseCsvText } from "../src/lib/parse";

// Published test numbers of the card brands, not real cards.
const CARDS = ["4111111111111111", "4222222222222", "5555555555554444", "2223003122003222", "378282246310005", "6011111111111117", "3530111333300000", "30569309025904", "6200000000000005"];

for (const card of CARDS) {
  assert.ok(isCardNumber(card), card);
  const four = card.match(/.{1,4}/g)!;
  const forms = [card, `VISA ${card}`, four.join(" "), four.join("-"), four.join("\u00a0"), [...card].join(" "), `x|${card}|y`, `${card}.0`, `;${card}=28121010000?`, `%B${card}^DOE/JOHN^28121010000?`];
  for (const form of forms) assert.ok(!/\d{4}/.test(redactCards(form)), `not removed: ${form}`);
  assert.equal(redactCell(Number(card)), CARD_REMOVED);
}
assert.equal(redactCards("4111 1111 1111 1111 12/28 123"), CARD_REMOVED);
assert.equal(redactCards("4.111111111111111e+15"), CARD_REMOVED);
assert.equal(redactCards("４１１１１１１１１１１１１１１１"), CARD_REMOVED);

for (const kept of ["48213", "0048211993", "AC-23288", "+13055550142", "12/01/2026 08:12", "HA-261228-0008", "1798456329000", "4111111111111112", "b1946ac9-4111-1111-1111-111111111111", "$1,250.00"]) {
  assert.equal(redactCards(kept), kept);
}

const [table] = parseCsvText("t.csv", "Ticket,Entry,Amount,Card Number,CVV\n1001,2026-12-01 08:00,10,4111111111111111,123\n1002,2026-12-01 09:00,12,5555555555554444,456\n");
const { table: clean, removed } = cleanTable(table);
assert.equal(removed, 4);
assert.ok(!/4111|5555|123|456/.test(JSON.stringify(clean.rows)), "card data left in the table");
assert.ok(JSON.stringify(clean.rows).includes("1001"));
assert.deepEqual(redactRecord({ card: "4111111111111111", name: "Ana", rate: 185 }), { card: CARD_REMOVED, name: "Ana", rate: 185 });
console.log("Card guard: OK");
