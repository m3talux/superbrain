import { FIT_LINES } from "../shared.js"

const BODY = `import { Plugin } from "@opencode/plugin"
import { spawnSync } from "node:child_process"

const SHIM = __SHIM__
const LIMIT = 10000

function warn(message) {
  console.error("superbrain: " + message)
}

__FIT__

function openSession() {
  try {
    const r = spawnSync(SHIM, ["session", "open"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 20000 })
    if (r.error || r.status !== 0) {
      const why = r.error ? r.error.message : String(r.stderr || "").trim().split("\\n")[0] || "exit " + r.status
      warn("session open failed (" + why + "); no memory digest was loaded.")
      return ""
    }
    return fitLines(String(r.stdout).trim(), LIMIT)
  } catch (e) {
    warn("session open failed (" + (e && e.message) + "); no memory digest was loaded.")
    return ""
  }
}

export default Plugin.define({
  id: "superbrain",
  async setup(ctx) {
    try {
      let pending = openSession()
      if (pending === "") return
      await ctx.session.hook("context", (event) => {
        if (pending === "") return
        try {
          event.system.push({ type: "text", text: pending })
        } catch (e) {
          warn("could not add the memory digest (" + (e && e.message) + ").")
        }
        pending = ""
      })
    } catch (e) {
      warn("could not register the memory digest (" + String(e && e.message).split("\\n")[0] + ").")
    }
  },
})
`;

export function pluginSource(shim: string): string {
  return BODY.replace("__SHIM__", () => JSON.stringify(shim)).replace("__FIT__", () => FIT_LINES.trim());
}
