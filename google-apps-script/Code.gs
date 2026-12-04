/**
 * EC TrueLedger: website inquiry webhook -> Google Sheet + designed auto-response email
 *
 * HOW IT WORKS
 *   The website sends each inquiry as a JSON POST to this script's Web app URL (the webhook).
 *   This script then (1) saves a row in the Sheet, (2) emails the owner, and
 *   (3) emails the client a designed auto-response with your contact details.
 *   All email wording and design is coded in this file (see buildClientEmail_ below).
 *
 * Paste this file into Extensions > Apps Script of the Google Sheet that should
 * receive the inquiries. Full steps are in SETUP.md.
 */

/* ---------------------------- SETTINGS YOU MAY EDIT ---------------------------- */

const CONFIG = {
  SHEET_NAME: 'Inquiries',                  // tab that stores the rows (created if missing)
  SPREADSHEET_ID: '',                       // leave empty when this script is opened from the Sheet itself
  NOTIFY_EMAIL: 'emmanuellevillaranda@gmail.com', // gets an email for every new inquiry
  SEND_NOTIFICATION: true,                  // email the owner
  SEND_CONFIRMATION: true,                  // auto-response to the client
  BUSINESS_NAME: 'EC TrueLedger Accounting and Bookkeeping Services',
  SHORT_NAME: 'EC TrueLedger',
  TAGLINE: 'Honest Records. Dedicated Service.',
  TIMEZONE: 'Asia/Manila',
  LOGO_URL: ''                              // optional: public https link to a PNG/JPG logo (not .webp). Empty = text logo
};

// Shown in the auto-response so a client can call or message you if it is urgent.
const CONTACT = {
  PHONE_DISPLAY: '0920 866 7387',
  PHONE_LINK: '+639208667387',
  EMAIL: 'acct.012023@gmail.com',
  FACEBOOK_URL: 'https://www.facebook.com/profile.php?id=100095084420421',
  ADDRESS: 'Rm 204 Harbor Town Hotel, Corner J.M. Basa and Aldeguer Streets, Iloilo City, Philippines'
};

// Email colours (same as the website).
const BRAND = {
  NAVY: '#0b2559', BLUE: '#0f4fa8', GOLD: '#f2b705', WASH: '#f2f5fb',
  INK: '#1c2740', MUTED: '#52607d', RULE: '#cdd7ea'
};

const HEADERS = ['Timestamp', 'Name', 'Business', 'Email', 'Phone', 'Service', 'Message', 'Status'];

/* --------------------------------- WEBHOOK ------------------------------------- */

/** Receives the inquiry from the website (JSON or normal form fields). */
function doPost(e) {
  let p;
  try { p = parseBody_(e); } catch (err) { logError_('parse', err); return reply_({ ok: false, error: 'Bad request' }); }

  // Hidden trap field: real visitors leave it empty.
  if (p.hp_contact) return reply_({ ok: true });

  const name = clean_(p.name), email = clean_(p.email), message = clean_(p.message);
  const service = clean_(p.service), business = clean_(p.business);
  const phone = (clean_(p.country_code) + ' ' + clean_(p.phone)).trim();

  if (!name || !message || !service || !clean_(p.phone) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return reply_({ ok: false, error: 'Missing or invalid fields' });
  }

  const now = new Date();
  const when = Utilities.formatDate(now, CONFIG.TIMEZONE, 'MMM d, yyyy, h:mm a');
  const inquiry = {
    name: name, business: business, email: email, phone: phone, service: service,
    message: message.slice(0, 5000), when: when, ref: '', telLink: telLink_(p.country_code, p.phone)
  };

  // 1) Save the row. If this fails we still try to email the owner so nothing is lost.
  let saved = false;
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    const sheet = getSheet_();
    sheet.appendRow([
      Utilities.formatDate(now, CONFIG.TIMEZONE, 'yyyy-MM-dd HH:mm:ss'),
      safe_(name), safe_(business), safe_(email), safe_(phone), safe_(service), safe_(inquiry.message),
      'New'
    ]);
    SpreadsheetApp.flush();
    inquiry.ref = 'EC-' + ('0000' + (sheet.getLastRow() - 1)).slice(-4);
    saved = true;
  } catch (err) {
    logError_('save', err);
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }

  // 2) Emails. A problem here must not undo the saved row.
  let notified = false, replied = false;
  if (CONFIG.SEND_NOTIFICATION && CONFIG.NOTIFY_EMAIL) {
    try {
      const mail = buildOwnerEmail_(inquiry, saved);
      MailApp.sendEmail({
        to: CONFIG.NOTIFY_EMAIL, replyTo: email, name: CONFIG.SHORT_NAME + ' Website',
        subject: (saved ? 'New inquiry: ' : 'NOT SAVED, new inquiry: ') + service + ' (' + name + ')',
        body: mail.text, htmlBody: mail.html
      });
      notified = true;
    } catch (err) { logError_('notify', err); }
  }
  if (saved && CONFIG.SEND_CONFIRMATION) {
    try {
      const mail = buildClientEmail_(inquiry);
      MailApp.sendEmail({
        to: email, replyTo: CONTACT.EMAIL, name: CONFIG.BUSINESS_NAME,
        subject: 'We received your inquiry' + (inquiry.ref ? ' (' + inquiry.ref + ')' : ''),
        body: mail.text, htmlBody: mail.html
      });
      replied = true;
    } catch (err) { logError_('confirm', err); }
  }

  if (!saved && !notified) return reply_({ ok: false, error: 'Could not save' });
  return reply_({ ok: true, saved: saved, replied: replied, ref: inquiry.ref });
}

