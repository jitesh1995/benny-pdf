# Benny PDF

Free PDF tools that run entirely in the visitor's browser. Files are never uploaded.

**Tools:** merge, split, rotate / delete / reorder pages, compress, images → PDF, PDF → images.

It's a static site (just `index.html` + the `vendor/` folder), so it can be hosted free with no server.

## Publish it free

### Option A: Netlify Drop (easiest, about 1 minute)
1. Go to https://app.netlify.com/drop
2. Drag this whole `pdfsite` folder onto the page.
3. You get a public link right away. Create a free Netlify account to keep it and pick a name (e.g. `benny-pdf.netlify.app`).

### Option B: GitHub Pages (good for your portfolio)
1. Create a new public repository on GitHub, e.g. `benny-pdf`.
2. Upload everything in this folder (`index.html`, `README.md`, `vendor/`).
3. Repo **Settings → Pages → Source: Deploy from a branch → main / root → Save**.
4. After a minute your site is live at `https://<your-username>.github.io/benny-pdf/`.

## Run it locally
Opening `index.html` directly may not work (browsers block the PDF worker from `file://`). Instead run:

```bash
python -m http.server 8000
```
then open http://localhost:8000

## Libraries (bundled in `vendor/`, no CDN needed)
- pdf-lib 1.17.1 (MIT)
- PDF.js 3.11.174 by Mozilla (Apache 2.0)
- JSZip 3.10.1 (MIT)

## Ideas for next features
- Add page numbers or a watermark
- Sign a PDF (draw a signature and place it)
- Word ↔ PDF (needs a small server with LibreOffice, see the local Flask version)
