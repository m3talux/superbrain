export const NODE_FLOOR = "22.12.0";

// WHY: a fixed list, not a network call, so `doctor` stays offline; refresh it with the date when the Node release schedule changes.
export const NODE_END_OF_LIFE = { lines: [18, 19, 20, 21, 23, 25], checked: "2026-12-15" };

export interface NodeCheck {
  ok: boolean;
  endOfLife: boolean;
}

export function checkNode(version: string): NodeCheck {
  const parts = version.split(".").map(Number);
  const floor = NODE_FLOOR.split(".").map(Number);
  const below = parts[0]! < floor[0]! || (parts[0] === floor[0] && (parts[1]! < floor[1]! || (parts[1] === floor[1] && parts[2]! < floor[2]!)));
  return { ok: !below, endOfLife: NODE_END_OF_LIFE.lines.includes(parts[0]!) };
}