/** Opening the web app URL in a browser shows this, so you can check it is live. */
function doGet() {
  return reply_({ ok: true, service: 'EC TrueLedger contact form is running' });
}

/* ---------------------------- CLIENT AUTO-RESPONSE ----------------------------- */

function buildClientEmail_(q) {
  const first = esc_(q.name.split(/\s+/)[0]);
  const msgHtml = esc_(q.message).replace(/\r?\n/g, '<br>');
  const head = "'Playfair Display',Georgia,'Times New Roman',serif";
  const serif = "'Source Sans 3','Helvetica Neue',Helvetica,Arial,sans-serif";

  const logo = CONFIG.LOGO_URL
    ? '<img src="' + esc_(CONFIG.LOGO_URL) + '" alt="' + esc_(CONFIG.SHORT_NAME) + '" height="44" style="display:block;margin:0 auto 10px;border:0;height:44px">'
    : '';

  const detailRow = (label, value) =>
    '<tr><td style="padding:6px 0;font:12px ' + serif + ';letter-spacing:1px;text-transform:uppercase;color:' + BRAND.MUTED + ';width:110px;vertical-align:top">' + label + '</td>' +
    '<td style="padding:6px 0;font:15px/1.5 ' + serif + ';color:' + BRAND.INK + ';font-weight:bold">' + value + '</td></tr>';

  const step = (n, title, text) =>
    '<tr><td width="40" valign="top" style="padding:0 0 18px"><table role="presentation" cellpadding="0" cellspacing="0"><tr>' +
    '<td width="30" height="30" align="center" valign="middle" bgcolor="' + BRAND.GOLD + '" style="border-radius:15px;font:bold 14px ' + serif + ';color:' + BRAND.NAVY + '">' + n + '</td></tr></table></td>' +
    '<td valign="top" style="padding:0 0 18px"><div style="font:bold 15px ' + serif + ';color:' + BRAND.NAVY + '">' + title + '</div>' +
    '<div style="font:14px/1.5 ' + serif + ';color:' + BRAND.MUTED + '">' + text + '</div></td></tr>';

  const html =
'<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
'<meta name="color-scheme" content="light"><link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@600;700&family=Source+Sans+3:wght@400;600;700&display=swap" rel="stylesheet"><title>We received your inquiry</title></head>' +
'<body style="margin:0;padding:0;background:' + BRAND.WASH + '">' +
'<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">Thank you, ' + first + '. We received your inquiry. Need us sooner? Call ' + esc_(CONTACT.PHONE_DISPLAY) + '.</div>' +
'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="' + BRAND.WASH + '"><tr><td align="center" style="padding:24px 12px">' +
  '<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden">' +

    // Header
    '<tr><td height="5" bgcolor="' + BRAND.GOLD + '" style="font-size:0;line-height:0">&nbsp;</td></tr>' +
    '<tr><td align="center" bgcolor="' + BRAND.NAVY + '" style="padding:30px 24px 28px">' + logo +
      '<div style="font:bold 28px ' + head + ';color:#ffffff;letter-spacing:.5px">' + esc_(CONFIG.SHORT_NAME) + '</div>' +
      '<div style="font:11px ' + serif + ';color:#e8eefb;letter-spacing:2px;text-transform:uppercase;margin-top:6px">Accounting and Bookkeeping Services</div>' +
    '</td></tr>' +

    // Thank you
    '<tr><td style="padding:36px 36px 8px">' +
      '<div style="font:bold 12px ' + serif + ';letter-spacing:2px;text-transform:uppercase;color:' + BRAND.BLUE + '">Inquiry received</div>' +
      '<div style="font:bold 28px/1.25 ' + head + ';color:' + BRAND.NAVY + ';margin:8px 0 14px">Thank you, ' + first + '.</div>' +
      '<div style="font:17px/1.65 ' + serif + ';color:' + BRAND.INK + '">We received your inquiry about <strong>' + esc_(q.service) + '</strong>. ' +
      'We will reply to you personally by email or phone.</div>' +
    '</td></tr>' +

    // Summary
    '<tr><td style="padding:20px 36px 8px">' +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="' + BRAND.WASH + '" style="border-left:4px solid ' + BRAND.GOLD + ';border-radius:8px">' +
      '<tr><td style="padding:18px 20px">' +
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0">' +
          (q.ref ? detailRow('Reference', esc_(q.ref)) : '') +
          detailRow('Service', esc_(q.service)) +
          detailRow('Sent', esc_(q.when)) +
        '</table>' +
        '<div style="border-top:1px solid ' + BRAND.RULE + ';margin-top:10px;padding-top:12px;font:12px ' + serif + ';letter-spacing:1px;text-transform:uppercase;color:' + BRAND.MUTED + '">Your message</div>' +
        '<div style="font:16px/1.6 ' + serif + ';color:' + BRAND.INK + ';margin-top:6px">' + msgHtml + '</div>' +
      '</td></tr></table>' +
    '</td></tr>' +

    // Urgent / contact box
    '<tr><td style="padding:20px 36px 8px">' +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="' + BRAND.NAVY + '" style="border-radius:12px">' +
      '<tr><td align="center" style="padding:28px 24px">' +
        '<div style="font:bold 20px ' + head + ';color:#ffffff">Need us sooner?</div>' +
        '<div style="font:15px/1.6 ' + serif + ';color:#e8eefb;margin:8px 0 18px">If your matter is urgent, please call us directly.' +
          (q.ref ? ' Mention reference <strong style="color:#ffffff">' + esc_(q.ref) + '</strong>.' : '') + '</div>' +
        '<table role="presentation" cellpadding="0" cellspacing="0" align="center"><tr>' +
          '<td align="center" bgcolor="' + BRAND.GOLD + '" style="border-radius:10px">' +
            '<a href="tel:' + esc_(CONTACT.PHONE_LINK) + '" style="display:inline-block;padding:14px 30px;font:bold 17px ' + serif + ';color:' + BRAND.NAVY + ';text-decoration:none">Call ' + esc_(CONTACT.PHONE_DISPLAY) + '</a>' +
          '</td></tr></table>' +
        '<div style="font:14px/1.9 ' + serif + ';color:#e8eefb;margin-top:18px">' +
          'Email <a href="mailto:' + esc_(CONTACT.EMAIL) + '" style="color:' + BRAND.GOLD + ';text-decoration:underline">' + esc_(CONTACT.EMAIL) + '</a><br>' +
          'Message us on <a href="' + esc_(CONTACT.FACEBOOK_URL) + '" style="color:' + BRAND.GOLD + ';text-decoration:underline">Facebook</a>' +
        '</div>' +
      '</td></tr></table>' +
    '</td></tr>' +

    // What happens next
    '<tr><td style="padding:28px 36px 10px">' +
      '<div style="font:bold 18px ' + head + ';color:' + BRAND.NAVY + ';margin-bottom:16px">What happens next</div>' +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0">' +
        step('1', 'We review your inquiry', 'We read your message and check what your service needs.') +
        step('2', 'We reply personally', 'By email or phone, with a checklist for your service.') +
        step('3', 'We get started', 'Once you confirm, we begin the work.') +
      '</table>' +
    '</td></tr>' +

    // Footer
    '<tr><td bgcolor="' + BRAND.WASH + '" align="center" style="padding:26px 30px;border-top:1px solid ' + BRAND.RULE + '">' +
      '<div style="font:italic 15px ' + head + ';color:' + BRAND.NAVY + '">' + esc_(CONFIG.TAGLINE) + '</div>' +
      '<div style="font:12px/1.7 ' + serif + ';color:' + BRAND.MUTED + ';margin-top:10px">' + esc_(CONFIG.BUSINESS_NAME) + '<br>' + esc_(CONTACT.ADDRESS) + '</div>' +
      '<div style="font:11px/1.6 ' + serif + ';color:' + BRAND.MUTED + ';margin-top:12px">You are receiving this because you sent an inquiry through our website.</div>' +
    '</td></tr>' +
  '</table>' +
'</td></tr></table></body></html>';

  const text =
    'Hi ' + q.name.split(/\s+/)[0] + ',\n\n' +
    'Thank you for contacting ' + CONFIG.BUSINESS_NAME + '. We received your inquiry about "' + q.service + '" and will reply personally by email or phone.\n\n' +
    (q.ref ? 'Reference: ' + q.ref + '\n' : '') + 'Sent: ' + q.when + '\n\nYour message:\n' + q.message + '\n\n' +
    'NEED US SOONER? If your matter is urgent, please call us directly:\n' +
    'Phone: ' + CONTACT.PHONE_DISPLAY + '\nEmail: ' + CONTACT.EMAIL + '\nFacebook: ' + CONTACT.FACEBOOK_URL + '\n\n' +
    CONFIG.TAGLINE + '\n' + CONFIG.BUSINESS_NAME + '\n' + CONTACT.ADDRESS;

  return { html: html, text: text };
}

