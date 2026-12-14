import type { Adapter } from "../types.js";

export const codex: Adapter = {
  id: "codex",
  name: "Codex",
  implemented: false,
  detect: () => false,
  plan: () => ({ files: [], blocks: [], notes: ["not implemented yet"] }),
  install: () => undefined,
  uninstall: () => undefined,
};
