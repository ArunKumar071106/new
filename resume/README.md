# Resume – A4, single page, ATS-friendly

- `index.html` – the resume (semantic HTML, single column, all text selectable)
- `resume.css` – screen preview + exact A4 print styles (`@page { size: A4; margin: 0 }`)
- `fonts/` – Carlito (metric-compatible with Calibri, SIL Open Font License), bundled so the PDF looks the same everywhere; Calibri is used instead where installed
- `Arun-Kumar-T-Resume.pdf` – generated one-page PDF

Open `index.html` in a browser. **Download PDF** downloads the generated PDF;
**Print** opens the print dialog (choose "Save as PDF", margins "None"/"Default").

After editing the content, regenerate the PDF and re-run the one-page fit check:

```bash
npm install   # installs Playwright (first time only)
npx playwright install chromium   # first time only
npm run pdf
```

The script fails if the content overflows the A4 page.
