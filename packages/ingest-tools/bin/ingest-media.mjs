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

const { ingestExternalRecipeMedia } = await import(
  pathToFileURL(join(pkgRoot, "src/media-extract.ts")).href
);

function getArg(argv, flag) {
  const idx = argv.indexOf(flag);
  if (idx === -1 || idx + 1 >= argv.length) return undefined;
  return argv[idx + 1];
}

const argv = process.argv.slice(2);
if (argv.includes("--help") || argv.includes("-h") || argv.length === 0) {
  process.stdout.write(
    "Usage: ingest-media --id <recipe-id> --url <youtube-or-recipe-url> [--out-dir <dir>] [--public-prefix </recipes>]\n",
  );
  process.exit(0);
}

const recipeId = getArg(argv, "--id");
const sourceUrl = getArg(argv, "--url");
const outDir = resolve(getArg(argv, "--out-dir") ?? resolve(pkgRoot, "../ui-app/public/recipes"));
const publicPrefix = getArg(argv, "--public-prefix") ?? "/recipes";

if (!recipeId || !sourceUrl) {
  process.stderr.write(
    "ERROR: Both --id and --url are required.\nUsage: ingest-media --id <recipe-id> --url <youtube-or-recipe-url> [--out-dir <dir>]\n",
  );
  process.exit(2);
}

const result = await ingestExternalRecipeMedia({
  recipeId,
  sourceUrl,
  outputDir: outDir,
  publicPrefix,
});

if (!result.ok) {
  process.stderr.write(`ERROR (${result.error.code}): ${result.error.message}\n`);
  process.exit(1);
}

process.stdout.write(`${JSON.stringify(result.value, null, 2)}\n`);
