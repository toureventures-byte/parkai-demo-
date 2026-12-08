/**
 * Types TypeScript et libelles metier pour le module Voice AI Intercom.
 * Alignement strict 1:1 avec les schemas Pydantic de parkgrid-backend (PLAN.md 2.5 & 3.1).
 */

export const INTERCOM_DIRECTIONS = ["ENTRY", "EXIT"] as const;
export type IntercomDirection = (typeof INTERCOM_DIRECTIONS)[number];

export const PARCS_PROVIDERS = ["MOCK", "FLASH", "HUB_ZEAG", "SKIDATA"] as const;
export type ParcsProvider = (typeof PARCS_PROVIDERS)[number];

export const INTERCOM_LANGUAGES = ["EN", "ES"] as const;
export type IntercomLanguage = (typeof INTERCOM_LANGUAGES)[number];

export const INTERCOM_MOTIFS = [
  "LOST_TICKET",
  "VALIDATION_ISSUE",
  "INSUFFICIENT_FUNDS",
  "HUMAN_REQUEST",
  "OTHER",
] as const;
export type IntercomMotif = (typeof INTERCOM_MOTIFS)[number];

export const INTERCOM_DECISIONS = [
  "OPEN_GRANTED",
  "DENIED_POLICY",
  "DENIED_CAP",
  "TRANSFERRED_HUMAN",
  "PARCS_ERROR",
  "ABANDONED",
] as const;
export type IntercomDecision = (typeof INTERCOM_DECISIONS)[number];

export type OrgRole = "OWNER" | "MANAGER" | "AUDITOR" | "VIEWER";

export type IntercomDateRange = "today" | "7d" | "30d";

export interface IntercomPolicy {
  facility_id: string;
  facility_name: string;
  timezone: string;
  is_enabled: boolean;
  default_language: IntercomLanguage;
  allow_spanish: boolean;
  allow_lost_ticket: boolean;
  allow_validation_issue: boolean;
  allow_insufficient_funds: boolean;
  daily_auto_open_cap: number;
  transfer_phone_number: string;
  parcs_timeout_ms: number;
  opens_today: number;
  resets_at_local: string;
  updated_at: string | null;
}

export interface IntercomPolicyUpdate {
  is_enabled: boolean;
  default_language: IntercomLanguage;
  allow_spanish: boolean;
  allow_lost_ticket: boolean;
  allow_validation_issue: boolean;
  allow_insufficient_funds: boolean;
  daily_auto_open_cap: number;
  transfer_phone_number: string;
  parcs_timeout_ms: number;
}

