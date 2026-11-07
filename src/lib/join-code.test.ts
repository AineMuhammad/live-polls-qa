import { describe, expect, it } from "vitest";
import { generateJoinCode, isValidJoinCode, JOIN_CODE_ALPHABET, JOIN_CODE_LENGTH, normalizeJoinCode } from "./join-code";

describe("join codes", () => {
  it("generates codes of the right length from the unambiguous alphabet", () => {
    for (let i = 0; i < 200; i++) {
      const code = generateJoinCode();
      expect(code).toHaveLength(JOIN_CODE_LENGTH);
      expect(isValidJoinCode(code)).toBe(true);
    }
  });

  it("never uses look-alike characters", () => {
    expect(JOIN_CODE_ALPHABET).not.toMatch(/[01OIL]/);
  });

  it("uses the injected random source", () => {
    expect(generateJoinCode(() => 0)).toBe("AAAAAA");
  });

  it("normalizes what people type", () => {
    expect(normalizeJoinCode(" abc-23x ")).toBe("ABC23X");
    expect(normalizeJoinCode("#team 26")).toBe("TEAM26");
  });

  it("rejects codes with the wrong length or characters", () => {
    expect(isValidJoinCode("ABC23")).toBe(false);
    expect(isValidJoinCode("ABC2301")).toBe(false);
    expect(isValidJoinCode("ABCDE0")).toBe(false);
    expect(isValidJoinCode("abcdef")).toBe(false);
  });
});
