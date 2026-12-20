/* Adamora — all page behaviour in one file (no inline scripts → a strict Content-Security-Policy works at launch) */
(function () {
  "use strict";
  var doc = document, root = doc.documentElement;
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ?n=1 shows the section numbers (for review conversations), ?n=0 hides them again */
  try {
    var q = location.search;
    if (/[?&]n=1/.test(q)) sessionStorage.setItem("n", "1");
    if (/[?&]n=0/.test(q)) sessionStorage.removeItem("n");
    if (sessionStorage.getItem("n")) root.classList.add("show-n");
  } catch (e) {}

  /* mobile menu: Escape, focus leaving it, or a tap outside closes it */
  var menu = doc.querySelector(".mnav");
  if (menu) {
    var sum = menu.querySelector("summary");
    doc.addEventListener("keydown", function (e) { if (e.key === "Escape" && menu.open) { menu.open = false; sum.focus(); } });
    doc.addEventListener("focusin", function (e) { if (menu.open && !menu.contains(e.target)) menu.open = false; });
    doc.addEventListener("click", function (e) { if (menu.open && !menu.contains(e.target)) menu.open = false; });
  }

  /* videos (home hero, blog hero, clinic clip): muted; a button pauses / plays each one. Hero videos start right away
     unless reduced motion is requested; the clinic clip starts when it scrolls into view. */
  [].forEach.call(doc.querySelectorAll("figure.has-video"), function (f) {
    var v = f.querySelector("video"), vb = f.querySelector(".vid-toggle");
    if (!v || !vb) return;
    var icon = vb.firstChild, held = false;
    var set = function (play) {
      if (play) { var p = v.play(); if (p && p.catch) p.catch(function () { set(false); }); } else v.pause();
      vb.setAttribute("aria-label", play ? "עצירת הסרטון" : "הפעלת הסרטון");
      icon.textContent = play ? "❚❚" : "▶︎";
    };
    vb.addEventListener("click", function () { held = !v.paused; set(v.paused); });
    if (v.classList.contains("hero-video")) { set(!reduce); return; }
    set(false);
    if (reduce || !("IntersectionObserver" in window)) return;
    new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (held) return; if (e.isIntersecting) set(true); else if (!v.paused) { v.pause(); icon.textContent = "▶︎"; vb.setAttribute("aria-label", "הפעלת הסרטון"); } });
    }, { threshold: 0.4 }).observe(v);
  });

  /* workshops carousel: each step lands on a photo edge (WebKit does not re-snap after a smooth scroll). RTL: forward = left */
  var t = doc.querySelector(".car-track");
  if (t) {
    var go = function (dir) {
      var tr = t.getBoundingClientRect(), f = [].slice.call(t.children), el;
      if (dir > 0) {
        el = f.filter(function (x) { return x.getBoundingClientRect().left < tr.left - 1; })[0];
      } else {
        var w = 0;
        for (var i = f.length - 1; i >= 0; i--) {
          var r = f[i].getBoundingClientRect();
          if (r.right > tr.right + 1) { el = f[i]; w += r.width; if (w > tr.width * 0.8) break; }
        }
      }
      if (el) t.scrollBy({ left: el.getBoundingClientRect().right - tr.right, behavior: reduce ? "auto" : "smooth" });
    };
    var nx = doc.querySelector(".car-next"), pv = doc.querySelector(".car-prev");
    if (nx) nx.addEventListener("click", function () { go(1); });
    if (pv) pv.addEventListener("click", function () { go(-1); });
  }

  /* testimonials (clinic): one in front, its neighbours faded at the sides; arrows step one at a time.
     scrollBy to the card's centre (RTL-safe, and WebKit does not re-snap after a smooth scroll) */
  [].forEach.call(doc.querySelectorAll(".tcar"), function (c) {
    var tr = c.querySelector(".tcar-track"), items = [].slice.call(tr.children), cur = 0, tm;
    var mark = function () {
      var r = tr.getBoundingClientRect(), mid = r.left + r.width / 2, best = 0, bd = 1e9;
      items.forEach(function (x, i) { var b = x.getBoundingClientRect(), d = Math.abs(b.left + b.width / 2 - mid); if (d < bd) { bd = d; best = i; } });
      cur = best; items.forEach(function (x, i) { x.classList.toggle("on", i === best); x.classList.toggle("near", Math.abs(i - best) === 1); });
    };
    var go = function (i, now) {
      i = Math.max(0, Math.min(items.length - 1, i));
      var r = tr.getBoundingClientRect(), b = items[i].getBoundingClientRect();
      tr.scrollBy({ left: (b.left + b.width / 2) - (r.left + r.width / 2), behavior: now || reduce ? "auto" : "smooth" });
    };
    tr.addEventListener("scroll", function () { clearTimeout(tm); tm = setTimeout(mark, 60); }, { passive: true });
    var pv = c.querySelector(".tcar-prev"), nx = c.querySelector(".tcar-next");
    if (pv) pv.addEventListener("click", function () { go(cur - 1); });
    if (nx) nx.addEventListener("click", function () { go(cur + 1); });
    items.forEach(function (x, i) { x.addEventListener("click", function () { if (i !== cur) go(i); }); });
    go(Math.floor((items.length - 1) / 2), true); mark(); addEventListener("resize", mark);
  });

  /* lead forms (30.11): one button — the details go to Yuval's email (backup) and into a ready WhatsApp message */
  [].forEach.call(doc.querySelectorAll("form.lead"), function (f) {
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var b = f.querySelector("button[type=submit]"), st = f.querySelector(".form-status");
      if (b) { b.dataset.t = b.textContent; b.textContent = "שולחת…"; b.disabled = true; }
      var lines = [f.getAttribute("data-intro") || ""], fd = new FormData();
      [].forEach.call(f.querySelectorAll("[data-k]"), function (el) {
        var v = el.value.trim();
        if (el.tagName === "SELECT") { var o = el.options[el.selectedIndex]; v = (o && o.getAttribute("data-msg")) || v; }
        if (v) { lines.push(el.getAttribute("data-k") + ": " + v); fd.append(el.getAttribute("data-k"), v); }
      });
      fd.append("_subject", f.getAttribute("data-subject") || "פנייה מהאתר");
      fd.append("_template", "table"); fd.append("_captcha", "false");
      var wa = f.getAttribute("data-wa") + "?text=" + encodeURIComponent(lines.join("\n").trim());
      var go = function (ok) {
        if (st) st.textContent = ok ? f.getAttribute("data-ok") : "עכשיו נפתח וואטסאפ עם הודעה מוכנה, רק ללחוץ שליחה.";
        setTimeout(function () { location.href = wa; }, ok ? 2200 : 900);
      };
      var url = f.getAttribute("data-mail"), done = false, fin = function (ok) { if (!done) { done = true; go(ok); } };
      if (!url || !window.fetch) return fin(false);
      setTimeout(function () { fin(false); }, 6000);
      fetch(url, { method: "POST", body: fd, headers: { Accept: "application/json" }, keepalive: true })
        .then(function (r) { return r.json(); })
        .then(function (j) { fin(j && String(j.success) === "true"); })
        .catch(function () { fin(false); });
    });
  });
  addEventListener("pageshow", function () {
    [].forEach.call(doc.querySelectorAll("form.lead button[data-t]"), function (b) { b.textContent = b.dataset.t; b.disabled = false; });
  });

  /* newsletter signup (6.12, renamed 7.12, Turnstile 20.12): "הניוזלטר של אדמורה" — plain form POST to the adamora-news worker (no preflight).
     Popup (#news-pop): once half the page is read or after 35 s (never in the first 8 s), not while the band
     is on screen; after closing it stays away for 30 days, after signing up for good. One small flag in
     localStorage ("adamora-news"), no personal details. */
  var NKEY = "adamora-news", nget = function () { try { return JSON.parse(localStorage.getItem(NKEY) || "null") || {}; } catch (e) { return {}; } };
  var nset = function (o) { try { localStorage.setItem(NKEY, JSON.stringify(o)); } catch (e) {} };

  /* Turnstile (20.12): Cloudflare's check that a person, not a bot, fills the newsletter form. The server
     (adamora-news, src/signup.ts) accepts a signup only with a fresh one-time token from it. The script is
     loaded only when someone starts on a form or the popup opens, so pages stay as light as before.
     "interaction-only": most people see nothing; a box to tick shows only when something looks off. */
  var TS_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit", tsLoading = null;
  var tsScript = function () {
    if (window.turnstile) return Promise.resolve(window.turnstile);
    if (!tsLoading) tsLoading = new Promise(function (ok, no) {
      var s = doc.createElement("script"); s.src = TS_SRC; s.async = true;
      s.onload = function () { window.turnstile ? ok(window.turnstile) : no(); };
      s.onerror = function () { tsLoading = null; no(); };
      doc.head.appendChild(s);
    });
    return tsLoading;
  };
  var TICK = "רק לסמן את הריבוע שהופיע, כדי שנדע שזו את ולא רובוט.";
  var tsPrep = function (f) {   // render the form's widget once; resolves with turnstile, or null if it can't load
    if (f._tsReady) return f._tsReady;
    var box = f.querySelector(".ts"), key = f.getAttribute("data-sitekey");
    if (!window.Promise) return null;
    if (!box || !key) return Promise.resolve(null);
    var ts = f._ts = { id: null, token: "", interactive: false, wait: [] };
    var done = function (tok) { ts.token = tok || ""; var w = ts.wait; ts.wait = []; w.forEach(function (fn) { fn(ts.token); }); };
    f._tsReady = tsScript().then(function (api) {
      ts.id = api.render(box, {
        sitekey: key, appearance: "interaction-only", size: "flexible", language: "he", theme: "light",
        callback: function (tok) { ts.interactive = false; if (f._say && f._say.text === TICK) f._say(""); done(tok); },
        "expired-callback": function () { ts.token = ""; },
        "error-callback": function () { done(""); },
        "before-interactive-callback": function () { ts.interactive = true; if (f._say) f._say(TICK); }
      });
      return api;
    }).catch(function () { f._tsReady = null; return null; });
    return f._tsReady;
  };
  var tsToken = function (f) {  // the token to send now: waits for it, or "" if Turnstile isn't there
    return tsPrep(f).then(function (api) {
      var ts = f._ts;
      if (!api || !ts || ts.id === null) return "";
      if (ts.token && !api.isExpired(ts.id)) return ts.token;
      return new Promise(function (ok) {
        ts.wait.push(ok);
        var t0 = Date.now();
        var check = function () {
          if (ts.wait.indexOf(ok) < 0) return;                                        // the token came
          if (ts.interactive && Date.now() - t0 < 180000) return setTimeout(check, 1000); // she's ticking the box
          ts.wait.splice(ts.wait.indexOf(ok), 1); ok("");                              // send anyway, the server decides
        };
        setTimeout(check, 15000);
      });
    });
  };
  var tsReset = function (f) {  // a token is good once: after every send, ask for a fresh one
    var ts = f._ts;
    if (window.turnstile && ts && ts.id !== null) { ts.token = ""; try { window.turnstile.reset(ts.id); } catch (e) {} }
  };

  [].forEach.call(doc.querySelectorAll("form.news"), function (f) {
    var b = f.querySelector("button[type=submit]"), st = f.querySelector(".form-status"), em = f.querySelector("input[name=email]"), nm = f.querySelector("input[name=name]");
    var say = f._say = function (t, bad) { st.textContent = t; f._say.text = t; f.classList.toggle("bad", !!bad); };
    var BAD = "צריך כתובת מייל מלאה, למשל name@gmail.com", OOPS = "משהו השתבש בדרך. אפשר לנסות שוב בעוד רגע.";
    var WHY = {
      failed_captcha: "הבדיקה שמוודאת שזו את ולא רובוט לא הושלמה. אפשר ללחוץ שוב על \"להרשמה\".",
      too_many: "היו כאן הרבה הרשמות בזמן האחרון, אז ההרשמה נחה לשעה. אפשר לנסות שוב אחר כך, או לכתוב ליובל בוואטסאפ.",
      forbidden: "ההרשמה עובדת מתוך האתר adamora.co.il. אפשר לרענן את העמוד ולנסות שוב."
    };
    f.addEventListener("focusin", function () { tsPrep(f); });
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      if (b.disabled) return;
      var email = em.value.trim(), name = nm ? nm.value.trim() : "";
      if (nm && !name) { say("רק לכתוב שם, כדי שיופיע על השובר.", true); nm.focus(); return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { say(BAD, true); em.focus(); return; }
      if (!window.fetch || !window.Promise) { say(OOPS, true); return; }
      var t = b.textContent; b.textContent = "שולחת…"; b.disabled = true; say(f._ts && f._ts.interactive ? TICK : "");
      var back = function () { b.textContent = t; b.disabled = false; tsReset(f); };
      tsToken(f).then(function (token) {
        var fd = new FormData(); fd.append("email", email);
        if (name) fd.append("name", name);
        if (f.getAttribute("data-source")) fd.append("source", f.getAttribute("data-source"));
        if (token) fd.append("cf-turnstile-response", token);
        return fetch(f.getAttribute("data-url"), { method: "POST", body: fd });
      })
        .then(function (r) { return r.json(); })
        .then(function (j) {
          back();
          if (j && j.ok) { f.reset(); nset({ joined: 1 }); say(j.pending ? f.getAttribute("data-ok") : "הכתובת הזאת כבר רשומה, והניוזלטר הבא יגיע אלייך."); }
          else if (j && j.error === "invalid_email") { say(BAD, true); em.focus(); }
          else if (j && WHY[j.error]) { say(WHY[j.error], true); }
          else { say(OOPS, true); }
        })
        .catch(function () { back(); say(OOPS, true); });
    });
  });
  var pop = doc.getElementById("news-pop"), nst = nget();
  if (pop && !nst.joined && !(nst.closed && Date.now() - nst.closed < 30 * 864e5)) {
    var t0 = Date.now(), shown = false, band = doc.getElementById("newsletter");
    var show = function () {
      if (shown) return;
      if (Date.now() - t0 < 8000) { setTimeout(show, 8000 - (Date.now() - t0)); return; }
      if (band) { var r = band.getBoundingClientRect(); if (r.top < innerHeight && r.bottom > 0) return; }
      if (nget().joined) return;
      shown = true; pop.hidden = false; doc.body.classList.add("pop-open");
      var pf = pop.querySelector("form.news"); if (pf) tsPrep(pf);
      requestAnimationFrame(function () { requestAnimationFrame(function () { pop.classList.add("on"); }); });
      removeEventListener("scroll", onScroll);
    };
    var onScroll = function () { var h = doc.documentElement; if ((h.scrollTop + innerHeight) / h.scrollHeight > 0.5) show(); };
    addEventListener("scroll", onScroll, { passive: true });
    setTimeout(show, 35000);
    var close = function () {
      pop.classList.remove("on"); doc.body.classList.remove("pop-open");
      setTimeout(function () { pop.hidden = true; }, 300);
      if (!nget().joined) nset({ closed: Date.now() });
    };
    pop.querySelector(".news-pop-x").addEventListener("click", close);
    addEventListener("keydown", function (e) { if (e.key === "Escape" && shown && !pop.hidden) close(); });
  }
})();
