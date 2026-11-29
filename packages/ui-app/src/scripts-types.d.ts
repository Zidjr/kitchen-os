declare module "*compile-tokens.mjs" {
  export function compileTokensCss(tokensJson: unknown): string;
  export function loadAndCompileTokens(tokensPath?: string): {
    readonly tokensJson: unknown;
    readonly css: string;
  };
}

declare module "*lint-tokens.mjs" {
  export interface TokenLintIssue {
    readonly file: string;
    readonly line: number;
    readonly rule:
      | "raw-hex"
      | "raw-color-fn"
      | "magic-dimension"
      | "unknown-var"
      | "prose-adjective"
      | "anti-feature"
      | "tokens-drift";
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
