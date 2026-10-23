/**
 * Keeps the docs in the shape docs/README.md describes, so they don't drift
 * back into a stack of session logs. Fails if:
 *   - a relative link or heading anchor in the docs is broken;
 *   - a file under docs/ is not listed in docs/README.md;
 *   - CLAUDE.md, STATUS.md or ROADMAP.md outgrow their size caps;
 *   - a section of core-rules.md is missing from its index;
 *   - a code comment cites a docs file that doesn't exist.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, normalize, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = normalize(join(dirname(fileURLToPath(import.meta.url)), ".."));
const read = (rel: string) => readFileSync(join(root, rel), "utf8");

function walk(dir: string, ext: string): string[] {
  return readdirSync(join(root, dir), { withFileTypes: true }).flatMap((e) => {
    const rel = join(dir, e.name);
    return e.isDirectory() ? walk(rel, ext) : rel.endsWith(ext) ? [rel] : [];
  });
}

const docFiles = walk("docs", ".md");
const mdFiles = ["README.md", "CLAUDE.md", "tools/README.md", ...docFiles];

const stripCode = (t: string) => t.replace(/```[\s\S]*?```/g, "");
/** GitHub's heading anchor: lowercase, drop punctuation, spaces to hyphens. */
const slug = (h: string) =>
  h
    .toLowerCase()
    .replace(/[`*]/g, "")
    .replace(/[^\w\- ]/g, "")
    .trim()
    .replace(/ /g, "-");
const headings = (rel: string) =>
  [...stripCode(read(rel)).matchAll(/^(#{1,6})\s+(.*)$/gm)].map((m) => ({ level: m[1]!.length, text: m[2]!.trim() }));

describe("docs", () => {
  it("has no broken relative links or heading anchors", () => {
    const bad: string[] = [];
    for (const f of mdFiles) {
      for (const m of stripCode(read(f)).matchAll(/\]\(([^)\s]+)\)/g)) {
        const url = m[1]!;
        if (/^(https?:|mailto:)/.test(url)) continue;
        const [path, frag] = url.split("#");
        const target = path ? normalize(join(dirname(f), path)) : f;
        if (!existsSync(join(root, target))) {
          bad.push(`${f}: missing ${url}`);
        } else if (frag && target.endsWith(".md") && !headings(target).some((h) => slug(h.text) === frag)) {
          bad.push(`${f}: no heading for ${url}`);
        }
      }
    }
    expect(bad).toEqual([]);
  });

  it("lists every file under docs/ in docs/README.md", () => {
    const readme = read("docs/README.md");
    const missing = docFiles
      .filter((f) => f !== "docs/README.md")
      .filter((f) => !readme.includes(`](${relative("docs", f)})`));
    expect(missing).toEqual([]);
  });

  it("keeps CLAUDE.md, STATUS.md and ROADMAP.md short", () => {
    // CLAUDE.md is loaded into every session; STATUS.md is current state only
    // (session logs go in docs/history/).
    expect(statSync(join(root, "CLAUDE.md")).size).toBeLessThanOrEqual(5500);
    expect(read("docs/STATUS.md").split("\n").length).toBeLessThanOrEqual(70);
    expect(read("docs/ROADMAP.md").split("\n").length).toBeLessThanOrEqual(100);
  });

  it("indexes every section of core-rules.md", () => {
    const text = read("docs/core-rules.md");
    const start = text.indexOf("## Index: which section to read");
    const end = text.indexOf("## Purpose and principles");
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const indexed = new Set([...text.slice(start, end).matchAll(/\]\(#([^)]+)\)/g)].map((m) => m[1]));
    const missing = headings("docs/core-rules.md")
      .filter((h) => h.level >= 2 && h.level <= 4 && !h.text.startsWith("Index:"))
      .filter((h) => !indexed.has(slug(h.text)))
      .map((h) => h.text);
    expect(missing).toEqual([]);
  });

  it("only cites docs files that exist", () => {
    const bad: string[] = [];
    const src = ["sim", "ui", "scripts", "checks", "tools/pipeline"].flatMap((d) => [
      ...walk(d, ".ts"),
      ...walk(d, ".py"),
      ...walk(d, ".json"),
    ]);
    for (const f of src) {
      for (const m of read(f).matchAll(/docs\/([\w-]+\.md)/g)) {
        if (!existsSync(join(root, "docs", m[1]!))) bad.push(`${f}: docs/${m[1]}`);
      }
    }
    expect(bad).toEqual([]);
  });
});
