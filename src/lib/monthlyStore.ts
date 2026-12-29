import type { Cell, Dataset } from "./types";
import { FIELDS } from "./detect";
import { dayKey, toNumber, toText, toTimestamp } from "./values";
import { BALANCE_ON_FILE } from "./analyze";
import { redactRecord } from "./cardGuard";
import {
  createMonthlyParker,
  deleteMonthlyParker,
  fetchMonthlyStore,
  markMonthlyParkerPaid,
  replaceMonthlyProperty,
  type InvoiceRow,
  type MonthlyInvoiceWithKey,
  type NewParker,
  type ParkerRow,
} from "./backendApi";

export type { InvoiceRow, NewParker, ParkerRow };

interface Store {
  load(): Promise<{ parkers: ParkerRow[]; invoices: InvoiceRow[] }>;
  replaceProperty(property: string, parkers: NewParker[], invoices: MonthlyInvoiceWithKey[]): Promise<void>;
  addParker(p: NewParker): Promise<ParkerRow>;
  removeParker(id: string): Promise<void>;
  markPaid(parkerId: string, paidDate: string): Promise<void>;
}

/* ---------------- Backend Django Ninja (PostgreSQL) ---------------- */

/** Adaptateur de stockage Monthly Parkers vers les endpoints PostgreSQL Django Ninja. */
const djangoStore: Store = {
  load: () => fetchMonthlyStore(),
  replaceProperty: async (property, parkers, invoices) => {
    await replaceMonthlyProperty({ property, parkers, invoices });
  },
  addParker: (p) => createMonthlyParker(p),
  removeParker: async (id) => {
    await deleteMonthlyParker(id);
  },
  markPaid: async (parkerId, paidDate) => {
    await markMonthlyParkerPaid(parkerId, paidDate);
  },
};

/** Every write is cleaned of payment card numbers, whichever storage is used. */
function cardSafe(store: Store): Store {
  return {
    ...store,
    replaceProperty: (property, parkers, invoices) => store.replaceProperty(property, parkers.map(redactRecord), invoices.map(redactRecord)),
    addParker: (p) => store.addParker(redactRecord(p)),
  };
}

export const monthlyStore: Store = cardSafe(djangoStore);

/* ---------------- Conversions ---------------- */

function keyOf(code: string | null | undefined, name: string | null | undefined): string {
  return (code || name || "").trim().toLowerCase();
}

const day = (v: Cell): string | null => {
  const ts = toTimestamp(v);
  return ts === null ? null : dayKey(ts);
};

type ImportedInvoice = MonthlyInvoiceWithKey;

/**
 * Billing systems often export the roster and the payments separately. A file that carries only one
 * of them must not erase the other: what it does not contain is kept from the saved list.
 */
export function keepSavedRows(
  property: string,
  imported: { parkers: NewParker[]; invoices: ImportedInvoice[] },
  has: { roster: boolean; payments: boolean },
  saved: { parkers: ParkerRow[]; invoices: InvoiceRow[] },
): { parkers: NewParker[]; invoices: ImportedInvoice[] } {
  if (has.roster && has.payments) return imported;
  const savedParkers = saved.parkers.filter((p) => p.property === property);
  const byId = new Map(savedParkers.map((p) => [p.id, p]));
  const savedInvoices = saved.invoices.flatMap(({ id: _id, parker_id, ...inv }) => {
    const p = byId.get(parker_id);
    return p ? [{ ...inv, parkerKey: keyOf(p.parker_code, p.name), parkerName: p.name.toLowerCase() }] : [];
  });

  if (has.roster) {
    // New roster: it decides who is on the list; their payment history stays.
    const keys = new Set(imported.parkers.map((p) => keyOf(p.parker_code, p.name)));
    const keyByName = new Map(imported.parkers.map((p) => [p.name.toLowerCase(), keyOf(p.parker_code, p.name)]));
    const history = savedInvoices.flatMap(({ parkerName, ...inv }) => {
      if (inv.period === BALANCE_ON_FILE) return []; // the new roster brings its own balances
      const key = keys.has(inv.parkerKey) ? inv.parkerKey : keyByName.get(parkerName);
      return key ? [{ ...inv, parkerKey: key }] : [];
    });
    const withHistory = new Set(history.map((i) => i.parkerKey));
    return { parkers: imported.parkers, invoices: [...imported.invoices.filter((i) => !withHistory.has(i.parkerKey)), ...history] };
  }

  // New payments: the saved details stay, and the file updates the invoices it lists.
  const parkers = new Map<string, NewParker>(savedParkers.map(({ id: _id, ...p }) => [keyOf(p.parker_code, p.name), p]));
  const savedKeyByName = new Map([...parkers].map(([k, p]) => [p.name.toLowerCase(), k]));
  const keyMap = new Map<string, string>();
  for (const p of imported.parkers) {
    const k = keyOf(p.parker_code, p.name);
    const same = parkers.has(k) ? k : savedKeyByName.get(p.name.toLowerCase());
    keyMap.set(k, same ?? k);
    if (!same) parkers.set(k, p);
  }
  const invoices = imported.invoices.map((i) => ({ ...i, parkerKey: keyMap.get(i.parkerKey) ?? i.parkerKey }));
  const listed = new Set(invoices.map((i) => `${i.parkerKey}|${i.due_date}`));
  const billed = new Set(invoices.map((i) => i.parkerKey));
  const kept = savedInvoices
    .filter((i) => !listed.has(`${i.parkerKey}|${i.due_date}`) && !(i.period === BALANCE_ON_FILE && billed.has(i.parkerKey)))
    .map(({ parkerName: _name, ...inv }) => inv);
  return { parkers: [...parkers.values()], invoices: [...kept, ...invoices] };
}

