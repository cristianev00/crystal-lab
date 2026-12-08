/* Paste-able page script: approximates the threejs-qa-release inspector's image metrics on the 3D canvas. */
(async (state) => {
    await window.__THREE_GAME_TEST_HOOKS__.setState(state);
    await new Promise((r) => setTimeout(r, 1600));
    const url = window.__THREE_GAME_TEST_HOOKS__.snapshot();
    const img = new Image();
    await new Promise((r) => { img.onload = r; img.src = url; });
    const W = 320, H = 180;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0, W, H);
    const d = ctx.getImageData(0, 0, W, H).data;
    const bins = new Map(); const lum = new Float32Array(W * H);
    for (let i = 0; i < W * H; i++) {
        const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2];
        const key = (r >> 4) << 8 | (g >> 4) << 4 | (b >> 4);
        bins.set(key, (bins.get(key) || 0) + 1);
        lum[i] = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    }
    let entropy = 0, dominant = 0;
    for (const n of bins.values()) { const p = n / (W * H); entropy -= p * Math.log2(p); dominant = Math.max(dominant, p); }
    let edges = 0;
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
        const i = y * W + x;
        const gx = lum[i + 1] - lum[i - 1], gy = lum[i + W] - lum[i - W];
        if (Math.hypot(gx, gy) > 24) edges++;
    }
    const sorted = Array.from(lum).sort((a, b) => a - b);
    const pct = (p) => sorted[Math.floor(p * (sorted.length - 1))];
    return {
        state,
        colorEntropyBits: +entropy.toFixed(2),
        dominantColorShare: +dominant.toFixed(3),
        edgeDensity: +(edges / ((W - 2) * (H - 2))).toFixed(3),
        contrast: Math.round(pct(0.95) - pct(0.05)),
        meanLuminance: Math.round(sorted.reduce((a, b) => a + b, 0) / sorted.length),
        renderer: window.__THREE_GAME_DIAGNOSTICS__?.renderer,
    };
})
