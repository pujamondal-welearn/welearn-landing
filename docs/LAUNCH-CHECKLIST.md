# Still missing, placeholder or to be verified

## Must do before running ads
- [ ] **Creators:** all 8 photos, names, niches and result lines are placeholders (`src/config/creators.ts`). Use real people and real results with written permission. Remove the "Sample" tag only then.
- [ ] **Heading "Creators we have built with":** must be true of the people shown.
- [ ] **Figures:** 1,000+ courses, 200K+ students, 150+ countries, 15+ niches (`src/config/stats.ts`).
- [ ] **Review promise:** "A real person from our team will review you" sits beside an instant automated result. Confirm the team reviews every application, or change the wording.
- [ ] **Video:** it is stock footage of one person, with no sound. Beside "Book a call with Brina" or "Zainab" visitors may think it is that person.
- [ ] **Rejection email links:** LinkedIn and website addresses (`functions/_lib/email.ts`). The website address should not be the bare main domain, which will show only a logo. No live email is sent without them.
- [ ] **Privacy page:** legal review, including the 12 month retention period, the automated decision wording, legal bases, international transfers and your company's legal name and address.
- [ ] **Font licence:** confirm a Klim web licence for The Future.
- [ ] **Google:** create the service account, share the sheet, set `Others` to TRUE under `show_in_home_question`.
- [ ] **Accounts and settings:** Resend, Turnstile, GA4 ID, all environment variables, rate limit rule, retry Worker.
- [ ] **GA4:** turn off Form interactions and Outbound clicks.
- [ ] **Domain (main domain chosen):** follow the README steps in order. Export all Squarespace records first, turn DNSSEC off, and wait at least 24 hours before changing nameservers. Confirm who owns `welearncreators.com`.
- [ ] **Mailbox:** confirm contact@welearn-creators.com receives mail.
- [ ] **Live tests:** one application of each kind on a copy of the sheet, on an iPhone and an Android phone, opened from a LinkedIn link.

## Files from you
- [ ] SVG logo (the one supplied is a 262 x 49 PNG on white)
- [ ] Confirmation that the chess queen is the right small icon

## Open design decisions
- [x] The not qualified pop up has a small close icon (approved, a change from the original brief). It still has no links, video or other buttons.
- [ ] That screen and email mention "your market or niche" even when only the follower check failed.

## Draft wording to approve (marked TODO_VERIFY in the code)
- [ ] All three headlines and the supporting line
- [ ] Reassurance line under the first button
- [ ] "30k+ on Instagram" and "In a market we support" cards
- [ ] Creator section supporting line and closing line
- [ ] Not qualified message and email, including the promise to get in touch
- [ ] All other form, result, cookie and privacy wording (`src/config/copy.ts`, `src/config/privacy.ts`)

## Known limits
- Google Sheets allows limited requests per minute. A sustained burst above roughly 10 completed applications a minute (an estimate) could show "please try again".
- Do not sort, insert or delete `Leads` rows while live.
- Two same email requests arriving together on different servers could, rarely, create two rows.

## Changes requested after testing (override earlier notes)

- [ ] Privacy Policy link removed from the footer at the owner's request. The page now has no link to `/privacy`, which is also where visitors change their cookie choice. Get legal approval or restore a link before ads or tracking go live.
- [ ] New claim "helped 1000+ creators" needs proof, and sits beside the "1,000+ courses launched" figure.
- [ ] The not qualified pop-up now promises "we will get in touch with you soon". The rejection email still says "We are not able to work together just yet". Align the two.
- [ ] Connect the Google Sheet (README: Save local test leads to the real sheet). `Others` is now set to show on the real sheet.
