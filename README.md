# WeLearn creator ad landing page

Routes: `/brina`, `/zainab`, `/privacy`, and a holding page at `/`.

Status: built and tested on one computer. Not deployed. See `docs/TEST-REPORT.md` and `docs/LAUNCH-CHECKLIST.md`.

## Deploy to Vercel (the chosen host)

The sections about Cloudflare further down only apply if you ever move to Cloudflare. For Vercel, follow this one.

**Plan:** currently Hobby, for the pitch. Hobby is for non-commercial use, so move to Pro before real launch. Hobby only allows daily crons, so the email retry in `vercel.json` runs once a day (`0 6 * * *`). On Pro, change it to `17 * * * *` for hourly.

1. Push this folder to a **private** GitHub repository.
2. In Vercel: **Add New, Project**, pick the repository. Leave the build settings as detected.
3. **Settings, Environment Variables** (Production). Then redeploy.

| Variable | Value |
|---|---|
| `CALENDLY_BRINA_URL`, `CALENDLY_ZAINAB_URL` | The two booking links (see `.env.example`) |
| `SHEET_ID` | The Google Sheet ID |
| `GOOGLE_SERVICE_ACCOUNT_JSON` | The whole contents of the service account key file. Mark it Sensitive |
| `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET` | From a free Cloudflare account, Turnstile. Add your Vercel address and your domain as hostnames. Without these, submissions are refused |
| `CRON_SECRET` | Any random string of 16 or more letters and numbers. It protects the email retry |
| `RESEND_API_KEY` | For rejection emails. Also needs `EMAIL_LINKS` filled in |
| `GA4_ID`, `LINKEDIN_PARTNER_ID`, `META_PIXEL_ID` | Optional |

4. Open the `.vercel.app` address and submit test leads. Delete the test rows afterwards.
5. **Settings, Domains:** add `welearn-creators.com`, then copy the records Vercel shows into Squarespace DNS. Leave the MX records alone, because they run company email.
6. Recommended: in **Firewall**, add a rate limit rule for paths starting `/api/`.

**How it is wired:** every `/api/*` request goes to `api/index.js`, which is generated from `server/vercel.ts` and `functions/_lib` by `npm run build:api`. Commit it after any server change (`npm test` fails if it is out of date). `vercel.json` holds the routes, security headers and the email retry schedule. If you change `public/_headers`, change `vercel.json` too.

## Run it locally

You need Node 22.18 or newer.

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:5173/brina.

## Mock mode

`npm run dev` is always mock mode. It runs the same server code as production, but it never reads Google or Resend keys, so it cannot touch the real sheet or send email.

| What | Where |
|---|---|
| Niches and countries | `mock/sheet.json` (edit it to try changes; they apply within 5 minutes, or restart) |
| Saved leads | `.mock/leads.json`, rows exactly as they would be sent to Google. The leading `'` on text is hidden by Google Sheets |
| "Sent" emails | `.mock/outbox.jsonl` |

Delete the `.mock` folder to start again. Without a `.env` file, local settings come from `.env.example`.

* `MOCK_EMAIL=failed npm run dev` or `MOCK_EMAIL=quota npm run dev` simulates email problems.
* `npm run retry:mock` runs the email retry job once.
* To try the spam check locally, put Cloudflare's published test keys in `.env`: `TURNSTILE_SITE_KEY=1x00000000000000000000BB` and `TURNSTILE_SECRET=1x0000000000000000000000000000000AA`.

**The "Book your call" button opens the real Calendly pages.** Do not book test slots.

Run the server tests with `npm test`.

## Google service account

1. Go to https://console.cloud.google.com and create a project, for example `welearn-landing`.
2. Open **APIs & Services > Library**, find **Google Sheets API** and select **Enable**.
3. Open **IAM & Admin > Service Accounts > Create service account**. Name it `welearn-leads`. It needs no project roles.
4. Open the new account, then **Keys > Add key > Create new key > JSON**. A file downloads. If Google says key creation is blocked by an organisation policy, ask your Google Workspace administrator to allow it for this project.
5. Open the file and copy the `client_email` value. It looks like `welearn-leads@your-project.iam.gserviceaccount.com`.
6. Open the Google Sheet, select **Share**, add that address as **Editor** and untick **Notify people**.
7. Add the whole file contents to Cloudflare as `GOOGLE_SERVICE_ACCOUNT_JSON` (see below). Then store the file in your password manager and delete the download. Never put it in this folder or in GitHub.