/** Turn uploaded roster / payment tables into rows for the database. */
export function rowsFromDatasets(property: string, roster?: Dataset, payments?: Dataset) {
  const get = (ds: Dataset, f: string) => {
    const i = ds.mapping[f];
    return (r: Cell[]) => (i === null || i === undefined ? null : r[i] ?? null);
  };
  const parkers = new Map<string, NewParker>();
  const balances: { key: string; bal: number }[] = [];
  if (roster) {
    const g = Object.fromEntries(FIELDS.roster.map((f) => [f.key, get(roster, f.key)]));
    for (const r of roster.rows) {
      const name = toText(g.name(r)), code = toText(g.parkerId(r));
      if (!name && !code) continue;
      parkers.set(keyOf(code, name), {
        property, parker_code: code || null, name: name || code, company: toText(g.company(r)) || null,
        email: toText(g.email(r)) || null, vehicle: toText(g.vehicle(r)) || null, plate: toText(g.plate(r)) || null,
        space_type: toText(g.spaceType(r)) || null, rate: toNumber(g.rate(r)), start_date: day(g.start(r)), end_date: day(g.end(r)),
        card: toText(g.card(r)) || null, card_status: toText(g.cardStatus(r)) || null, status: toText(g.status(r)) || "Active",
      });
      const bal = toNumber(g.balance(r));
      if (bal !== null && bal > 0.5) balances.push({ key: keyOf(code, name), bal });
    }
  }
  const invoices: (Omit<InvoiceRow, "id" | "parker_id"> & { parkerKey: string })[] = [];
  // An account balance with no invoice history is saved as one open "Balance on file" invoice,
  // so it shows as owed and "Mark paid" clears it.
  const today = dayKey(Date.UTC(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()));
  for (const { key, bal } of balances) {
    invoices.push({ parkerKey: key, period: BALANCE_ON_FILE, amount_due: bal, due_date: today, paid_date: null, amount_paid: 0, method: null });
  }
  if (payments) {
    const g = Object.fromEntries(FIELDS.payments.map((f) => [f.key, get(payments, f.key)]));
    for (const r of payments.rows) {
      const name = toText(g.name(r)), code = toText(g.parkerId(r));
      const due = day(g.dueDate(r));
      if ((!name && !code) || !due) continue;
      let k = keyOf(code, name);
      if (!parkers.has(k)) {
        // match by name when the roster has codes but payments don't (or vice versa)
        const byName = [...parkers.entries()].find(([, p]) => p.name.toLowerCase() === name.toLowerCase());
        if (byName) k = byName[0];
        else parkers.set(k, { property, parker_code: code || null, name: name || code, company: null, email: null, vehicle: null, plate: null, space_type: null, rate: null, start_date: null, end_date: null, card: null, card_status: null, status: "Active" });
      }
      const paidDate = day(g.paidDate(r));
      const amountDue = toNumber(g.due(r)) ?? parkers.get(k)!.rate ?? 0;
      const amountPaid = toNumber(g.paid(r)) ?? (paidDate ? amountDue : 0);
      invoices.push({
        parkerKey: k, period: toText(g.period(r)) || due.slice(0, 7), amount_due: amountDue, due_date: due,
        paid_date: amountPaid > 0 ? paidDate : null, amount_paid: amountPaid, method: toText(g.method(r)) || null,
      });
    }
  }
  return { parkers: [...parkers.values()], invoices };
}

const utc = (d: string | null): Date | null => (d ? new Date(d + "T00:00:00Z") : null);

/** Turn database rows back into datasets the analysis engine understands. */
export function datasetsFromRows(parkers: ParkerRow[], invoices: InvoiceRow[]): Dataset[] {
  const out: Dataset[] = [];
  const props = [...new Set(parkers.map((p) => p.property))];
  const rKeys = FIELDS.roster.map((f) => f.key);
  const pKeys = FIELDS.payments.map((f) => f.key);
  const identity = (keys: string[]) => Object.fromEntries(keys.map((k, i) => [k, i]));
  for (const property of props) {
    const ps = parkers.filter((p) => p.property === property);
    const byId = new Map(ps.map((p) => [p.id, p]));
    const rosterRows: Cell[][] = ps.map((p) => {
      const v: Record<string, Cell> = {
        parkerId: p.parker_code || p.id.slice(0, 8), name: p.name, company: p.company, email: p.email, vehicle: p.vehicle,
        plate: p.plate, spaceType: p.space_type, rate: p.rate, start: utc(p.start_date), end: utc(p.end_date),
        card: p.card, cardStatus: p.card_status, status: p.status,
      };
      return rKeys.map((k) => v[k] ?? null);
    });
    const invRows: Cell[][] = invoices.filter((i) => byId.has(i.parker_id)).map((i) => {
      const p = byId.get(i.parker_id)!;
      const v: Record<string, Cell> = {
        invoice: i.id.slice(0, 8), parkerId: p.parker_code || p.id.slice(0, 8), name: p.name, period: i.period,
        due: i.amount_due, dueDate: utc(i.due_date), paidDate: utc(i.paid_date), paid: i.amount_paid, method: i.method,
      };
      return pKeys.map((k) => v[k] ?? null);
    });
    const base = { property, source: "Monthly parkers (ParkGrid)", confidence: 1, mappedBy: "auto" as const };
    out.push({ ...base, id: `db-roster-${property}`, sheet: "Roster", kind: "roster", headers: rKeys, rows: rosterRows, mapping: identity(rKeys) });
    if (invRows.length) out.push({ ...base, id: `db-pay-${property}`, sheet: "Invoices", kind: "payments", headers: pKeys, rows: invRows, mapping: identity(pKeys) });
  }
  return out;
}
