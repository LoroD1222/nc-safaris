# NC Safaris visual QA

Run from the repository root with project dependencies and Playwright Chromium installed. Restore the locked PNGs in `nc-audit/reference/` before direct comparisons. The filenames, 1× dimensions, UTC dates and SHA-256 values are in [manifest.json](manifest.json). Each job also stores the original files at its root. PNGs and browser evidence are kept out of the deployment and Git. The text and navigation assertions use [contract.json](contract.json), [frames.txt](frames.txt) and [interactions.txt](interactions.txt). The contract includes a static published content snapshot for regression checks, plus independent Figma expectations where available. Only run `node nc-audit/manifest.mjs` when explicitly onboarding a new handoff. Doing so replaces the contract.

```sh
npm run build
npm run visual:compare -- --round regression
npm run visual:compare -- --route /,/gallery/ --width 390,1512 --round selected --workers 2
npm run visual:compare -- --route /our-story/,/contact-us/ --width 390,1512 --state default --round repeatability --runs 10 --workers 2
npm run visual:compare -- --base-url http://127.0.0.1:3914 --route /gallery/ --width 1512 --round local
node nc-audit/visual-journeys.mjs
node nc-audit/scrollbars.mjs --all
node nc-audit/sitewide.mjs
npm run typecheck
npm run test:enquiry
for test in catalog controls itinerary motion hero destinations enquiry planner; do node "nc-audit/$test.mjs" || exit 1; done
```

Omit route and width for all 57 URLs × 9 widths. Default viewport height is 900 CSS pixels. Use a comma-separated subset, an optional single `--state`, or `--runs N` to check exact screenshot hashes across repetitions. Each invocation has a unique folder under `qa/visual/runs/`. Each run has its own report.md, report.json and captures. Image paths in JSON resolve from the job folder, one level above the report. A remote URL must be accessible to headless Chromium and Node. For a remote run the commit field identifies the local comparison checkout. Verify the deployed SHA independently.

Direct comparison uses the 1512px default frames and the ten mapped slider and gallery states. Other screenshots are responsive or interaction evidence only. Captures use device scale 1, reduced motion, loaded fonts, decoded images, a fresh browser context and a scroll reset. Each state gets a full-page image and section crops taken from it, including header and footer. The default frozen CMS-free route snapshot checks labels, text, links, photos and inline crops. Browser checks cover links and site errors, document order, overflow, clipping and overlapping controls. The opening film hit area and deliberately straddling slider arrows are excluded from overlap counts. A wrapping warning flags extra text metrics for review, including visible font descenders. Functional motion tests run separately with motion enabled and reduced.

The provisional cutoff is 5% per image, adjustable with `--tolerance`. A pixel counts when the maximum RGB channel difference exceeds 32 or it lies outside either native image. Both pictures retain their original dimensions. The site is on the right in each pair. Page and section size failures, missing or changed required references, unmatched assertions, copy or destination deviations, repeatability failures and above-limit differences return nonzero. Gallery components include 3px of vector overhang in the PNG. Their rendered layout width is checked at 724px and the native export is compared at 727px, with an explicit warning. Routes without a supplied frame never count as visual matches.

Use `node nc-audit/before.mjs <baseline-job-directory-name>` to re-score original captures against the same locked exports. It writes a separate job and preserves the initial record. The original screenshot paths remain relative to the jobs, so retain the complete runs folder.
