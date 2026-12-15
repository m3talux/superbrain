import path from "node:path";
import { fileURLToPath } from "node:url";
import { main } from "./main.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
process.exitCode = await main(process.argv.slice(2), { env: process.env, root, out: (t) => process.stdout.write(t), err: (t) => process.stderr.write(t) });
