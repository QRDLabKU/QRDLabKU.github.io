/* QRD Lab – numerical cores of the interactive explorations.
   Pure functions, no DOM access, so they can be tested outside the browser. */
(function (root) {
  "use strict";
  const QRD = {};

  /* ---------- small helpers ---------- */
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function gaussianFactory(rand) {
    let spare = null;
    return function () {
      if (spare !== null) { const s = spare; spare = null; return s; }
      let u, v, s;
      do { u = 2 * rand() - 1; v = 2 * rand() - 1; s = u * u + v * v; } while (s >= 1 || s === 0);
      const f = Math.sqrt((-2 * Math.log(s)) / s);
      spare = v * f; return u * f;
    };
  }
  QRD.rng = function (seed) { return gaussianFactory(mulberry32(seed)); };

  /* =====================================================================
     1. Bayesian spectral reconstruction (BR method and MEM), dual solver
     ===================================================================== */
  // Solve the N_tau dimensional dual problem for fixed alpha.
  // K: array of Float64Array rows (N_tau x N_w), D, sig: data and errors, m: default model.
  function dualSolve(P, alpha, prior, g0) {
    const { K, D, sig, m, dw } = P, Nt = D.length, Nw = m.length;
    const g = g0 ? Float64Array.from(g0) : new Float64Array(Nt);
    const y = new Float64Array(Nw), rho = new Float64Array(Nw), w = new Float64Array(Nw);
    const isBR = prior === "BR";
    function evalAt(gv) {              // returns Phi or -Infinity outside the domain; fills y, rho
      for (let l = 0; l < Nw; l++) y[l] = 0;
      for (let i = 0; i < Nt; i++) { const gi = gv[i], Ki = K[i]; if (gi !== 0) for (let l = 0; l < Nw; l++) y[l] += gi * Ki[l]; }
      let phi = 0;
      for (let i = 0; i < Nt; i++) phi += -gv[i] * D[i] - 0.5 * sig[i] * sig[i] * gv[i] * gv[i];
      if (isBR) {
        for (let l = 0; l < Nw; l++) {
          const x = (dw * m[l] * y[l]) / alpha;
          if (!(1 + x > 1e-12)) return -Infinity;
          rho[l] = m[l] / (1 + x); phi += alpha * Math.log1p(x);
        }
      } else {
        for (let l = 0; l < Nw; l++) {
          const e = Math.exp((-dw * y[l]) / alpha);
          if (!isFinite(e)) return -Infinity;
          rho[l] = m[l] * e; phi += alpha * (m[l] - rho[l]);
        }
      }
      return phi;
    }
    let phi = evalAt(g), it = 0, resid = Infinity;
    if (phi === -Infinity) { g.fill(0); phi = evalAt(g); }
    const r = new Float64Array(Nt), H = new Float64Array(Nt * Nt), step = new Float64Array(Nt), gt = new Float64Array(Nt);
    for (it = 0; it < 200; it++) {
      // whitened residual r_i = (D_i + sig_i^2 g_i - D^rho_i)/sig_i   (gradient of -Phi)
      resid = 0;
      for (let i = 0; i < Nt; i++) {
        let dr = 0; const Ki = K[i];
        for (let l = 0; l < Nw; l++) dr += Ki[l] * rho[l];
        r[i] = (D[i] + sig[i] * sig[i] * g[i] - dw * dr) / sig[i]; resid += r[i] * r[i];
      }
      resid = Math.sqrt(resid / Nt);
      if (resid < 1e-9) break;
      for (let l = 0; l < Nw; l++) w[l] = ((dw * dw) / alpha) * (isBR ? rho[l] * rho[l] : rho[l]);
      for (let i = 0; i < Nt; i++) for (let j = i; j < Nt; j++) {
        let s = 0; const Ki = K[i], Kj = K[j];
        for (let l = 0; l < Nw; l++) s += Ki[l] * w[l] * Kj[l];
        s /= sig[i] * sig[j]; if (i === j) s += 1;
        H[i * Nt + j] = s; H[j * Nt + i] = s;
      }
      if (!cholSolve(H, r, step, Nt)) break;
      // Newton direction in g: dg_i = -step_i / sig_i ; backtracking line search on Phi
      let t = 1, slope = 0, ok = false;
      for (let i = 0; i < Nt; i++) slope += r[i] * step[i];        // = -(grad Phi . dg) >= 0
      for (let k = 0; k < 60; k++) {
        for (let i = 0; i < Nt; i++) gt[i] = g[i] - (t * step[i]) / sig[i];
        const ph = evalAt(gt);
        if (ph >= phi + 1e-4 * t * slope || (ph > -Infinity && t * slope < 1e-14 * (1 + Math.abs(phi)))) { phi = ph; g.set(gt); ok = true; break; }
        t *= 0.5;
      }
      if (!ok) { evalAt(g); break; }
    }
    let L = 0; for (let i = 0; i < Nt; i++) L += 0.5 * sig[i] * sig[i] * g[i] * g[i];
    return { g, rho: Float64Array.from(rho), L, phi, iterations: it, resid };
  }
  function cholSolve(A, b, x, n) {     // solves A x = b for symmetric positive definite A (row major, overwritten)
    for (let j = 0; j < n; j++) {
      let d = A[j * n + j];
      for (let k = 0; k < j; k++) d -= A[j * n + k] * A[j * n + k];
      if (!(d > 0)) return false;
      d = Math.sqrt(d); A[j * n + j] = d;
      for (let i = j + 1; i < n; i++) {
        let s = A[i * n + j];
        for (let k = 0; k < j; k++) s -= A[i * n + k] * A[j * n + k];
        A[i * n + j] = s / d;
      }
    }
    for (let i = 0; i < n; i++) { let s = b[i]; for (let k = 0; k < i; k++) s -= A[i * n + k] * x[k]; x[i] = s / A[i * n + i]; }
    for (let i = n - 1; i >= 0; i--) { let s = x[i]; for (let k = i + 1; k < n; k++) s -= A[k * n + i] * x[k]; x[i] = s / A[i * n + i]; }
    return true;
  }
  // Build a mock problem: spectrum on a frequency grid, Euclidean correlator with relative noise.
  QRD.makeSpectralProblem = function (opt) {
    const Nw = opt.Nw || 400, wmax = opt.wmax || 12, dw = wmax / Nw, Nt = opt.Nt, taumax = opt.taumax || 4;
    const omega = new Float64Array(Nw), rhoTrue = new Float64Array(Nw), m = new Float64Array(Nw);
    for (let l = 0; l < Nw; l++) {
      const om = (l + 0.5) * dw; omega[l] = om; let v = 0;
      for (const p of opt.peaks) v += (p.area / (Math.sqrt(2 * Math.PI) * p.width)) * Math.exp(-0.5 * ((om - p.pos) / p.width) ** 2);
      if (opt.continuum) v += opt.continuum.height / (1 + Math.exp(-(om - opt.continuum.onset) / opt.continuum.width));
      rhoTrue[l] = v; m[l] = opt.m0 || 0.1;
    }
    const tau = new Float64Array(Nt), K = [], Dexact = new Float64Array(Nt), D = new Float64Array(Nt), sig = new Float64Array(Nt);
    const gauss = QRD.rng(opt.seed || 1);
    for (let i = 0; i < Nt; i++) {
      tau[i] = ((i + 1) * taumax) / Nt; const row = new Float64Array(Nw); let s = 0;
      for (let l = 0; l < Nw; l++) { row[l] = Math.exp(-omega[l] * tau[i]); s += row[l] * rhoTrue[l]; }
      K.push(row); Dexact[i] = dw * s; sig[i] = opt.noise * Dexact[i]; D[i] = Dexact[i] + sig[i] * gauss();
    }
    return { K, D, Dexact, sig, m, dw, omega, rhoTrue, tau };
  };
  // Reconstruct with the regularisation strength fixed by chi^2 = N_tau (L = N_tau/2).
  // If the data cannot be fitted that well with a positive spectrum, the best converged fit is returned.
  QRD.reconstruct = function (P, prior) {
    const Nt = P.D.length, target = Nt / 2, LN10 = Math.log(10);
    const scaled = (gv, f) => gv.map((v) => v * f);        // g -> g*alpha_new/alpha_old leaves rho(g) unchanged
    let la = Math.log(1e6), best = dualSolve(P, Math.exp(la), prior, null), bestLa = la, reached = best.L <= target;
    let hi = la;
    while (!reached && la > Math.log(1e-8)) {
      la -= LN10;
      let s = dualSolve(P, Math.exp(la), prior, scaled(best.g, Math.exp(la - bestLa)));
      if (!(s.resid < 1e-6)) break;                        // no further converged solution: keep the best one
      const gain = best.L - s.L; hi = bestLa; best = s; bestLa = la;
      if (s.L <= target) { reached = true; break; }
      if (gain < 1e-4 * s.L) break;                         // chi^2 has saturated above N_tau
    }
    if (reached && hi > bestLa) {
      let lo = bestLa;
      for (let k = 0; k < 40 && hi - lo > 1e-3; k++) {
        const mid = 0.5 * (lo + hi), s = dualSolve(P, Math.exp(mid), prior, scaled(best.g, Math.exp(mid - bestLa)));
        if (s.resid < 1e-6 && s.L <= target) { lo = mid; best = s; bestLa = mid; } else hi = mid;
      }
    }
    const Drho = new Float64Array(Nt);
    for (let i = 0; i < Nt; i++) { let v = 0; for (let l = 0; l < P.m.length; l++) v += P.K[i][l] * best.rho[l]; Drho[i] = P.dw * v; }
    return { rho: best.rho, alpha: Math.exp(bestLa), chi2: 2 * best.L, Drho, reached, converged: best.resid < 1e-6, resid: best.resid };
  };
  QRD._dualSolve = dualSolve;

  /* =====================================================================
     2. Complex Langevin with a constant kernel K = exp(-i theta)
        S(x) = sigma x^2/2 + lambda x^4/4,   dz = -K S'(z) dt + sqrt(2 K dt) eta
     ===================================================================== */
  QRD.clExact = function (sr, si, lam) {     // <x^2> and <x^4> by direct quadrature of exp(-S)
    let z0r = 0, z0i = 0, z2r = 0, z2i = 0; const X = lam > 0 ? 8 : 60, n = 40000, h = (2 * X) / n;
    for (let k = 0; k <= n; k++) {
      const x = -X + k * h, x2 = x * x, wgt = k === 0 || k === n ? 0.5 : 1;
      const re = -(0.5 * sr * x2 + 0.25 * lam * x2 * x2), im = -0.5 * si * x2, e = Math.exp(re) * wgt;
      const c = e * Math.cos(im), s = e * Math.sin(im);
      z0r += c; z0i += s; z2r += x2 * c; z2i += x2 * s;
    }
    const d = z0r * z0r + z0i * z0i;
    return { re: (z2r * z0r + z2i * z0i) / d, im: (z2i * z0r - z2r * z0i) / d };
  };
  QRD.ComplexLangevin = function (opt) {
    const n = opt.walkers || 400, gauss = QRD.rng(opt.seed || 7);
    this.n = n; this.x = new Float64Array(n); this.y = new Float64Array(n);
    this.sr = opt.sr; this.si = opt.si; this.lam = opt.lam; this.theta = opt.theta || 0;
    this.dt = opt.dt || 1e-3; this.time = 0; this.sum2r = 0; this.sum2i = 0; this.count = 0; this.burn = opt.burn || 3;
    this.gauss = gauss;
    for (let k = 0; k < n; k++) this.x[k] = 0.3 * gauss();
  };
  QRD.ComplexLangevin.prototype.step = function (nsteps) {
    const { x, y, n, sr, si, lam, gauss } = this, kr = Math.cos(this.theta), ki = -Math.sin(this.theta);
    const hr = Math.cos(this.theta / 2), hi = -Math.sin(this.theta / 2);       // sqrt(K)
    for (let s = 0; s < nsteps; s++) {
      for (let k = 0; k < n; k++) {
        const a = x[k], b = y[k];
        // S'(z) = sigma z + lambda z^3
        const z2r = a * a - b * b, z2i = 2 * a * b, z3r = z2r * a - z2i * b, z3i = z2r * b + z2i * a;
        const dr = sr * a - si * b + lam * z3r, di = sr * b + si * a + lam * z3i;
        const fr = -(kr * dr - ki * di), fi = -(kr * di + ki * dr);
        const mag = Math.sqrt(fr * fr + fi * fi);
        const dt = mag * this.dt > 0.02 ? 0.02 / mag : this.dt;           // adaptive step against runaways
        const nz = Math.sqrt(2 * dt) * gauss();
        x[k] = a + fr * dt + hr * nz; y[k] = b + fi * dt + hi * nz;
        if (!(Math.abs(x[k]) < 1e6 && Math.abs(y[k]) < 1e6)) { x[k] = 0; y[k] = 0; }
      }
      this.time += this.dt;
      if (this.time > this.burn) {
        let r = 0, i = 0;
        for (let k = 0; k < n; k++) { r += x[k] * x[k] - y[k] * y[k]; i += 2 * x[k] * y[k]; }
        this.sum2r += r / n; this.sum2i += i / n; this.count++;
      }
    }
  };
  QRD.ComplexLangevin.prototype.mean = function () {
    return this.count ? { re: this.sum2r / this.count, im: this.sum2i / this.count } : null;
  };

  /* =====================================================================
     3. Quarkonium as an open quantum system: 1d wave function in a
        screened potential with stochastic (decohering) kicks.
        Units: GeV and GeV^-1; hbar c = 0.19733 GeV fm.
     ===================================================================== */
  const HBARC = 0.19733;
  QRD.HBARC = HBARC;
  QRD.Quarkonium = function (opt) {
    const N = (this.N = opt.N || 256), Lfm = opt.Lfm || 6;
    this.L = Lfm / HBARC; this.dx = this.L / N; this.M = opt.M || 4.7;
    this.alpha = opt.alpha || 0.4; this.sigma = opt.sigma || 0.2; this.xc = opt.xc || 1 / this.M;
    this.x = new Float64Array(N);
    for (let j = 0; j < N; j++) this.x[j] = (j - N / 2 + 0.5) * this.dx;
    this.gauss = QRD.rng(opt.seed || 11);
    this.nTraj = opt.nTraj || 8;
    this.vac = this.potential(0);
    this.states = this.eigenstates(this.vac, 3);
    this.setTemperature(opt.T || 0.3, opt.noise !== false);
    this.reset();
  };
  const Q = QRD.Quarkonium.prototype;
  Q.potential = function (T) {       // Cornell in vacuum, Debye screened (Karsch-Mehr-Satz form) in medium
    const V = new Float64Array(this.N), mD = 2.0 * T;        // illustrative Debye mass m_D = 2T
    for (let j = 0; j < this.N; j++) {
      const r = Math.sqrt(this.x[j] * this.x[j] + this.xc * this.xc);
      V[j] = T > 0 ? (-this.alpha * Math.exp(-mD * r)) / r + (this.sigma / mD) * (1 - Math.exp(-mD * r))
                   : -this.alpha / r + this.sigma * r;
    }
    return V;
  };
  Q.setTemperature = function (T, noiseOn) {
    this.T = T; this.noiseOn = noiseOn; this.V = this.potential(T);
    // noise correlator <Theta(y)Theta(y')> = gamma exp(-(y-y')^2/l^2) delta(t-t'),  gamma = T/pi, l = 1/T
    this.gamma = T / Math.PI; this.lcorr = 1 / T;
    // the field is generated on a coarse grid (8 points per correlation length) and interpolated
    const h = (this.hc = this.lcorr / 8), half = (this.half = 24);
    this.kern = new Float64Array(2 * half + 1);
    const A = Math.sqrt((2 * this.gamma) / (Math.sqrt(Math.PI) * this.lcorr));
    for (let k = -half; k <= half; k++) this.kern[k + half] = A * Math.exp((-2 * (k * h) * (k * h)) / (this.lcorr * this.lcorr)) * Math.sqrt(h);
    this.nc = Math.ceil(this.L / 4 / h) + 2;           // coarse points on each side of y = 0
  };
  Q.reset = function () {
    const N = this.N; this.time = 0; this.traj = [];
    for (let k = 0; k < this.nTraj; k++) this.traj.push({ re: Float64Array.from(this.states[0]), im: new Float64Array(N) });
    this.history = [{ t: 0, p0: 1, p1: 0, bound: 1 }];
  };
  // Lowest eigenstates of H = p^2/M + V by imaginary-time projection with Gram-Schmidt.
  Q.eigenstates = function (V, n) {
    const N = this.N, dx = this.dx, kin = 1 / (this.M * dx * dx), out = [], dtau = 0.4 / (2 * kin);
    for (let s = 0; s < n; s++) {
      let psi = new Float64Array(N), tmp = new Float64Array(N);
      for (let j = 0; j < N; j++) psi[j] = Math.exp(-this.x[j] * this.x[j] * 0.5) * (s === 1 ? this.x[j] : s === 2 ? this.x[j] * this.x[j] - 0.5 : 1);
      for (let it = 0; it < 6000; it++) {
        for (let j = 0; j < N; j++) {
          const l = j > 0 ? psi[j - 1] : 0, r = j < N - 1 ? psi[j + 1] : 0;
          tmp[j] = psi[j] - dtau * (kin * (2 * psi[j] - l - r) + V[j] * psi[j]);
        }
        for (const o of out) { let ov = 0; for (let j = 0; j < N; j++) ov += o[j] * tmp[j]; for (let j = 0; j < N; j++) tmp[j] -= ov * o[j]; }
        let nrm = 0; for (let j = 0; j < N; j++) nrm += tmp[j] * tmp[j]; nrm = Math.sqrt(nrm);
        for (let j = 0; j < N; j++) psi[j] = tmp[j] / nrm;
      }
      out.push(psi);
    }
    return out;        // normalised such that sum_j psi_j^2 = 1
  };
  Q.energy = function (psi, V) {
    const N = this.N, kin = 1 / (this.M * this.dx * this.dx); let e = 0;
    for (let j = 0; j < N; j++) { const l = j > 0 ? psi[j - 1] : 0, r = j < N - 1 ? psi[j + 1] : 0; e += psi[j] * (kin * (2 * psi[j] - l - r) + V[j] * psi[j]); }
    return e;
  };
  // One time step dt (GeV^-1): noise kick, then Crank-Nicolson for p^2/M + V.
  Q.stepOnce = function (dt) {
    const N = this.N, kin = 1 / (this.M * this.dx * this.dx), V = this.V, half = this.half, kern = this.kern;
    const nc = this.nc, hc = this.hc, white = new Float64Array(2 * nc + 1 + 2 * half), Theta = new Float64Array(2 * nc + 1);
    const cr = new Float64Array(N), ci = new Float64Array(N), dr = new Float64Array(N), di = new Float64Array(N);
    const sq = Math.sqrt(dt), a = 0.5 * dt * kin;        // off-diagonal of i dt H/2 is -i a
    for (const tr of this.traj) {
      const re = tr.re, im = tr.im;
      if (this.noiseOn) {
        // correlated field Theta(y) on the coarse grid y_k = (k - nc) hc; relative coordinate feels Theta(x/2) - Theta(-x/2)
        for (let k = 0; k < white.length; k++) white[k] = this.gauss();
        for (let k = 0; k <= 2 * nc; k++) { let s = 0; for (let q = 0; q <= 2 * half; q++) s += kern[q] * white[k + q]; Theta[k] = s; }
        for (let j = 0; j < N; j++) {
          const u = (0.5 * this.x[j]) / hc, up = nc + u, um = nc - u, ip = Math.floor(up), im_ = Math.floor(um);
          const tp = Theta[ip] + (up - ip) * (Theta[ip + 1] - Theta[ip]), tm = Theta[im_] + (um - im_) * (Theta[im_ + 1] - Theta[im_]);
          const th = (tp - tm) * sq, c = Math.cos(th), s = Math.sin(th);
          const r0 = re[j], i0 = im[j]; re[j] = r0 * c + i0 * s; im[j] = i0 * c - r0 * s;
        }
      }
      // Crank-Nicolson: (1 + i dt H/2) psi' = (1 - i dt H/2) psi ; tridiagonal Thomas algorithm
      for (let j = 0; j < N; j++) {
        const hd = 2 * kin + V[j], l_r = j > 0 ? re[j - 1] : 0, l_i = j > 0 ? im[j - 1] : 0, r_r = j < N - 1 ? re[j + 1] : 0, r_i = j < N - 1 ? im[j + 1] : 0;
        const hr = hd * re[j] - kin * (l_r + r_r), hi = hd * im[j] - kin * (l_i + r_i);
        dr[j] = re[j] + 0.5 * dt * hi; di[j] = im[j] - 0.5 * dt * hr;
      }
      // matrix: diag b_j = 1 + i dt (2kin+V_j)/2, off-diag = -i a
      let br = 1, bi = 0.5 * dt * (2 * kin + V[0]), den = br * br + bi * bi;
      // c'_0 = off/b
      cr[0] = (-a * bi) / den; ci[0] = (-a * br) / den;       // (-i a)/(br + i bi) = (-a bi - i a br)/den
      let t_r = (dr[0] * br + di[0] * bi) / den, t_i = (di[0] * br - dr[0] * bi) / den; dr[0] = t_r; di[0] = t_i;
      for (let j = 1; j < N; j++) {
        bi = 0.5 * dt * (2 * kin + V[j]);
        // denom = b_j - off * c'_{j-1} = (1 + i bi) - (-i a)(cr + i ci) = 1 - a ci_{j-1} + i (bi + a cr_{j-1})
        const er = 1 - a * ci[j - 1], ei = bi + a * cr[j - 1]; den = er * er + ei * ei;
        cr[j] = (-a * ei) / den; ci[j] = (-a * er) / den;
        // rhs: d_j - off * d'_{j-1} = d_j + i a d'_{j-1}
        const nr = dr[j] - a * di[j - 1], ni = di[j] + a * dr[j - 1];
        dr[j] = (nr * er + ni * ei) / den; di[j] = (ni * er - nr * ei) / den;
      }
      re[N - 1] = dr[N - 1]; im[N - 1] = di[N - 1];
      for (let j = N - 2; j >= 0; j--) {
        re[j] = dr[j] - (cr[j] * re[j + 1] - ci[j] * im[j + 1]);
        im[j] = di[j] - (cr[j] * im[j + 1] + ci[j] * re[j + 1]);
      }
    }
    this.time += dt;
  };
  Q.observables = function () {
    const N = this.N, s0 = this.states[0], s1 = this.states[1], s2 = this.states[2]; let p0 = 0, p1 = 0, p2 = 0, norm = 0;
    const dens = new Float64Array(N);
    for (const tr of this.traj) {
      let a0r = 0, a0i = 0, a1r = 0, a1i = 0, a2r = 0, a2i = 0;
      for (let j = 0; j < N; j++) {
        a0r += s0[j] * tr.re[j]; a0i += s0[j] * tr.im[j]; a1r += s1[j] * tr.re[j]; a1i += s1[j] * tr.im[j]; a2r += s2[j] * tr.re[j]; a2i += s2[j] * tr.im[j];
        const d = tr.re[j] * tr.re[j] + tr.im[j] * tr.im[j]; dens[j] += d; norm += d;
      }
      p0 += a0r * a0r + a0i * a0i; p1 += a1r * a1r + a1i * a1i; p2 += a2r * a2r + a2i * a2i;
    }
    const n = this.traj.length;
    for (let j = 0; j < N; j++) dens[j] /= n * this.dx;
    return { p0: p0 / n, p1: p1 / n, p2: p2 / n, norm: norm / n, density: dens };
  };
  Q.advance = function (nsteps, dt) {
    for (let s = 0; s < nsteps; s++) this.stepOnce(dt);
    const o = this.observables(); this.history.push({ t: this.time * HBARC, p0: o.p0, p1: o.p1, p2: o.p2 });
    return o;
  };

  if (typeof module !== "undefined" && module.exports) module.exports = QRD; else root.QRDCore = QRD;
})(typeof window !== "undefined" ? window : globalThis);
