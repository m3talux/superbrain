import { run } from "./cli.js";

async function readStdin(waitMs?: number): Promise<string> {
  const chunks: Buffer[] = [];
  let timer: NodeJS.Timeout | undefined;
  const silent = new Promise<void>((resolve) => {
    if (waitMs !== undefined) timer = setTimeout(resolve, waitMs);
  });
  const reading = (async () => {
    for await (const c of process.stdin) {
      chunks.push(c as Buffer);
      clearTimeout(timer);
    }
  })();
  await Promise.race([reading, silent]);
  clearTimeout(timer);
  process.stdin.destroy();
  return Buffer.concat(chunks).toString("utf8");
}

let readerGone = false;
process.stdout.on("error", (e: NodeJS.ErrnoException) => {
  if (e.code !== "EPIPE") throw e;
  readerGone = true;
});

const code = await run(process.argv.slice(2), {
  env: process.env,
  cwd: process.cwd(),
  stdin: readStdin,
  out: (s) => process.stdout.write(s),
  err: (s) => process.stderr.write(s),
});
process.exitCode = code;
process.on("exit", () => {
  if (readerGone) process.exitCode = 0;
});
