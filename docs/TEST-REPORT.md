# Test report, 27 November 2026

## Update after the layout changes

The hero video and "Three simple steps" were removed. The 12 questions now sit on one card that pops up on scroll, and the result opens in a pop up. **This section replaces any older result below that describes the one question at a time form, the hero video or "Three simple steps".**

Retested in Chrome in local mock mode at 360px and 1440px: no video or removed section on the page, all 12 questions on one card, required field errors, Enter to the next question, one partial save after name, handle and email, maximum 3 audiences, video beside the button on desktop and above it on phone, Brina's link, a not qualified result with no video, button or link, and no sideways scroll or page errors. A separate 360px run covered the first button scrolling to the form, analytics events, and reduced motion with cookies declined. The 24 server tests pass.

Lighthouse mobile on a local preview build (without the security headers): both pages scored 100 for performance, accessibility and best practices, 476 KiB total. One run each.

`docs/screenshots` now shows the new layout at both sizes (hero, form, errors on phone and desktop, and both results). It no longer has a separate picture of every section.

Not rerun since the change: the security policy tests against Cloudflare's local runtime, the invisible spam check in a browser, the eight UTM combinations, duplicate submission in a browser, and the Zainab qualified result in a browser. Server tests still cover duplicates and each route's link.

---

A small close icon was then added to the not qualified pop up and checked at both sizes. It is now that screen's only button.

## Earlier results (before the layout changes)

How tested: Google Chrome (automated) on one Mac. Form tests used local mock mode. Header and consent tests used the production build in Cloudflare's local runtime, with the form's requests passed to mock mode. Calls to Calendly, Google Analytics, LinkedIn and Meta were blocked and answered locally.

| # | Test | Result | Notes |
|---|---|---|---|
| 1 | Qualified on /brina (listed niche, Yes, USA) | Pass | Confetti, video beside the button on desktop and above it on phone, Brina's link only |
| 2 | Qualified on /zainab | Pass | Zainab's link only |
| 3 | Not qualified by niche (Something else) | Pass | Typed text saved |
| 4 | Not qualified by followers | Pass | |
| 5 | Not qualified by country (Others) | Pass in mock | The real sheet currently hides Others from this question |
| 6 | Partial lead, then completion | Pass | One partial row after closing at screen 3, same row becomes submitted |
| 7 | Same email within 24 hours | Pass | No second row, noted, first result shown |
| 8 | UTMs, both routes, four utm_content values | Pass | Same video for all eight, kept through reload and /privacy, saved and passed to Calendly |
| 9 | Calendly links hidden | Pass | None in built files, page elements or not qualified replies. Real links appear only in README.md and .env.example. The setting names appear in the built code |
| 10 | Screenshots at 360px and 1440px | Done | `docs/screenshots` |
| 11 | Reduced motion | Pass | Static gallery, still video, no confetti |
| 12 | Cookie decline | Pass | No analytics or ad requests, events or cookies. Same when the banner is ignored |
| 13 | Lighthouse mobile (local build) | Pass | See below |

## Lighthouse mobile

| Page | Performance | Accessibility | Best practices |
|---|---|---|---|
| /brina | 98 | 100 | 100 |
| /zainab | 97 to 98 | 100 | 100 |

Three repeat runs each. The very first run of /brina scored 82 for performance (largest paint 3.5 s, blocking time 360 ms), before the repeat runs settled. Scores are from a local server with analytics off. Run Lighthouse again on the live site with analytics on.

## Other checks

* 24 automated server tests pass (`npm test`), covering validation, each qualification rule, duplicate and partial rows, formula protection, spam check, burst limit, list caching and email retries. Google and Resend code ran against fake services.
* The invisible spam check passed in the browser with Cloudflare's public test keys.
* No content security policy violations in the browser tests, including the form, animations, result screens and spam check. The real Google, LinkedIn and Meta scripts were not run.
* In Cloudflare's local runtime, the API returns an error when production settings are missing. The retry Worker passed a trial build. A full application has not run in that runtime.

## Not tested

The real Google Sheet and service account, real Resend delivery, a live Cloudflare deployment, the scheduled retry on Cloudflare, real analytics reporting, Safari, Firefox, real iPhone and Android phones (including the keyboard over the form), the LinkedIn in app browser, screen readers, and load.

## After the result and copy changes (latest)

- 29 of 29 server tests pass, including every active niche and every home country option in the mock lists.
- Chrome, 360 and 1440 wide, same email reused: qualified, Something else, followers No, home country Others and qualified again all showed the expected pop-up. New text, removed lines, three cards and section order checked. No failures.
- Cause of the earlier wrong results: the 24 hour repeat rule replayed the first, qualified, result.
- Not tested: the real Google Sheet connection (no service account yet).
