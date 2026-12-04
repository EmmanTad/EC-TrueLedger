# EC TrueLedger website: setup

## Folder layout
```
index.html                  page structure
css/styles.css              main site styles
css/contact.css             contact section styles
js/config.js                settings (paste your Google link here)
js/main.js                  animations, menu, scroll effects
js/contact.js               contact form: posts the inquiry as JSON to the Apps Script webhook
images/                     logo and photos
google-apps-script/Code.gs  the webhook: saves rows to your Sheet and sends the designed emails
```

## Connect the form to Google Sheets (about 5 minutes)

1. Create a new Google Sheet, for example "EC TrueLedger Inquiries".
2. In the Sheet, open **Extensions > Apps Script**.
3. Delete the sample code, paste in everything from `google-apps-script/Code.gs`, and click **Save**.
4. Check the `CONFIG` and `CONTACT` blocks at the top. `NOTIFY_EMAIL` gets every inquiry. `CONTACT` (phone, email, Facebook, address) is what the client sees in the auto-response. Set `SEND_CONFIRMATION` or `SEND_NOTIFICATION` to `false` to turn either email off.
5. Choose the function **setup** in the toolbar and click **Run**. Approve the permission prompts (Google may show "unverified app": click Advanced, then Go to project). This creates the "Inquiries" tab with its header row.
6. Click **Deploy > New deployment**, then the gear icon > **Web app**.
   - Execute as: **Me**
   - Who has access: **Anyone**
   Click **Deploy** and copy the **Web app URL** (it ends in `/exec`).
7. Open `js/config.js` and paste the URL between the quotes of `SCRIPT_URL`.
8. Upload the whole folder to your hosting. Send a test inquiry. A new row appears in the Sheet.

Opening the `/exec` URL in a browser should show `"ok": true`, which means the script is live.

## Test without the website
In the Apps Script editor choose the function **testSubmission** and click **Run**. It adds a TEST row to the Sheet and sends both emails to `NOTIFY_EMAIL`, so you can see the email design in your inbox.

## If an inquiry does not save
- Check the **Log** tab in the Sheet: failed saves and email errors are written there.
- If the Sheet cannot be reached, the owner still gets an email marked "NOT SAVED" with the full inquiry.
- After any change to `Code.gs` you MUST redeploy (next section). The old version keeps running until you do.
- Web app access must be **Anyone**, and the URL must end in `/exec`.

## Changing the script later
After editing `Code.gs`, use **Deploy > Manage deployments > Edit (pencil) > Version: New version > Deploy**. The URL stays the same.

## Colours of the contact card
In `css/contact.css`, the first rule defines `--panel` and `--accent`. Set them to teal (for example `#52b3ad` and `#2aa8a0`) to match your reference image exactly.

## Notes
- Saved columns: Timestamp (Manila time), Name, Business, Email, Phone, Service, Message, Status ("New", for you to update).
- If Google can't be reached, the form shows the email / copy / Facebook fallback so the inquiry is not lost.
- The hidden "hp_contact" field is a spam trap and is ignored when filled.
- Optional: set `LOGO_URL` in `Code.gs` to a public PNG/JPG link to show your logo in the email (WebP is not supported by Outlook).
