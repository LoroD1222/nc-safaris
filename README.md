# NC Safaris

The Tanzania safari site uses Next.js App Router and TypeScript. The 57 pages are pre-rendered at build time. The enquiry endpoint runs on the server. Use a Node host with Next.js support. The earlier static export is an archive and cannot deliver mail.

## Run locally

Use Node 24 or 26 and npm. Run `npm ci`, then `npm run dev`. For a production preview run `npm run build`, `npm run typecheck` and `PORT=3915 npm start`. The preview listens only on the loopback interface.

## Content and design

The route index is in `data/pages.json`. The per-page records preserve the Figma geometry, image positions, copy and prototype links. The React renderer in `app/[[...slug]]/page.tsx` produces semantic HTML and interactive controls. The responsive rules and browser behaviour live in `public/site.css` and `public/site.js`. Photographs are local WebP assets with smaller variants, icons are SVGs and both fonts include their licences. Replace an immutable media asset under a new filename and update its references. Review the derived alt text in `data/descriptions.json`.

The optional import scripts require local design exports and are independent of the build. `scripts/catalog.mjs` overwrites generated data. Preserve manual changes before refreshing. Do not make raw design downloads, historic captures or environment files public.

### Edit itineraries in Sanity

The standalone Studio in `studio/` manages itineraries and reusable accommodations. Editors can change overview copy, ordered days, map stops, stays, meals, photos with alt text, USD rates, inclusions, extras and search metadata. Published itineraries feed the itinerary pages, category listings, related trips and sitemap. The homepage, destination pages and featured cards still use the approved design content. Linked cards use the itinerary’s current title, duration and starting price where the card displays those fields.

1. Run `npm run sanity:dry-run` to validate the existing itineraries and generate `.work/sanity-itineraries/report.json` and `drafts.ndjson`. Review the three route outlines with the operator before adding day-by-day content.
2. Set `SANITY_PROJECT_ID` and `SANITY_DATASET` in the website environment, using the NC Safaris project and dataset. Set `SANITY_API_READ_TOKEN` only for a private dataset. Copy `studio/.env.example` to `studio/.env.local` and enter the same identifiers there. Install Studio with `npm ci --prefix studio` and start it with `npm run sanity:studio`. Add the development Studio origin and any hosted Studio origin in the project’s CORS settings with credentials allowed.
3. For the initial import, load the project and dataset into your shell and use a dataset-scoped write token in `SANITY_API_WRITE_TOKEN`. Run `npm run sanity:dry-run -- --write-drafts --project <project-id> --dataset <dataset>`. The importer verifies the target, creates only missing drafts and checks their IDs afterwards. The images already on the site are referenced by filename. Editors can replace them with Sanity uploads. Publish Sero Tented Camp before publishing the itinerary that links to it.
4. To preview drafts, set `SANITY_API_PREVIEW_TOKEN` to a server-side Viewer token on a protected website preview and set `SANITY_STUDIO_PREVIEW_SITE` to its origin in Studio. Use **Preview itinerary** in the document actions. It opens a signed preview in a new tab. Use **Exit preview** to return to published content.
5. Review the heading, day order, map, pricing and quote details before publishing. Keep existing URLs. New published paths in the supported itinerary categories appear in the category listings and sitemap. The website revalidates Sanity data every five minutes. Verify the resulting page and sitemap on the intended host after the cache refresh.

With Sanity disconnected, the website uses its bundled content. Existing itineraries also use the bundled copy when their Sanity record is missing or invalid. Keep write and preview tokens off the client and out of Git. Transport, permits, inclusions and rates should come from NC Safaris’ approved itinerary content.

### Safari Digital release workflow

- Keep approved Figma frames and public URLs as the layout baseline. Check the homepage, catalogue, representative itinerary, and planner at phone, tablet and desktop widths.
- Validate the Sanity schema and dry-run report before importing. Review a draft before publishing, then check the canonical URL, price, images, day order, sitemap and quote prefill on the preview.
- Run the build, type and enquiry tests below. Use mock enquiry responses when verifying quote submission, failure states and PDF downloads. Verify live delivery separately through the approved test inbox.
- Verify the preview against its GitHub commit. Confirm the intended production domain and open the published routes after an approved release.

## Enquiries

“Plan my safari” links to `/plan-your-trip/`. The eight-step planner in `app/plan-your-trip/` saves preferences and notes in session storage and keeps contact details in memory. It offers a downloadable PDF and a manual email or WhatsApp draft. Contact and itinerary quote buttons retain the short enquiry form. Both forms use the NC Safaris endpoint below.

