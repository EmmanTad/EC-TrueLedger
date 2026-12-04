// Contact form: posts each inquiry as JSON to the Google Apps Script webhook (saves to Sheets + emails).
(() => {
  const cfg = window.SITE_CONFIG || {};
  const $ = id => document.getElementById(id);
  const form = $("form");
  if (!form) return;

  const send = $("send"), result = $("result"), status = $("status"), fallback = $("fallback");
  const SEND_LABEL = send.textContent;

  const show = (kind, html) => {
    result.className = kind;
    status.innerHTML = html;
    result.hidden = false;
  };
  const esc = s => s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // "Inquire now" buttons in the Services section pre-select the service.
  document.querySelectorAll("[data-service]").forEach(a =>
    a.addEventListener("click", () => { $("service").value = a.dataset.service; result.hidden = true; }));

  // Email / copy / Facebook fallback, used only when the sheet can't be reached.
  const prepareFallback = () => {
    const text = [
      "Name: " + $("name").value,
      "Business: " + ($("business").value || "-"),
      "Phone: " + $("code").value + " " + $("phone").value,
      "Email: " + $("email").value,
      "Service: " + $("service").value,
      "Message: " + $("message").value
    ].join("\n");
    $("out").value = text;
    $("mail").href = "mailto:" + cfg.EMAIL + "?subject=" + encodeURIComponent("Inquiry: " + $("service").value) + "&body=" + encodeURIComponent(text);
    fallback.hidden = false;
  };

  form.addEventListener("submit", async e => {
    e.preventDefault();
    prepareFallback();
    fallback.hidden = true;

    if (!cfg.SCRIPT_URL) {
      fallback.hidden = false;
      show("fail", "<strong>Online sending is not switched on yet.</strong> Please email your inquiry or send it on Facebook.");
      return;
    }

    send.disabled = true;
    send.textContent = "Sending";
    result.hidden = true;

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 25000);
    try {
      // Webhook: one JSON POST to the Apps Script web app. "text/plain" keeps it a simple
      // request, so the browser sends it without a CORS preflight (Apps Script cannot answer one).
      const payload = Object.fromEntries(new FormData(form));
      payload.page = location.href;
      const r = await fetch(cfg.SCRIPT_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(payload),
        signal: ctrl.signal
      });
      const raw = await r.text();
      let data;
      try { data = JSON.parse(raw); }
      catch { throw new Error("Google did not return JSON. The web app is probably not set to 'Anyone', or the URL is not the /exec one."); }
      if (!data.ok) throw new Error(data.error || "Not saved");
      const first = esc($("name").value.trim().split(/\s+/)[0] || "there");
      show("ok", "<strong>Thank you, " + first + ".</strong> We received your inquiry" +
        (data.replied ? " and sent a confirmation to " + esc($("email").value) + "." : " and will get back to you soon."));
      form.reset();
    } catch (err) {
      console.error("Contact form error:", err);
      fallback.hidden = false;
      show("fail", "<strong>We could not confirm that your inquiry was sent.</strong> Please try again, or email it or send it on Facebook." +
        (cfg.DEBUG ? "<br><small>Debug: " + esc(String(err.message || err)) + "</small>" : ""));
    } finally {
      clearTimeout(timer);
      send.disabled = false;
      send.textContent = SEND_LABEL;
    }
  });

  $("copy").addEventListener("click", () => {
    const select = () => { $("out").select(); $("copy").textContent = "Text selected, copy it now"; };
    try { navigator.clipboard.writeText($("out").value).then(() => $("copy").textContent = "Copied", select); } catch { select(); }
  });
})();