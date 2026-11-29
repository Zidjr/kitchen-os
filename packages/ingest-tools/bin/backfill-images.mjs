#!/usr/bin/env node
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const pkgRoot = resolve(__dirname, "..");

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      specifier.endsWith(".js") &&
      context.parentURL?.endsWith(".ts")
    ) {
      const candidateTs = resolve(
        dirname(fileURLToPath(context.parentURL)),
        specifier.slice(0, -3) + ".ts",
      );
      if (existsSync(candidateTs)) {
        return { url: pathToFileURL(candidateTs).href, shortCircuit: true };
      }
    }
    return nextResolve(specifier, context);
  },
});

const { runBackfillImagesCli } = await import(
  pathToFileURL(join(pkgRoot, "src/media-extract.ts")).href
);

const argv = process.argv.slice(2);
const defaultOutDir = resolve(pkgRoot, "../ui-app/public/recipes");
const hasOutDir =
  argv.includes("--out-dir") ||
  argv.includes("--probe-only") ||
  argv.includes("--help") ||
  argv.includes("-h");
const effectiveArgv = hasOutDir ? argv : [...argv, "--out-dir", defaultOutDir];

const result = await runBackfillImagesCli(effectiveArgv);
if (result.stdout) {
  process.stdout.write(result.stdout);
}
if (result.stderr) {
  process.stderr.write(result.stderr);
}
process.exitCode = result.exitCode;
