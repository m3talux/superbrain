import type { Adapter } from "../types.js";

export const claudeCode: Adapter = {
  id: "claude-code",
  name: "Claude Code",
  implemented: false,
  detect: () => false,
  plan: () => ({ files: [], blocks: [], notes: ["not implemented yet"] }),
  install: () => undefined,
  uninstall: () => undefined,
};
