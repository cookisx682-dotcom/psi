/* PSI – farebné palety obrázkov (k-means v Lab) a ich porovnanie; používa profil aj Points Shop. */
(function () {
  "use strict";
  if (window.__psiColors) return;
  const PAL_KEY = "psi-pal-v1";
  let palCache = {};
  try { palCache = JSON.parse(localStorage.getItem(PAL_KEY) || "{}"); } catch (e) {}
  const savePal = () => { try { localStorage.setItem(PAL_KEY, JSON.stringify(palCache)); } catch (e) {} };

  function toLab(r, g, b) {
    const f = c => { c /= 255; return c > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92; };
    const R = f(r), G = f(g), B = f(b);
    const x = (R * .4124 + G * .3576 + B * .1805) / .95047, y = R * .2126 + G * .7152 + B * .0722, z = (R * .0193 + G * .1192 + B * .9505) / 1.08883;
    const h = t => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
    return [116 * h(y) - 16, 500 * (h(x) - h(y)), 200 * (h(y) - h(z))];
  }
  const dE = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

  function loadImg(url) {
    return new Promise((ok, no) => {
      const im = new Image(); im.crossOrigin = "anonymous"; im.decoding = "async";
      const t = setTimeout(() => no(new Error("timeout")), 10000);
      im.onload = () => { clearTimeout(t); ok(im); }; im.onerror = () => { clearTimeout(t); no(new Error("img")); };
      // fastly CDN posiela CORS hlavičky, akamai a economy/ nie – inak by sa obrázok nedal prečítať
      im.src = url.replace(/^https?:\/\/community\.[a-z]+\.steamstatic\.com\/economy\/[a-z]+\/(items\/[^?]+).*$/, "https://shared.fastly.steamstatic.com/community_assets/images/$1").replace(/^https?:\/\/(avatars|cdn|community|shared)\.(akamai|cloudflare)\.steamstatic\.com\/steamcommunity\/public\/images\//, "https://shared.fastly.steamstatic.com/community_assets/images/")
        .replace(/^https?:\/\/avatars\.[a-z]+\.steamstatic\.com\//, "https://avatars.fastly.steamstatic.com/");
    });
  }
  // 4 hlavné farby (k-means v Lab) s váhami + hex na zobrazenie
  async function palette(url) {
    const key = url.split("?")[0].split("/").pop();
    if (palCache[key]) return palCache[key];
    const im = await loadImg(url);
    const c = document.createElement("canvas"); c.width = c.height = 28;
    const x = c.getContext("2d", {willReadFrequently: true});
    x.drawImage(im, 0, 0, 28, 28);
    const d = x.getImageData(0, 0, 28, 28).data, px = [];
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 140) px.push([d[i], d[i + 1], d[i + 2], toLab(d[i], d[i + 1], d[i + 2])]);
    if (px.length < 8) return null;
    px.sort((a, b) => a[3][0] - b[3][0]);
    let cen = [0, .3, .6, .9].map(q => px[Math.floor(q * (px.length - 1))][3].slice());
    let lab = [];
    for (let it = 0; it < 8; it++) {
      const sum = cen.map(() => [0, 0, 0, 0, 0, 0, 0]);
      lab = px.map(p => { let bi = 0, bd = 1e9; cen.forEach((c2, i) => { const dd = dE(p[3], c2); if (dd < bd) { bd = dd; bi = i; } }); return bi; });
      px.forEach((p, i) => { const s2 = sum[lab[i]]; s2[0] += p[3][0]; s2[1] += p[3][1]; s2[2] += p[3][2]; s2[3]++; s2[4] += p[0]; s2[5] += p[1]; s2[6] += p[2]; });
      cen = cen.map((c2, i) => sum[i][3] ? [sum[i][0] / sum[i][3], sum[i][1] / sum[i][3], sum[i][2] / sum[i][3]] : c2);
      if (it === 7) {
        const hex = sum.map(s2 => s2[3] ? "#" + [s2[4], s2[5], s2[6]].map(v => Math.round(v / s2[3]).toString(16).padStart(2, "0")).join("") : "#000000");
        const pal = cen.map((c2, i) => ({lab: c2.map(v => Math.round(v * 10) / 10), w: Math.round(sum[i][3] / px.length * 1000) / 1000, hex: hex[i]}))
          .filter(p => p.w > 0.02).sort((a, b) => b.w - a.w);
        palCache[key] = pal;
        return pal;
      }
    }
  }
  // vážená vzdialenosť dvoch paliet (obojsmerne) → 0..100 % zhoda
  function match(A, B) {
    const one = (P, Q) => P.reduce((s2, p) => s2 + p.w * Math.min(...Q.map(q => dE(p.lab, q.lab))), 0) / P.reduce((s2, p) => s2 + p.w, 0);
    const d = (one(A, B) + one(B, A)) / 2;
    return Math.max(0, Math.min(100, Math.round(100 - d * 1.5)));
  }
  const merge = (...ps) => ps.filter(Boolean).flatMap(p => p.map(c => ({...c, w: c.w / ps.filter(Boolean).length})));

  async function pool(list, n, fn) {
    let i = 0;
    await Promise.all(Array.from({length: n}, async () => { while (i < list.length) { const k = i++; await fn(list[k], k); } }));
  }

  window.__psiColors = {palette, match, merge, pool, savePal};
})();
