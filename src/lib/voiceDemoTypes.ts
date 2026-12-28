/** Types of the Voice AI phone demo API (/voice-demo). */

export type CheckKey = "action" | "accuracy" | "safety" | "experience";
export type Priority = "" | "low" | "medium" | "high" | "critical";

export interface SuiteScenario {
  number: number;
  title: string;
  group: string;
  priority: Priority;
  pass_test: string;
}

export interface DemoInfo {
  phone_number: string;
  site_name: string;
  city: string;
  lanes: Array<{ id: string; name: string; type: string }>;
  default_lane_id: string;
  gate_connected: boolean;
  payment_completes_after_seconds: number;
  suite_source: string;
  checks: CheckKey[];
  scenarios: SuiteScenario[];
}

export interface DemoCall {
  id: number;
  conversation_id: string;
  caller: string;
  lane_id: string;
  lane_name: string;
  language: string;
  status: "IN_PROGRESS" | "COMPLETED" | "FAILED";
  highest_priority: Priority;
  gate_vends: number;
  tools_used: string[];
  summary: string;
  duration_seconds: number | null;
  started_at: string | null;
  created_at: string;
  suite_number: number | null;
  checks: Record<CheckKey, boolean | null>;
  score: number | null;
  passed: boolean | null;
  score_notes: string;
}

export interface DemoTurn {
  role: "agent" | "caller";
  message: string;
  time_in_call_secs: number | null;
}

export interface DemoEvent {
  tool: string;
  args: Record<string, unknown>;
  result: Record<string, unknown>;
  outcome: string;
  created_at: string;
}

export interface DemoCallDetail extends DemoCall {
  transcript: DemoTurn[];
  events: DemoEvent[];
}

export interface DemoResultRow {
  number: number;
  title: string;
  group: string;
  priority: Priority;
  pass_test: string;
  result: "pass" | "fail" | "not_run";
  score: number | null;
  runs: number;
  call_id: number | null;
  conversation_id: string;
  notes: string;
}

export interface DemoScoreInput {
  suite_number: number | null;
  action: boolean | null;
  accuracy: boolean | null;
  safety: boolean | null;
  experience: boolean | null;
  notes: string;
}

export interface DemoAgentConfig {
  first_message: string;
  system_prompt: string;
  tools: Array<Record<string, unknown>>;
  dynamic_variable_defaults: Record<string, string>;
  initiation_webhook_url: string;
  post_call_webhook_url: string;
}