`GET /api/enquiry/` reports availability only. When automatic delivery is unavailable visitors can prepare a draft, open their mail application and send it themselves. In automatic mode a separate draft option remains available. An accepted submission means the email provider queued it. Delivery to the destination inbox needs separate verification.

Copy `.env.example` to `.env.local` for local testing. Set values separately in the Vercel preview and production environments. Never prefix these secrets with `NEXT_PUBLIC_`.

| Variable | Value |
| --- | --- |
| SITE_URL | Approved canonical HTTPS origin. Defaults to https://ncsafaris.com. Keep preview URLs out of canonical tags and the sitemap. |
| RESEND_API_KEY | Resend key with sending permission for the verified sender domain |
| ENQUIRY_FROM | Plain email address on the verified domain |
| ENQUIRY_TO | Approved receiving mailbox. Confirm ownership before activation. |
| UPSTASH_REDIS_REST_URL | HTTPS endpoint of the team's Upstash Redis database |
| UPSTASH_REDIS_REST_TOKEN | Server-side token with permission to run the rate limiter |

A Vercel Marketplace connection for Upstash supplies `KV_REST_API_URL` and `KV_REST_API_TOKEN` automatically. For a direct Upstash connection, use both `UPSTASH_REDIS_REST_*` variables from the table above.

The route enforces same-origin JSON requests, bounded request and field lengths, plain text messages and a hidden bot trap. The provider receives the visitor address as Reply-To. The atomic Redis limit is ten attempts per source address and four per email in ten-minute windows. Keys are HMACs and expire automatically. Only the Vercel proxy supplies the trusted network address. Local runs share one network bucket. A missing or failed limiter prevents automatic sending. Identical email payloads reuse the same Resend idempotency key. The server does not log message bodies or provider responses.

Before enabling delivery, use a controlled test mailbox and synthetic details on a preview. Check the inbox, reply target, duplicate handling and failure state. Review data retention and the privacy notice with the business. See [Resend email API](https://resend.com/docs/api-reference/emails/send-email) and [Upstash REST API](https://upstash.com/docs/redis/features/restapi).

## Verification

Install browser dependencies separately with `npm run audit:install`. Run tests against a production build. The local Playwright harness starts its own loopback server in draft mode and never sends customer email.

| Command | What it verifies |
| --- | --- |
| npm run test:enquiry | Validation, safety, failures and provider payloads with mock transports |
| node nc-audit/planner.mjs | Planner navigation, step validation, draft recovery, simulated delivery and PDF downloads |
| npm run visual:audit | Full page and section captures at 390, 768 and 1512 px |
| npm run visual:compare | Desktop page and section differences against the supplied PNGs |
| npm run responsive:audit | Layout, content order, images, internal links and overflow |
| npm run screens:audit | All thirteen widths and additional phone and tablet axe scans |
| npm run functional:audit | Menus, filters, carousels, gallery, maps, FAQ, form, desktop axe |
| npm run controls:audit | Every visible desktop enquiry and gallery control |
| npm run animation:audit | Motion and reduced motion |
| npm run seo:audit | Metadata, headings, sitemap, robots and route targets |
| npm run quality:check | Rebuild, typecheck, server tests, combined browser checks, image comparisons and HTML report |

For visual comparisons place the fourteen original 1× PNG exports in `nc-audit/reference`. Use the frame IDs in `nc-audit/frames.json` with a dash in place of the colon. Only the 1512 px layout has a direct Figma reference. Browser output and generated reports stay local. The release notes summarise the results for source control. Keep the original inputs with the audit folder when transferring evidence.

## Preview and release

Use the existing `nc-safaris` project under the verified Vercel team. Use Next.js detection, `npm ci`, `npm run build` and the framework default output. Do not select a static export directory. Preview responses include a noindex header. Test the deployment on the Vercel preview address and confirm the server endpoint using that same origin. Check both the domain and authorisation before a production release. Leave public DNS and the WordPress deployment untouched until the owner has approved the switch.

For detailed release evidence run `node nc-audit/enquiry.mjs` after the build for real local endpoint checks and simulated UI states, `node nc-audit/release.mjs` for browser timing and security checks, and `node nc-audit/release-report.mjs` to assemble the local report after the screenshots and core suite. The shareable findings are in [RELEASE.md](RELEASE.md).
