declare module "node:fs" {
  export function existsSync(path: string): boolean;
  export function mkdirSync(path: string, options?: { readonly recursive?: boolean }): void;
  export function mkdtempSync(prefix: string): string;
  export function readFileSync(path: string, encoding: "utf-8" | "utf8"): string;
  export function rmSync(
    path: string,
    options?: { readonly recursive?: boolean; readonly force?: boolean },
  ): void;
  export function writeFileSync(
    path: string,
    data: string | Uint8Array,
    encoding?: "utf-8" | "utf8",
  ): void;
}

declare module "node:path" {
  export function basename(path: string, suffix?: string): string;
  export function dirname(path: string): string;
  export function join(...paths: readonly string[]): string;
  export function resolve(...paths: readonly string[]): string;
}

declare module "node:os" {
  export function tmpdir(): string;
}

declare module "node:url" {
  export function fileURLToPath(url: string | URL): string;
  export function pathToFileURL(path: string): URL;
}

declare module "node:child_process" {
  export interface ExecFileSyncOptionsWithStringEncoding {
    readonly cwd?: string;
    readonly encoding: "utf-8" | "utf8";
    readonly input?: string | Uint8Array;
    readonly env?: Readonly<Record<string, string | undefined>>;
  }

  export interface SpawnSyncReturns<T> {
    readonly status: number | null;
    readonly stdout: T;
    readonly stderr: T;
    readonly error?: Error;
  }

  export function execFileSync(
    file: string,
    args: readonly string[],
    options: ExecFileSyncOptionsWithStringEncoding,
  ): string;

  export function spawnSync(
    command: string,
    args: readonly string[],
    options: ExecFileSyncOptionsWithStringEncoding,
  ): SpawnSyncReturns<string>;
}

declare module "node:module" {
  export interface ResolveContext {
    readonly parentURL?: string;
  }

  export interface ResolveHookResult {
    readonly url: string;
    readonly shortCircuit?: boolean;
  }

  export type NextResolve = (specifier: string, context: ResolveContext) => ResolveHookResult;

  export interface RegisterHooksOptions {
    readonly resolve?: (
      specifier: string,
      context: ResolveContext,
      nextResolve: NextResolve,
    ) => ResolveHookResult;
  }

  export function registerHooks(hooks: RegisterHooksOptions): void;
}

interface ImportMeta {
  readonly url: string;
}

interface URL {
  readonly href: string;
  toString(): string;
}

declare const URL: {
  new (url: string, base?: string | URL): URL;
};

declare function structuredClone<T>(value: T): T;

declare const Buffer: {
  from(data: ArrayBuffer | Uint8Array): Uint8Array;
};

declare const process: {
  readonly argv: readonly string[];
  readonly cwd: () => string;
  readonly env: Readonly<Record<string, string | undefined>>;
  exitCode?: number;
  readonly stdout: { write: (chunk: string) => boolean };
  readonly stderr: { write: (chunk: string) => boolean };
};