/* ----------------------------- OWNER NOTIFICATION ------------------------------ */

function buildOwnerEmail_(q, saved) {
  const head = "'Playfair Display',Georgia,'Times New Roman',serif";
  const serif = "'Source Sans 3','Helvetica Neue',Helvetica,Arial,sans-serif";
  const row = (label, value) =>
    '<tr><td style="padding:8px 0;width:100px;font:12px ' + serif + ';letter-spacing:1px;text-transform:uppercase;color:' + BRAND.MUTED + ';vertical-align:top">' + label + '</td>' +
    '<td style="padding:8px 0;font:15px/1.5 ' + serif + ';color:' + BRAND.INK + '">' + value + '</td></tr>';
  const btn = (href, label, bg, fg) =>
    '<td style="padding-right:10px"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td bgcolor="' + bg + '" style="border-radius:8px">' +
    '<a href="' + href + '" style="display:inline-block;padding:11px 20px;font:bold 14px ' + serif + ';color:' + fg + ';text-decoration:none">' + label + '</a></td></tr></table></td>';

  const html =
'<!DOCTYPE html><html><head><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@600;700&family=Source+Sans+3:wght@400;600;700&display=swap" rel="stylesheet"></head><body style="margin:0;padding:0;background:' + BRAND.WASH + '">' +
'<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">' +
'<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:14px;overflow:hidden">' +
  '<tr><td height="5" bgcolor="' + BRAND.GOLD + '" style="font-size:0;line-height:0">&nbsp;</td></tr>' +
  '<tr><td bgcolor="' + BRAND.NAVY + '" style="padding:22px 28px"><div style="font:bold 20px ' + head + ';color:#ffffff">New website inquiry' + (q.ref ? ' &middot; ' + esc_(q.ref) : '') + '</div>' +
  '<div style="font:13px ' + serif + ';color:#e8eefb;margin-top:4px">' + esc_(q.when) + '</div></td></tr>' +
  (saved ? '' : '<tr><td bgcolor="#fdecea" style="padding:12px 28px;font:bold 14px ' + serif + ';color:#8a1c14">This inquiry could NOT be saved to the Sheet. Please add it manually.</td></tr>') +
  '<tr><td style="padding:22px 28px 6px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">' +
    row('Name', esc_(q.name)) + row('Business', esc_(q.business || '-')) +
    row('Phone', '<a href="tel:' + esc_(q.telLink) + '" style="color:' + BRAND.BLUE + '">' + esc_(q.phone) + '</a>') +
    row('Email', '<a href="mailto:' + esc_(q.email) + '" style="color:' + BRAND.BLUE + '">' + esc_(q.email) + '</a>') +
    row('Service', '<strong>' + esc_(q.service) + '</strong>') +
  '</table></td></tr>' +
  '<tr><td style="padding:6px 28px 8px"><div style="background:' + BRAND.WASH + ';border-left:4px solid ' + BRAND.GOLD + ';border-radius:8px;padding:14px 16px;font:16px/1.6 ' + serif + ';color:' + BRAND.INK + '">' +
    esc_(q.message).replace(/\r?\n/g, '<br>') + '</div></td></tr>' +
  '<tr><td style="padding:14px 28px 26px"><table role="presentation" cellpadding="0" cellspacing="0"><tr>' +
    btn('mailto:' + esc_(q.email), 'Reply by email', BRAND.NAVY, '#ffffff') +
    btn('tel:' + esc_(q.telLink), 'Call client', BRAND.GOLD, BRAND.NAVY) +
  '</tr></table></td></tr>' +
'</table></td></tr></table></body></html>';

  const text = (saved ? '' : '*** NOT SAVED TO SHEET, please add manually ***\n\n') +
    'Name: ' + q.name + '\nBusiness: ' + (q.business || '-') + '\nPhone: ' + q.phone +
    '\nEmail: ' + q.email + '\nService: ' + q.service + '\nSent: ' + q.when + '\n\n' + q.message;
  return { html: html, text: text };
}

