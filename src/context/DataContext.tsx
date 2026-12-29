import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Dataset, DatasetKind, PropertyReport, SiteInfo } from "../lib/types";
import { readFile } from "../lib/parse";
import { detectDataset, remapAs, requiredMet } from "../lib/detect";
import { analyzeAll } from "../lib/analyze";
import { auditText, autoSummary } from "../lib/ai";
import { cleanTable, redactCards } from "../lib/cardGuard";
import {
  askSummary, deleteAllAuditFiles, deleteAuditTable, loadAuditFiles, saveAuditFile, saveSite, updateAuditTable, type TableChanges,
} from "../lib/auditFiles";
import { clearOldFiles, loadOldFiles, loadOldSites } from "../lib/store";
import { monthlyStore, rowsFromDatasets, keepSavedRows, datasetsFromRows, type ParkerRow, type InvoiceRow, type NewParker } from "../lib/monthlyStore";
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
  removeDataset: (id: string) => Promise<void>;
  setProperty: (id: string, property: string) => void;
  setKind: (id: string, kind: DatasetKind) => void;
  setMapping: (id: string, field: string, column: number | null) => void;
  /** Deletes the uploaded files for the whole organization. */
  clearAll: () => Promise<void>;
  /** Uploaded files, shared by the organization. */
  filesStatus: "idle" | "loading" | "error";
  filesError: string;
  reloadFiles: () => Promise<void>;
  /** Files an earlier version kept only in this browser. */
  oldFiles: string[];
  shareOldFiles: () => Promise<void>;
  discardOldFiles: () => Promise<void>;
  ensureSummary: (property: string) => void;
  noteAi: (ok: boolean) => void;
  /** Monthly parkers saved to the account . */
  monthly: { parkers: ParkerRow[]; invoices: InvoiceRow[] };
  monthlyStatus: "idle" | "loading" | "saving" | "error";
  monthlyError: string;
  addParker: (p: NewParker) => Promise<void>;
  removeParker: (id: string) => Promise<void>;
  markPaid: (parkerId: string, paidDate: string) => Promise<void>;
  reimport: (datasetId: string) => Promise<void>;
  /** Spaces and overnight cars per property, entered on Insights (shared). */
  sites: Record<string, SiteInfo>;
  setSite: (property: string, info: SiteInfo) => void;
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
  const { userId, mode, activeOrgId, hasModule, profileLoading } = useAuth();
  // A disabled module is never requested: the server would refuse, and there is nothing to show.
  const auditOn = hasModule("audit_insights");
  const monthlyOn = hasModule("monthly_parkers");
  const aiOn = hasModule("ai_assistant");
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
  const [filesStatus, setFilesStatus] = useState<DataState["filesStatus"]>("idle");
  const [filesError, setFilesError] = useState("");
  const [sites, setSites] = useState<Record<string, SiteInfo>>({});
  const filesReqSeq = useRef(0);
  /** Changed here while the saved list was still loading: the list must not undo it. */
  const touched = useRef({ sources: new Set<string>(), removed: new Set<string>() });

  const noteAi = useCallback((ok: boolean) => {
    aiStatusRef.current = ok ? "online" : "offline";
    setAiStatus(aiStatusRef.current);
  }, []);

  const reloadMonthly = useCallback(async () => {
    if (!userId || !monthlyOn) return;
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
  }, [userId, monthlyOn]);

  const reloadFiles = useCallback(async () => {
    if (!userId || !auditOn) return;
    const seq = ++filesReqSeq.current;
    touched.current = { sources: new Set(), removed: new Set() };
    setFilesStatus("loading");
    try {
      const saved = await loadAuditFiles();
      if (seq !== filesReqSeq.current) return;
      const { sources, removed } = touched.current;
      setDatasets((prev) => [
        ...saved.datasets.filter((d) => !sources.has(d.source) && !removed.has(d.id)),
        ...prev.filter((d) => !d.saved || sources.has(d.source)),
      ]);
      setSites(saved.sites);
      setFilesStatus("idle");
      setFilesError("");
    } catch (e) {
      if (seq !== filesReqSeq.current) return;
      setFilesStatus("error");
      setFilesError(`Couldn't load your files: ${e instanceof Error ? e.message : String(e)}`);
    }
  }, [userId, auditOn]);

  /** Copy uploaded roster / payment tables for one property into Monthly parkers. */
  const importQueue = useRef<Promise<void>>(Promise.resolve());
  const importMonthly = useCallback(async (property: string, tables: Dataset[]): Promise<number> => {
    const roster = tables.find((d) => d.kind === "roster" && requiredMet(d.kind, d.mapping));
    const payments = tables.find((d) => d.kind === "payments" && requiredMet(d.kind, d.mapping));
    const imported = rowsFromDatasets(property, roster, payments);
    if (!imported.parkers.length) return 0;
    // One import at a time: files dropped together may belong to the same property.
    const run = importQueue.current.then(async () => {
      const { parkers, invoices } = keepSavedRows(
        property, imported, { roster: !!roster, payments: !!payments }, await monthlyStore.load(),
      );
      await monthlyStore.replaceProperty(property, parkers, invoices);
    });
    importQueue.current = run.catch(() => undefined);
    await run;
    return imported.parkers.length;
  }, []);

  const analysisSets = useMemo(
    () => [
      ...datasets.filter((d) => (isMonthlyKind(d) ? monthlyOn && d.imported === undefined : auditOn)),
      ...datasetsFromRows(monthly.parkers, monthly.invoices),
    ],
    [datasets, monthly, auditOn, monthlyOn],
  );
  const setSite = useCallback((property: string, info: SiteInfo) => {
    setSites((cur) => ({ ...cur, [property]: info }));
    saveSite(property, info).then(
      () => setFilesError(""),
      (e) => setFilesError(`Couldn't save the spaces of ${property}: ${e instanceof Error ? e.message : String(e)}`),
    );
  }, []);
  const reports = useMemo(() => analyzeAll(analysisSets, new Date(), sites), [analysisSets, sites]);

  /** Reads files, imports rosters into Monthly parkers and saves the tables. False if one was not saved. */
  const ingest = useCallback(async (files: File[], withMonthly = true): Promise<boolean> => {
    let allSaved = true;
    setReading((r) => [...r, ...files.map((f) => f.name)]);
    await Promise.all(files.map(async (file) => {
      try {
        const read = (await readFile(file)).map(cleanTable);
        const tables = read.map((r) => r.table);
        const cardCells = read.reduce((n, r) => n + r.removed, 0);
        setNotices((n) => [
          ...n.filter((x) => x.file !== file.name),
          ...(cardCells > 0
            ? [{ file: file.name, message: `payment card data was found and removed from ${cardCells} cell${cardCells > 1 ? "s" : ""}. Only the cleaned data is saved. Ideally, export it without card numbers.` }]
            : []),
        ]);
        if (!tables.length) throw new Error("No table found in this file.");
        // Without ParkGrid Audit, a file only feeds Monthly parkers. An unrecognized one stays: its type can be picked.
        const detected = tables.map((t) => detectDataset(t)).filter((d) => auditOn || isMonthlyKind(d) || d.kind === "unknown");
        if (!detected.length) {
          throw new Error("This is not a monthly roster or a payment history. ParkGrid Audit is disabled for your organization.");
        }
        const monthlyTables = detected.filter(isMonthlyKind);
        if (monthlyTables.length && monthlyOn) {
          if (!withMonthly) {
            // An old copy: the saved Monthly parkers are more recent.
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
        const source = redactCards(file.name);
        touched.current.sources.add(source);
        const show = (tables: Dataset[]) =>
          setDatasets((prev) => [...prev.filter((d) => d.source !== file.name && d.source !== source), ...tables]);
        try {
          show(auditOn ? await saveAuditFile(source, detected) : detected);
          setErrors((e) => e.filter((x) => x.file !== file.name));
        } catch (e) {
          allSaved = false;
          show(detected);
          const reason = e instanceof Error ? e.message : String(e);
          setErrors((errs) => [...errs.filter((x) => x.file !== file.name), { file: file.name, message: `not saved, so only you can see it until you refresh the page. ${reason}` }]);
        }
      } catch (e) {
        allSaved = false;
        setErrors((errs) => [...errs.filter((x) => x.file !== file.name), { file: file.name, message: e instanceof Error ? e.message : String(e) }]);
      } finally {
        setReading((r) => r.filter((n) => n !== file.name));
      }
    }));
    return allSaved;
  }, [importMonthly, reloadMonthly, auditOn, monthlyOn]);

  // Charge les abonnes mensuels pour la session active et reinitialise l'etat lors d'un changement d'utilisateur ou d'organisation.
  const dropMonthly = useCallback(() => {
    monthlyReqSeq.current += 1;
    setMonthly({ parkers: [], invoices: [] });
    setMonthlyStatus("idle");
    setMonthlyError("");
  }, []);
  const dropFiles = useCallback(() => {
    filesReqSeq.current += 1;
    setDatasets([]);
    setSites({});
    setFilesStatus("idle");
    setFilesError("");
  }, []);
  const lastScope = useRef<string | null>(null);
  useEffect(() => {
    const scope = userId ? `${userId}|${mode}|${activeOrgId ?? ""}` : null;
    if (lastScope.current && lastScope.current !== scope) {
      setDatasets([]);
      setSites({});
      setErrors([]);
      setNotices([]);
      setSummaries({});
      requested.current.clear();
      setMonthly({ parkers: [], invoices: [] });
    }
    lastScope.current = scope;
    if (userId && profileLoading) return; // the modules of the organization are not known yet
    if (userId) {
      if (monthlyOn) void reloadMonthly();
      else dropMonthly();
      if (auditOn) void reloadFiles();
      else dropFiles();
    } else {
      // Invalide toute requete en cours apres deconnexion pour eviter un remplissage tardif.
      dropMonthly();
      dropFiles();
    }
  }, [userId, mode, activeOrgId, profileLoading, auditOn, monthlyOn, reloadMonthly, reloadFiles, dropMonthly, dropFiles]);

  const [oldFiles, setOldFiles] = useState<File[]>([]);
  useEffect(() => {
    void loadOldFiles().then(setOldFiles);
  }, []);
  const dropOldFiles = async () => {
    await clearOldFiles();
    setOldFiles([]);
  };

  const loadSample = useCallback(async () => {
    const names = auditOn ? SAMPLE_FILES : SAMPLE_FILES.filter((name) => name.includes("Roster"));
    const files = await Promise.all(names.map(async (name) => {
      const blob = await (await fetch(`/sample/${name}`)).blob();
      return new File([blob], name, { type: blob.type });
    }));
    await ingest(files);
  }, [ingest, auditOn]);

  /** Applies a choice at once and saves it shortly after, so typing a name sends one request. */
  const unsent = useRef(new Map<string, { changes: TableChanges; timer: number }>());
  const change = (id: string, make: (d: Dataset) => TableChanges) => {
    const current = datasets.find((d) => d.id === id);
    if (!current) return;
    const changes = make(current);
    setDatasets((ds) => ds.map((d) => (d.id === id ? { ...d, ...changes } : d)));
    if (!current.saved) return;
    const waiting = unsent.current.get(id);
    if (waiting) window.clearTimeout(waiting.timer);
    const all = { ...waiting?.changes, ...changes };
    const timer = window.setTimeout(() => {
      unsent.current.delete(id);
      if (all.property !== undefined && !all.property.trim()) return; // name being retyped
      updateAuditTable(id, all).then(
        () => setFilesError(""),
        (e) => setFilesError(`Couldn't save that change: ${e instanceof Error ? e.message : String(e)}`),
      );
    }, 600);
    unsent.current.set(id, { changes: all, timer });
  };

  const ensureSummary = useCallback((property: string) => {
    const report = reports.find((r) => r.property === property);
    if (!report) return;
    const key = `${property}|${report.findings.map((f) => f.title).join("|")}`;
    if (requested.current.has(key)) return;
    requested.current.add(key);

    setSummaries((s) => ({ ...s, [key]: { text: autoSummary(report), by: "auto", loading: aiOn } }));
    if (!aiOn) return;
    void askSummary(auditText([report]))
      .then((text) => {
        noteAi(true);
        setSummaries((cur) => ({ ...cur, [key]: { text, by: "ai", loading: false } }));
      })
      .catch(() => {
        noteAi(false);
        setSummaries((cur) => ({ ...cur, [key]: { ...cur[key], loading: false } }));
      });
  }, [reports, noteAi, aiOn]);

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
    addFiles: async (files) => { await ingest(files); },
    loadSample,
    filesStatus: profileLoading ? "loading" : filesStatus, filesError, reloadFiles,
    oldFiles: oldFiles.map((f) => f.name),
    shareOldFiles: async () => {
      for (const [property, site] of Object.entries(loadOldSites())) if (!sites[property]) setSite(property, site);
      if (await ingest(oldFiles, false)) await dropOldFiles();
    },
    discardOldFiles: dropOldFiles,
    removeDataset: async (id) => {
      try {
        if (datasets.find((d) => d.id === id)?.saved) await deleteAuditTable(id);
        touched.current.removed.add(id);
        setDatasets((ds) => ds.filter((d) => d.id !== id));
        setFilesError("");
      } catch (e) {
        setFilesError(`Couldn't remove that file: ${e instanceof Error ? e.message : String(e)}`);
      }
    },
    setProperty: (id, property) => change(id, () => ({ property })),
    setKind: (id, kind) => change(id, (d) => {
      const { mapping, mappedBy, confidence } = remapAs(d, kind);
      return { kind, mapping, mappedBy, confidence };
    }),
    setMapping: (id, field, column) => change(id, (d) => ({ mapping: { ...d.mapping, [field]: column }, mappedBy: "user" })),
    clearAll: async () => {
      try {
        if (auditOn) await deleteAllAuditFiles();
        filesReqSeq.current += 1; // a list still loading would bring them back
        setFilesStatus("idle");
        setFilesError("");
        setDatasets([]); setErrors([]); setNotices([]); setSummaries({}); requested.current.clear();
      } catch (e) {
        setFilesError(`Couldn't remove the files: ${e instanceof Error ? e.message : String(e)}`);
      }
    },
    ensureSummary,
    noteAi,
    monthly, monthlyStatus: profileLoading ? "loading" : monthlyStatus, monthlyError,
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
        await Promise.all(group.filter((g) => g.saved).map((g) => updateAuditTable(g.id, { imported: n })));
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
