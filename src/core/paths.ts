import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export interface Paths {
  userHome: string;
  home: string;
  config: string;
  store: string;
  machine: string;
  storeConfig: string;
  catalogue: string;
  appDir: string;
  appFile: string;
  binDir: string;
  shim: string;
  installed: string;
  installLock: string;
}

export interface HomeConfig {
  store?: string;
}

export interface StoreConfig {
  format: 1;
  areas: string[];
  owner: string | null;
}

export const DEFAULT_AREAS = ["personal", "work"];

function expandTilde(p: string, userHome: string): string {
  if (p === "~") return userHome;
  if (p.startsWith("~/")) return path.join(userHome, p.slice(2));
  return p;
}

export function readHomeConfig(configFile: string): HomeConfig {
  try {
    const raw = JSON.parse(fs.readFileSync(configFile, "utf8")) as unknown;
    return raw && typeof raw === "object" ? (raw as HomeConfig) : {};
  } catch {
    return {};
  }
}

export function resolvePaths(env: NodeJS.ProcessEnv = process.env): Paths {
  const userHome = env.SUPERBRAIN_USER_HOME || os.homedir();
  const home = path.resolve(expandTilde(env.SUPERBRAIN_HOME || path.join(userHome, ".superbrain"), userHome));
  const config = path.join(home, "config.json");
  const configured = readHomeConfig(config).store;
  const chosen = env.SUPERBRAIN_STORE || configured || path.join(home, "brain");
  const store = path.resolve(home, expandTilde(chosen, userHome));
  const machine = path.join(store, ".machine");
  const appDir = path.join(home, "app");
  const binDir = path.join(home, "bin");
  return {
    userHome,
    home,
    config,
    store,
    machine,
    storeConfig: path.join(machine, "config", "store.json"),
    catalogue: path.join(machine, "index.md"),
    appDir,
    appFile: path.join(appDir, "superbrain.mjs"),
    binDir,
    shim: path.join(binDir, "superbrain"),
    installed: path.join(home, "installed.json"),
    installLock: path.join(home, "install.lock"),
  };
}

export function readStoreConfig(paths: Paths): StoreConfig | null {
  try {
    const raw = JSON.parse(fs.readFileSync(paths.storeConfig, "utf8")) as Partial<StoreConfig>;
    if (raw.format !== 1 || !Array.isArray(raw.areas)) return null;
    return { format: 1, areas: raw.areas.map(String), owner: raw.owner ?? null };
  } catch {
    return null;
  }
}