/* ---------------------------------- TESTING ------------------------------------ */

/**
 * Run this from the editor to check everything end to end WITHOUT the website.
 * It adds a "TEST" row to the Sheet and sends both emails to NOTIFY_EMAIL
 * so you can see the design in your own inbox.
 */
function testSubmission() {
  const res = doPost({
    parameter: {},
    postData: {
      type: 'text/plain',
      contents: JSON.stringify({
        name: 'TEST Juan Dela Cruz', business: 'Test Trading', email: CONFIG.NOTIFY_EMAIL,
        country_code: '+63', phone: '917 123 4567', service: 'Accounting / Bookkeeping',
        message: 'This is a test inquiry.\nPlease ignore it.'
      })
    }
  });
  Logger.log(res.getContent());
}

/** Run this once from the editor to create the sheet tab and grant permissions. */
function setup() {
  getSheet_();
  MailApp.getRemainingDailyQuota();
}

/* --------------------------------- HELPERS ------------------------------------- */

/** Reads JSON sent as text/plain or application/json, or normal form fields. */
function parseBody_(e) {
  let p = Object.assign({}, (e && e.parameter) || {});
  const raw = e && e.postData && e.postData.contents;
  if (raw && /json|text\/plain/i.test(e.postData.type || '')) {
    try {
      const j = JSON.parse(raw);
      if (j && typeof j === 'object') p = Object.assign(p, j);
    } catch (x) {}
  }
  return p;
}

