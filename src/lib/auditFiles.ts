import type { Cell, Dataset, DatasetKind, Mapping, SiteInfo } from "./types";
import { ApiError, authFetch, parseApiError, isModuleOffError, MODULE_OFF } from "./backendApi";

/** Uploaded tables, saved on the server and shared by every member of the organization. */

interface SavedTable {
  id: string;
  source: string;
  sheet: string;
  property: string;
  kind: DatasetKind;
  headers: string[];
  mapping: Mapping;
  mapped_by: Dataset["mappedBy"];
  confidence: number;
  imported: number | null;
}

export type TableChanges = Partial<Pick<Dataset, "property" | "kind" | "mapping" | "mappedBy" | "confidence" | "imported">>;

const PARALLEL_READS = 4;

async function request<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await authFetch(
      path,
      { method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) },
      undefined,
      body === undefined ? {} : { "Content-Type": "application/json" },
    );
  } catch {
    throw new Error("Can't reach ParkGrid. Check your connection and try again.");
  }
  if (res.ok) return (await res.json()) as T;
  const error = await parseApiError(res, "The server could not complete this request. Please try again.");
  const message: Record<number, string> = {
    401: "Your session has expired. Please sign in again.",
    403: "Your role can view files but not change them.",
    413: "This file is too large to save. Split it by month and try again.",
    422: "This file contains values that can't be saved.",
  };
  if (isModuleOffError(error)) throw new ApiError(res.status, MODULE_OFF, error.code);
  throw new ApiError(res.status, message[res.status] ?? (res.status >= 500 ? "The server had a problem. Please try again." : error.detail), error.code);
}

/** JSON has no dates: they travel as {"d": "2026-10-01T10:00:00.000Z"}. */
function encode(cell: Cell): unknown {
  if (cell instanceof Date) return Number.isNaN(cell.getTime()) ? null : { d: cell.toISOString() };
  return cell === undefined || (typeof cell === "number" && !Number.isFinite(cell)) ? null : cell;
}

function decode(cell: unknown): Cell {
  if (cell !== null && typeof cell === "object") {
    const d = (cell as { d?: unknown }).d;
    return typeof d === "string" ? new Date(d) : null;
  }
  return cell as Cell;
}

function toDataset(t: SavedTable, rows: Cell[][]): Dataset {
  return {
    id: t.id, source: t.source, sheet: t.sheet, property: t.property, kind: t.kind, headers: t.headers, rows,
    mapping: t.mapping, confidence: t.confidence, mappedBy: t.mapped_by, imported: t.imported ?? undefined, saved: true,
  };
}

export async function loadAuditFiles(): Promise<{ datasets: Dataset[]; sites: Record<string, SiteInfo> }> {
  const { tables, sites } = await request<{
    tables: SavedTable[];
    sites: { property: string; spaces: number | null; overnight: number | null }[];
  }>("/audit-files");
  const datasets: (Dataset | null)[] = tables.map(() => null);
  let next = 0;
  const worker = async () => {
    while (next < tables.length) {
      const i = next++;
      try {
        const { rows } = await request<{ rows: unknown[][] }>(`/audit-files/${tables[i].id}/rows`);
        datasets[i] = toDataset(tables[i], rows.map((r) => r.map(decode)));
      } catch (e) {
        // Deleted by a colleague between the list and the read.
        if (!(e instanceof ApiError && e.status === 404)) throw e;
      }
    }
  };
  await Promise.all(Array.from({ length: PARALLEL_READS }, worker));
  return {
    datasets: datasets.filter((d): d is Dataset => d !== null),
    sites: Object.fromEntries(sites.map((s) => [s.property, { spaces: s.spaces ?? undefined, overnight: s.overnight ?? undefined }])),
  };
}

/** Saves every table of one file; the same file name replaces the previous upload. */
export async function saveAuditFile(source: string, tables: Dataset[]): Promise<Dataset[]> {
  const saved = await request<SavedTable[]>("/audit-files", "POST", {
    source,
    tables: tables.map((t) => ({
      sheet: t.sheet.slice(0, 255), property: t.property, kind: t.kind, headers: t.headers.map((h) => String(h ?? "")),
      rows: t.rows.map((r) => r.map(encode)), mapping: t.mapping, mapped_by: t.mappedBy,
      confidence: Math.min(1, Math.max(0, t.confidence || 0)), imported: t.imported ?? null,
    })),
  });
  return saved.map((t, i) => ({ ...toDataset(t, tables[i].rows), importError: tables[i].importError }));
}

export async function updateAuditTable(id: string, { mappedBy, ...changes }: TableChanges): Promise<void> {
  await request(`/audit-files/${id}`, "PATCH", { ...changes, ...(mappedBy ? { mapped_by: mappedBy } : {}) });
}

export async function deleteAuditTable(id: string): Promise<void> {
  try {
    await request(`/audit-files/${id}`, "DELETE");
  } catch (e) {
    if (!(e instanceof ApiError && e.status === 404)) throw e;
  }
}

export async function deleteAllAuditFiles(): Promise<void> {
  await request("/audit-files", "DELETE");
}

export async function saveSite(property: string, site: SiteInfo): Promise<void> {
  await request("/audit-files/sites", "PUT", { property, spaces: site.spaces ?? null, overnight: site.overnight ?? null });
}

/** ParkGrid AI, answering from the audit passed to it. */
export async function askAssistant(question: string, history: { role: string; content: string }[], audit: string): Promise<string> {
  const recent = history.slice(-4).map((m) => ({ role: m.role, content: m.content.slice(0, 2000) }));
  return (await request<{ answer: string }>("/assistant/chat", "POST", { question: question.slice(0, 1000), history: recent, audit })).answer;
}

export async function askSummary(audit: string): Promise<string> {
  return (await request<{ answer: string }>("/assistant/summary", "POST", { audit })).answer;
}
