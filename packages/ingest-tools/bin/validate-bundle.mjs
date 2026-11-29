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

const { runValidateCli } = await import(pathToFileURL(join(pkgRoot, "src/cli.ts")).href);
process.exitCode = await runValidateCli(process.argv.slice(2));
