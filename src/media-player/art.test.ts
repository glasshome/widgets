import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ART, besideKind, kindOf } from "./art";

/** Width over height, from the header of a WebP with transparency. */
function ratioOf(file: string) {
  const bytes = readFileSync(join(import.meta.dir, "files", file));
  expect(bytes.toString("ascii", 12, 16)).toBe("VP8X");
  return (bytes.readUIntLE(24, 3) + 1) / (bytes.readUIntLE(27, 3) + 1);
}

describe("media player art", () => {
  it.each(Object.values(ART))("$file has the ratio its box is given", ({ file, ratio }) => {
    expect(ratioOf(file)).toBeCloseTo(ratio, 5);
  });

  it("follows the home until a picture is picked", () => {
    expect(kindOf("device", "tv")).toBe("tv");
    expect(kindOf("device", "receiver")).toBe("receiver");
    expect(kindOf("device", "speaker")).toBe("speaker");
    expect(kindOf("device")).toBe("speaker");
    expect(kindOf("soundbar", "tv")).toBe("soundbar");
  });

  it("stands speakers beside a picked soundbar or television, and more of the same beside a smart one", () => {
    expect(besideKind("soundbar", "speaker")).toBe("speaker");
    expect(besideKind("tv")).toBe("speaker");
    expect(besideKind("smart")).toBe("smart");
    expect(besideKind("smart", "tv")).toBe("tv");
  });
});
