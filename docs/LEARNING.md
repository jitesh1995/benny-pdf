# Learning notes

Short "explain it" notes for each change: what was built, how it works, and how to talk about it in an interview.

## 2026-12-13 · CI for a single-file app: HTML validation and linting inline JavaScript

### What was built

A GitHub Actions workflow (`.github/workflows/ci.yml`) that runs on every push to `main` and every pull request. It validates `index.html` with html-validate and lints the app's JavaScript with ESLint. All of the app's code lives in one inline `<script>` inside `index.html`, so ESLint uses `eslint-plugin-html` to pull that script out and lint it like a normal `.js` file.

The first run found one thing worth fixing: two text-cleaning regexes (used before writing text into a PDF) contained a literal, invisible non-breaking space as the start of a character range: `[^\x20-\x7E` + NBSP + `-ÿ]`. It worked, but an invisible character in source code is easy to delete or "fix" by accident, which would silently change which characters get replaced with `?`. Both now use explicit escapes: `[^\x20-\x7E -ÿ]`. A small script compared the old and new regex on every character from U+0000 to U+2FFF and they behave identically.

### How it works, step by step

1. GitHub starts an `ubuntu-latest` runner on push or PR.
2. `actions/checkout` fetches the code; `actions/setup-node` installs Node 22 with the npm cache keyed on `package-lock.json`.
3. `npm ci` installs the exact pinned tool versions from the lockfile.
4. `npm run lint:html` runs `html-validate index.html` with `.htmlvalidate.json`.
5. `npm run lint:js` runs `eslint index.html`. The flat config applies `eslint-plugin-html` to `*.html`, which extracts the inline `<script>` blocks, and ESLint runs the recommended rules on them.
6. Any error makes the job fail and shows a red check on the PR.

### Key lines to look at

- `eslint.config.mjs` → `globals: { PDFLib, pdfjsLib, JSZip, docx, html2canvas }`. The vendored libraries are loaded with `<script src>` tags before the app script and each defines a global. Declaring them `readonly` tells ESLint they exist (no `no-undef` errors) and that the app must not reassign them.
- `eslint.config.mjs` → `ignores: ["vendor/**"]`. Minified third-party code isn't ours to lint; we update it by replacing the file with a new release.
- `ci.yml` → `permissions: contents: read` and `timeout-minutes: 5`: least-privilege token and a fast fail if something hangs.
- `.htmlvalidate.json` turns off `no-inline-style` (a deliberate choice in a single-file app) and `no-implicit-button-type` (it guards buttons inside `<form>`s from submitting; this page has no forms).

### Design choice and alternatives

- **Why bother with CI on a static page?** GitHub Pages serves `main` directly, so every merge is a deploy. A syntax error in the inline script would break every tool on the site at once. A one-minute check before merge prevents that.
- **eslint-plugin-html vs. moving the script into `app.js`:** splitting the file would be cleaner long term, but it's a larger change to a live site. The plugin gets the same lint coverage with zero changes to how the page is served.
- **Pinned versions with a lockfile** rather than `npx tool@latest`, so CI results only change when we choose to update.
- **Not linted:** `vendor/`. Security for those is handled by keeping versions current and by the existing Content-Security-Policy and `isEvalSupported: false` setting for PDF.js.

### How to run and verify locally

```bash
npm ci
npm run lint                 # both checks
python -m http.server 8000   # then open http://localhost:8000 and try a tool
```

To see the inline-script linting work, add `let unused = 1;` inside the `<script>` block in `index.html` and run `npm run lint:js`: it reports `no-unused-vars` with the line number in `index.html`.

### Likely interview questions

1. **How do you lint JavaScript that's embedded in HTML?** Use a processor such as `eslint-plugin-html`, which extracts `<script>` contents, hands them to ESLint, and maps the reported line numbers back to the HTML file. The alternative is to move the code into separate `.js` files.
2. **Why declare library globals as `readonly` instead of turning off `no-undef`?** `no-undef` catches real typos like `documnet`. Declaring only the globals the vendored scripts actually create keeps that protection, and `readonly` also flags accidental reassignment of a library object.
3. **What's the risk of an invisible character in source code, and how did you prove the fix was safe?** It can be lost in an edit or copy-paste and silently change behaviour, and reviewers can't see it in a diff. Replacing it with an explicit escape makes the intent visible. To prove the change was behaviour-preserving, I ran the old and new regex over a wide range of characters and compared the outputs: all identical.