Editor access covers the whole spreadsheet. The app's code only ever writes to `Leads`, and only reads `Niches`, `Countries` and `Leads`. For an extra safeguard, protect the `Rules` and `UTM log` tabs in Google Sheets so the service account cannot edit them.

### Sheet rules while the page is live

* Keep the 32 `Leads` headers in their current order. The app refuses to write if they change.
* Do not sort, insert or delete rows in `Leads`. Use a filter view instead. Changing row positions while someone is applying could make the app update the wrong row.
* On `Countries`, set `show_in_home_question` to TRUE for `Others`.
* Niche and country edits appear within about 5 minutes. No redeploy is needed.
* Timestamps are in UTC. Dubai is 4 hours ahead.

## Save local test leads to the real sheet

By default `npm run dev` saves leads to `.mock/leads.json`, **not** to Google Sheets.

1. Do steps 1 to 6 of **Google service account** above.
2. Move the downloaded key to a private folder outside this project, for example `~/.welearn/service-account.json`. Avoid Desktop and Documents if they sync to iCloud.
3. Create a file named `.env` in the project folder with these two lines:

```
GOOGLE_SERVICE_ACCOUNT_FILE=~/.welearn/service-account.json
SHEET_ID=the long ID from the sheet address, between /d/ and /edit
```

4. Run `npm run check:sheet`. It only reads, and says what is wrong if the connection fails.
5. Restart `npm run dev`. It prints which place leads are saved to. Submit one test form and check the `Leads` tab.

No email is sent from a local computer, so a not qualified test row shows `email_status` as `failed`. Delete test rows before launch, otherwise the live retry job may email those addresses.

In the local preview only, every submission is judged and saved on its own. On the live site there is one row per email in 24 hours, and the call link appears only if both the first answers and the new answers qualify.

## Environment variables

In Cloudflare: **Workers & Pages > your Pages project > Settings > Variables and Secrets**. Choose type **Secret** for anything marked secret. Redeploy after changing them.

| Variable | Secret | Value |
|---|---|---|
| `GOOGLE_SERVICE_ACCOUNT_JSON` | Yes | The whole service account JSON file |
| `SHEET_ID` | No | The long ID in the sheet address, between `/d/` and `/edit` |
| `RESEND_API_KEY` | Yes | From resend.com, with sending access only |
| `CALENDLY_BRINA_URL` | Yes | `https://calendly.com/brina-zgubic-welearn/let-s-chat` |
| `CALENDLY_ZAINAB_URL` | Yes | `https://calendly.com/zainab-bokhari-welearn/new-meeting` |
| `TURNSTILE_SITE_KEY` | No | Cloudflare **Turnstile > Add widget**, mode **Invisible**, with your domain |
| `TURNSTILE_SECRET` | Yes | The secret key of the same widget |
| `GA4_ID` | No | Google Analytics measurement ID, such as `G-XXXXXXXXXX` |
| `LINKEDIN_PARTNER_ID` | No | Optional. Blank keeps the LinkedIn Insight Tag off |
| `META_PIXEL_ID` | No | Optional. Blank keeps the Meta Pixel off |

If the Google, Calendly or Turnstile settings are missing, production returns an error rather than running unprotected or losing leads.

## Rejection email

Add your LinkedIn page and website addresses to `EMAIL_LINKS` in `functions/_lib/email.ts`. **Until both are filled in, no live email is sent.** Those leads are marked `failed` and the retry job can send them later.

`email_status` values:

| Value | Meaning |
|---|---|
| blank | Qualified lead (no email), or an email still being sent |
| `sent` | Resend accepted it. This does not prove it reached the inbox |
| `failed` | Will be retried, up to 5 failed attempts |
| `quota` | Resend's daily or monthly allowance was reached. Will be retried |

