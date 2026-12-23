# NC Safaris release review

The release candidate keeps the 14 supplied desktop designs. A production release still needs owner approval, confirmed business content and a live email test. The public WordPress site, domain and DNS have not been changed.

## Verified locally

- Next.js built all fourteen pages, robots.txt and sitemap.xml as static content with one dynamic server endpoint. TypeScript passed. A static export by itself cannot process mail.
- All requested audit commands ran. The standalone functional check caught mixed-version carousel metadata. A fallback for cached HTML and a fresh build resolved the issue. The repeated functional check and combined quality suite passed.
- All 14 pages at 320, 360, 375, 390, 414, 430, 768, 820, 1024, 1280, 1440, 1512 and 1920 px produced 182 full screenshots and 1,599 measured sections. No viewport overflow, image failures, clipped text flags or console errors remained in the corresponding final checks. Only the 1512 px layout has a matching Figma reference.
- The original 84 combinations passed. All 157 grouped browser checks passed, as did the separate sweep of 119 desktop enquiry controls and 27 gallery photos. Menus, forms, sorting, filters, the gallery, accordions, the map and itinerary sliders were tested. Buttons, cards, menu, dialog and section motion measured 200, 250, 280, 230 and 480 ms on the homepage. Reduced motion brought these to zero.
- All 123 desktop sections retain their reference vertical position and height. Page differences range from 1.09% to 2.59% at a threshold of more than 32 in any RGB channel. The Gallery heading at 5.20% and the itinerary testimonials at 5.40% were the only sections above 5%. No section exceeded 15%. The original lighter orange has insufficient contrast on cream for some text. The earlier darker variants were retained. Unconfirmed aggregate review data was removed.
- The mobile and tablet checks found keyboard-inaccessible wildlife strips, a clipped Ngorongoro label, a small WhatsApp caption and a crowded review link. The final 390, 820 and 1512 px scans across all routes recorded no axe WCAG 2 A or AA violations. Chromium emulation does not cover physical devices, all assistive technologies or Safari.
- Each public URL has one H1, an individual title, description, canonical, Open Graph and Twitter fields and structured data. Inner routes include breadcrumb data. Robots and the sitemap use the public HTTPS origin. The URL checks covered local route equivalents. Live search indexing has not been tested.
- Performance samples used fresh local Chromium contexts without throttling. On phone and desktop respectively, LCP ranged from 80 to 160 ms and 108 to 224 ms. Measured CLS was zero. The 75th percentile across each page’s slowest observed interaction was 160 ms on phone and 192 ms on desktop. These samples are a laboratory proxy. Real INP needs visitor data. Initial transfer ranged from 0.48 to 1.63 MB on phone and 1.43 to 5.68 MB on desktop, including about 139 kB of compressed JS per page. No third-party resources were observed on local page load. Heavy photographic pages still merit monitoring on slow connections.
- The production dependency scan returned no advisories. The isolated audit project initially had a high-severity Sharp finding. Updating Sharp to 0.35.6 cleared the npm audit. No private keys or API tokens were found by the staged-file scan. Responses include content type, frame, permissions, referrer and content security policies. Inline scripts and styles are allowed for the framework and Figma layer styles. A nonce-based policy could be assessed before introducing third-party scripts.

## Enquiries and launch requirements

Five server tests passed. The real local API returned 400 for invalid input and 503 when unconfigured. A browser simulation at 320, 390, 820 and 1512 px exercised loading, rate limits, failure feedback, duplicate prevention, acceptance and reopening. No customer data was sent to an email provider. The email draft option remains available.

Configure RESEND_API_KEY, ENQUIRY_FROM on a verified domain, ENQUIRY_TO at an approved inbox, UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN. Confirm SITE_URL before release. Verify a controlled preview submission reaches the intended inbox and replies reach the visitor before enabling automatic delivery for customers.

## Content inventory

All figures below are from the supplied design. Confirm validity dates, currency, taxes, party size and room assumptions before accepting bookings.

| Trip | Supplied duration | Starting price | Destination |
| --- | --- | --- | --- |
| Ngorongoro and Tarangire | 3 days | $563 | Named enquiry |
| Serengeti Adventure | 3 days | $1,110 | Named enquiry |
| Northern Serengeti River Crossing | 4 days | $1,338 | Detailed itinerary |
| Animal Safari | 5 days | $1,220 | Named enquiry |
| Mid-Range Safari | 5 days | $1,785 | Named enquiry |
| Safari and Zanzibar | 7 days | $2,100 | Named enquiry |
| Tanzania Adventure | 11 days | $2,645 | Named enquiry |
| Machame | 6–7 days | $2,364 | Kilimanjaro route information |
| Lemosho | 6–8 days | $2,422 | Kilimanjaro route information |

- Eight trips lack complete individual itinerary pages. Four more trips implied by the design’s old count were never supplied. Marangu and Rongai lack prices and durations. Ask the operator to confirm the Northern Serengeti camp, optional balloon and single-room pricing. No missing local image was found.
- Confirm the supplied email, WhatsApp number, Kisongo address and social accounts. The site has no confirmed street-level mailing address or published registration numbers. Confirm the TALA licence, TATO membership, approved privacy notice, terms, cancellation, refund and amendment policies. Review the supplied deposit, balance and card fee conditions. Unavailable documents and credentials are requested by email.
- Supplied guest stories remain editorial content. Confirm the source, dates, translations, individual ratings, photo rights and publication permission with the operator. No live rating feed is used. The provided Tripadvisor link was retained. Automated access returned 403. WhatsApp, Instagram and Facebook returned 200. HTTP responses alone do not prove account ownership or full external functionality.
- Check the protected preview with the team. Do not promote, connect a production domain, replace WordPress or change DNS without explicit permission.
