import type { Adapter } from "../types.js";

export const generic: Adapter = {
  id: "generic",
  name: "Generic AGENTS.md",
  implemented: false,
  detect: () => false,
  plan: () => ({ files: [], blocks: [], notes: ["not implemented yet"] }),
  install: () => undefined,
  uninstall: () => undefined,
};
