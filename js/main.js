// Site behaviour: scroll animations, menu, progress bar, tilt cards, button ripple.
const $ = id => document.getElementById(id);
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const ease = "cubic-bezier(.2,.7,.2,1)";

// 1. Blocks animate in as they scroll into view, each type in its own direction.
if ("IntersectionObserver" in window && Element.prototype.animate && !calm) {
  const moves = [
    [".ledger li", { translate: "0 40px", scale: "0.92" }],
    [".steps li", { translate: "-40px 0" }],
    [".chain li", { scale: "0.7" }],
    ["form, .about img", { translate: "40px 0" }],
    [".review", { scale: "0.88" }],
    [".who li", { translate: "0 60px", scale: "0.85" }],
    ["#home .wrap > *, main h2, .lead, .motto, details, dl", { translate: "0 36px" }],
    [".fgrid > div", { translate: "0 30px" }]
  ];
  const from = new Map();
  moves.forEach(([sel, start]) => document.querySelectorAll(sel).forEach(el => from.set(el, start)));
  const io = new IntersectionObserver(entries => {
    let n = 0;
    entries.forEach(en => {
      if (!en.isIntersecting) return;
      io.unobserve(en.target);
      en.target.animate([{ opacity: 0, ...from.get(en.target) }, { opacity: 1, translate: "0 0", scale: "1" }],
        { duration: 700, delay: n++ * 100, easing: ease, fill: "backwards" });
    });
  }, { threshold: 0.12 });
  from.forEach((_, el) => io.observe(el));

  // 2. The logo floats gently.
  document.querySelector("#home img").animate([{ transform: "translateY(0)" }, { transform: "translateY(-10px)" }],
    { duration: 2800, iterations: Infinity, direction: "alternate", easing: "ease-in-out" });
}

// A signal travels along the "Why Choose" chain, lighting each reason in turn.
const reasons = [...document.querySelectorAll(".chain li")];
if (!calm && reasons.length) {
  const STEP = 1300; // milliseconds per reason
  const tick = now => {
    const t = (now / STEP) % reasons.length;
    const active = Math.floor(t), part = t - active;
    reasons.forEach((li, i) => {
      li.classList.toggle("on", i === active && part < 0.55);
      const link = li.querySelector(".link");
      if (!link) return;
      const moving = i === active && part >= 0.35;
      link.style.setProperty("--p", moving ? (part - 0.35) / 0.65 : 0);
      link.style.setProperty("--show", moving ? 1 : 0);
    });
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

// 3. Scroll progress bar and highlighted menu item.
const sections = [...document.querySelectorAll("nav a")].map(a => [a, document.querySelector(a.hash)]);
const onScroll = () => {
  const max = document.documentElement.scrollHeight - innerHeight;
  $("progress").style.transform = "scaleX(" + (max > 0 ? Math.min(1, scrollY / max) : 0) + ")";
  let current = sections[0][0];
  sections.forEach(([a, sec]) => { if (sec.getBoundingClientRect().top <= 140) current = a; });
  if (max > 0 && scrollY >= max - 2) current = sections[sections.length - 1][0];
  sections.forEach(([a]) => a === current ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"));
};
addEventListener("scroll", onScroll, { passive: true });
onScroll();

// 4. FAQ answers fade in when opened.
document.querySelectorAll("details").forEach(d => d.addEventListener("toggle", () => {
  if (d.open && !calm) d.querySelector("p").animate([{ opacity: 0, translate: "0 -8px" }, { opacity: 1, translate: "0 0" }], { duration: 350, easing: ease });
}));
const nav = $("nav"), menu = $("menu");
const setMenu = o => { nav.classList.toggle("open", o); menu.setAttribute("aria-expanded", o); };
menu.addEventListener("click", () => setMenu(!nav.classList.contains("open")));
nav.addEventListener("click", e => { if (e.target.closest("a")) setMenu(false); });
// "Who We Help" cards tilt toward the mouse.
if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
  document.querySelectorAll(".who li").forEach(li => {
    li.addEventListener("pointermove", e => {
      if (e.pointerType !== "mouse") return;
      const r = li.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      li.style.transform = `perspective(800px) rotateX(${-y * 8}deg) rotateY(${x * 10}deg)`;
    });
    li.addEventListener("pointerleave", () => { li.style.transform = ""; });
  });
}

// Header shadow/compact on scroll.
const hdr = document.querySelector("header");
const setHdr = () => hdr.classList.toggle("scrolled", scrollY > 12);
addEventListener("scroll", setHdr, { passive: true }); setHdr();

// Button ripple on press.
if (!calm) document.addEventListener("pointerdown", e => {
  const b = e.target.closest(".btn"); if (!b) return;
  const r = b.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2;
  const s = document.createElement("span"); s.className = "rip";
  s.style.cssText = "width:" + d + "px;height:" + d + "px;left:" + (e.clientX - r.left - d / 2) + "px;top:" + (e.clientY - r.top - d / 2) + "px";
  b.appendChild(s); setTimeout(() => s.remove(), 700);
});
