import { build } from "esbuild";
import fs from "node:fs";

const out = "dist/superbrain.mjs";
await build({
  entryPoints: ["src/main.ts"],
  outfile: out,
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node20",
  banner: { js: "#!/usr/bin/env node\nimport { createRequire as __cr } from \"node:module\";\nconst require = __cr(import.meta.url);" },
  legalComments: "none",
  logLevel: "warning",
});
fs.chmodSync(out, 0o755);
