import js from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: [
      "**/dist/**",
      "**/node_modules/**",
      "**/coverage/**",
      "fixtures/**",
      "**/playwright-report/**",
      "**/test-results/**",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["packages/food-core/src/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["node:*", "fs", "path", "os", "http", "https", "dexie", "react", "react-dom"],
              message: "packages/food-core must stay 100% pure with zero I/O, DOM, or DB imports.",
            },
          ],
        },
      ],
      "no-restricted-globals": [
        "error",
        {
          name: "window",
          message: "packages/food-core cannot access DOM globals.",
        },
        {
          name: "document",
          message: "packages/food-core cannot access DOM globals.",
        },
        {
          name: "fetch",
          message: "packages/food-core cannot perform network I/O.",
        },
      ],
    },
  },
  {
    files: ["packages/storage-local/src/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["react", "react-dom", "ui-app", "ingest-tools", "*ui-app*", "*ingest-tools*"],
              message:
                "packages/storage-local may only depend on packages/food-core and Dexie/IndexedDB adapters.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["packages/ingest-tools/src/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "react",
                "react-dom",
                "dexie",
                "ui-app",
                "storage-local",
                "*ui-app*",
                "*storage-local*",
              ],
              message:
                "packages/ingest-tools may only depend on packages/food-core and Node/Python CLI utilities.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["packages/ui-app/src/**/*.{ts,tsx}"],
    plugins: {
      "react-hooks": reactHooks,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["dexie", "ingest-tools", "*ingest-tools*"],
              message:
                "packages/ui-app may only import from packages/food-core and packages/storage-local.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["packages/ui-app/src/**/*.{ts,tsx}"],
    ignores: ["packages/ui-app/src/**/*.test.{ts,tsx}", "packages/ui-app/src/**/*.spec.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "dexie",
                "ingest-tools",
                "*ingest-tools*",
                "node:*",
                "fs",
                "path",
                "os",
                "child_process",
              ],
              message:
                "Browser runtime code in packages/ui-app/src cannot import Node built-ins, dexie, or ingest-tools.",
            },
          ],
        },
      ],
    },
  },
);
