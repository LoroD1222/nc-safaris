# NC Safaris public recovery

Recovered on 23 December 2026 from publicly indexed NC Safaris pages and files on the operator’s WordPress uploads host. The domain returned a WordPress critical error (HTTP 500) at the homepage, REST endpoint, itinerary pages and XML sitemaps. The latest public [HTML sitemap](https://ncsafaris.com/sitemap/) available in the search index listed 48 pages. It cannot establish what was in WordPress on the recovery date.

## Coverage

- [Source map](source-map.json) records those 48 page names and a separately indexed founder page. The names identify the source. The local copy uses new summaries based on recoverable facts. Existing designed pages retain their approved editorial copy.
- [Trip records](../data/trips.json) cover six [safaris](https://ncsafaris.com/tanzania-safari-itineraries/), six [Kilimanjaro routes](https://ncsafaris.com/mt-kilimanjaro/) and five [day trips](https://ncsafaris.com/day-trips/). A detail record has indexed stages, which may be partial. A listing record has no confirmed individual page URL. Fourteen detail URLs are preserved by their original paths or redirects. The existing river crossing page remains canonical. The separate Safari and Zanzibar enquiry in the original design remains available.
- [Guide summaries](../data/guides.json) include contact information, company history, destinations, trip planning and experiences. For Lake Eyasi, walking, cultural visits, migration and safety, only related pages and index entries were available. Their local URLs are new. The safety and payments pages direct visitors to the team for current instructions.
- [Historical tours](historical-tours.json) are from older, differently structured pages. Keep them offline until the operator confirms which are still offered.
- [Media inventory](../data/recovered-media.json) records unique named files, original URLs, checksums, dimensions, descriptions and locally optimised WebP files. These came from an earlier version of the website. Some source photos are stock, show people, or refer to other locations. Confirm publication rights and identification before release. No new photographer credits were inferred. The redesigned pages also retain photos supplied through the design.

## Items to verify before publication

| Item | What is missing or uncertain |
| --- | --- |
| Three-day Ngorongoro and Tarangire | The catalogue lists USD 563. Check the daily order, meals and accommodation. |
| Materuni Waterfalls and Ngorongoro Crater day trips | The day-trip index lists titles only. Check timing, prices and inclusions. |
| Animal Safari | The first night in the route narrative conflicts with the overnight list. Verify all accommodation and meal details. |
| Tanzania Adventure | The 11-day sequence specifies ten nights, but the included items only mention two. The FAQ also describes another safari. |
| Kilimanjaro | Longer options place an acclimatisation day before the summit. Machame ends at Mweka Camp in the recovered text. Verify exit transfers and the Northern Circuit final descent with the mountain team. |
| Lake Manyara | The day narrative is truncated in the index. Lunch and pickup depend on the package. |
| All rates | Prices are indicative. Seven trips have per-person tables for groups of one to six. Arusha and Eyasi use the lowest group rate on cards. Their solo rates are USD 450 and 550. Check all quotes, seasonal bands and supplements. The old early booking offer was omitted. |
| Booking terms | The [indexed page](https://ncsafaris.com/payment-cancellation/) mentions a 50% deposit, balance 30 days before departure, and full payment for bookings within 30 days. Parts of the cancellation policy are missing. Confirm current written terms before publishing any amounts or deadlines. |

## Verification

Build with `npm run build`, then run `npm run typecheck` and `npm run migration:audit`. The audit needs the browser tools in nc-audit. It exercises a local production server with outbound enquiries disabled. Original downloads and the offline recovery ZIP stay outside the public deploy directory. No WordPress data, domains or deployments were changed.
