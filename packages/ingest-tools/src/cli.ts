import { readFileSync, writeFileSync } from "node:fs";
import { err, ok, type RecipeBundle, type Result } from "food-core";
import {
  auditRecipeBundleDomain,
  type BundleAuditOptions,
  type BundleDomainAuditReport,
} from "./domain-audit.js";
import { serializeCanonicalRecipeBundle, validateRecipeBundleSchema } from "./validator.js";

export interface ValidatedBundleOutput {
  readonly bundle: RecipeBundle;
  readonly canonical_json: string;
  readonly report: BundleDomainAuditReport;
}

const HELP_TEXT = `Usage: validate-bundle.mjs --input <path> [options]

Validate and canonicalize a Kitchen OS RecipeBundle JSON file against schema,
anti-feature bans, constrained equipment workarounds, dessert limits, and bilingual rules.

Options:
  --input <path>             Path to candidate RecipeBundle JSON file (required)
  --out <path>               Write deterministic canonical RecipeBundle JSON to <path>
  --report <text|json>       Output format to stdout (default: text)
  --check-weekly-plan        Run 7-day generateWeeklyPlan feasibility verification
  --allow-missing-arabic     Do not fail if name_ar / method_note_ar fields are absent
  -h, --help                 Show this help message
`;

/**
 * Validates, domain-audits, and canonically serializes an untrusted RecipeBundle payload.
 */
export function validateAndFormatRecipeBundle(
  raw: unknown,
  options: BundleAuditOptions = {},
): Result<ValidatedBundleOutput> {
  const schemaRes = validateRecipeBundleSchema(raw);
  if (!schemaRes.ok) return schemaRes;

  const auditRes = auditRecipeBundleDomain(schemaRes.value, options);
  if (!auditRes.ok) return auditRes;

  const canonRes = serializeCanonicalRecipeBundle(schemaRes.value);
  if (!canonRes.ok) return canonRes;

  return ok({
    bundle: schemaRes.value,
    canonical_json: canonRes.value,
    report: auditRes.value,
  });
}

function parseCliArgs(argv: readonly string[]): Result<{
  readonly help: boolean;
  readonly inputPath?: string;
  readonly outPath?: string;
  readonly reportFormat: "text" | "json";
  readonly checkWeeklyPlan: boolean;
  readonly requireArabic: boolean;
}> {
  let help = false;
  let inputPath: string | undefined;
  let outPath: string | undefined;
  let reportFormat: "text" | "json" = "text";
  let checkWeeklyPlan = false;
  let requireArabic = true;

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i]!;
    if (token === "-h" || token === "--help") {
      help = true;
    } else if (token === "--input") {
      inputPath = argv[i + 1];
      i += 1;
    } else if (token === "--out") {
      outPath = argv[i + 1];
      i += 1;
    } else if (token === "--report") {
      const fmt = argv[i + 1];
      if (fmt !== "text" && fmt !== "json") {
        return err("INVALID_IMPORT_BUNDLE", `Unsupported --report format "${String(fmt)}"`);
      }
      reportFormat = fmt;
      i += 1;
    } else if (token === "--check-weekly-plan") {
      checkWeeklyPlan = true;
    } else if (token === "--allow-missing-arabic") {
      requireArabic = false;
    } else {
      return err("INVALID_IMPORT_BUNDLE", `Unknown CLI option: ${token}`);
    }
  }

  return ok({
    help,
    ...(inputPath !== undefined ? { inputPath } : {}),
    ...(outPath !== undefined ? { outPath } : {}),
    reportFormat,
    checkWeeklyPlan,
    requireArabic,
  });
}

/**
 * Executes the bundle validation CLI against `argv` (excluding node/script prefix).
 */
export async function runValidateCli(argv: readonly string[]): Promise<number> {
  const parsed = parseCliArgs(argv);
  if (!parsed.ok) {
    process.stderr.write(`ERROR: ${parsed.error.message}\n`);
    return 1;
  }
  const opts = parsed.value;
  if (opts.help) {
    process.stdout.write(HELP_TEXT);
    return 0;
  }
  if (!opts.inputPath) {
    process.stderr.write("ERROR: Missing required --input <path> argument.\n");
    return 1;
  }

  let rawJson: unknown;
  try {
    rawJson = JSON.parse(readFileSync(opts.inputPath, "utf-8"));
  } catch (error) {
    process.stderr.write(
      `ERROR: Failed to read JSON file "${opts.inputPath}": ${error instanceof Error ? error.message : String(error)}\n`,
    );
    return 1;
  }

  const res = validateAndFormatRecipeBundle(rawJson, {
    check_weekly_plan: opts.checkWeeklyPlan,
    require_arabic_copy: opts.requireArabic,
  });
  if (!res.ok) {
    process.stderr.write(`ERROR [${res.error.code}]: ${res.error.message}\n`);
    return 1;
  }

  if (opts.outPath) {
    writeFileSync(opts.outPath, res.value.canonical_json, "utf-8");
  }

  if (opts.reportFormat === "json") {
    process.stdout.write(`${JSON.stringify(res.value.report, null, 2)}\n`);
  } else {
    const r = res.value.report;
    process.stdout.write(
      `OK: ${r.meal_count} meals (B:${r.slot_counts.BREAKFAST} L:${r.slot_counts.LUNCH} D:${r.slot_counts.DINNER} Dessert:${r.slot_counts.DESSERT}), ${r.component_count} components, ${r.ingredient_count} ingredients, 0 LOCKED, weekly_plan_ok=${String(r.weekly_plan_ok)}\n`,
    );
  }
  return 0;
}
