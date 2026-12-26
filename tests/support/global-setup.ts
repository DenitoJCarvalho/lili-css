import { execFileSync } from "node:child_process";
import { root } from "./helpers";

// Roda uma vez antes de qualquer teste (inclusive no "vitest" em modo watch):
// gera o dist, para os testes nunca olharem um dist velho ou inexistente.
export default function setup() {
  execFileSync(process.execPath, ["tools/build.mjs"], { cwd: root, stdio: "inherit" });
}
