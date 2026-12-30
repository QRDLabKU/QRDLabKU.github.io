/* QRD Lab website – loads data/content.json and renders every page from it.
   To change text, people, grants, events, publications or talks: edit data/content.json only. */
(function () {
  "use strict";
  const page = document.body.dataset.page;
  const $ = (sel, root) => (root || document).querySelector(sel);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const el = (html) => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const ICON = {
    sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
    moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>',
    menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
    doc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/></svg>',
    link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    orcid: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="12" fill="#a6ce39"/><path fill="#fff" d="M7.2 7.4h1.5v9.3H7.2zM8 4.9a1 1 0 1 1 0 2 1 1 0 0 1 0-2zM10.6 7.4h3.9c3.1 0 4.8 2.1 4.8 4.6 0 2.4-1.8 4.7-4.8 4.7h-3.9zm1.5 1.3v6.7h2.2c2.6 0 3.4-1.8 3.4-3.4 0-1.8-1.1-3.3-3.4-3.3z"/></svg>',
    logo: '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M16 0h48v64H0V16z" fill="#8b0029"/></svg>'
  };

  /* ---------- load content: JSON when served, generated bundle when opened as a local file ---------- */
  function loadContent() {
    const viaBundle = () => new Promise((resolve, reject) => {
      const s = document.createElement("script"); s.src = "data/content.bundle.js";
      s.onload = () => (window.QRD_CONTENT ? resolve({ data: window.QRD_CONTENT, bundled: true }) : reject(new Error("bundle empty")));
      s.onerror = () => reject(new Error("content could not be loaded")); document.head.appendChild(s);
    });
    if (location.protocol === "file:") return viaBundle();
    return fetch("data/content.json", { cache: "no-cache" }).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((data) => ({ data })).catch(viaBundle);
  }

  /* ---------- shared chrome ---------- */
  function renderNav(C) {
    const here = (location.pathname.split("/").pop() || "index.html");
    const nav = el(`<nav class="nav" aria-label="Main"><div class="wrap nav__in">
      <a class="nav__brand" href="index.html">${ICON.logo}<span><b>${esc(C.site.short_name)}</b><small>Korea University</small></span></a>
      <ul class="nav__links" id="nav-links">${C.site.nav.map((n) => `<li><a href="${esc(n.href)}"${n.href === here ? ' aria-current="page"' : ""}>${esc(n.label)}</a></li>`).join("")}</ul>
      <button class="icon-btn" id="theme-btn" type="button" aria-label="Switch between light and dark mode"></button>
      <button class="icon-btn nav__toggle" type="button" aria-label="Menu" aria-expanded="false" aria-controls="nav-links">${ICON.menu}</button>
    </div></nav>`);
    $("#nav").replaceChildren(nav);
    const themeBtn = $("#theme-btn", nav), root = document.documentElement;
    const isDark = () => root.dataset.theme === "dark";           // the page is white unless the visitor chooses otherwise
    const paint = () => { themeBtn.innerHTML = isDark() ? ICON.sun : ICON.moon; };
    themeBtn.addEventListener("click", () => {
      const next = isDark() ? "light" : "dark"; root.dataset.theme = next;
      try { localStorage.setItem("qrd-theme", next); } catch (e) { /* private mode */ }
      paint(); window.dispatchEvent(new Event("qrd-theme"));
    });
    paint();
    const toggle = $(".nav__toggle", nav);
    toggle.addEventListener("click", () => { const open = nav.classList.toggle("is-open"); toggle.setAttribute("aria-expanded", open); });
  }
  function renderFooter(C) {
    const f = C.site.footer, year = Math.max(new Date().getFullYear(), +f.copyright_year || 0);   // never earlier than the year set in content.json
    $("#footer").replaceChildren(el(`<div class="footer"><div class="wrap">
      <div class="footer__grid">
        <a class="footer__logo" href="${esc(f.logo_link)}"><img src="${esc(f.logo)}" alt="${esc(f.logo_alt)}" width="88" height="118"></a>
        <div><h2>${esc(C.site.name)}</h2><address>${f.address.slice(1).map(esc).join("<br>")}</address>
          <p style="margin:12px 0 0">${esc(f.contact_label)}: <a href="mailto:${esc(f.contact_email)}">${esc(f.contact_email)}</a></p></div>
        <ul>${C.site.nav.map((n) => `<li><a href="${esc(n.href)}">${esc(n.label)}</a></li>`).join("")}${f.links.map((l) => `<li><a href="${esc(l.url)}">${esc(l.text)}</a></li>`).join("")}</ul>
      </div>
      <div class="footer__base"><span>© ${year} ${esc(f.copyright)}</span><span>${esc(C.site.affiliation)}</span></div>
    </div></div>`));
  }
  function hero(o, compact) {
    return `<section class="hero${compact ? " hero--compact" : ""}"><canvas aria-hidden="true"></canvas><div class="wrap hero__inner">
      <span class="label">${esc(o.kicker || "")}</span><h1>${o.title}</h1>${o.tagline ? `<p>${o.tagline}</p>` : ""}
      ${o.buttons ? `<div class="hero__buttons">${o.buttons.map((b) => `<a class="btn btn--${esc(b.style || "primary")}" href="${esc(b.href)}">${esc(b.text)}${b.style === "primary" ? ICON.arrow : ""}</a>`).join("")}</div>` : ""}
    </div>${o.caption ? `<span class="hero__caption">${esc(o.caption)}</span>` : ""}
    ${o.stats ? `<div class="hero__stats"><div class="wrap"><ul>${o.stats.map((x) => `<li><b>${esc(String(x.value).padStart(2, "0"))}</b><span>${esc(x.label)}</span></li>`).join("")}</ul></div></div>` : ""}</section>`;
  }
  const sectionHead = (num, label, heading, intro) => `<div class="shead reveal"><span class="shead__num" aria-hidden="true">${esc(num)}</span><div><span class="label">${esc(label)}</span><h2>${esc(heading)}</h2>${intro ? `<p>${intro}</p>` : ""}</div></div>`;

  /* A list that shows `size` items and a button that reveals the next `size`. */
  function pagedList(container, items, renderItem, size, opts) {
    opts = opts || {};
    const list = el(`<${opts.tag || "div"} class="${opts.cls || "rows"}"></${opts.tag || "div"}>`), foot = el('<div class="more"></div>');
    container.append(list);
    if (!items.length) { list.replaceWith(el(`<p class="empty">${esc(opts.empty || "Nothing listed yet.")}</p>`)); return; }
    let shown = 0;
    const more = () => {
      const next = items.slice(shown, shown + size);
      next.forEach((it, i) => { const node = renderItem(it, shown + i); if (node) list.append(node); });
      shown += next.length; observeReveals(list);
      const left = items.length - shown;
      if (left > 0) {
        if (opts.textButton) {
          const b = el(`<button class="textbtn" type="button">${esc(opts.more || "Show more")} (${left})</button>`); b.addEventListener("click", more);
          const old = opts.footEl.querySelector(".textbtn"); if (old) old.remove(); opts.footEl.prepend(b);
        } else {
          const b = el(`<button class="btn" type="button">${esc(opts.more || "See more")}</button>`); b.addEventListener("click", more);
          foot.replaceChildren(b, el(`<span class="more__count">Showing ${shown} of ${items.length}</span>`)); if (!foot.isConnected) container.append(foot);
        }
      } else if (opts.textButton) { const old = opts.footEl.querySelector(".textbtn"); if (old) old.remove(); } else foot.remove();
    };
    more();
  }
  let revealObserver = null;
  function observeReveals(root) {
    const nodes = (root || document).querySelectorAll(".reveal:not(.is-in)");
    if (reduceMotion || !("IntersectionObserver" in window)) { nodes.forEach((n) => n.classList.add("is-in")); return; }
    if (!revealObserver) revealObserver = new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("is-in"); revealObserver.unobserve(e.target); } }), { rootMargin: "0px 0px -6% 0px" });
    nodes.forEach((n) => revealObserver.observe(n));
  }

  /* ---------- hero animation: the probability density of two colliding wave packets, one line per instant of time ---------- */
  function heroAnimation(canvas, compact) {
    const ctx = canvas.getContext("2d"); let W = 0, H = 0, visible = true, col = {};
    const NX = 170, lines = compact ? 13 : 30, X = 13;
    const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
    function colours() { col = { bg: css("--bg"), ink: css("--ink"), accent: css("--accent") }; }
    function size() { const r = canvas.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2); W = r.width; H = r.height; canvas.width = Math.max(1, W * d); canvas.height = Math.max(1, H * d); ctx.setTransform(d, 0, 0, d, 0, 0); }
    function density(x, t) {          // |psi_1 + psi_2|^2 of two free Gaussian packets (hbar = m = 1, sigma = 1)
      let re = 0, im = 0;
      for (const [x0, k] of [[-7, 1.55], [7, -1.55]]) {
        const si = t / 2, n = 1 + si * si, dx = x - x0 - k * t;
        const er = -(dx * dx) / (4 * n), ei = (dx * dx * si) / (4 * n) + k * x - 0.5 * k * k * t - 0.5 * Math.atan2(si, 1);
        const a = Math.exp(er) / Math.pow(n, 0.25); re += a * Math.cos(ei); im += a * Math.sin(ei);
      }
      return re * re + im * im;
    }
    function draw(now) {
      if (W < 2 || H < 2) return;
      const T = 46000, phase = ((now % T) / T) * 2 * Math.PI, t = 4.6 * (1 - Math.cos(phase)) - 0.4;
      ctx.clearRect(0, 0, W, H);
      const small = H < 260, top = (small ? 0.42 : 0.2) * H, span = (small ? 0.5 : 0.56) * H, amp = (small ? 0.5 : 0.3) * H, skew = small ? 0 : 0.1 * W;
      for (let k = lines - 1; k >= 0; k--) {
        const f = 1 - k / (lines - 1), tk = t - k * 0.2, y0 = top + span * f, x0 = -skew * (1 - f);       // older instants recede to the upper left
        ctx.beginPath(); ctx.moveTo(x0, H + 4); ctx.lineTo(x0, y0);
        for (let i = 0; i <= NX; i++) { const x = -X + (2 * X * i) / NX; ctx.lineTo(x0 + ((W + skew) * i) / NX, y0 - amp * density(x, tk)); }
        ctx.lineTo(x0 + W + skew, H + 4); ctx.closePath(); ctx.fillStyle = col.bg; ctx.fill();
        ctx.beginPath();
        for (let i = 0; i <= NX; i++) { const x = -X + (2 * X * i) / NX, px = x0 + ((W + skew) * i) / NX, py = y0 - amp * density(x, tk); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
        if (k === 0) { ctx.strokeStyle = col.accent; ctx.globalAlpha = 1; ctx.lineWidth = 2.6; }
        else { ctx.strokeStyle = col.ink; ctx.globalAlpha = 0.14 + 0.62 * f * f; ctx.lineWidth = 1.1; }
        ctx.lineJoin = "miter"; ctx.stroke(); ctx.globalAlpha = 1;
      }
      if (!small) {                 // the stacking direction is a time axis: draw it at the left edge
        ctx.strokeStyle = col.ink; ctx.fillStyle = col.ink; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0.75, top - 0.3 * amp); ctx.lineTo(0.75, top + span); ctx.stroke();
        for (let k = 0; k < lines; k += 5) { const y = top + span * (1 - k / (lines - 1)); ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(k === 0 ? 14 : 8, y); ctx.stroke(); }
        ctx.font = "500 11px ui-monospace, SFMono-Regular, Menlo, monospace"; ctx.textBaseline = "middle"; ctx.fillStyle = col.bg;
        ctx.fillRect(16, top + span - 9, 30, 18); ctx.fillRect(10, top - 0.3 * amp - 4, 60, 18);
        ctx.fillStyle = col.accent; ctx.fillText("now", 19, top + span); ctx.fillStyle = col.ink; ctx.globalAlpha = 0.6; ctx.fillText("earlier", 12, top - 0.3 * amp + 5); ctx.globalAlpha = 1;
      }
    }
    function loop(now) { if (visible) draw(now); requestAnimationFrame(loop); }
    colours(); size();
    window.addEventListener("resize", () => { size(); draw(performance.now()); });
    window.addEventListener("qrd-theme", () => { colours(); draw(performance.now()); });
    if (reduceMotion) { draw(15500); return; }
    if ("IntersectionObserver" in window) new IntersectionObserver((e) => { visible = e[0].isIntersecting; }).observe(canvas);
    requestAnimationFrame(loop);
  }

  /* ---------- formatting helpers ---------- */
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const monthYear = (iso) => { const [y, m] = iso.split("-").map(Number); return `${MONTHS[m - 1]} ${y}`; };
  const yearMonth = (iso) => iso.slice(0, 7).replace("-", ".");
  function pubLink(p) { return p.arxiv ? `https://arxiv.org/abs/${p.arxiv}` : p.doi ? `https://doi.org/${p.doi}` : `https://inspirehep.net/literature/${p.id}`; }
  function memberInitials(name) {     // "Jun-Sik Yoo" -> "J.-S. Yoo"
    const parts = name.trim().split(/\s+/), last = parts.pop();
    return parts.map((g) => g.split("-").map((x) => x[0] + ".").join("-")).join(" ") + " " + last;
  }
  function authorsHtml(p, people) {
    let s = esc(p.authors);
    (p.members || []).forEach((id) => { const m = people.find((x) => x.id === id); if (!m) return; const short = esc(memberInitials(m.name)); s = s.split(short).join(`<b>${short}</b>`); });
    return s;
  }

  /* ---------- page: main ---------- */
  function renderMain(C, main) {
    const M = C.main, size = C.site.page_size || 5, today = Date.now();
    const ongoing = M.grants.items.filter((g) => Date.parse(g.start) <= today && today <= Date.parse(g.end)).length;
    const counts = { members: C.members.people.length, grants: ongoing, publications: C.research.publications.length, events: M.events.items.length };
    const numbers = M.hero.numbers || [{ count: "members", label: "Group members" }, { count: "grants", label: "Recent grants" },
      { count: "publications", label: "Publications" }, { count: "events", label: "Meetings organized" }];
    const stats = M.hero.show_numbers === false ? null : numbers.map((n) => ({ value: n.value != null ? n.value : counts[n.count], label: n.label })).filter((n) => n.value != null);
    main.innerHTML = hero(Object.assign({}, M.hero, { stats })) + `
      <section class="section" id="about"><div class="wrap">
        ${sectionHead("01", "Who we are", M.about.heading)}
        <div class="about"><div class="prose reveal">${M.about.paragraphs.map((p) => `<p>${p}</p>`).join("")}</div>
        <div class="themes reveal">${M.about.themes.map((t, i) => `<a class="theme" href="${esc(t.href)}"><span class="theme__num">0${i + 1}</span><h3>${esc(t.title)}</h3>${ICON.arrow}<p>${esc(t.text)}</p></a>`).join("")}</div></div>
      </div></section>
      ${M.news && M.news.items.length ? `<section class="section" id="news"><div class="wrap">
        ${sectionHead("02", "Latest", M.news.heading, M.news.intro)}
        <div id="news-list"></div>
      </div></section>` : ""}
      <section class="section" id="grants"><div class="wrap">
        ${sectionHead(M.news && M.news.items.length ? "03" : "02", "Funding", M.grants.heading, M.grants.intro)}
        <div id="grant-list"></div>
        ${M.grants.support_logo ? `<div class="support reveal"><a href="${esc(M.grants.support_logo_link || "#")}"><img src="${esc(M.grants.support_logo)}" alt="${esc(M.grants.support_logo_alt)}" width="212" height="76"></a>${M.grants.support_text ? `<p>${M.grants.support_text}</p>` : ""}</div>` : ""}
      </div></section>
      <section class="section" id="events"><div class="wrap">
        ${sectionHead(M.news && M.news.items.length ? "04" : "03", "Community", M.events.heading, M.events.intro)}
        <div id="event-list"></div>
      </div></section>`;
    if ($("#news-list")) pagedList($("#news-list"), M.news.items, (n) => {
      const [y, m] = String(n.date || "").split("-").map(Number);
      return el(`<article class="news reveal">
        <div class="news__when"><b>${m ? esc(MONTHS[m - 1]) : ""}</b><span>${esc(y || "")}</span></div>
        <div><h3>${esc(n.title)}</h3><div class="news__body">
          ${n.image ? `<figure><a href="${esc(n.image_large || n.image)}"><img src="${esc(n.image)}"${n.image_large ? ` srcset="${esc(n.image)} 640w, ${esc(n.image_large)} 1280w" sizes="(max-width: 900px) 92vw, 460px"` : ""} alt="${esc(n.image_alt || "")}" loading="lazy" width="640" height="471"></a>${n.caption ? `<figcaption>${esc(n.caption)}</figcaption>` : ""}</figure>` : ""}
          <div>${(n.text || []).map((t) => `<p>${t}</p>`).join("")}
          ${n.list && n.list.length ? `<h4>${esc(n.list_heading || "Details")}</h4><ul class="news__list">${n.list.map((x) => `<li><span class="news__who">${esc(x.who)}${x.kind ? ` <span class="tag tag--plain">${esc(x.kind)}</span>` : ""}${x.badge ? ` <span class="tag tag--solid">${esc(x.badge)}</span>` : ""}</span><strong>${esc(x.title)}</strong>${x.note ? `<small>${esc(x.note)}</small>` : ""}</li>`).join("")}</ul>` : ""}
          ${n.links && n.links.length ? `<div class="linkrow">${n.links.map((l) => `<a href="${esc(l.url)}">${esc(l.text)}</a>`).join("")}</div>` : ""}</div>
        </div></div></article>`);
    }, size, { more: "See more news" });
    pagedList($("#grant-list"), M.grants.items, (g) => {
      const a = Date.parse(g.start), b = Date.parse(g.end), frac = Math.max(0, Math.min(1, (today - a) / (b - a))), pct = (100 * frac).toFixed(1);
      const status = today < a ? "Upcoming" : today > b ? "Completed" : "Ongoing";
      return el(`<article class="grant reveal">
        <div class="grant__side"><span class="grant__period">${esc(yearMonth(g.start))} — ${esc(yearMonth(g.end))}</span><span class="tag tag--solid">${esc(status)}</span></div>
        <div><div class="grant__kind">${esc(g.program)}<span>${esc(g.funder)}</span></div><h3>${esc(g.title)}</h3>
        ${g.text ? `<p>${g.text}</p>` : ""}${g.people ? `<p class="grant__people">${esc(g.people)}</p>` : ""}
        <div class="timeline" role="img" aria-label="${esc(status)}: ${esc(monthYear(g.start))} to ${esc(monthYear(g.end))}"><u></u><i style="width:${pct}%"></i>${frac > 0 && frac < 1 ? `<s style="left:${pct}%"></s>` : ""}<u></u></div></div></article>`);
    }, size, { more: "See more grants" });
    pagedList($("#event-list"), M.events.items, (e) => {
      const node = el(`<article class="event reveal">
        <div class="event__when"><b>${esc(e.year)}</b><span>${esc(e.date || "")}${e.place ? "<br>" + esc(e.place) : ""}</span>${e.end && Date.parse(e.end) + 864e5 >= today ? '<span class="tag tag--solid">Upcoming</span>' : ""}</div>
        <div class="event__img">${e.image ? `<img src="${esc(e.image)}" alt="" loading="lazy">` : ""}</div>
        <div><h3>${esc(e.title)}</h3><p>${e.text || ""}</p>
        <div class="linkrow">${(e.links || []).map((l) => `<a href="${esc(l.url)}">${esc(l.text)}</a>`).join("")}<button type="button" hidden>Read more</button></div></div></article>`);
      const p = $("p", node), btn = $("button", node);
      requestAnimationFrame(() => { if (p.scrollHeight > p.clientHeight + 4) btn.hidden = false; });
      btn.addEventListener("click", () => { const open = node.classList.toggle("is-open"); btn.textContent = open ? "Show less" : "Read more"; });
      return node;
    }, size, { more: "See more meetings" });
  }

  /* ---------- page: members ---------- */
  function renderMembers(C, main) {
    const M = C.members, size = C.site.page_size || 5, pubs = C.research.publications, talks = C.talks.items;
    main.innerHTML = hero({ kicker: C.site.short_name, title: esc(M.heading), tagline: esc(M.intro) }, true) + '<section class="section"><div class="wrap" id="people"></div></section>';
    const root = $("#people");
    M.groups.forEach((g) => {
      const people = M.people.filter((p) => p.group === g.id); if (!people.length) return;
      root.append(el(`<div class="group-label reveal"><span class="label">${esc(g.label)}</span><span>${String(people.length).padStart(2, "0")}</span></div>`));
      people.forEach((p) => {
        const initials = p.name.split(/\s+/).map((x) => x[0]).join("").slice(0, 2);
        const chips = [];
        if (p.orcid) chips.push(`<a class="chip" href="https://orcid.org/${esc(p.orcid)}">${ICON.orcid}${esc(p.orcid)}</a>`);
        if (p.email) chips.push(`<a class="chip" href="mailto:${esc(p.email)}">${ICON.mail}${esc(p.email)}</a>`);
        if (p.cv) chips.push(`<a class="chip" href="${esc(p.cv)}">${ICON.doc}Curriculum vitae</a>`);
        if (p.inspire) chips.push(`<a class="chip" href="${esc(p.inspire)}">${ICON.search}INSPIRE-HEP</a>`);
        if (p.website) chips.push(`<a class="chip" href="${esc(p.website)}">${ICON.link}Homepage</a>`);
        const card = el(`<article class="member reveal" id="${esc(p.id)}">
          <div class="member__photo">${p.photo ? `<img src="${esc(p.photo)}"${p.photo_large ? ` srcset="${esc(p.photo)} 270w, ${esc(p.photo_large)} 540w" sizes="270px"` : ""} alt="Portrait of ${esc(p.name)}" loading="lazy" width="270" height="338"${p.photo_focus ? ` style="object-position:${esc(p.photo_focus)}"` : ""}>` : `<div class="member__mono" aria-hidden="true">${esc(initials)}</div>`}</div>
          <div class="member__body"><div><h3>${esc(p.name)}${p.name_ko ? ` <span class="member__ko" lang="ko">(${esc(p.name_ko)})</span>` : ""}</h3><p class="member__role">${esc(p.role)}</p></div>
            ${p.bio ? `<p class="member__bio">${p.bio}</p>` : ""}${chips.length ? `<div class="chips">${chips.join("")}</div>` : ""}
            ${(p.awards && p.awards.length) || M.show_empty_awards ? `<div class="awards"><h4>Awards</h4>${p.awards && p.awards.length ? `<ul>${p.awards.map((a) => `<li><span class="awards__year">${esc(a.year)}</span><span><strong>${esc(a.title)}</strong>${a.text ? `<small>${a.text}</small>` : ""}</span></li>`).join("")}</ul>` : '<p class="empty">No awards listed yet.</p>'}</div>` : ""}
            <div class="member__lists"><div><h4>Recent publications</h4><div data-list="pubs"></div><div class="list-foot" data-foot="pubs">${p.inspire ? `<a href="${esc(p.inspire)}">All on INSPIRE-HEP ↗</a>` : ""}</div></div>
            <div><h4>Recent talks and posters</h4><div data-list="talks"></div><div class="list-foot" data-foot="talks"></div></div></div>
          </div></article>`);
        root.append(card);
        pagedList($('[data-list="pubs"]', card), pubs.filter((x) => (x.members || []).includes(p.id)), (x) =>
          el(`<li><a href="${esc(pubLink(x))}">${x.title}</a><small>${authorsHtml(x, M.people)}${x.journal ? " · " + esc(x.journal) : x.arxiv ? " · arXiv:" + esc(x.arxiv) : ""} · ${esc(x.year)}</small></li>`),
          size, { tag: "ul", cls: "mini", empty: "No publications listed yet.", more: "Show more", textButton: true, footEl: $('[data-foot="pubs"]', card) });
        pagedList($('[data-list="talks"]', card), talks.filter((t) => t.member === p.id), (t) =>
          el(`<li>${t.link || t.slides ? `<a href="${esc(t.link || t.slides)}">${esc(t.title)}</a>` : `<strong>${esc(t.title)}</strong>`}<small>${t.kind ? `<b>${esc(t.kind)}</b> · ` : ""}${esc(t.event)}${t.place ? " · " + esc(t.place) : ""}${t.dates ? " · " + esc(t.dates) : ""}</small>${t.slides ? `<a class="mini__slides" href="${esc(t.slides)}">Slides (PDF)</a>` : ""}</li>`),
          size, { tag: "ul", cls: "mini", empty: "No talks listed yet.", more: "Show more", textButton: true, footEl: $('[data-foot="talks"]', card) });
      });
    });
  }

  /* ---------- page: research ---------- */
  function renderResearch(C, main) {
    const R = C.research, people = C.members.people, pubs = R.publications, size = C.site.publications_page_size || 10;
    const byId = new Map(pubs.map((p) => [p.id, p]));
    const refLine = (id) => { const p = byId.get(id); return p ? `<a href="${esc(pubLink(p))}">${esc(p.authors.split(",")[0])}${p.authors.includes(",") ? " et al." : ""}, ${esc(p.journal || "arXiv:" + (p.arxiv || ""))}</a>` : ""; };
    const authored = people.filter((m) => pubs.some((p) => (p.members || []).includes(m.id)));
    main.innerHTML = hero({ kicker: C.site.short_name, title: esc(R.heading), tagline: esc(R.intro) }, true) + `
      <section class="section"><div class="wrap">${sectionHead("01", "Highlights", "Selected results")}
        <div class="highlights">${R.highlights.map((h, i) => `<article class="highlight reveal"><span class="highlight__num">0${i + 1}</span><h3>${esc(h.title)}</h3><p>${h.text}</p><div class="refs">${(h.refs || []).map(refLine).join("")}</div></article>`).join("")}</div></div></section>
      <section class="section" id="publications"><div class="wrap">${sectionHead("02", "Publications", "All publications")}
        <form class="filters" onsubmit="return false">
          <label>Search<input type="search" id="f-q" placeholder="Title, author, journal, arXiv number" autocomplete="off"></label>
          <label>Research area<select id="f-topic"><option value="">All areas</option>${R.topics.map((t) => `<option value="${esc(t.id)}">${esc(t.label)}</option>`).join("")}</select></label>
          <label>Group member<select id="f-member"><option value="">Everyone</option>${authored.map((m) => `<option value="${esc(m.id)}">${esc(m.name)}</option>`).join("")}</select></label>
          <label>Type<select id="f-type"><option value="">All types</option>${R.types.map((t) => `<option value="${esc(t.id)}">${esc(t.label)}</option>`).join("")}</select></label>
        </form><p class="count" id="pub-count" aria-live="polite"></p><div id="pub-list"></div></div></section>`;
    const q = $("#f-q"), ft = $("#f-topic"), fm = $("#f-member"), fy = $("#f-type"), list = $("#pub-list"), count = $("#pub-count");
    const topicLabel = Object.fromEntries(R.topics.map((t) => [t.id, t.label]));
    const params = new URLSearchParams(location.hash.slice(1));
    if (params.get("topic")) ft.value = params.get("topic"); if (params.get("member")) fm.value = params.get("member"); if (params.get("type")) fy.value = params.get("type");
    function update() {
      const words = q.value.toLowerCase().split(/\s+/).filter(Boolean);
      const sel = pubs.filter((p) => (!ft.value || (p.topics || []).includes(ft.value)) && (!fm.value || (p.members || []).includes(fm.value)) && (!fy.value || p.type === fy.value) &&
        words.every((w) => `${p.title} ${p.authors} ${p.journal || ""} ${p.arxiv || ""} ${p.year}`.toLowerCase().includes(w)));
      count.textContent = `${sel.length} of ${pubs.length} publications`;
      list.replaceChildren(); let lastYear = null;
      pagedList(list, sel, (p) => {
        const frag = document.createDocumentFragment();
        if (p.year !== lastYear) { frag.append(el(`<div class="year-head">${esc(p.year)}</div>`)); lastYear = p.year; }
        frag.append(el(`<article class="pub"><h3><a href="${esc(pubLink(p))}">${p.title}</a></h3><p class="pub__authors">${authorsHtml(p, people)}</p>
          <div class="pub__meta">${p.journal ? `<span>${esc(p.journal)}</span>` : ""}${p.arxiv ? `<a href="https://arxiv.org/abs/${esc(p.arxiv)}">arXiv:${esc(p.arxiv)}</a>` : ""}${p.doi ? `<a href="https://doi.org/${esc(p.doi)}">DOI</a>` : ""}<a href="https://inspirehep.net/literature/${esc(p.id)}">INSPIRE</a>
          ${(p.topics || []).map((t) => `<span class="tag tag--plain">${esc(topicLabel[t] || t)}</span>`).join("")}${p.type !== "article" ? `<span class="tag">${esc((R.types.find((t) => t.id === p.type) || {}).label || p.type)}</span>` : ""}</div></article>`));
        return frag;
      }, size, { cls: "publist", more: "See more publications", empty: "No publication matches these filters." });
      const h = new URLSearchParams(); if (ft.value) h.set("topic", ft.value); if (fm.value) h.set("member", fm.value); if (fy.value) h.set("type", fy.value);
      history.replaceState(null, "", h.toString() ? "#" + h.toString() : location.pathname + location.search);
    }
    [q, ft, fm, fy].forEach((x) => x.addEventListener("input", update)); update();
    if (location.hash.length > 1) requestAnimationFrame(() => $("#publications").scrollIntoView());
  }

  /* ---------- page: code ---------- */
  function renderCode(C, main) {
    const K = C.code || { items: [] }, people = C.members.people, byId = new Map(C.research.publications.map((p) => [p.id, p]));
    const items = K.items.slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const years = items.map((x) => +String(x.date).slice(0, 4)).filter(Boolean);
    const paper = (id) => { const p = byId.get(id); return p ? `<a href="${esc(pubLink(p))}">${esc(p.authors.split(",")[0])}${p.authors.includes(",") ? " et al." : ""}, ${esc(p.journal || "arXiv:" + (p.arxiv || ""))}</a>` : ""; };
    main.innerHTML = hero({ kicker: C.site.short_name, title: esc(K.heading || "Code"), tagline: esc(K.intro || "") }, true) + `<section class="section"><div class="wrap">
      <p class="count">${items.length} packages${years.length ? `, ${Math.min(...years)} to ${Math.max(...years)}` : ""}</p><div id="code-list"></div>
      ${K.note ? `<p class="note">${K.note}</p>` : ""}
      ${K.links && K.links.length ? `<div class="linkrow code__links">${K.links.map((l) => `<a href="${esc(l.url)}">${esc(l.text)}</a>`).join("")}</div>` : ""}</div></section>`;
    let lastYear = null;
    pagedList($("#code-list"), items, (x) => {
      const [y, m, d] = String(x.date || "").split("-").map(Number), frag = document.createDocumentFragment();
      if (y !== lastYear) { frag.append(el(`<div class="year-head">${esc(y || "")}</div>`)); lastYear = y; }
      const url = x.doi ? `https://doi.org/${x.doi}` : x.url || "#", refs = (x.papers || []).map(paper).filter(Boolean);
      frag.append(el(`<article class="code reveal">
        <div class="code__side"><span>${m ? esc(MONTHS[m - 1]) + (d ? " " + d : "") : ""}</span>${x.language ? `<span class="tag tag--plain">${esc(x.language)}</span>` : ""}</div>
        <div><h3><a href="${esc(url)}">${esc(x.title)}</a></h3><p class="pub__authors">${authorsHtml(x, people)}</p>${x.text ? `<p class="code__text">${x.text}</p>` : ""}
        <div class="pub__meta">${x.doi ? `<a href="${esc(url)}">DOI ${esc(x.doi)}</a>` : ""}${x.version ? `<span>Version ${esc(x.version)}</span>` : ""}</div>
        ${refs.length ? `<div class="code__papers"><b>${refs.length > 1 ? "Papers" : "Paper"}</b>${refs.join("")}</div>` : ""}</div></article>`));
      return frag;
    }, K.page_size || 50, { cls: "publist", more: "See more packages", empty: "No code packages listed yet." });
  }

  /* ---------- page: explore ---------- */
  function renderExplore(C, main) {
    const E = C.explore, byId = new Map(C.research.publications.map((p) => [p.id, p]));
    main.innerHTML = hero({ kicker: C.site.short_name, title: esc(E.heading), tagline: esc(E.intro) }, true) + `<section class="section"><div class="wrap">
      ${E.items.map((x, i) => `<article class="exhibit reveal" id="${esc(x.id)}">
        <div class="exhibit__tab"><b>0${i + 1}</b>${esc(x.kicker)}</div>
        <div class="exhibit__head"><h2>${esc(x.title)}</h2><p>${x.lead}</p></div>
        <div class="stage" data-exhibit="${esc(x.id)}"><p class="empty">Loading the simulation…</p></div>
        <div class="exhibit__foot"><div>${x.details.map((p) => `<p>${p}</p>`).join("")}</div>
        <div><h4>Read the papers</h4><ul class="reflist">${(x.refs || []).map((id) => { const p = byId.get(id); return p ? `<li><a href="${esc(pubLink(p))}">${p.title}</a><br><span class="muted">${esc(p.authors)}${p.journal ? ", " + esc(p.journal) : ""}</span></li>` : ""; }).join("")}</ul></div></div>
      </article>`).join("")}
      ${E.note ? `<p class="note">${E.note}</p>` : ""}</div></section>`;
    main.querySelectorAll("[data-exhibit]").forEach((stage) => {
      try { if (window.QRDExplore && window.QRDExplore[stage.dataset.exhibit]) window.QRDExplore[stage.dataset.exhibit](stage); else stage.innerHTML = '<p class="empty">This simulation is not available.</p>'; }
      catch (err) { console.error(err); stage.innerHTML = '<p class="empty">The simulation could not be started in this browser.</p>'; }
    });
  }

  /* ---------- page: code of conduct ---------- */
  function renderConduct(C, main) {
    const K = C.conduct;
    main.innerHTML = hero({ kicker: C.site.short_name, title: esc(K.heading), tagline: esc(K.intro) }, true) + `<section class="section"><div class="wrap">
      <div class="conduct">${K.sections.map((s, i) => `<article class="rule reveal"><span class="rule__num" aria-hidden="true">${String(i + 1).padStart(2, "0")}</span><div><h2>${esc(s.title)}</h2><ul>${s.items.map((t) => `<li>${t}</li>`).join("")}</ul></div></article>`).join("")}</div>
      ${K.closing ? `<div class="closing reveal"><p>${K.closing}</p></div>` : ""}${K.updated ? `<p class="note">Last updated: ${esc(K.updated)}</p>` : ""}</div></section>`;
  }

  /* ---------- start ---------- */
  loadContent().then(({ data, bundled }) => {
    const main = $("#content");
    renderNav(data); renderFooter(data);
    ({ main: renderMain, members: renderMembers, research: renderResearch, code: renderCode, explore: renderExplore, conduct: renderConduct }[page] || renderMain)(data, main);
    const c = $(".hero canvas"); if (c) heroAnimation(c, page !== "main");
    observeReveals();
    if (bundled && location.protocol === "file:" && data._bundle_built) document.body.append(el(`<div class="notice">Local preview · content bundle of ${esc(data._bundle_built)}</div>`));
    if (location.hash && page !== "research") { const t = document.getElementById(location.hash.slice(1)); if (t) t.scrollIntoView(); }
  }).catch((err) => {
    console.error(err);
    $("#content").innerHTML = '<div class="error"><h1>Content could not be loaded</h1><p>Please check that <code>data/content.json</code> is valid JSON. When opening the pages directly from disk, run <code>tools/preview.command</code> first.</p></div>';
  });
})();