function getSpreadsheet_() {
  if (CONFIG.SPREADSHEET_ID) return SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  const active = SpreadsheetApp.getActiveSpreadsheet();   // works when the script was opened from the Sheet
  if (active) return active;
  // Standalone script: create (once) and remember a Sheet so inquiries are never dropped.
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('SPREADSHEET_ID');
  if (id) { try { return SpreadsheetApp.openById(id); } catch (x) {} }
  const ss = SpreadsheetApp.create('EC TrueLedger Inquiries');
  props.setProperty('SPREADSHEET_ID', ss.getId());
  return ss;
}

function getSheet_() {
  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(CONFIG.SHEET_NAME) || ss.insertSheet(CONFIG.SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold').setBackground(BRAND.NAVY).setFontColor('#ffffff');
    sheet.setFrozenRows(1);
    sheet.setColumnWidth(7, 420);
  }
  return sheet;
}

/** Writes problems to a "Log" tab so a failed save can be diagnosed. Never throws. */
function logError_(where, err) {
  try {
    console.error(where + ': ' + err);
    const ss = getSpreadsheet_();
    const log = ss.getSheetByName('Log') || ss.insertSheet('Log');
    log.appendRow([new Date(), where, String(err && err.message || err)]);
  } catch (x) {}
}

function telLink_(code, phone) {
  const digits = clean_(phone).replace(/\D/g, '').replace(/^0+/, '');
  return (clean_(code) || '+63') + digits;
}

function clean_(v) { return String(v == null ? '' : v).trim(); }

/** Stops values starting with = + - @ from being run as formulas in the sheet. */
function safe_(v) { return /^[=+\-@]/.test(v) ? "'" + v : v; }

function esc_(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

function reply_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