## Email retry Worker

Pages Functions cannot run on a timer, so `workers/email-retry` is a separate small Worker that runs every hour. It retries `failed`, `quota` and stuck blank rows from the last 7 days, 10 at a time, and stops when the allowance is used up. The 32 columns have no queue column, so `email_status` is the queue and failed attempts are counted in `notes`.

From `workers/email-retry`, deploy it and add its three secrets:

```bash
npx wrangler deploy
```

```bash
npx wrangler secret put GOOGLE_SERVICE_ACCOUNT_JSON
```

```bash
npx wrangler secret put SHEET_ID
```

```bash
npx wrangler secret put RESEND_API_KEY
```

## How the server protects the form

* Qualification runs only in `functions/_lib/qualify.ts`. The browser receives the dropdown names and the result.
* Every field is checked again on the server. Unknown fields, wrong types, other websites' requests and oversized requests are rejected.
* All text is stored with a leading apostrophe, so it cannot run as a spreadsheet formula. If you export the sheet to CSV and open it in Excel, treat it with care, because the export drops the apostrophe.
* One submission per email per 24 hours. A repeat shows the first result again, adds no row and is recorded in `notes`.
* Turnstile checks the final submit. The save after question 3 has no Turnstile check.
* A short burst limit per visitor address is held in each server's memory. It is best effort only. Also add a rule in Cloudflare under **Security > WAF > Rate limiting rules** for paths starting `/api/`.
* Every attempt writes a log line without personal details. Cloudflare's live logs are not kept long term. Repeat attempts are also recorded in the sheet.

## Limits to know

* Google Sheets limits how many requests one service account can make each minute (60 reads by default). A full application uses about 4 or 5, so a sustained burst above roughly 10 applications a minute could show visitors a "please try again" message. Their answers stay in the form.
* A sheet is not a database. Two requests for the same email arriving at the same moment on two different Cloudflare servers could, rarely, create two rows.
* The Cloudflare free plan allows very little processing time per request. Check the Functions metrics after the first live tests.

## Before the first live test

Make a copy of the Google Sheet, share the copy with the service account and use the copy's ID as `SHEET_ID`. Switch to the real sheet only after a test application looks right.

## Change the video, creator images or copy

* **Video:** replace `public/video/ae-video.mp4` and `ae-poster.webp`, or point one AE at a new file in `src/config/ae.ts`.
* **Creators:** add 800 x 1200 and 480 x 720 WebP files to `public/images/creators`, then edit `src/config/creators.ts`.
* **Copy:** edit `src/config/copy.ts`. The privacy text is in `src/config/privacy.ts` and the email text in `functions/_lib/email.ts`.
* **Figures:** edit `src/config/stats.ts`.

## Tracking and consent

Google Analytics, LinkedIn and Meta load only after **Accept**. Events before consent are dropped. Visitors can change their choice on `/privacy`.

Events: `form_start`, `form_step_1` to `form_step_12`, `form_submit`, `qualified`, `not_qualified`, `calendly_click`. Each carries only `ae_page` and `utm_content`. "Book your call" is a button so that the Calendly address, which holds the visitor's name and email, is never in a link that tracking tools could record.

**Settings to change before launch**

* GA4, **Admin > Data streams > your stream > Enhanced measurement**: turn off **Form interactions** (it sends its own `form_start` and `form_submit`, which would corrupt these counts) and **Outbound clicks**.
* GA4, **Admin > Custom definitions**: add event scoped dimensions `ae_page` and `utm_content`, or they will not show in reports.
* Meta: leave **Automatic advanced matching** and automatic event setup off.
* LinkedIn: leave automatic or enhanced matching features off.

The LinkedIn and Meta slots only record page views. Conversion events need to be added if you want ad optimisation on them.

## Security headers

`public/_headers` sets the content security policy and other headers for the site files. If you add any other outside script, the policy will block it until you list it there. Keep Cloudflare's **Rocket Loader** and automatic **Web Analytics** injection off.