export interface IntercomLane {
  id: string;
  facility_id: string;
  name: string;
  lane_code: string;
  direction: IntercomDirection;
  sip_did: string;
  sip_extension: string;
  parcs_provider: ParcsProvider;
  parcs_lane_id: string;
  parcs_config: Record<string, unknown>;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface IntercomLaneCreate {
  name: string;
  lane_code: string;
  direction: IntercomDirection;
  sip_did: string;
  sip_extension?: string;
  parcs_provider: ParcsProvider;
  parcs_lane_id: string;
  parcs_config?: Record<string, unknown>;
  is_active: boolean;
}

export type IntercomLaneUpdate = Partial<IntercomLaneCreate>;

export interface IntercomTranscriptTurn {
  speaker: string;
  text: string;
  timestamp?: string;
}

export interface IntercomCallSummary {
  id: string;
  facility_id: string;
  lane_id: string | null;
  lane_name: string;
  lane_code: string;
  direction: IntercomDirection | "";
  external_call_id: string;
  caller_number: string;
  language: IntercomLanguage;
  motif: IntercomMotif;
  decision: IntercomDecision;
  gate_opened: boolean;
  parcs_provider: ParcsProvider | "";
  parcs_latency_ms: number | null;
  parcs_reference_id: string;
  duration_seconds: number;
  has_recording: boolean;
  started_at: string;
}

export interface IntercomCallDetail extends IntercomCallSummary {
  transcript: string;
  transcript_turns: IntercomTranscriptTurn[];
  recording_endpoint: string | null;
  ended_at: string | null;
}

export interface IntercomTodayStats {
  opens_today: number;
  daily_auto_open_cap: number;
  eligible_calls_today: number;
  autonomous_resolution_rate: number | null;
  human_transfers_today: number;
  parcs_p95_latency_ms: number | null;
  hardware_errors_today: number;
}

export interface IntercomCallsPage {
  items: IntercomCallSummary[];
  total: number;
  page: number;
  page_size: number;
  today_stats: IntercomTodayStats;
}

export interface IntercomCallsQuery {
  range?: IntercomDateRange;
  lane_id?: string;
  motif?: IntercomMotif | "";
  decision?: IntercomDecision | "";
  q?: string;
  page?: number;
  page_size?: number;
}

export type BadgeTone = "neutral" | "electric" | "success" | "warning" | "critical";

/** Correspondance stricte des codes de decision vers des libelles metier UI (TR-127). */
export const DECISION_META: Record<IntercomDecision, { label: string; tone: BadgeTone }> = {
  OPEN_GRANTED: { label: "Gate opened", tone: "success" },
  TRANSFERRED_HUMAN: { label: "Transferred", tone: "neutral" },
  DENIED_CAP: { label: "Cap reached", tone: "warning" },
  DENIED_POLICY: { label: "Restricted", tone: "warning" },
  PARCS_ERROR: { label: "Gate error", tone: "critical" },
  ABANDONED: { label: "Abandoned", tone: "neutral" },
};

/** Correspondance des motifs vers des libelles metier en anglais US. */
export const MOTIF_LABELS: Record<IntercomMotif, string> = {
  LOST_TICKET: "Lost ticket",
  VALIDATION_ISSUE: "Validation issue",
  INSUFFICIENT_FUNDS: "Insufficient funds",
  HUMAN_REQUEST: "Human request",
  OTHER: "Other",
};

/** Libelles des controleurs PARCS sans jargon technique. */
export const PARCS_PROVIDER_LABELS: Record<ParcsProvider, string> = {
  MOCK: "Simulation mode",
  FLASH: "Flash",
  HUB_ZEAG: "HUB / ZEAG",
  SKIDATA: "SKIDATA",
};

export const LANGUAGE_LABELS: Record<IntercomLanguage, string> = {
  EN: "English",
  ES: "Spanish",
};

export const DIRECTION_LABELS: Record<IntercomDirection, string> = {
  ENTRY: "Entry",
  EXIT: "Exit",
};

export const ROLE_LABELS: Record<OrgRole, string> = {
  OWNER: "Owner",
  MANAGER: "Manager",
  AUDITOR: "Auditor",
  VIEWER: "Viewer",
};

const E164_REGEX = /^\+[1-9]\d{7,14}$/;
const US_NUMBER_FORMATTER = new Intl.NumberFormat("en-US");

/** Valide un numero de telephone au format international E.164. */
export function isValidE164(value: string): boolean {
  return E164_REGEX.test(value.trim());
}

/** Formate un entier ou decimal avec separateurs US (1,250). */
export function formatNumberUS(value: number): string {
  return US_NUMBER_FORMATTER.format(value);
}

/** Traduit un code de role backend en libelle lisible sans exposer de code brut. */
export function formatRoleLabel(role?: string | null): string {
  if (!role) return "Viewer";
  const upper = role.toUpperCase() as OrgRole;
  return ROLE_LABELS[upper] ?? "Viewer";
}

/** Retourne le libelle et le ton visuel d'une decision d'appel. */
export function getDecisionMeta(decision: string): { label: string; tone: BadgeTone } {
  return DECISION_META[decision as IntercomDecision] ?? { label: "Completed", tone: "neutral" };
}

/** Retourne le libelle metier d'un motif d'appel. */
export function formatMotifLabel(motif: string): string {
  return MOTIF_LABELS[motif as IntercomMotif] ?? "Other";
}

/** Retourne le libelle lisible du controleur de barriere. */
export function formatParcsProvider(provider?: string | null): string {
  if (!provider) return "-";
  return PARCS_PROVIDER_LABELS[provider as ParcsProvider] ?? "Gate controller";
}

/** Formate un numero E.164 US pour la lecture operateur tout en gardant la valeur intacte sinon. */
export function formatPhoneDisplay(phone?: string | null): string {
  if (!phone) return "-";
  const cleaned = phone.trim();
  const usMatch = /^\+1(\d{3})(\d{3})(\d{4})$/.exec(cleaned);
  if (usMatch) {
    return `+1 (${usMatch[1]}) ${usMatch[2]}-${usMatch[3]}`;
  }
  return cleaned;
}

/** Formate une duree en secondes sous forme MM:SS. */
export function formatDurationClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

/** Formate un horodatage ISO dans le fuseau horaire de la propriete. */
export function formatFacilityTimestamp(isoString: string, timezone: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "-";
  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone: timezone || "America/New_York",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).format(date);
  }
}
