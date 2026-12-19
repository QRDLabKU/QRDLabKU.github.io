/* QRD Lab – user interface of the interactive explorations (numerics live in explore-core.js). */
(function () {
  "use strict";
  const Core = window.QRDCore, HBARC = Core.HBARC;
  const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const fmt = (v, d) => (v < -0.5 * Math.pow(10, -d) ? "−" : "") + Math.abs(v).toFixed(d);
  let uid = 0;

  /* ---------- a very small plotting helper ---------- */
  function Plot(canvas, o) { this.c = canvas; this.o = Object.assign({ ml: 44, mr: 12, mt: 10, mb: 34 }, o); }
  Plot.prototype.begin = function () {
    const c = this.c, r = c.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2);
    if (c.width !== Math.round(r.width * d) || c.height !== Math.round(r.height * d)) { c.width = Math.round(r.width * d); c.height = Math.round(r.height * d); }
    const g = (this.g = c.getContext("2d")); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, r.width, r.height);
    this.W = r.width; this.H = r.height; this.col = { ink: css("--ink"), muted: css("--muted"), line: css("--line"), accent: css("--accent-ink"), blue: css("--blue"), gold: css("--gold"), surface: css("--surface") };
    g.font = "11px " + (css("--mono") || "monospace"); g.lineJoin = "miter"; g.lineCap = "butt";
    return this;
  };
  Plot.prototype.X = function (x) { const o = this.o; return o.ml + ((x - o.x0) / (o.x1 - o.x0)) * (this.W - o.ml - o.mr); };
  Plot.prototype.Y = function (y) { const o = this.o; if (o.log) { y = Math.log10(Math.max(y, 1e-300)); return this.H - o.mb - ((y - Math.log10(o.y0)) / (Math.log10(o.y1) - Math.log10(o.y0))) * (this.H - o.mt - o.mb); } return this.H - o.mb - ((y - o.y0) / (o.y1 - o.y0)) * (this.H - o.mt - o.mb); };
  Plot.prototype.axes = function (xl, yl, xt, yt, yfmt) {
    const g = this.g, o = this.o, c = this.col; g.strokeStyle = c.line; g.fillStyle = c.muted; g.lineWidth = 1;
    g.textAlign = "center"; g.textBaseline = "top";
    (xt || []).forEach((v) => { const px = this.X(v); g.beginPath(); g.moveTo(px, o.mt); g.lineTo(px, this.H - o.mb); g.stroke(); g.fillText(String(v), px, this.H - o.mb + 5); });
    g.textAlign = "right"; g.textBaseline = "middle";
    (yt || []).forEach((v) => { const py = this.Y(v); g.beginPath(); g.moveTo(o.ml, py); g.lineTo(this.W - o.mr, py); g.stroke(); g.fillText(yfmt ? yfmt(v) : String(v), o.ml - 6, py); });
    g.textAlign = "center"; g.textBaseline = "bottom"; if (xl) g.fillText(xl, (o.ml + this.W - o.mr) / 2, this.H - 2);
    if (yl) { g.save(); g.translate(10, (o.mt + this.H - o.mb) / 2); g.rotate(-Math.PI / 2); g.textBaseline = "middle"; g.fillText(yl, 0, 0); g.restore(); }
  };
  Plot.prototype.clip = function () { const g = this.g, o = this.o; g.save(); g.beginPath(); g.rect(o.ml, o.mt, this.W - o.ml - o.mr, this.H - o.mt - o.mb); g.clip(); };
  Plot.prototype.unclip = function () { this.g.restore(); };
  Plot.prototype.line = function (xs, ys, color, width, dash, fill) {
    const g = this.g, n = xs.length; if (!n) return; g.beginPath();
    for (let i = 0; i < n; i++) { const px = this.X(xs[i]), py = this.Y(ys[i]); i ? g.lineTo(px, py) : g.moveTo(px, py); }
    if (fill) { g.lineTo(this.X(xs[n - 1]), this.Y(this.o.y0)); g.lineTo(this.X(xs[0]), this.Y(this.o.y0)); g.closePath(); g.globalAlpha = 0.16; g.fillStyle = color; g.fill(); g.globalAlpha = 1; g.beginPath(); for (let i = 0; i < n; i++) { const px = this.X(xs[i]), py = this.Y(ys[i]); i ? g.lineTo(px, py) : g.moveTo(px, py); } }
    g.setLineDash(dash || []); g.strokeStyle = color; g.lineWidth = width || 2; g.stroke(); g.setLineDash([]);
  };

  /* Run `frame` on every animation frame while the stage is on screen and the tab is visible. */
  function animate(stage, frame) {
    let visible = false, running = false, last = 0;
    // `speed` is 1 on a 60 Hz display and scales with the real frame time, so that the simulations run equally fast everywhere
    const tick = (now) => { if (!visible || document.hidden) { running = false; return; } const speed = last ? Math.min(3, Math.max(0.5, (now - last) / 16.7)) : 1; last = now; frame(speed); requestAnimationFrame(tick); };
    const kick = () => { if (!running && visible && !document.hidden) { running = true; last = 0; requestAnimationFrame(tick); } };
    stage.__frame = frame;
    if ("IntersectionObserver" in window) new IntersectionObserver((e) => { visible = e[0].isIntersecting; kick(); }, { rootMargin: "80px" }).observe(stage); else { visible = true; kick(); }
    document.addEventListener("visibilitychange", kick);
    return kick;
  }
  const slider = (label, id, min, max, step, value) => `<label class="control" for="${id}"><span>${label} <b id="${id}-v"></b></span><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${value}"></label>`;
  const select = (label, id, options) => `<label class="control" for="${id}"><span>${label}</span><select id="${id}">${options.map((o) => `<option value="${o[0]}">${o[1]}</option>`).join("")}</select></label>`;
  const toggle = (label, id, on) => `<label class="switch" for="${id}"><input type="checkbox" id="${id}"${on ? " checked" : ""}><i></i><span>${label}</span></label>`;

  /* =====================================================================
     1. Quarkonium in a fluctuating medium
     ===================================================================== */
  function quarkonium(stage) {
    const k = "q" + ++uid, TMAX = 12, DT = 0.04, STEPS = 3;
    const SPECIES = { b: { M: 4.7, xc: 0.8, label: "Bottomonium-like (heavy, small)" }, c: { M: 1.4, xc: 1.5, label: "Charmonium-like (lighter, larger)" } };
    stage.innerHTML = `<div class="stage__grid">
      <div class="panel"><h4>Probability density of the quark–antiquark distance</h4><canvas id="${k}-a" role="img" aria-label="Animated wave function of the quark antiquark pair in the in-medium potential"></canvas>
        <div class="legend"><span style="--c:var(--accent-ink)">in the plasma (ensemble average)</span><span class="dash" style="--c:var(--muted)">initial vacuum state</span><span style="--c:var(--blue)">in-medium potential</span></div></div>
      <div class="panel"><h4>Probability to find the vacuum states</h4><canvas id="${k}-b" role="img" aria-label="Survival probability of the ground state as a function of time"></canvas>
        <div class="legend"><span style="--c:var(--accent-ink)">ground state</span><span style="--c:var(--gold)">first excited state</span><span class="dash" style="--c:var(--muted)">ground state, previous run</span></div></div></div>
      <div class="controls">${select("Bound state", k + "-s", Object.entries(SPECIES).map(([id, s]) => [id, s.label]))}${slider("Temperature", k + "-t", 150, 450, 10, 300)}
        ${toggle("Thermal fluctuations", k + "-n", true)}<div class="control control--btns"><button class="btn btn--small" type="button" id="${k}-r">Restart</button></div></div>
      <div class="readout" id="${k}-o" aria-live="off"></div>`;
    const $ = (s) => stage.querySelector("#" + k + "-" + s);
    const pa = new Plot($("a"), { x0: -1.5, x1: 1.5, y0: 0, y1: 4.2 }), pb = new Plot($("b"), { x0: 0, x1: TMAX, y0: 0, y1: 1.05 });
    let sim, ghost = [], xs, vacDensity, last;
    function build() {
      const s = SPECIES[$("s").value];
      sim = new Core.Quarkonium({ M: s.M, xc: s.xc, alpha: 0.4, T: +$("t").value / 1000, noise: $("n").checked, nTraj: 24, N: 256, Lfm: 6, seed: 1 + Math.floor(Math.random() * 1e6) });
      xs = Array.from(sim.x, (v) => v * HBARC); vacDensity = Array.from(sim.states[0], (v) => (v * v) / (sim.dx * HBARC));
      pa.o.y1 = 1.25 * Math.max.apply(null, vacDensity); ghost = []; last = sim.observables(); label();
    }
    function restart(keepGhost) {
      if (keepGhost && sim.history.length > 5) ghost = sim.history.slice();
      sim.setTemperature(+$("t").value / 1000, $("n").checked); sim.reset(); last = sim.observables(); label(); kick();
    }
    function label() { $("t-v").textContent = $("t").value + " MeV"; }
    function draw() {
      const c = pa.begin().col, dens = Array.from(last.density, (v) => v / HBARC);
      pa.axes("distance r (fm)", "", [-1, 0, 1], []);
      pa.clip();
      const vscale = pa.o.y1 / 3, voff = pa.o.y1 * 0.5;                  // potential drawn on its own scale (GeV)
      pa.line(xs, Array.from(sim.V, (v) => voff + v * vscale), c.blue, 1.5);
      pa.line(xs, vacDensity, c.muted, 1.5, [5, 4]);
      pa.line(xs, dens, c.accent, 2.2, null, true);
      pa.unclip();
      pb.begin(); pb.axes("time (fm/c)", "", [0, 3, 6, 9, 12], [0, 0.5, 1], (v) => v.toFixed(1));
      pb.clip();
      if (ghost.length) pb.line(ghost.map((h) => h.t), ghost.map((h) => h.p0), c.muted, 1.5, [5, 4]);
      pb.line(sim.history.map((h) => h.t), sim.history.map((h) => h.p1 || 0), c.gold, 2);
      pb.line(sim.history.map((h) => h.t), sim.history.map((h) => h.p0), c.accent, 2.4);
      pb.unclip();
      $("o").innerHTML = `<span>time <b>${(sim.time * HBARC).toFixed(1)} fm/c</b></span><span>ground state <b>${(100 * last.p0).toFixed(0)}%</b></span><span>first excited state <b>${(100 * last.p1).toFixed(0)}%</b></span><span>${sim.noiseOn ? "screening and thermal fluctuations" : "screening only"}</span>`;
    }
    const kick = animate(stage, (speed) => { if (sim.time * HBARC < TMAX) last = sim.advance(Math.max(1, Math.round(STEPS * (speed || 1))), DT); draw(); });
    $("s").addEventListener("change", () => { build(); kick(); });
    $("t").addEventListener("input", () => restart(false));
    $("n").addEventListener("change", () => restart(true));
    $("r").addEventListener("click", () => restart(true));
    window.addEventListener("qrd-theme", draw); window.addEventListener("resize", draw);
    build(); draw();
  }

  /* =====================================================================
     2. Complex Langevin with a kernel
     ===================================================================== */
  function langevin(stage) {
    const k = "l" + ++uid, WINDOW = 30, AVG = 10, BURN = 2;        // plot range, averaging window and warm-up in Langevin time
    const MODELS = { quartic: { sr: 0, si: 4, lam: 2, label: "Anharmonic oscillator, S = 2i·x² + x⁴/2", y: [-0.7, 0.5], ticks: [-0.5, 0, 0.5] },
                     free: { sr: 0, si: 1, lam: 0, label: "Free real-time oscillator, S = i·x²/2", y: [-1.5, 0.7], ticks: [-1, -0.5, 0, 0.5] } };
    stage.innerHTML = `<div class="stage__grid stage__grid--even">
      <div class="panel"><h4>Random walkers in the complex plane</h4><canvas id="${k}-a" role="img" aria-label="Cloud of complex Langevin walkers in the complex plane"></canvas>
        <div class="legend"><span style="--c:var(--accent-ink)">walkers z = x + iy</span><span style="--c:var(--muted)">real axis: the original integration path</span></div></div>
      <div class="panel"><h4>Simulated ⟨x²⟩ against the exact result</h4><canvas id="${k}-b" role="img" aria-label="Running average of the observable compared with the exact value"></canvas>
        <div class="legend"><span style="--c:var(--accent-ink)">real part</span><span style="--c:var(--blue)">imaginary part</span><span class="dash" style="--c:var(--muted)">exact values</span><span style="--c:transparent">average over the last ${AVG} time units</span></div></div></div>
      <div class="controls">${select("Model", k + "-m", Object.entries(MODELS).map(([id, m]) => [id, m.label]))}${slider("Kernel angle", k + "-t", 0, 0.5, 0.01, 0)}
        <div class="control control--btns"><button class="btn btn--small" type="button" id="${k}-r">Restart</button></div></div>
      <div class="readout" id="${k}-o"></div>`;
    const $ = (s) => stage.querySelector("#" + k + "-" + s);
    const pa = new Plot($("a"), { x0: -3, x1: 3, y0: -3, y1: 3 }), pb = new Plot($("b"), { x0: 0, x1: WINDOW, y0: -1.3, y1: 1.3 });
    let cl, exact, trace, samples, sumR, sumI, t0, model, current;
    function clear() { trace = []; samples = []; sumR = sumI = 0; t0 = cl.time; current = null; }
    function build() {
      const m = MODELS[$("m").value];
      cl = new Core.ComplexLangevin({ sr: m.sr, si: m.si, lam: m.lam, theta: +$("t").value * Math.PI, walkers: 500, dt: 1e-3, burn: 1.5, seed: 1 + Math.floor(Math.random() * 1e6) });
      exact = m.lam === 0 ? { re: m.sr / (m.sr * m.sr + m.si * m.si), im: -m.si / (m.sr * m.sr + m.si * m.si) } : Core.clExact(m.sr, m.si, m.lam);
      model = m; pb.o.y0 = m.y[0]; pb.o.y1 = m.y[1]; clear(); label();
    }
    function retune() { cl.theta = +$("t").value * Math.PI; clear(); label(); }
    function label() { const v = +$("t").value; $("t-v").textContent = v === 0 ? "θ = 0 (no kernel)" : "θ = " + v.toFixed(2) + " π"; }
    function draw() {
      const c = pa.begin().col, g = pa.g;
      pa.axes("Re z", "Im z", [-2, 0, 2], [-2, 0, 2]);
      g.strokeStyle = c.muted; g.lineWidth = 1.5; g.beginPath(); g.moveTo(pa.X(-3), pa.Y(0)); g.lineTo(pa.X(3), pa.Y(0)); g.stroke();
      pa.clip(); g.fillStyle = c.accent; g.globalAlpha = 0.55; let out = 0;
      for (let i = 0; i < cl.n; i++) { const x = cl.x[i], y = cl.y[i]; if (Math.abs(x) > 3 || Math.abs(y) > 3) { out++; continue; } g.fillRect(pa.X(x) - 1.6, pa.Y(y) - 1.6, 3.2, 3.2); }
      g.globalAlpha = 1; pa.unclip();
      const tEnd = Math.max(WINDOW, cl.time - t0); pb.o.x0 = tEnd - WINDOW; pb.o.x1 = tEnd; pb.begin();
      const first = Math.ceil(pb.o.x0 / 10) * 10, xt = []; for (let v = first; v <= tEnd; v += 10) xt.push(v);
      pb.axes("Langevin time", "", xt, model.ticks, (v) => v.toFixed(1));
      pb.clip();
      pb.line([pb.o.x0, tEnd], [exact.re, exact.re], c.muted, 1.5, [5, 4]); pb.line([pb.o.x0, tEnd], [exact.im, exact.im], c.muted, 1.5, [5, 4]);
      pb.line(trace.map((p) => p.t), trace.map((p) => p.re), c.accent, 2.2); pb.line(trace.map((p) => p.t), trace.map((p) => p.im), c.blue, 2.2);
      pb.unclip();
      const m = current, dev = m ? Math.hypot(m.re - exact.re, m.im - exact.im) : null;
      $("o").innerHTML = `<span>simulation <b>${m ? fmt(m.re, 3) + (m.im < 0 ? " − " : " + ") + Math.abs(m.im).toFixed(3) + " i" : "warming up…"}</b></span><span>exact <b>${fmt(exact.re, 3)}${exact.im < 0 ? " − " : " + "}${Math.abs(exact.im).toFixed(3)} i</b></span>` +
        (dev === null ? "" : `<span>deviation <b>${dev > 99 ? "> 99" : dev.toFixed(3)}</b></span>`) + (out ? `<span>${out} walkers outside the frame</span>` : "");
    }
    const kick = animate(stage, (speed) => {
      cl.step(Math.round(40 * (speed || 1)));
      const t = cl.time - t0;
      if (t > BURN) {                                    // ensemble average of z^2, then a moving average in Langevin time
        let r = 0, i = 0; for (let j = 0; j < cl.n; j++) { r += cl.x[j] * cl.x[j] - cl.y[j] * cl.y[j]; i += 2 * cl.x[j] * cl.y[j]; }
        r /= cl.n; i /= cl.n; samples.push({ t, r, i }); sumR += r; sumI += i;
        while (samples.length > 1 && samples[0].t < t - AVG) { const old = samples.shift(); sumR -= old.r; sumI -= old.i; }
        if (t > BURN + 1) { current = { re: sumR / samples.length, im: sumI / samples.length }; trace.push({ t, re: Math.max(-50, Math.min(50, current.re)), im: Math.max(-50, Math.min(50, current.im)) }); }
        while (trace.length && trace[0].t < t - WINDOW - 1) trace.shift();
      }
      draw();
    });
    $("m").addEventListener("change", () => { build(); kick(); });
    $("t").addEventListener("input", retune);
    $("r").addEventListener("click", () => { build(); kick(); });
    window.addEventListener("qrd-theme", draw); window.addEventListener("resize", draw);
    build(); draw();
  }

  /* =====================================================================
     3. Bayesian spectral reconstruction
     ===================================================================== */
  function bayes(stage) {
    const k = "b" + ++uid;
    const PRESETS = {
      bound: { label: "Bound state below a continuum", peaks: [{ pos: 2.5, width: 0.15, area: 1 }], continuum: { height: 0.35, onset: 6, width: 0.4 } },
      pair: { label: "Two neighbouring peaks", peaks: [{ pos: 3, width: 0.25, area: 1 }, { pos: 4.4, width: 0.25, area: 1 }] },
      mixed: { label: "A narrow and a broad peak", peaks: [{ pos: 2.5, width: 0.15, area: 1 }, { pos: 6, width: 0.6, area: 1.5 }] }
    };
    stage.innerHTML = `<div class="stage__grid">
      <div class="panel"><h4>Spectral function ρ(ω)</h4><canvas id="${k}-a" role="img" aria-label="True and reconstructed spectral functions"></canvas>
        <div class="legend"><span class="dash" style="--c:var(--ink)">true spectrum</span><span style="--c:var(--accent-ink)">BR method</span><span style="--c:var(--blue)">Maximum Entropy Method</span><span class="dash" style="--c:var(--muted)">default model</span></div></div>
      <div class="panel"><h4>Input: correlator data D(τ)</h4><canvas id="${k}-b" role="img" aria-label="Noisy correlator data points"></canvas>
        <div class="legend"><span style="--c:var(--ink)">data with errors (enlarged ×10)</span><span style="--c:var(--accent-ink)">correlator of the BR result</span></div></div></div>
      <div class="controls">${select("Mock spectrum", k + "-p", Object.entries(PRESETS).map(([id, p]) => [id, p.label]))}${slider("Data points", k + "-n", 6, 32, 2, 16)}${slider("Relative error", k + "-e", -4, -1, 0.25, -2.5)}
        <div class="control control--btns"><button class="btn btn--small" type="button" id="${k}-r">New noise sample</button></div></div>
      <div class="readout" id="${k}-o" aria-live="polite"></div>`;
    const $ = (s) => stage.querySelector("#" + k + "-" + s);
    const pa = new Plot($("a"), { x0: 0, x1: 12, y0: 0, y1: 3 }), pb = new Plot($("b"), { x0: 0, x1: 4.2, y0: 1e-6, y1: 10, log: true });
    let seed = 3, P = null, br = null, mem = null, timer = 0;
    function label() { $("n-v").textContent = $("n").value; const e = Math.pow(10, +$("e").value) * 100; $("e-v").textContent = (e >= 1 ? e.toFixed(0) : e >= 0.1 ? e.toFixed(1) : e.toFixed(2)) + " %"; }
    function compute() {
      const pr = PRESETS[$("p").value];
      P = Core.makeSpectralProblem({ Nt: +$("n").value, noise: Math.pow(10, +$("e").value), peaks: pr.peaks, continuum: pr.continuum, seed, Nw: 400, wmax: 12, taumax: 4, m0: 0.1 });
      br = Core.reconstruct(P, "BR"); mem = Core.reconstruct(P, "MEM"); draw();
    }
    function schedule() { label(); $("o").innerHTML = "<span>computing…</span>"; clearTimeout(timer); timer = setTimeout(compute, 60); }
    function draw() {
      if (!P) return; const c = pa.begin().col, om = Array.from(P.omega);
      const tmax = Math.max.apply(null, P.rhoTrue), rmax = Math.max(Math.max.apply(null, br.rho), Math.max.apply(null, mem.rho));
      pa.o.y1 = Math.max(1.25 * tmax, Math.min(1.1 * rmax, 3 * tmax));
      const step = pa.o.y1 > 6 ? 2 : pa.o.y1 > 2.5 ? 1 : 0.5, yt = []; for (let v = 0; v <= pa.o.y1; v += step) yt.push(v);
      pa.axes("frequency ω", "", [0, 2, 4, 6, 8, 10, 12], yt);
      pa.clip();
      pa.line(om, Array.from(P.m), c.muted, 1.5, [2, 4]); pa.line(om, Array.from(P.rhoTrue), c.ink, 1.6, [6, 4]);
      pa.line(om, Array.from(mem.rho), c.blue, 2.2); pa.line(om, Array.from(br.rho), c.accent, 2.2, null, true);
      pa.unclip();
      const tau = Array.from(P.tau), lo = Math.min.apply(null, P.D.map(Math.abs)) / 3; pb.o.y0 = Math.pow(10, Math.floor(Math.log10(lo))); pb.o.y1 = 10; pb.begin();
      const dec = []; for (let e = Math.log10(pb.o.y0); e <= 1; e += Math.max(1, Math.round((1 - Math.log10(pb.o.y0)) / 4))) dec.push(Math.pow(10, e));
      pb.axes("imaginary time τ", "", [0, 1, 2, 3, 4], dec, (v) => "1e" + Math.round(Math.log10(v)));
      pb.clip(); pb.line(tau, Array.from(br.Drho), c.accent, 1.6);
      const g = pb.g; g.strokeStyle = c.ink; g.fillStyle = c.ink; g.lineWidth = 1.2;
      for (let i = 0; i < tau.length; i++) { const px = pb.X(tau[i]), d = Math.abs(P.D[i]), e = 10 * P.sig[i]; g.beginPath(); g.moveTo(px, pb.Y(d + e)); g.lineTo(px, pb.Y(Math.max(d - e, pb.o.y0))); g.stroke(); g.fillRect(px - 3, pb.Y(d) - 3, 6, 6); }
      pb.unclip();
      const line = (name, r) => `<span>${name}: χ² = <b>${r.chi2.toFixed(1)}</b> for ${P.D.length} points${r.reached ? "" : " (best achievable fit)"}</span>`;
      $("o").innerHTML = line("BR", br) + line("MEM", mem) + (rmax > pa.o.y1 ? `<span>tallest reconstructed peak (height ${rmax.toFixed(1)}) is cut off at the top</span>` : "");
    }
    ["p", "n", "e"].forEach((id) => $(id).addEventListener("input", schedule));
    $("r").addEventListener("click", () => { seed++; schedule(); });
    window.addEventListener("qrd-theme", draw); window.addEventListener("resize", draw);
    let started = false; const start = () => { if (!started) { started = true; schedule(); } };
    if ("IntersectionObserver" in window) new IntersectionObserver((e, obs) => { if (e[0].isIntersecting) { start(); obs.disconnect(); } }, { rootMargin: "200px" }).observe(stage); else start();
    label();
  }

  window.QRDExplore = { quarkonium, langevin, bayes };
})();
