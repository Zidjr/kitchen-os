declare module "node:fs" {
  export function existsSync(p: string): boolean;
  export function readdirSync(
    p: string,
    opts: { withFileTypes: true },
  ): Array<{ name: string; isDirectory(): boolean }>;
  export function writeFileSync(p: string, data: string, encoding: string): void;
}

declare module "node:path" {
  export function dirname(p: string): string;
  export function join(...paths: string[]): string;
  export function relative(from: string, to: string): string;
  export function resolve(...paths: string[]): string;
}

declare module "node:url" {
  export function fileURLToPath(url: string | URL): string;
}
