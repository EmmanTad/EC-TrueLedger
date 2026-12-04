# EC TrueLedger Accounting and Bookkeeping Services

Marketing website for EC TrueLedger, with an inquiry form that saves every message to Google Sheets and emails both the owner and the client.

> Honest Records. Dedicated Service.

It is a plain static site (HTML, CSS, JavaScript). There is no build step and nothing to install. The only backend is a small Google Apps Script that acts as the form's webhook.

## What it does

- One-page site presenting the firm's services, with "Inquire now" buttons that pre-select the service in the contact form.
- Contact form that posts each inquiry as JSON to a Google Apps Script web app (the webhook).
- The script saves a row in a Google Sheet and assigns a reference number (for example `EC-0001`).
- The owner gets a new-inquiry email with Reply and Call buttons.
- The client gets a designed auto-response containing a summary of their inquiry and the firm's contact details (tap-to-call phone, email, Facebook) in case it is urgent.
- If the Sheet cannot be reached, the owner is still emailed with a "NOT SAVED" notice, and the form shows an email / copy / Facebook fallback to the visitor.
- Spam trap field and formula-injection protection on saved values.

## Project structure

```
index.html                  page content and form markup
css/styles.css              main site styles, fonts, colours
css/contact.css             contact section styles
js/config.js                site settings (webhook URL, phone, email, Facebook)
js/main.js                  menu, animations, scroll effects
js/contact.js               form logic: sends the inquiry to the webhook
images/                     logo and photos (WebP)
google-apps-script/Code.gs  the webhook: Sheet saving + email design
SETUP.md                    step-by-step Google setup
README.md                   this file
```

## Quick start

1. Follow **SETUP.md** to create the Google Sheet, paste in `google-apps-script/Code.gs`, run `setup`, and deploy it as a web app (Execute as **Me**, access **Anyone**).
2. Copy the web app URL (ends in `/exec`) into `SCRIPT_URL` in `js/config.js`.
3. Upload the whole folder to any static host (Netlify, GitHub Pages, Cloudflare Pages, or normal web hosting).
4. Send a test inquiry and check the Sheet and your inbox.

To preview locally, open `index.html` in a browser or run `python3 -m http.server` in this folder.

## Configuration

| What | Where |
| --- | --- |
| Webhook URL, phone, email, Facebook link (website) | `js/config.js` |
| Footer and "Get in touch" details on the page | `index.html` (footer section) |
| Who receives new inquiries | `NOTIFY_EMAIL` in `Code.gs` |
| Contact details shown in the client auto-response | `CONTACT` block in `Code.gs` |
| Turn either email on or off | `SEND_NOTIFICATION`, `SEND_CONFIRMATION` in `Code.gs` |
| Email logo (optional, PNG or JPG, public https link) | `LOGO_URL` in `Code.gs` |
| Brand colours | `:root` in `css/styles.css` and `BRAND` in `Code.gs` |

Contact details live in more than one place (site config, page footer, and `Code.gs`). If the phone number or email changes, update all three.

## Webhook

The site sends one `POST` with a JSON body to the web app URL, using `Content-Type: text/plain` so the browser skips a CORS preflight that Apps Script cannot answer.

Fields: `name`, `email`, `business` (optional), `country_code`, `phone`, `service`, `message`, `hp_contact` (spam trap, must stay empty), `page`.

Responses:

```json
{ "ok": true, "saved": true, "replied": true, "ref": "EC-0001" }
{ "ok": false, "error": "Missing or invalid fields" }
```

Opening the `/exec` URL in a browser should show `"ok": true`, which means the script is live.

## Emails

Both emails are HTML, coded in `Code.gs`:

- `buildClientEmail_` is the client auto-response.
- `buildOwnerEmail_` is the owner notification.

They use table layouts and inline styles for compatibility with Gmail and Outlook, and include a plain-text version. To check the design without the website, run **testSubmission** in the Apps Script editor. It adds a TEST row and sends both emails to `NOTIFY_EMAIL`.

## Design

- Headings: Playfair Display. Body: Source Sans 3 (loaded from Google Fonts in `index.html`).
- Palette: navy `#0b2559`, blue `#0f4fa8`, gold `#f2b705`, light wash `#f2f5fb`.
- Email clients that cannot load web fonts fall back to Georgia (headings) and Helvetica / Arial (body).

## Updating the script

Editing `Code.gs` changes nothing live until you redeploy: **Deploy > Manage deployments > Edit (pencil) > Version: New version > Deploy**. The URL stays the same.

## Troubleshooting

| Problem | What to check |
| --- | --- |
| Inquiry does not appear in the Sheet | Open the **Log** tab in the Sheet for the error. Confirm you deployed a **new version** after editing `Code.gs`. |
| Form says it could not confirm sending | Web app access must be **Anyone**, and `SCRIPT_URL` must be the `/exec` URL. Set `DEBUG: true` in `js/config.js` to show the technical reason. |
| Owner email says "NOT SAVED" | The Sheet could not be written. Add the row manually, then check the **Log** tab. |
| No auto-response reached the client | Check the client's spam folder and your Google daily mail quota (run `setup` to see it in the log). |
| Pre-selected service not working | The `data-service` value on the button must match an option in the form's service list exactly. |

## Notes

- Saved columns: Timestamp (Manila time), Name, Business, Email, Phone, Service, Message, Status (starts as "New", for you to update).
- Replies to the auto-response go to the `CONTACT.EMAIL` address.
- Images are WebP. They display on the site, but do not use WebP for the email logo.