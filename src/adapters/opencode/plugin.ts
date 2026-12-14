const BODY = `import { Plugin } from "@opencode/plugin"
import { spawnSync } from "node:child_process"

const SHIM = __SHIM__
const LIMIT = 10000

function warn(message) {
  console.error("superbrain: " + message)
}

function fit(text) {
  if (text.length <= LIMIT) return text
  const lines = text.split("\\n")
  let kept = lines.length
  const note = () => "(digest trimmed: " + (lines.length - kept) + " lines left out)"
  while (kept > 0 && lines.slice(0, kept).join("\\n").length + 1 + note().length > LIMIT) kept--
  return lines.slice(0, kept).join("\\n") + "\\n" + note()
}

function openSession() {
  try {
    const r = spawnSync(SHIM, ["session", "open"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 20000 })
    if (r.error || r.status !== 0) {
      const why = r.error ? r.error.message : String(r.stderr || "").trim().split("\\n")[0] || "exit " + r.status
      warn("session open failed (" + why + "); no memory digest was loaded.")
      return ""
    }
    return fit(String(r.stdout).trim())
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
  return BODY.replace("__SHIM__", () => JSON.stringify(shim));
}
