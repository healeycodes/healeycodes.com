import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Pages are mostly prose; escaping every apostrophe hurts readability.
      "react/no-unescaped-entities": "off",
      // React Compiler-oriented rules. The site doesn't use the compiler, so
      // surface these without failing CI.
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/use-memo": "warn",
      "@typescript-eslint/no-unused-vars": [
        "warn",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_", destructuredArrayIgnorePattern: "^_" },
      ],
    },
  },
  {
    // Prism grammars must load after the global Prism is set, in order.
    files: ["components/code.tsx", "createNote.js"],
    rules: { "@typescript-eslint/no-require-imports": "off" },
  },
  {
    // Standalone verification scripts, run manually with bun.
    files: ["components/visuals/sokoban/check*.ts"],
    rules: { "@typescript-eslint/ban-ts-comment": "off" },
  },
  globalIgnores([
    ".next/**",
    "node_modules/**",
    "public/**",
    "test-results/**",
    "playwright-report/**",
    "next-env.d.ts",
  ]),
]);
