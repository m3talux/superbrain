import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { resolvePaths, readStoreConfig } from "../src/core/paths.js";
import { sandbox, type Sandbox } from "./helpers.js";

let sb: Sandbox;
afterEach(() => sb?.cleanup());

describe("paths", () => {
  it("derives everything from SUPERBRAIN_HOME", () => {
    sb = sandbox();
    const p = resolvePaths(sb.env);
    expect(p.home).toBe(sb.home);
    expect(p.store).toBe(path.join(sb.home, "brain"));
    expect(p.appFile).toBe(path.join(sb.home, "app", "superbrain.mjs"));
    expect(p.shim).toBe(path.join(sb.home, "bin", "superbrain"));
    expect(p.installed).toBe(path.join(sb.home, "installed.json"));
  });

  it("defaults home to ~/.superbrain under the user home", () => {
    sb = sandbox();
    const env = { ...sb.env };
    delete env.SUPERBRAIN_HOME;
    expect(resolvePaths(env).home).toBe(path.join(sb.userHome, ".superbrain"));
  });

  it("store precedence: env, then config.json, then default", () => {
    sb = sandbox();
    fs.mkdirSync(sb.home, { recursive: true });
    fs.writeFileSync(path.join(sb.home, "config.json"), JSON.stringify({ store: "~/from-config" }));
    expect(resolvePaths(sb.env).store).toBe(path.join(sb.userHome, "from-config"));
    expect(resolvePaths({ ...sb.env, SUPERBRAIN_STORE: "/tmp/x-store" }).store).toBe("/tmp/x-store");
  });

  it("reads the store config only when format is 1", () => {
    sb = sandbox();
    const p = resolvePaths(sb.env);
    expect(readStoreConfig(p)).toBeNull();
    fs.mkdirSync(path.dirname(p.storeConfig), { recursive: true });
    fs.writeFileSync(p.storeConfig, JSON.stringify({ format: 1, areas: ["a"], owner: null }));
    expect(readStoreConfig(p)?.areas).toEqual(["a"]);
    fs.writeFileSync(p.storeConfig, JSON.stringify({ format: 2, areas: ["a"] }));
    expect(readStoreConfig(p)).toBeNull();
  });
});
