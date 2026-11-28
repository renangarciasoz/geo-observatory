/**
 * Small statistics toolkit for the research script. No dependencies.
 *
 * - seeded PRNG (mulberry32) so every bootstrap is reproducible
 * - percentile bootstrap 95% CIs for any statistic of one or two samples
 * - R-style quantiles (type 7), Spearman correlation
 * - OLS with standard errors, and logistic regression by IRLS, so the two
 *   models from the R analysis can be refit with the same specification
 *
 * Every function is pure and returns plain numbers; the caller decides how
 * to round and what to publish.
 */

export const SEED = 20261128;
export const BOOT = 1000;
export const MIN_GROUP = 30;

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function mean(xs: number[]): number {
  if (xs.length === 0) return NaN;
  let s = 0;
  for (const x of xs) s += x;
  return s / xs.length;
}

/** R's default quantile (type 7). Sorts a copy. */
export function quantile(xs: number[], p: number): number {
  if (xs.length === 0) return NaN;
  const sorted = Float64Array.from(xs).sort();
  const h = (sorted.length - 1) * p;
  const lo = Math.floor(h);
  const hi = Math.ceil(h);
  return sorted[lo] + (h - lo) * (sorted[hi] - sorted[lo]);
}

export function median(xs: number[]): number {
  return quantile(xs, 0.5);
}

export function sd(xs: number[]): number {
  const m = mean(xs);
  let s = 0;
  for (const x of xs) s += (x - m) ** 2;
  return Math.sqrt(s / (xs.length - 1));
}

export interface Estimate {
  value: number;
  lo: number;
  hi: number;
}

function resample(xs: number[], rnd: () => number): number[] {
  const out = new Array<number>(xs.length);
  for (let i = 0; i < xs.length; i += 1) out[i] = xs[Math.floor(rnd() * xs.length)];
  return out;
}

/** Percentile bootstrap CI of `stat` over one sample. Deterministic for a given seed. */
export function bootstrap(xs: number[], stat: (s: number[]) => number, seed = SEED, reps = BOOT): Estimate {
  const value = stat(xs);
  if (xs.length < 2) return { value, lo: NaN, hi: NaN };
  const rnd = mulberry32(seed);
  const draws = new Float64Array(reps);
  for (let b = 0; b < reps; b += 1) draws[b] = stat(resample(xs, rnd));
  draws.sort();
  return { value, lo: draws[Math.floor(0.025 * (reps - 1))], hi: draws[Math.ceil(0.975 * (reps - 1))] };
}

/** Percentile bootstrap CI of stat(a) - stat(b), resampling each group independently. */
export function bootstrapDiff(a: number[], b: number[], stat: (s: number[]) => number, seed = SEED, reps = BOOT): Estimate {
  const value = stat(a) - stat(b);
  if (a.length < 2 || b.length < 2) return { value, lo: NaN, hi: NaN };
  const rnd = mulberry32(seed);
  const draws = new Float64Array(reps);
  for (let r = 0; r < reps; r += 1) draws[r] = stat(resample(a, rnd)) - stat(resample(b, rnd));
  draws.sort();
  return { value, lo: draws[Math.floor(0.025 * (reps - 1))], hi: draws[Math.ceil(0.975 * (reps - 1))] };
}

/** Percentile bootstrap CI of stat(a) / stat(b). */
export function bootstrapRatio(a: number[], b: number[], stat: (s: number[]) => number, seed = SEED, reps = BOOT): Estimate {
  const value = stat(a) / stat(b);
  if (a.length < 2 || b.length < 2) return { value, lo: NaN, hi: NaN };
  const rnd = mulberry32(seed);
  const draws = new Float64Array(reps);
  for (let r = 0; r < reps; r += 1) draws[r] = stat(resample(a, rnd)) / stat(resample(b, rnd));
  draws.sort();
  return { value, lo: draws[Math.floor(0.025 * (reps - 1))], hi: draws[Math.ceil(0.975 * (reps - 1))] };
}

/** Share of true values with a bootstrap CI. */
export function rate(flags: boolean[], seed = SEED): Estimate {
  return bootstrap(
    flags.map((f) => (f ? 1 : 0)),
    mean,
    seed,
  );
}