## Deploy to Cloudflare Pages

1. Create a **private** GitHub repository. The README and `.env.example` contain the Calendly addresses, as the brief asked, so keep it private.
2. From this folder:

```bash
git init -b main && git add . && git status
```

Check that no `.env`, `.mock` or service account file is listed, then commit and push to your repository.

3. In Cloudflare: **Workers & Pages > Create > Pages > Connect to Git**. Cloudflare's menus promote Workers, so look for the Pages option.
4. Build command `npm run build`, output directory `dist`. The `functions` folder is picked up automatically. `.node-version` selects Node 22.
5. Add the environment variables above, then redeploy.
6. Deploy the email retry Worker (above).
7. Add the rate limiting rule for `/api/`.
8. Test on the `.pages.dev` address using a copy of the sheet. Add that hostname to the Turnstile widget while testing.

Free plan: the largest file is the video at about 2.8 MB, well under the 25 MiB limit. The free allowance is 100,000 Function requests a day. Confirm current limits in Cloudflare.

## Domain and DNS

### What is on welearn-creators.com now (public lookup, 27 November 2026)

| Item | Found |
|---|---|
| Nameservers | Squarespace |
| Website | Squarespace "Coming Soon" page, at the root and `www` |
| Incoming email | **Google Workspace** (five MX records) |
| DNSSEC | **On** (a DS record exists) |
| DKIM | `google._domainkey`, `brevo1._domainkey`, `brevo2._domainkey` |
| DMARC | Exists: `v=DMARC1; p=none; rua=mailto:rua@dmarc.brevo.com` |
| SPF at the root | **None found** |
| Other TXT | Google site verification and Brevo code |

The public lookup may not show every record. Export or screenshot the full list in Squarespace first.

### Moving the main domain to Cloudflare

**Decision: the page will use `welearn-creators.com`.** It replaces the Squarespace "Coming Soon" page. Ad links will be `https://welearn-creators.com/brina` and `https://welearn-creators.com/zainab`. `/` shows only the logo.

Squarespace Domains is both the registrar and the DNS provider. The domain stays registered there. Only its nameservers change. `docs/dns-before-move.txt` holds the public records found before the move.

Allow at least three days, and start well before the ads. Do the steps in this order.

**Day 1: prepare (nothing changes for visitors or email)**

- [ ] Deploy to Cloudflare Pages and test on the `.pages.dev` address (see above).
- [ ] In Squarespace, **Domains > welearn-creators.com > DNS**, screenshot or export **every** record. Also note any email forwarding or domain redirects there, which are not ordinary DNS records and need replacing.
- [ ] In Cloudflare, select **Add a domain**, enter `welearn-creators.com` and choose the Free plan. Do not change nameservers yet.
- [ ] Compare Cloudflare's imported records with your export and `docs/dns-before-move.txt`. Add anything missing. These must be present, set to **DNS only**: all five Google MX records, `google._domainkey` TXT, `brevo1._domainkey` and `brevo2._domainkey` CNAMEs, both root TXT verification records and the `_dmarc` TXT. Copy long keys in full.
- [ ] Note the two nameservers Cloudflare gives you.

**Day 1: turn DNSSEC off**

- [ ] In Squarespace, open the domain's **DNSSEC** setting and turn it off. Change nothing else.

**Day 2 or 3: after waiting**

The DNSSEC (DS) record has a 24 hour cache time. Wait **at least 24 hours, preferably 48**, after it disappears from this check, which should print nothing:

```bash
dig +short DS welearn-creators.com @a.gtld-servers.net
```

- [ ] In Squarespace, change the domain's nameservers to Cloudflare's two. **Do not do this while the check above still shows a record, or before the wait has passed.** Doing so can take the website and email offline.
- [ ] Wait until Cloudflare shows the domain as **Active**.
- [ ] Immediately send and receive a test email with an outside address, in both directions.
- [ ] In the Pages project, **Custom domains**, add `welearn-creators.com` and `www.welearn-creators.com`. Let Cloudflare replace the old Squarespace `A` records and `www` CNAME. Do not touch the email records. The website records become:

| Type | Name | Value | Proxy |
|---|---|---|---|
| CNAME | `@` | `YOUR-PROJECT.pages.dev` | Proxied |
| CNAME | `www` | `YOUR-PROJECT.pages.dev` | Proxied |

- [ ] Check `https://welearn-creators.com/brina` and `/zainab`.
- [ ] In the Turnstile widget, allow `welearn-creators.com` and `www.welearn-creators.com`.
- [ ] Add the Resend records below.
- [ ] In Cloudflare **DNS > Settings**, turn DNSSEC on, then add the new DS details in Squarespace.

**If something goes wrong:** if email or the site fails after the nameserver change, first compare the Cloudflare records with your export. You can also restore the four Squarespace nameservers (`nse1` to `nse4.squarespacedns.com`), after confirming the old records are still there. Changes can take up to 48 hours to reach everyone.

**Rejection email website link:** once the move is done, the main domain shows only a logo to people who visit it. Choose a different address for the email's "our website" link.

### Email records for Resend

In Resend, **Domains > Add domain**, enter `welearn-creators.com`. **Copy the exact records from Resend's Records tab.** The values are specific to your account and region, and Resend may show CNAME records for newer domains. They commonly look like this:

| Type | Name | Value |
|---|---|---|
| MX | `send` | `feedback-smtp.REGION.amazonses.com`, priority 10 |
| TXT (SPF) | `send` | `v=spf1 include:amazonses.com ~all` |
| TXT (DKIM) | `resend._domainkey` | The long key shown by Resend |

* **Do not change the existing root MX records.** They deliver your Google email. Leave Resend's "receiving" option off.
* **DMARC: keep one record only.** One already exists, so do not add a second. Reports currently go to Brevo. After a few weeks of clean results, consider moving from `p=none` to `p=quarantine`, once Google, Resend and Brevo all pass.
* **Recommended for your Google email:** there is no root SPF record. If Google Workspace is the only service sending with your root domain as the return address, add TXT at `@`: `v=spf1 include:_spf.google.com ~all`. Check with whoever manages your email first. Never add a second SPF record at the same name.
* Check that `contact@welearn-creators.com` exists as a mailbox or alias in Google Workspace. The privacy page and emails rely on it.
* Send tests to Gmail and Outlook and check that SPF, DKIM and DMARC show as passing. Correct records reduce spam risk but cannot guarantee the inbox.

### Lookalike and deliverability risks

* `welearn-creators.com` differs from `welearncreators.com` by one hyphen. People may type or trust the wrong one, and a hyphenated variant is a pattern that phishing also uses, so some recipients may be wary.
* On the lookup date, `welearncreators.com` had **no MX record**, so mail sent to an address there would not arrive through the usual route.
* Both domains carry Brevo records, which suggests one organisation manages both. **Confirm that you own both.** If you do, redirect or clearly connect them. If you do not, treat it as a serious impersonation and misdirected mail risk before spending on ads.
* The sending address, page address and website link should look consistent to recipients.
* A newly used sending service has little reputation. Keep early volume modest and watch bounces and complaints in Resend.

## References

* [Cloudflare Pages custom domains](https://developers.cloudflare.com/pages/configuration/custom-domains/)
* [Resend: add a domain](https://resend.com/docs/add-a-domain)
* [Resend with Cloudflare DNS](https://resend.com/docs/knowledge-base/cloudflare)

## Editing page text without code

1. Run `npm run dev`.
2. Open http://localhost:5173/brina?edit=1 (this also works on /zainab and /privacy).
3. Click outlined text, type, then press Enter. Esc cancels and Undo reverses your last save.
4. Use "Pause editing" to use the page normally, for example to open the form result. "Exit" leaves edit mode.

Changes are saved into `src/config/` and apply to both AE pages. They reach the live site only after the next deploy.
Only text can be edited: not images, colours or layout. Creator names and sentences that include a person's name
are not editable on the page. Edit mode exists only in local development and is not included in the built site.
