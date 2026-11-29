declare module "*compile-tokens.mjs" {
  export function compileTokensCss(tokensJson: unknown, resolverPath?: string | null): string;
  export function loadAndCompileTokens(
    tokensPath?: string,
    resolverPath?: string,
  ): {
    readonly tokensJson: unknown;
    readonly css: string;
  };
  export function resolveDtcgContext(
    resolverPath?: string,
    options?: { readonly theme?: string; readonly script?: string },
  ): Record<string, unknown>;
}

declare module "*check-contrast.mjs" {
  export interface ContrastCheckResult {
    readonly label: string;
    readonly min: number;
    readonly ratio: number;
  }
  export function auditResolverContrast(resolverPath?: string): {
    readonly ok: boolean;
    readonly results: readonly ContrastCheckResult[];
    readonly failures: readonly string[];
  };
}

declare module "*lint-tokens.mjs" {
  export interface TokenLintIssue {
    readonly file: string;
    readonly line: number;
    readonly rule:
      | "raw-hex"
      | "cold-saas-chrome"
      | "raw-color-fn"
      | "magic-dimension"
      | "unknown-var"
      | "prose-adjective"
      | "anti-feature"
      | "tokens-drift"
      | "physical-horizontal-css"
      | "arabic-typography"
      | "proportional-numeric-font"
      | "layout-thrashing-button"
      | "fragile-pwa-lifecycle";
    readonly message: string;
  }

  export interface UiSourceFile {
    readonly path: string;
    readonly content: string;
  }

  export function extractDefinedCssVars(tokensCss: string): Set<string>;
  export function lintUiSources(
    files: readonly UiSourceFile[],
    definedVars: ReadonlySet<string>,
  ): readonly TokenLintIssue[];
}

declare module "node:fs" {
  export interface Dirent {
    readonly name: string;
    isDirectory(): boolean;
  }
  export function existsSync(path: string): boolean;
  export function readFileSync(path: string, encoding: "utf8"): string;
  export function readdirSync(path: string, options: { withFileTypes: true }): Dirent[];
  export function writeFileSync(path: string, data: string, encoding: "utf8"): void;
}

declare module "node:path" {
  export function resolve(...paths: string[]): string;
  export function dirname(p: string): string;
  export function join(...paths: string[]): string;
  export function relative(from: string, to: string): string;
}

declare module "node:url" {
  export function fileURLToPath(url: string | URL): string;
}
