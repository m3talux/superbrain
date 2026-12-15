import { describe, expect, it } from "vitest";
import { INSTALL_LOCK_WAIT_MS } from "../src/core/lock.js";

describe("install lock wait", () => {
  it("is long enough for several installs in turn on a slow machine", () => {
    expect(INSTALL_LOCK_WAIT_MS).toBeGreaterThanOrEqual(60_000);
  });
});
