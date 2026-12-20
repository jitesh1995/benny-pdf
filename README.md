<div align="center">

# Benny PDF

### Free PDF tools that never upload your files.

Edit, sign, merge, split, compress, and convert Word to PDF, right in your browser.<br>
No sign-up. No limits. No watermarks. No server.

**[Open Benny PDF →](https://jitesh1995.github.io/benny-pdf/)**

[![Live site](https://img.shields.io/badge/live-jitesh1995.github.io%2Fbenny--pdf-d9412b?style=flat-square)](https://jitesh1995.github.io/benny-pdf/)
[![License: MIT](https://img.shields.io/badge/license-MIT-16181d?style=flat-square)](LICENSE)
[![GitHub stars](https://img.shields.io/github/stars/jitesh1995/benny-pdf?style=flat-square&color=16181d)](https://github.com/jitesh1995/benny-pdf/stargazers)
![No build step](https://img.shields.io/badge/build%20step-none-16181d?style=flat-square)

<img src="docs/demo.gif" alt="Converting a Word file to PDF, filling it in, highlighting a row and signing it in Benny PDF" width="820">

</div>

---

## Why this exists

Most "free" PDF websites upload your files to their servers, then hit you with a daily limit, a file-size cap, or an upgrade screen right when you need them.

Benny PDF works differently: **your browser does all the work.** Your contracts, IDs, tax forms and immigration documents never leave your device. There's no server to pay for, so there's nothing to charge you for, ever.

| | Typical online PDF sites | **Benny PDF** |
|---|---|---|
| Your files are uploaded to a server | Yes | **Never** |
| Daily limits / paywalled tools | Often | **None** |
| Account required | Often | **No** |
| Watermarks on output | Sometimes | **No** |
| Works offline after the page loads | No | **Yes** |
| Source code you can check | No | **Yes, all of it** |

## Tools

| Tool | What it does |
|---|---|
| **Edit PDF** | Add text, white-out mistakes, highlight, draw your signature, add images |
| **Word → PDF** | Convert `.docx` to PDF, then open it straight in the editor |
| **Merge** | Combine PDFs in any order |
| **Split** | Extract page ranges or split every page |
| **Rotate & reorder** | Rotate, delete and rearrange pages with live previews |
| **Page numbers** | "3", "3 / 10" or "Page 3 of 10", in six positions |
| **Watermark** | Stamp "CONFIDENTIAL", "DRAFT" or any text |
| **Compress** | Shrink scanned and image-heavy PDFs (a 32 MB scan came out under 1 MB in testing) |
| **Images → PDF** | JPG, PNG or WebP to PDF (Letter, A4 or original size) |
| **PDF → Images** | Every page as JPG or PNG, up to 300 dpi |

## Screenshots

<table>
<tr>
<td width="68%"><img src="docs/editor.png" alt="The PDF editor with filled-in name, date, highlight and signature"></td>
<td width="32%"><img src="docs/mobile.png" alt="Benny PDF on a phone"></td>
</tr>
<tr>
<td align="center">Fill in and sign a document</td>
<td align="center">Works on phones too</td>
</tr>
</table>

## How it works

There is no backend. The whole app is one `index.html` plus a few open-source libraries in `vendor/`:

- **[PDF.js](https://github.com/mozilla/pdf.js)** (Mozilla) renders pages
- **[pdf-lib](https://github.com/Hopding/pdf-lib)** creates and edits PDFs
- **[docx-preview](https://github.com/VolodymyrBaydalka/docxjs)** + **[html2canvas](https://github.com/niklasvh/html2canvas)** turn Word files into PDF pages
- **[JSZip](https://github.com/Stuk/jszip)** bundles multi-file downloads

Everything is bundled locally, so there are no CDN calls and no tracking. Open your browser's Network tab while you use it: your file never goes anywhere.

## Run it yourself

```bash
git clone https://github.com/jitesh1995/benny-pdf.git
cd benny-pdf
python -m http.server 8000
# open http://localhost:8000
```

### Checks

Every push and pull request runs quick checks in GitHub Actions (`.github/workflows/ci.yml`): [html-validate](https://html-validate.org/) on `index.html`, and [ESLint](https://eslint.org/) on the app's inline JavaScript (via `eslint-plugin-html`). The vendored libraries in `vendor/` are third-party and not linted. Run the checks locally with:

```bash
npm ci
npm run lint
```

`package.json` only lists these dev tools; nothing from `node_modules` is shipped to the site.

The vendored libraries are pinned in [`vendor-manifest.json`](vendor-manifest.json) (package, version, license and SHA-256 for each file). CI fails if a file in `vendor/` is edited, added or removed without updating the manifest, and it also downloads each release from npm to confirm the files are unmodified upstream copies:

```bash
npm run verify:vendor            # offline hash check
npm run verify:vendor:upstream   # also compare with the official npm releases
```

Want your own copy online? Fork this repo, then go to **Settings → Pages → Deploy from a branch → main**. It's free, with no credit card.

## Limitations

- **Word → PDF** handles most documents well; complex layouts can shift slightly. Pages are saved as images (use *Print / save with sharp text* if you need selectable text).
- **Edit PDF** adds new content on top. To change existing words, white them out and type over them.
- **Compress** turns pages into images, so it's best for scans and photos.

## Roadmap

- [ ] PDF → Word
- [ ] Password-protect / unlock PDFs
- [ ] Fill PDF forms
- [ ] OCR for scanned documents
- [ ] Dark mode toggle and more languages

Ideas and pull requests are welcome. Open an issue to suggest a tool.

## Support the project

If Benny PDF saved you a subscription, **give it a ⭐**. It helps other people find a free, private alternative.

## License

[MIT](LICENSE). Free to use, change and share. Bundled libraries keep their own licenses (MIT / Apache 2.0).
