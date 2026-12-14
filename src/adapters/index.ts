import { antigravity } from "./antigravity/index.js";
import { claudeCode } from "./claude-code/index.js";
import { codex } from "./codex/index.js";
import { copilot } from "./copilot/index.js";
import { generic } from "./generic/index.js";
import { grokBuild } from "./grok-build/index.js";
import { opencode } from "./opencode/index.js";
import type { Adapter } from "./types.js";

export const adapters: Adapter[] = [claudeCode, copilot, codex, grokBuild, antigravity, opencode, generic];

export function findAdapter(id: string): Adapter | undefined {
  return adapters.find((a) => a.id === id);
}