function ranks(xs: number[]): number[] {
  const idx = xs.map((v, i) => [v, i] as const).sort((a, b) => a[0] - b[0]);
  const out = new Array<number>(xs.length);
  let i = 0;
  while (i < idx.length) {
    let j = i;
    while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j += 1;
    const r = (i + j) / 2 + 1;
    for (let k = i; k <= j; k += 1) out[idx[k][1]] = r;
    i = j + 1;
  }
  return out;
}

export function pearson(x: number[], y: number[]): number {
  const mx = mean(x);
  const my = mean(y);
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let i = 0; i < x.length; i += 1) {
    sxy += (x[i] - mx) * (y[i] - my);
    sxx += (x[i] - mx) ** 2;
    syy += (y[i] - my) ** 2;
  }
  return sxy / Math.sqrt(sxx * syy);
}

export function spearman(x: number[], y: number[]): number {
  return pearson(ranks(x), ranks(y));
}

/** Bootstrap CI of Spearman's rho, resampling pairs. */
export function bootstrapSpearman(x: number[], y: number[], seed = SEED, reps = BOOT): Estimate {
  const value = spearman(x, y);
  const rnd = mulberry32(seed);
  const n = x.length;
  const draws = new Float64Array(reps);
  const bx = new Array<number>(n);
  const by = new Array<number>(n);
  for (let r = 0; r < reps; r += 1) {
    for (let i = 0; i < n; i += 1) {
      const k = Math.floor(rnd() * n);
      bx[i] = x[k];
      by[i] = y[k];
    }
    draws[r] = spearman(bx, by);
  }
  draws.sort();
  return { value, lo: draws[Math.floor(0.025 * (reps - 1))], hi: draws[Math.ceil(0.975 * (reps - 1))] };
}

/** Solves A x = b for a square matrix by Gauss-Jordan with partial pivoting. Returns the inverse applied to b columns. */
export function solve(A: number[][], B: number[][]): number[][] {
  const n = A.length;
  const m = B[0].length;
  const M = A.map((row, i) => [...row, ...B[i]]);
  for (let col = 0; col < n; col += 1) {
    let pivot = col;
    for (let r = col + 1; r < n; r += 1) if (Math.abs(M[r][col]) > Math.abs(M[pivot][col])) pivot = r;
    if (Math.abs(M[pivot][col]) < 1e-12) throw new Error(`singular matrix at column ${col}`);
    [M[col], M[pivot]] = [M[pivot], M[col]];
    const p = M[col][col];
    for (let c = 0; c < n + m; c += 1) M[col][c] /= p;
    for (let r = 0; r < n; r += 1) {
      if (r === col) continue;
      const f = M[r][col];
      if (f === 0) continue;
      for (let c = 0; c < n + m; c += 1) M[r][c] -= f * M[col][c];
    }
  }
  return M.map((row) => row.slice(n));
}

export function invert(A: number[][]): number[][] {
  const I = A.map((_, i) => A.map((__, j) => (i === j ? 1 : 0)));
  return solve(A, I);
}

export interface Coefficient {
  term: string;
  estimate: number;
  se: number;
  lo: number;
  hi: number;
  p: number;
}

