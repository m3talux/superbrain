import { doctor } from "./doctor.js";
import { digest } from "./digest.js";
import { finalise } from "./finalise.js";
import { gate } from "./gate.js";
import { indexCommand } from "./indexCommand.js";
import { init } from "./init.js";
import { install } from "./install.js";
import { lint } from "./lint.js";
import { migrate } from "./migrate.js";
import { recall } from "./recall.js";
import { session } from "./session.js";
import { uninstall } from "./uninstall.js";
import type { Command } from "./types.js";
import { version } from "./version.js";
import { weeding } from "./weeding.js";

export const commands: Command[] = [
  init,
  install,
  uninstall,
  doctor,
  lint,
  gate,
  finalise,
  indexCommand,
  recall,
  digest,
  session,
  weeding,
  migrate,
  version,
];
