import type { Adapter } from "../types.js";

export const grokBuild: Adapter = {
  id: "grok-build",
  name: "Grok Build",
  implemented: false,
  detect: () => false,
  plan: () => ({ files: [], blocks: [], notes: ["not implemented yet"] }),
  install: () => undefined,
  uninstall: () => undefined,
};