/** Two-sided p-value from a standard normal (fine for the sample sizes here). */
export function pNormal(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp((-z * z) / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return 2 * p;
}

function xtx(X: number[][]): number[][] {
  const k = X[0].length;
  const out = Array.from({ length: k }, () => new Array<number>(k).fill(0));
  for (const row of X) for (let i = 0; i < k; i += 1) for (let j = i; j < k; j += 1) out[i][j] += row[i] * row[j];
  for (let i = 0; i < k; i += 1) for (let j = 0; j < i; j += 1) out[i][j] = out[j][i];
  return out;
}

export interface OlsFit {
  coefficients: Coefficient[];
  r2: number;
  adjR2: number;
  n: number;
}

/** Ordinary least squares with an intercept column already in X. */
export function ols(X: number[][], y: number[], terms: string[]): OlsFit {
  const n = X.length;
  const k = X[0].length;
  const XtX = xtx(X);
  const Xty = new Array<number>(k).fill(0);
  for (let i = 0; i < n; i += 1) for (let j = 0; j < k; j += 1) Xty[j] += X[i][j] * y[i];
  const inv = invert(XtX);
  const beta = inv.map((row) => row.reduce((s, v, j) => s + v * Xty[j], 0));
  let rss = 0;
  let tss = 0;
  const my = mean(y);
  for (let i = 0; i < n; i += 1) {
    let yhat = 0;
    for (let j = 0; j < k; j += 1) yhat += X[i][j] * beta[j];
    rss += (y[i] - yhat) ** 2;
    tss += (y[i] - my) ** 2;
  }
  const sigma2 = rss / (n - k);
  const coefficients = beta.map((b, j) => {
    const se = Math.sqrt(sigma2 * inv[j][j]);
    return { term: terms[j], estimate: b, se, lo: b - 1.96 * se, hi: b + 1.96 * se, p: pNormal(b / se) };
  });
  const r2 = 1 - rss / tss;
  return { coefficients, r2, adjR2: 1 - ((1 - r2) * (n - 1)) / (n - k), n };
}

export interface LogitFit {
  coefficients: Coefficient[];
  n: number;
  nullDeviance: number;
  deviance: number;
  fitted: number[];
}

/** Logistic regression by iteratively reweighted least squares, intercept column already in X. */
export function logit(X: number[][], y: number[], terms: string[], maxIter = 25): LogitFit {
  const n = X.length;
  const k = X[0].length;
  let beta = new Array<number>(k).fill(0);
  let fitted = new Array<number>(n).fill(0.5);
  for (let iter = 0; iter < maxIter; iter += 1) {
    const W = new Array<number>(n);
    const z = new Array<number>(n);
    for (let i = 0; i < n; i += 1) {
      let eta = 0;
      for (let j = 0; j < k; j += 1) eta += X[i][j] * beta[j];
      const mu = 1 / (1 + Math.exp(-eta));
      fitted[i] = mu;
      const w = Math.max(mu * (1 - mu), 1e-9);
      W[i] = w;
      z[i] = eta + (y[i] - mu) / w;
    }
    const XtWX = Array.from({ length: k }, () => new Array<number>(k).fill(0));
    const XtWz = new Array<number>(k).fill(0);
    for (let i = 0; i < n; i += 1) {
      for (let a = 0; a < k; a += 1) {
        XtWz[a] += X[i][a] * W[i] * z[i];
        for (let b = a; b < k; b += 1) XtWX[a][b] += X[i][a] * W[i] * X[i][b];
      }
    }
    for (let a = 0; a < k; a += 1) for (let b = 0; b < a; b += 1) XtWX[a][b] = XtWX[b][a];
    const inv = invert(XtWX);
    const next = inv.map((row) => row.reduce((s, v, j) => s + v * XtWz[j], 0));
    const change = Math.max(...next.map((v, j) => Math.abs(v - beta[j])));
    beta = next;
    if (change < 1e-8) break;
  }
  // Final pass for fitted values, deviance and standard errors.
  const XtWX = Array.from({ length: k }, () => new Array<number>(k).fill(0));
  let deviance = 0;
  const ybar = mean(y);
  let nullDeviance = 0;
  fitted = fitted.map((_, i) => {
    let eta = 0;
    for (let j = 0; j < k; j += 1) eta += X[i][j] * beta[j];
    return 1 / (1 + Math.exp(-eta));
  });
  for (let i = 0; i < n; i += 1) {
    const mu = Math.min(Math.max(fitted[i], 1e-12), 1 - 1e-12);
    deviance += -2 * (y[i] * Math.log(mu) + (1 - y[i]) * Math.log(1 - mu));
    nullDeviance += -2 * (y[i] * Math.log(ybar) + (1 - y[i]) * Math.log(1 - ybar));
    const w = mu * (1 - mu);
    for (let a = 0; a < k; a += 1) for (let b = a; b < k; b += 1) XtWX[a][b] += X[i][a] * w * X[i][b];
  }
  for (let a = 0; a < k; a += 1) for (let b = 0; b < a; b += 1) XtWX[a][b] = XtWX[b][a];
  const inv = invert(XtWX);
  const coefficients = beta.map((b, j) => {
    const se = Math.sqrt(inv[j][j]);
    return { term: terms[j], estimate: b, se, lo: b - 1.96 * se, hi: b + 1.96 * se, p: pNormal(b / se) };
  });
  return { coefficients, n, nullDeviance, deviance, fitted };
}

export function round(v: number, digits = 3): number {
  if (!Number.isFinite(v)) return v;
  const f = 10 ** digits;
  return Math.round(v * f) / f;
}

export function roundEstimate(e: Estimate, digits = 3): Estimate {
  return { value: round(e.value, digits), lo: round(e.lo, digits), hi: round(e.hi, digits) };
}
