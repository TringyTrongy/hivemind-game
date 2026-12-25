// Loudness the way a broadcaster measures it (ITU-R BS.1770 weighting), good enough to balance sounds against each other.
function weights(sr) {
  const shelf = (() => { const f = 1681.97, g = 3.9998, q = 0.7072, k = Math.tan(Math.PI * f / sr), vh = Math.pow(10, g / 20), vb = Math.pow(vh, 0.4997), a0 = 1 + k / q + k * k; return [(vh + vb * k / q + k * k) / a0, 2 * (k * k - vh) / a0, (vh - vb * k / q + k * k) / a0, 2 * (k * k - 1) / a0, (1 - k / q + k * k) / a0]; })();
  const high = (() => { const f = 38.1355, q = 0.5003, k = Math.tan(Math.PI * f / sr), a0 = 1 + k / q + k * k; return [1, -2, 1, 2 * (k * k - 1) / a0, (1 - k / q + k * k) / a0]; })();
  return [shelf, high];
}

export function weighted(x, sr) {
  let y = x;
  for (const [b0, b1, b2, a1, a2] of weights(sr)) {
    const o = new Float32Array(y.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < y.length; i++) { const v = b0 * y[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = y[i]; y2 = y1; y1 = v; o[i] = v; }
    y = o;
  }
  return y;
}

// The loudest window (default 0.4 s; shorter sounds are treated as padded with silence), in LUFS.
export function loudest(channels, sr, window = 0.4) {
  const w = Math.round(window * sr), n = channels[0].length, sum = new Float64Array(n + 1);
  for (const c of channels) { const y = weighted(c, sr); for (let i = 0; i < n; i++) sum[i + 1] += y[i] * y[i]; }
  for (let i = 0; i < n; i++) sum[i + 1] += sum[i];
  let best = 0;
  for (let i = 0; i <= n; i += 256) best = Math.max(best, sum[Math.min(n, i + w)] - sum[i]);
  return -0.691 + 10 * Math.log10(best / w + 1e-12);
}

// Average over the whole length, with silent stretches left out.
export function integrated(channels, sr) {
  const w = Math.round(0.4 * sr), n = channels[0].length, blocks = [];
  const ys = channels.map((c) => weighted(c, sr));
  for (let i = 0; i + w <= n; i += w >> 2) { let s = 0; for (const y of ys) for (let j = i; j < i + w; j++) s += y[j] * y[j]; blocks.push(s / w); }
  const lufs = (v) => -0.691 + 10 * Math.log10(v + 1e-12), mean = (l) => l.reduce((a, b) => a + b, 0) / (l.length || 1);
  const loud = blocks.filter((v) => lufs(v) > -70), gate = lufs(mean(loud)) - 10;
  return lufs(mean(loud.filter((v) => lufs(v) > gate)));
}

export function peak(x) { let p = 0; for (let i = 0; i < x.length; i++) { const a = Math.abs(x[i]); if (a > p) p = a; } return p; }
