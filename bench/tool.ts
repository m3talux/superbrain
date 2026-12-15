import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

export interface Lane {
  index: number;
  dir: string;
  home: string;
  userHome: string;
  store: string;
}

export interface Run {
  status: number;
  stdout: string;
  stderr: string;
}

// WHY: only these variables reach the tool: the keys and the rest of the caller's environment stay out.
const PASSED = ["LANG", "LC_ALL", "TMPDIR"];

export class Tool {
  readonly calls: string[][] = [];

  constructor(
    readonly bin: string,
    readonly content: string,
    readonly work: string,
    private base: NodeJS.ProcessEnv,
  ) {}

  lane(index: number): Lane {
    const dir = path.join(this.work, `lane-${index}`);
    return { index, dir, home: path.join(dir, "home"), userHome: path.join(dir, "user"), store: path.join(dir, "home", "brain") };
  }

  env(lane: Lane): NodeJS.ProcessEnv {
    const env: NodeJS.ProcessEnv = {};
    for (const k of PASSED) if (this.base[k] !== undefined) env[k] = this.base[k];
    return {
      ...env,
      // WHY: the scratch stores are rebuilt for every session and question, and a git commit of each costs more than the
      // rest of the tool's work together. With no git on the path, init and finalise say so and carry on without one.
      PATH: path.join(this.work, "no-programs-here"),
      HOME: lane.userHome,
      SUPERBRAIN_HOME: lane.home,
      SUPERBRAIN_USER_HOME: lane.userHome,
      SUPERBRAIN_CONTENT: this.content,
      GIT_CONFIG_GLOBAL: "/dev/null",
      GIT_CONFIG_SYSTEM: "/dev/null",
      GIT_AUTHOR_NAME: "bench",
      GIT_AUTHOR_EMAIL: "bench@example.com",
      GIT_COMMITTER_NAME: "bench",
      GIT_COMMITTER_EMAIL: "bench@example.com",
    };
  }

  reset(lane: Lane): void {
    if (!path.resolve(lane.store).startsWith(path.resolve(this.work) + path.sep)) throw new Error(`refusing to clear ${lane.store}: it is not inside the work folder`);
    fs.rmSync(lane.store, { recursive: true, force: true });
    fs.mkdirSync(lane.userHome, { recursive: true });
  }

  run(lane: Lane, args: string[], input = "", cwd: string = lane.dir): Run {
    fs.mkdirSync(lane.userHome, { recursive: true });
    this.calls.push(args);
    const r = spawnSync(process.execPath, [this.bin, ...args], { cwd, env: this.env(lane), input, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
    if (r.error) throw r.error;
    return { status: r.status ?? 1, stdout: r.stdout, stderr: r.stderr };
  }
}
