import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: ["**/dist/**", "**/node_modules/**", "**/coverage/**", "fixtures/**"],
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
);
