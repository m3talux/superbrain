import { build } from "esbuild";
import fs from "node:fs";

const out = "dist/superbrain.mjs";
await build({
  entryPoints: ["src/cli.ts"],
  outfile: out,
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node20",
  banner: { js: "#!/usr/bin/env node" },
  legalComments: "none",
  logLevel: "warning",
});
fs.chmodSync(out, 0o755);
