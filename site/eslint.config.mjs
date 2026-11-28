// ESLint 9 flat config. eslint-config-next 15.x still ships eslintrc-style
// configs, so they are loaded through FlatCompat (the same setup
// create-next-app 15 generates).
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { FlatCompat } from "@eslint/eslintrc";

const compat = new FlatCompat({ baseDirectory: dirname(fileURLToPath(import.meta.url)) });

const config = [
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    ignores: [".next/**", "out/**", "node_modules/**", "next-env.d.ts", "screenshots/**", "public/**"],
  },
];

export default config;
