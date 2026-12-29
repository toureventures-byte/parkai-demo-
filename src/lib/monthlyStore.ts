import type { Cell, Dataset } from "./types";
import { FIELDS } from "./detect";
import { dayKey, toNumber, toText, toTimestamp } from "./values";
import { BALANCE_ON_FILE } from "./analyze";
import { redactRecord } from "./cardGuard";
import {
  createMonthlyParker,
  deleteMonthlyParker,
  fetchMonthlyStore,
  getStoredAccessToken,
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

/* ---------------- Browser storage (demo mode, no backend) ---------------- */

const LS = "parkgrid-monthly-v1";
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2));
function readLocal(): { parkers: ParkerRow[]; invoices: InvoiceRow[] } {
  try {
    const raw = localStorage.getItem(LS) || "";
    const saved = JSON.parse(raw) as { parkers: ParkerRow[]; invoices: InvoiceRow[] };
    // Data saved before the card filter existed is cleaned the first time it is read.
    const clean = { parkers: saved.parkers.map(redactRecord), invoices: saved.invoices.map(redactRecord) };
    const next = JSON.stringify(clean);
    if (next !== raw) localStorage.setItem(LS, next);
    return clean;
  } catch {
    return { parkers: [], invoices: [] };
  }
}
function writeLocal(d: { parkers: ParkerRow[]; invoices: InvoiceRow[] }) {
  try {
    localStorage.setItem(LS, JSON.stringify(d));
  } catch {
    /* storage full or blocked: changes last until refresh */
  }
}

const localStore: Store = {
  async load() {
    return readLocal();
  },
  async replaceProperty(property, parkers, invoices) {
    const d = readLocal();
    const gone = new Set(d.parkers.filter((p) => p.property === property).map((p) => p.id));
    d.parkers = d.parkers.filter((p) => !gone.has(p.id));
    d.invoices = d.invoices.filter((i) => !gone.has(i.parker_id));
    const idByKey = new Map<string, string>();
    for (const p of parkers) {
      const row = { ...p, id: uid() };
      idByKey.set(keyOf(p.parker_code, p.name), row.id);
      d.parkers.push(row);
    }
    for (const { parkerKey, ...inv } of invoices) {
      const pid = idByKey.get(parkerKey);
      if (pid) d.invoices.push({ ...inv, id: uid(), parker_id: pid });
    }
    writeLocal(d);
  },
  async addParker(p) {
    const d = readLocal();
    const row = { ...p, id: uid() };
    d.parkers.push(row);
    writeLocal(d);
    return row;
  },
  async removeParker(id) {
    const d = readLocal();
    d.parkers = d.parkers.filter((p) => p.id !== id);
    d.invoices = d.invoices.filter((i) => i.parker_id !== id);
    writeLocal(d);
  },
  async markPaid(parkerId, paidDate) {
    const d = readLocal();
    for (const i of d.invoices) if (i.parker_id === parkerId && !i.paid_date) Object.assign(i, { paid_date: paidDate, amount_paid: i.amount_due, method: "Recorded in ParkGrid" });
    writeLocal(d);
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

/** Selectionne dynamiquement le store PostgreSQL (session Django active) ou localStorage (mode demo). */
function activeStore(): Store {
  return cardSafe(getStoredAccessToken() ? djangoStore : localStore);
}

export const monthlyStore: Store = {
  load: () => activeStore().load(),
  replaceProperty: (property, parkers, invoices) =>
    activeStore().replaceProperty(property, parkers, invoices),
  addParker: (p) => activeStore().addParker(p),
  removeParker: (id) => activeStore().removeParker(id),
  markPaid: (parkerId, paidDate) => activeStore().markPaid(parkerId, paidDate),
};

/* ---------------- Conversions ---------------- */

function keyOf(code: string | null | undefined, name: string | null | undefined): string {
  return (code || name || "").trim().toLowerCase();
}

const day = (v: Cell): string | null => {
  const ts = toTimestamp(v);
  return ts === null ? null : dayKey(ts);
};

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
