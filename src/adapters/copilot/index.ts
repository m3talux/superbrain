import type { Adapter } from "../types.js";

export const copilot: Adapter = {
  id: "copilot",
  name: "GitHub Copilot",
  implemented: false,
  detect: () => false,
  plan: () => ({ files: [], blocks: [], notes: ["not implemented yet"] }),
  install: () => undefined,
  uninstall: () => undefined,
};
