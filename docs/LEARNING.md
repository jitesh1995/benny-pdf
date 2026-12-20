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

## 2026-12-19 · Supply-chain check for vendored libraries: a hash manifest verified in CI

### What was built

- `vendor-manifest.json`: one entry per file in `vendor/` recording the npm package, version, the file's path inside the npm tarball, its license and its SHA-256 hash, plus notes where a version has a known issue (PDF.js 3.11.174 and CVE-2024-4367).
- `scripts/verify-vendor.mjs`: a dependency-free Node script with two modes.
  - **Offline** (`npm run verify:vendor`): hashes every file in `vendor/` and compares it with the manifest. It also fails if a file exists that the manifest doesn't list, or a listed file is missing.
  - **Upstream** (`npm run verify:vendor:upstream`): additionally downloads each `package@version` from the npm registry and checks that the file inside the official tarball has the recorded hash.
- Two new CI steps run both modes on every push and PR.

Before this change, nobody could say with certainty which versions were in `vendor/` (only two of the six files have a version banner). I identified them by downloading candidate releases from npm and comparing hashes: all six files are byte-for-byte identical to official releases (PDF.js 3.11.174, pdf-lib 1.17.1, JSZip 3.10.1, docx-preview 0.3.5, html2canvas 1.4.1). No library or site file was changed.

### Why it matters

The site has no build step: GitHub Pages serves `vendor/*.min.js` straight to users, and those files do the actual PDF parsing of untrusted uploads. Dependabot and `npm audit` can't see them because they aren't in `package.json`. Without a manifest, a modified library (a bad copy-paste, an edited "quick fix", or a malicious change in a PR) would be very hard to spot in a 1 MB minified diff. A hash turns "is this the real library?" into a yes/no check.

### How it works, step by step

1. The script reads `vendor-manifest.json` and lists `vendor/`.
2. It compares the two sets of names: an unlisted file or a missing file is a failure.
3. For each entry it computes `sha256(file)` with Node's built-in `crypto` and compares it with the recorded hash.
4. With `--upstream`, for each unique `package@version` it runs `npm pack <spec> --pack-destination <tmpdir>`. npm downloads the tarball and verifies it against the registry's own `integrity` (SHA-512) value, so we know we got the genuine release.
5. It extracts the tarball with `tar`, hashes `package/<source>` and compares it with the manifest.
6. All problems are collected and printed, then the script exits with code 1 so the CI step goes red. The temp directory is always removed (`finally`).

### Key lines to look at

- `verify-vendor.mjs` → the two `for` loops over `present` and `listed`: this is what catches a file added to `vendor/` without being recorded.
- `execFileSync("npm", ["pack", spec, ...])`: arguments are passed as an array with no shell, so a package name from the manifest can't be interpreted as a shell command.
- `vendor-manifest.json` → `"source"`: the path inside the tarball. pdfjs-dist ships its browser build under `build/`, the others under `dist/`.
- `ci.yml` → the offline check runs first (fast, no network), then the upstream check.

### Design choice and alternatives

- **Hash manifest + script (chosen):** no new dependencies, works with the existing "no build step" design, easy to read in an interview.
- **Install the libraries with npm and copy them in a build step:** Dependabot would then track them, but the site would need a build and deploy pipeline instead of serving `main` directly. That's a bigger change to a live site; worth revisiting if the libraries need frequent updates.
- **Load from a CDN with Subresource Integrity (`integrity="sha384-..."`):** gives integrity in the browser, but adds a third-party request on every visit, which conflicts with the "your files never leave your device, no CDN calls" promise. SRI attributes on the local `<script>` tags are a possible follow-up (defence in depth if the hosting itself were tampered with), but that edits the live page, so it's out of scope here.
- **Run only the offline check:** it proves nothing changed since the manifest was written, but not that the manifest itself recorded genuine files. The upstream check closes that gap for about 15 MB of downloads per CI run.

### How to update a library

1. `npm pack <package>@<new version>` and extract it; copy the file from `package/<source>` into `vendor/`.
2. Update `version` and `sha256` (`sha256sum vendor/<file>`) in `vendor-manifest.json`.
3. Run `npm run verify:vendor:upstream`, then test the affected tools in the browser.

PDF.js 4.x is a major upgrade (the browser build becomes an ES module, `pdf.min.mjs`), so it needs its own reviewed change.

### How to run and verify locally

```bash
npm ci
npm run verify:vendor
npm run verify:vendor:upstream
# See it fail: append a byte to a vendored file, or add an extra file
echo "//x" >> vendor/jszip.min.js && npm run verify:vendor; git checkout vendor/jszip.min.js
```

### Likely interview questions

1. **How do you secure third-party code that isn't managed by a package manager?** Record exactly what you ship (name, version, source, hash) and verify it automatically, so any change is either a deliberate, reviewed manifest update or a failed build. Then periodically check those versions against advisories, because hash checks prove integrity, not that the code is free of known vulnerabilities.
2. **What's the difference between integrity and provenance here?** Integrity: the file hasn't changed since we recorded it (offline hash check). Provenance: the file is what the original authors published (comparing with the official npm tarball, which npm itself verifies against the registry's SHA-512 integrity value).
3. **Why `execFileSync` with an argument array instead of `execSync` with a string?** `execSync` runs the string through a shell, so special characters in the input could run extra commands (command injection). `execFileSync` starts the program directly with each argument passed literally.
