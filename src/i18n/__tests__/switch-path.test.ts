import { describe, expect, it } from "vitest";
import { switchLocalePath } from "../switch-path";

describe("switchLocalePath", () => {
  it("swaps the locale on the home path", () => {
    expect(switchLocalePath("/es", "en")).toBe("/en");
    expect(switchLocalePath("/en", "es")).toBe("/es");
  });

  it("keeps the nested route when swapping", () => {
    expect(switchLocalePath("/es/about", "en")).toBe("/en/about");
    expect(switchLocalePath("/en/privacy", "es")).toBe("/es/privacy");
  });

  it("handles a deeper nested route", () => {
    expect(switchLocalePath("/es/alertas/confirmar", "en")).toBe("/en/alertas/confirmar");
  });

  it("is a no-op path-wise when the target is the current locale", () => {
    expect(switchLocalePath("/es/about", "es")).toBe("/es/about");
  });

  it("prefixes an unprefixed path", () => {
    expect(switchLocalePath("/", "en")).toBe("/en");
    expect(switchLocalePath("", "es")).toBe("/es");
    expect(switchLocalePath("/foo", "en")).toBe("/en/foo");
  });

  it("does not mistake a locale-like segment for the locale", () => {
    expect(switchLocalePath("/es/espresso", "en")).toBe("/en/espresso");
  });
});
