// ESLint flat config. All app code lives in an inline <script> in index.html;
// eslint-plugin-html extracts it so ESLint can lint it like a normal file.
// Vendored libraries (vendor/*.min.js) are third-party and not linted.
import js from "@eslint/js";
import html from "eslint-plugin-html";
import globals from "globals";

export default [
  { ignores: ["vendor/**", "node_modules/**"] },
  js.configs.recommended,
  {
    files: ["**/*.html"],
    plugins: { html },
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "script",
      globals: {
        ...globals.browser,
        // Globals defined by the vendored libraries loaded before the app script.
        PDFLib: "readonly",
        pdfjsLib: "readonly",
        JSZip: "readonly",
        docx: "readonly",
        html2canvas: "readonly",
      },
    },
  },
  {
    // Node build/check scripts (not shipped to the site).
    files: ["scripts/**/*.mjs"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "module",
      globals: globals.node,
    },
  },
];
