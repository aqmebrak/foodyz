import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync("src/app/globals.css", "utf8");

/** Value of a :root variable as #rrggbb, following var() references. */
function token(name: string): string {
  const value = new RegExp(`^\\s*--${name}:\\s*([^;]+);`, "m").exec(css)?.[1].trim();
  if (!value) throw new Error(`--${name} is not defined in globals.css`);
  const ref = /^var\(--([\w-]+)\)$/.exec(value);
  return ref ? token(ref[1]) : value;
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(token(a)), luminance(token(b))].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const SURFACES = ["enamel", "card", "panel"];
const TEXT = ["ink", "muted-foreground", "basil", "caramel", "paprika"];

describe("theme contrast", () => {
  it.each(TEXT.flatMap((t) => SURFACES.map((s) => [t, s])))("%s text on %s is at least 4.5:1", (text, surface) => {
    expect(contrast(text, surface)).toBeGreaterThanOrEqual(4.5);
  });

  it.each([
    ["on-basil", "basil"],
    ["caramel", "caramel-tint"],
    ["paprika", "paprika-tint"],
    ["basil", "basil-tint"],
  ])("%s on %s is at least 4.5:1", (text, surface) => {
    expect(contrast(text, surface)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(SURFACES)("control borders on %s are at least 3:1", (surface) => {
    expect(contrast("control", surface)).toBeGreaterThanOrEqual(3);
  });
});

describe("hover feedback", () => {
  const sources = readdirSync("src", { recursive: true, encoding: "utf8" }).filter(
    (f) => f.endsWith(".tsx") && !f.startsWith("components/ui"),
  );

  // The page colour on a white card is invisible, and a lighter border than the resting one fades the control.
  it.each(["hover:bg-enamel", "hover:border-ink/30"])("never uses %s", (cls) => {
    expect(sources.filter((f) => readFileSync(`src/${f}`, "utf8").includes(cls))).toEqual([]);
  });
});
