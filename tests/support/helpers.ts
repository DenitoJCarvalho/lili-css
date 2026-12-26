import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const root = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const src = join(root, "src");
export const dist = join(root, "dist");

export const stripComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "");

export function listCss(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return name === "fonts" ? [] : listCss(p);
    return name.endsWith(".css") ? [p] : [];
  });
}

/** caminho relativo a src/, com "/" (ex.: "components/tabs.css") */
export const rel = (file: string) => relative(src, file).split("\\").join("/");

export const read = (file: string) => readFileSync(file, "utf8");

export function imports(indexCss: string): string[] {
  return [...stripComments(indexCss).matchAll(/@import\s+"\.\/([^"]+)"/g)].map((m) => m[1]);
}

export interface PropertyRule {
  name: string;
  file: string;
  syntax: string;
  inherits: string;
  initial: string | null;
}

export function propertyRules(file: string, css: string): PropertyRule[] {
  const out: PropertyRule[] = [];
  for (const m of stripComments(css).matchAll(/@property\s+(--[\w-]+)\s*\{([^}]*)\}/g)) {
    const body = m[2];
    const get = (k: string) => body.match(new RegExp(`${k}\\s*:\\s*([^;]+);?`))?.[1].trim() ?? null;
    out.push({
      name: m[1],
      file,
      syntax: get("syntax") ?? "",
      inherits: get("inherits") ?? "",
      initial: get("initial-value"),
    });
  }
  return out;
}
