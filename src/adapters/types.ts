import type { Paths } from "../core/paths.js";

import type { Scope } from "../core/manifest.js";

export type { Scope };

export type HarnessId = "claude-code" | "copilot" | "codex" | "grok-build" | "antigravity" | "opencode" | "generic";

export interface AdapterContext {
  scope: Scope;
  paths: Paths;
  userHome: string;
  projectDir: string;
  env: NodeJS.ProcessEnv;
  dryRun: boolean;
  held?: { keep: Set<string>; files: Set<string> };
  out(text: string): void;
  err(text: string): void;
}

export interface PlannedFile {
  path: string;
  content: string;
}

export interface PlannedBlock {
  path: string;
  text: string;
}

export interface AdapterPlan {
  files: PlannedFile[];
  blocks: PlannedBlock[];
  notes: string[];
}

export interface Adapter {
  id: HarnessId;
  name: string;
  implemented: boolean;
  detect(ctx: Pick<AdapterContext, "userHome" | "projectDir" | "env">): boolean;
  plan(ctx: AdapterContext): AdapterPlan;
  install(ctx: AdapterContext): void;
  uninstall(ctx: AdapterContext): string[];
}
