#!/usr/bin/env node
import { runBackfillImagesCli } from "../dist/media-extract.js";

const result = await runBackfillImagesCli(process.argv.slice(2));
if (result.stdout) {
  process.stdout.write(result.stdout);
}
if (result.stderr) {
  process.stderr.write(result.stderr);
}
process.exitCode = result.exitCode;
