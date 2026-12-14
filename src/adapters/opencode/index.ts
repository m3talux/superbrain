import type { Adapter } from "../types.js";

export const opencode: Adapter = {
  id: "opencode",
  name: "OpenCode",
  implemented: false,
  detect: () => false,
  plan: () => ({ files: [], blocks: [], notes: ["not implemented yet"] }),
  install: () => undefined,
  uninstall: () => undefined,
};
