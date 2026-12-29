import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Dataset, DatasetKind, PropertyReport, SiteInfo } from "../lib/types";
import { readFile } from "../lib/parse";
import { detectDataset, remapAs, requiredMet } from "../lib/detect";
import { analyzeAll } from "../lib/analyze";
import { autoSummary } from "../lib/ai";
import { cleanTable, redactCards } from "../lib/cardGuard";
import { fetchFacilitySummary, findFacilityWithData, getStoredAccessToken } from "../lib/backendApi";
import { saveFile, removeFile, clearFiles, loadFiles } from "../lib/store";
import { monthlyStore, rowsFromDatasets, datasetsFromRows, type ParkerRow, type InvoiceRow, type NewParker } from "../lib/monthlyStore";
import { useAuth } from "./AuthContext";

export type AiStatus = "unknown" | "online" | "offline";

interface Summary {
  text: string;
  by: "ai" | "auto";
  loading: boolean;
}

interface DataState {
  datasets: Dataset[];
  reports: PropertyReport[];
  reading: string[];
  errors: { file: string; message: string }[];
  /** Files read normally, but in which payment card data was found and removed. */
  notices: { file: string; message: string }[];
  aiStatus: AiStatus;
  summaries: Record<string, Summary>;
  addFiles: (files: File[]) => Promise<void>;
  loadSample: () => Promise<void>;
  removeDataset: (id: string) => void;
  setProperty: (id: string, property: string) => void;
  setKind: (id: string, kind: DatasetKind) => void;
  setMapping: (id: string, field: string, column: number | null) => void;
  clearAll: () => void;
  ensureSummary: (property: string) => void;
  noteAi: (ok: boolean) => void;
  /** Monthly parkers saved to the account (or this browser in demo mode). */
  monthly: { parkers: ParkerRow[]; invoices: InvoiceRow[] };
  monthlyStatus: "idle" | "loading" | "saving" | "error";
  monthlyError: string;
  addParker: (p: NewParker) => Promise<void>;
  removeParker: (id: string) => Promise<void>;
  markPaid: (parkerId: string, paidDate: string) => Promise<void>;
  reimport: (datasetId: string) => Promise<void>;
  /** Spaces and overnight cars per property, entered on Insights (kept in this browser). */
  sites: Record<string, SiteInfo>;
  setSite: (property: string, info: SiteInfo) => void;
}

const SITES_KEY = "parkgrid-sites";
function loadSites(): Record<string, SiteInfo> {
  try {
    return JSON.parse(localStorage.getItem(SITES_KEY) ?? "{}") ?? {};
  } catch {
    return {};
  }
}

const Ctx = createContext<DataState | null>(null);

export const SAMPLE_FILES = [
  "1_Bayfront-Grand-Hotel_Valet-Tickets_Aug10-Oct8.csv",
  "2_Harbor-Street-Self-Park_PARCS-Export_Aug10-Oct8.xlsx",
  "3_Midtown-Plaza-Garage_Monthly-Roster-and-Payments.xlsx",
  "4_Midtown-Plaza-Garage_Daily-Activity-Report_Aug10-Oct8.pdf",
];

const isMonthlyKind = (d: Dataset) => d.kind === "roster" || d.kind === "payments";

