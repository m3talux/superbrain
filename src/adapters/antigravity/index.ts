import type { Adapter } from "../types.js";

export const antigravity: Adapter = {
  id: "antigravity",
  name: "Antigravity",
  implemented: false,
  detect: () => false,
  plan: () => ({ files: [], blocks: [], notes: ["not implemented yet"] }),
  install: () => undefined,
  uninstall: () => undefined,
};