export function DataProvider({ children }: { children: ReactNode }) {
  const { userId, mode, activeOrgId } = useAuth();
  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const [monthly, setMonthly] = useState<{ parkers: ParkerRow[]; invoices: InvoiceRow[] }>({ parkers: [], invoices: [] });
  const [monthlyStatus, setMonthlyStatus] = useState<DataState["monthlyStatus"]>("idle");
  const [monthlyError, setMonthlyError] = useState("");
  const [reading, setReading] = useState<string[]>([]);
  const [errors, setErrors] = useState<{ file: string; message: string }[]>([]);
  const [notices, setNotices] = useState<{ file: string; message: string }[]>([]);
  const [aiStatus, setAiStatus] = useState<AiStatus>("unknown");
  const [summaries, setSummaries] = useState<Record<string, Summary>>({});
  const aiStatusRef = useRef<AiStatus>("unknown");
  const requested = useRef(new Set<string>());
  const monthlyReqSeq = useRef(0);

  const noteAi = useCallback((ok: boolean) => {
    aiStatusRef.current = ok ? "online" : "offline";
    setAiStatus(aiStatusRef.current);
  }, []);

  const reloadMonthly = useCallback(async () => {
    if (!userId) return;
    const seq = ++monthlyReqSeq.current;
    setMonthlyStatus("loading");
    try {
      const next = await monthlyStore.load();
      if (seq !== monthlyReqSeq.current) return;
      setMonthly(next);
      setMonthlyStatus("idle");
      setMonthlyError("");
    } catch (e) {
      if (seq !== monthlyReqSeq.current) return;
      setMonthlyStatus("error");
      setMonthlyError(e instanceof Error ? e.message : String(e));
    }
  }, [userId]);

  /** Copy uploaded roster / payment tables for one property into Monthly parkers. */
  const importMonthly = useCallback(async (property: string, tables: Dataset[]): Promise<number> => {
    const roster = tables.find((d) => d.kind === "roster" && requiredMet(d.kind, d.mapping));
    const payments = tables.find((d) => d.kind === "payments" && requiredMet(d.kind, d.mapping));
    const { parkers, invoices } = rowsFromDatasets(property, roster, payments);
    if (!parkers.length) return 0;
    await monthlyStore.replaceProperty(property, parkers, invoices);
    return parkers.length;
  }, []);

  const analysisSets = useMemo(
    () => [...datasets.filter((d) => !(isMonthlyKind(d) && d.imported !== undefined)), ...datasetsFromRows(monthly.parkers, monthly.invoices)],
    [datasets, monthly],
  );
  const [sites, setSites] = useState<Record<string, SiteInfo>>(loadSites);
  const setSite = useCallback((property: string, info: SiteInfo) => {
    setSites((cur) => {
      const next = { ...cur, [property]: info };
      try { localStorage.setItem(SITES_KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
      return next;
    });
  }, []);
  const reports = useMemo(() => analyzeAll(analysisSets, new Date(), sites), [analysisSets, sites]);

  const ingest = useCallback(async (files: File[], persist = true) => {
    setReading((r) => [...r, ...files.map((f) => f.name)]);
    await Promise.all(files.map(async (file) => {
      try {
        const read = (await readFile(file)).map(cleanTable);
        const tables = read.map((r) => r.table);
        const cardCells = read.reduce((n, r) => n + r.removed, 0);
        const hasCards = cardCells > 0 || redactCards(file.name) !== file.name;
        // The original would still contain the cards: never keep it in this browser.
        if (hasCards) await removeFile(file.name);
        setNotices((n) => [
          ...n.filter((x) => x.file !== file.name),
          ...(cardCells > 0
            ? [{ file: file.name, message: `payment card data was found and removed from ${cardCells} cell${cardCells > 1 ? "s" : ""}. The original file was not kept, so upload it again after a page refresh. Ideally, export it without card numbers.` }]
            : []),
        ]);
        if (!tables.length) throw new Error("No table found in this file.");
        const detected = tables.map((t) => detectDataset(t));
        const monthlyTables = detected.filter(isMonthlyKind);
        if (monthlyTables.length) {
          if (!persist) {
            // Restored after a refresh: the saved Monthly parkers are the source of truth.
            monthlyTables.forEach((d) => { d.imported = 0; });
          } else {
            setMonthlyStatus("saving");
            for (const property of new Set(monthlyTables.map((d) => d.property))) {
              const group = monthlyTables.filter((d) => d.property === property);
              try {
                const n = await importMonthly(property, group);
                group.forEach((d) => { d.imported = n; });
              } catch (e) {
                group.forEach((d) => { d.importError = e instanceof Error ? e.message : String(e); });
              }
            }
            await reloadMonthly();
          }
        }
        setDatasets((prev) => [...prev.filter((d) => d.source !== file.name), ...detected]);
        if (persist && !hasCards) void saveFile(file);
        setErrors((e) => e.filter((x) => x.file !== file.name));
      } catch (e) {
        setErrors((errs) => [...errs.filter((x) => x.file !== file.name), { file: file.name, message: e instanceof Error ? e.message : String(e) }]);
      } finally {
        setReading((r) => r.filter((n) => n !== file.name));
      }
    }));
  }, [importMonthly, reloadMonthly]);

  // Charge les abonnes mensuels pour la session active et reinitialise l'etat lors d'un changement d'utilisateur ou d'organisation.
  const lastUser = useRef<string | null>(null);
  const lastScope = useRef<string | null>(null);
  useEffect(() => {
    const scope = userId ? `${userId}|${mode}|${activeOrgId ?? ""}` : null;
    if (lastUser.current && lastUser.current !== userId) {
      setDatasets([]);
      setNotices([]);
      setSummaries({});
      requested.current.clear();
      setMonthly({ parkers: [], invoices: [] });
      void clearFiles();
    } else if (lastScope.current && lastScope.current !== scope) {
      setMonthly({ parkers: [], invoices: [] });
    }
    lastUser.current = userId;
    lastScope.current = scope;
    if (userId) {
      void reloadMonthly();
    } else {
      // Invalide toute requete en cours apres deconnexion pour eviter un remplissage tardif.
      monthlyReqSeq.current += 1;
      setMonthlyStatus("idle");
      setMonthlyError("");
    }
  }, [userId, mode, activeOrgId, reloadMonthly]);

  // Restore files saved in this browser after a page refresh.
  const restored = useRef(false);
  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    void loadFiles().then((files) => { if (files.length) void ingest(files, false); });
  }, [ingest]);

  const loadSample = useCallback(async () => {
    const files = await Promise.all(SAMPLE_FILES.map(async (name) => {
      const blob = await (await fetch(`/sample/${name}`)).blob();
      return new File([blob], name, { type: blob.type });
    }));
    await ingest(files);
  }, [ingest]);

  const update = (id: string, fn: (d: Dataset) => Dataset) => setDatasets((ds) => ds.map((d) => (d.id === id ? fn(d) : d)));

  const ensureSummary = useCallback((property: string) => {
    const report = reports.find((r) => r.property === property);
    if (!report) return;
    const key = `${property}|${report.findings.map((f) => f.title).join("|")}`;
    if (requested.current.has(key)) return;
    requested.current.add(key);

    const token = getStoredAccessToken();
    if (!token) {
      noteAi(false);
      setSummaries((s) => ({ ...s, [key]: { text: autoSummary(report), by: "auto", loading: false } }));
      return;
    }

    setSummaries((s) => ({ ...s, [key]: { text: autoSummary(report), by: "auto", loading: true } }));
    void findFacilityWithData(property)
      .then((fac) => {
        if (!fac) throw new Error("The server has no data for this property");
        return fetchFacilitySummary(fac.id);
      })
      .then((res) => {
        noteAi(true);
        setSummaries((cur) => ({ ...cur, [key]: { text: res.summary, by: "ai", loading: false } }));
      })
      .catch(() => {
        noteAi(false);
        setSummaries((cur) => ({ ...cur, [key]: { ...cur[key], loading: false } }));
      });
  }, [reports, noteAi]);

  const summariesByProperty = useMemo(() => {
    const out: Record<string, Summary> = {};
    for (const r of reports) {
      const key = `${r.property}|${r.findings.map((f) => f.title).join("|")}`;
      if (summaries[key]) out[r.property] = summaries[key];
    }
    return out;
  }, [reports, summaries]);

  /** Execute une mutation Monthly Parkers et preserve l'erreur en cas d'echec. */
  const runMonthlyMutation = async (action: () => Promise<unknown>, reportBanner: boolean) => {
    setMonthlyStatus("saving");
    try {
      await action();
      await reloadMonthly();
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (reportBanner) {
        setMonthlyStatus("error");
        setMonthlyError(msg);
      } else {
        setMonthlyStatus("idle");
      }
      throw e;
    }
  };

  const value: DataState = {
    datasets, reports, reading, errors, notices, aiStatus, summaries: summariesByProperty, sites, setSite,
    addFiles: (files) => ingest(files),
    loadSample,
    removeDataset: (id) => setDatasets((ds) => {
      const gone = ds.find((d) => d.id === id);
      const rest = ds.filter((d) => d.id !== id);
      if (gone && !rest.some((d) => d.source === gone.source)) void removeFile(gone.source);
      return rest;
    }),
    setProperty: (id, property) => update(id, (d) => ({ ...d, property })),
    setKind: (id, kind) => update(id, (d) => remapAs(d, kind)),
    setMapping: (id, field, column) => update(id, (d) => ({ ...d, mapping: { ...d.mapping, [field]: column }, mappedBy: "user" })),
    clearAll: () => { setDatasets([]); setErrors([]); setNotices([]); setSummaries({}); requested.current.clear(); void clearFiles(); },
    ensureSummary,
    noteAi,
    monthly, monthlyStatus, monthlyError,
    addParker: (p) => runMonthlyMutation(() => monthlyStore.addParker(p), false),
    removeParker: (id) => runMonthlyMutation(() => monthlyStore.removeParker(id), true),
    markPaid: (parkerId, paidDate) => runMonthlyMutation(() => monthlyStore.markPaid(parkerId, paidDate), true),
    reimport: async (datasetId) => {
      const ds = datasets.find((d) => d.id === datasetId);
      if (!ds) return;
      const group = datasets.filter((d) => isMonthlyKind(d) && d.source === ds.source && d.property === ds.property);
      setMonthlyStatus("saving");
      try {
        const n = await importMonthly(ds.property, group);
        setDatasets((all) => all.map((d) => (group.some((g) => g.id === d.id) ? { ...d, imported: n, importError: undefined } : d)));
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        setDatasets((all) => all.map((d) => (group.some((g) => g.id === d.id) ? { ...d, importError: msg } : d)));
      } finally {
        await reloadMonthly();
      }
    },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useData() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useData must be used within DataProvider");
  return c;
}
