/* PSI – Steam komunita: vitrína „Môj týždeň“, PSI odznaky a „Hodí sa k tvojmu profilu“ na vlastnom profile. */
(function () {
  const LANG = ((window.__PSI_BOOT || {}).features || {}).lang || (/^(sk|cs)/.test(document.documentElement.lang || "") ? "sk" : "en");
  const tr = (sk, en) => LANG === "en" ? en : sk;
  "use strict";
  if (location.hostname !== "steamcommunity.com" || !/^\/(id|profiles)\/[^/]+(\/edit(\/.*)?)?\/?$/.test(location.pathname)) return;
  if (window.__psiCommunity || !window.__psiCall) return;
  window.__psiCommunity = true;
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
  const fmtH = m => { const h = Math.floor(m / 60), mm = m % 60; return h ? `${h} h ${mm} min` : `${mm} min`; };

  async function mount() {
    const col = document.querySelector(".profile_leftcol") || document.querySelector(".profile_customization_area");
    if (!col) return;
    const profile = window.g_rgProfileData || {};
    const f = await window.__psiCall("features").catch(() => ({}));
    if (f.community === false) return;
    const me = await window.__psiCall("me").catch(() => ({}));
    if (!me.steamid || String(profile.steamid) !== String(me.steamid)) return; // len vlastný profil
    const w = await window.__psiCall("week");
    const g = w.game_of_week;
    const max = Math.max(60, ...w.days.map(d => d.minutes));
    const box = document.createElement("div");
    box.className = "profile_customization";
    box.innerHTML = `
      <div class="profile_customization_header">${tr("Môj týždeň", "My week")}</div>
      <div style="padding:14px;border-radius:var(--psi-radius,12px);background:color-mix(in srgb,var(--psi-accent,#1a9fff) 8%,transparent);border:1px solid color-mix(in srgb,var(--psi-accent,#1a9fff) 22%,transparent)">
        <div style="display:flex;gap:18px;align-items:flex-end">
          <div><div style="font-size:36px;font-weight:600;line-height:1;color:var(--psi-text,#fff)">${(w.total_minutes / 60).toFixed(1)} h</div>
            <div style="color:var(--psi-mut,#8f98a0);font-size:12px">${tr("za 7 dní", "last 7 days")} · ${w.days.filter(d => d.minutes).length}/7 ${tr("dní", "days")}</div></div>
          <div style="flex:1;display:flex;gap:5px;align-items:flex-end;height:56px">${w.days.map(d => `<div title="${esc(d.label)} ${fmtH(d.minutes)}" style="flex:1;border-radius:4px 4px 2px 2px;height:${Math.max(4, d.minutes / max * 100)}%;background:${d.minutes ? "var(--psi-accent,#1a9fff)" : "rgba(255,255,255,.08)"}"></div>`).join("")}</div>
        </div>
        ${g ? `<div style="display:flex;gap:12px;align-items:center;margin-top:14px">
          <img src="${esc(g.header)}" style="width:150px;border-radius:8px">
          <div><div style="color:var(--psi-accent,#1a9fff);font-size:11px;letter-spacing:.08em">${tr("HRA TÝŽDŇA", "GAME OF THE WEEK")}</div><div style="font-size:16px;color:#fff">${esc(g.name)}</div>
            <div style="color:var(--psi-mut,#8f98a0)">${fmtH(g.minutes)} · ${g.share} %</div></div></div>` : ""}
        ${w.badges.length ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">${w.badges.map(b => `<span title="${esc(b.desc)}" style="padding:4px 10px;border-radius:99px;background:color-mix(in srgb,var(--psi-accent,#1a9fff) 16%,transparent);color:var(--psi-text,#fff)">${esc(b.icon)} ${esc(b.name)}</span>`).join("")}</div>` : ""}
      </div>`;
    col.prepend(box);
    styleMatch(box).catch(e => console.warn("PSI profil:", e));
  }

  /* ---------- Hodí sa k tvojmu profilu: farby avatara a pozadia vs. položky z Points Shopu ---------- */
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

  async function styleMatch(after) {
    const st = await window.__psiCall("profile_style").catch(() => null);
    if (!st || !st.items || !st.items.length) return;
    const box = document.createElement("div");
    box.className = "profile_customization";
    box.innerHTML = `<div class="profile_customization_header">${tr("Hodí sa k tvojmu profilu", "Matches your profile")}</div>
      <div class="psi-sm" style="padding:14px;border-radius:var(--psi-radius,12px);background:color-mix(in srgb,var(--psi-accent,#1a9fff) 6%,transparent);border:1px solid color-mix(in srgb,var(--psi-accent,#1a9fff) 18%,transparent)">
        <div class="psi-sm-head" style="color:var(--psi-mut,#8f98a0)">${tr("Porovnávam farby…", "Comparing colours…")}</div></div>`;
    after.after(box);
    const body = box.querySelector(".psi-sm"), head = box.querySelector(".psi-sm-head");

    const avImgs = [...document.querySelectorAll(".playerAvatarAutoSizeInner img")].filter(i => !i.closest(".profile_avatar_frame"));
    const avUrl = (avImgs.pop() || {}).src;
    const eq = st.equipped || {};
    const [avP, bgP, miniP, frameP] = await Promise.all([avUrl, eq.background && eq.background.img, eq.mini && eq.mini.img, eq.frame && eq.frame.img]
      .map(u => u ? palette(u).catch(() => null) : null));
    const look = merge(avP, bgP);
    if (!look.length) { box.remove(); return; }
    const swatch = p => (p || []).slice(0, 4).map(c => `<span style="display:inline-block;width:14px;height:14px;border-radius:4px;background:${c.hex};margin-right:3px;vertical-align:middle;box-shadow:0 0 0 1px rgba(255,255,255,.15)"></span>`).join("");

    let done = 0;
    const scored = [];
    await pool(st.items, 6, async it => {
      try {
        const p = await palette(it.img);
        if (p) {
          // pozadie má ladiť s avatarom (a rámikom), ostatné s celým profilom
          const target = it.kind === "background" ? merge(avP, frameP) : look;
          let sc = match(p, target.length ? target : look);
          scored.push({...it, sc, pal: p});
        }
      } catch (e) {}
      if (++done % 12 === 0) head.textContent = tr(`Porovnávam farby… ${done}/${st.items.length}`, `Comparing colours… ${done}/${st.items.length}`);
    });
    savePal();

    const kinds = [["background", tr("Pozadia profilu", "Profile backgrounds")], ["mini", tr("Pozadia mini-profilu", "Mini-profile backgrounds")],
      ["frame", tr("Rámiky avatara", "Avatar frames")], ["avatar", tr("Animované avatary", "Animated avatars")]];
    const card = it => `<a href="${esc(it.url)}" title="${esc(it.title)}" style="display:block;text-decoration:none;color:inherit;border-radius:10px;overflow:hidden;background:rgba(0,0,0,.25);border:1px solid rgba(255,255,255,.06)">
        <div style="aspect-ratio:${it.kind === "frame" || it.kind === "avatar" ? "1" : "16/10"};background:#0b0e13 center/${it.kind === "frame" ? "contain" : "cover"} no-repeat url('${esc(it.show)}')"></div>
        <div style="padding:6px 8px"><div style="font-size:12px;color:var(--psi-text,#fff);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(it.title)}</div>
        <div style="display:flex;justify-content:space-between;font-size:11px;color:var(--psi-mut,#8f98a0)"><span>${it.cost.toLocaleString()} ${tr("bodov", "pts")}</span>
          <span style="color:var(--psi-accent,#1a9fff)">${it.sc} %</span></div></div></a>`;
    const sections = kinds.map(([k, name]) => {
      const top = scored.filter(i => i.kind === k).sort((a, b) => b.sc - a.sc).slice(0, 5);
      return top.length ? `<div style="margin-top:14px"><div style="font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--psi-mut,#8f98a0);margin-bottom:8px">${name}</div>
        <div style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px">${top.map(card).join("")}</div></div>` : "";
    }).join("");
    if (!sections) { box.remove(); return; }
    body.innerHTML = `<div style="display:flex;gap:16px;flex-wrap:wrap;align-items:center;color:var(--psi-mut,#8f98a0);font-size:12px">
        ${avP ? `<span>${tr("Avatar", "Avatar")} ${swatch(avP)}</span>` : ""}${bgP ? `<span>${tr("Pozadie", "Background")} ${swatch(bgP)}</span>` : ""}
        <span style="flex:1;min-width:160px">${tr("Vybrané z Points Shopu podľa farieb tvojho avatara a pozadia.", "Picked from the Points Shop by your avatar and background colours.")}</span></div>${sections}`;
  }
  /* ---------- Upraviť profil: „Navrhované“ vo výbere pozadia, mini-profilu, rámika… ---------- */
  let editBusy = false, editSt = null, editLook = null;
  async function editSuggest() {
    const m = location.pathname.match(/\/edit\/([a-z]+)/);
    const sec = m && m[1];
    if (!sec || !["background", "minibackground", "avatar", "miniprofile", "favoritegroup"].includes(sec) || editBusy) return;
    // mriežka vlastnených položiek: prvok, ktorého deti sú dlaždice s obrázkom a názvom
    const grid = [...document.querySelectorAll('[role="button"]')].map(b => b.parentElement)
      .find(g => g && !g.closest("#psi-suggest") && g.childElementCount >= 2 && [...g.children].every(c => c.querySelector("img")));
    if (!grid) return;
    const tiles = [...grid.children];
    const sig = sec + ":" + tiles.map(t => t.querySelector("img").src).join("|");
    if (grid.dataset.psiSig === sig && document.getElementById("psi-suggest")) return;
    editBusy = true;
    try {
      if (!editSt) {
        editSt = await window.__psiCall("profile_style").catch(() => null);
        if (!editSt) return;
        const eq = editSt.equipped || {};
        const domAv = [...document.querySelectorAll("img")].map(i => i.src).find(u => /avatars\.[a-z]+\.steamstatic\.com\/[0-9a-f]+_full\./.test(u));
        const [av, bg, fr] = await Promise.all([editSt.avatar || domAv, eq.background && eq.background.img, eq.frame && eq.frame.img]
          .map(u => u ? palette(u).catch(() => null) : null));
        editLook = {av, bg, fr};
      }
      const {av, bg, fr} = editLook;
      // pozadie má sedieť k avataru (a rámiku); rámik/avatar k pozadiu; mini-profil ku všetkému
      const target = sec === "background" ? merge(av, fr) : sec === "avatar" ? merge(bg, av) : merge(av, bg);
      if (!target.length) return;
      const scored = [];
      await pool(tiles, 4, async t => {
        const img = t.querySelector("img");
        if (!img || /^data:/.test(img.src)) return;
        const p = await palette(img.src).catch(() => null);
        if (p) scored.push({t, sc: match(p, target), img: img.src,
          name: (t.innerText || "").split("\n")[0], sub: (t.innerText || "").split("\n")[1] || ""});
      });
      savePal();
      const cur = document.getElementById("psi-suggest");
      cur && cur.remove();
      grid.querySelectorAll(".psi-sug-badge").forEach(b => b.remove());
      const top = scored.filter(x => x.sc >= 55).sort((a, b) => b.sc - a.sc).slice(0, 3);
      grid.dataset.psiSig = sig;
      const box = document.createElement("div");
      box.id = "psi-suggest";
      box.style.cssText = "margin:0 0 14px;padding:14px 16px;border-radius:var(--psi-radius,10px);background:color-mix(in srgb,var(--psi-accent,#1a9fff) 8%,transparent);border:1px solid color-mix(in srgb,var(--psi-accent,#1a9fff) 25%,transparent)";
      box.innerHTML = !top.length ? "" : `<div style="font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--psi-accent,#1a9fff);margin-bottom:10px">★ ${tr("Navrhované z tvojich vecí", "Suggested from your items")}</div>
        <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px">${top.map((x, i) => `
          <div data-i="${i}" role="button" tabindex="0" style="cursor:pointer;border-radius:8px;overflow:hidden;background:rgba(0,0,0,.25);outline:2px solid transparent;transition:outline-color .15s">
            <img src="${esc(x.img)}" style="width:100%;aspect-ratio:252/160;object-fit:cover;display:block">
            <div style="padding:6px 8px;display:flex;justify-content:space-between;gap:6px">
              <div style="min-width:0"><div style="color:#fff;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(x.name)}</div>
              <div style="color:var(--psi-mut,#8f98a0);font-size:11px;font-style:italic;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(x.sub)}</div></div>
              <div style="color:var(--psi-accent,#1a9fff);font-size:12px;white-space:nowrap">${x.sc} %</div></div></div>`).join("")}</div>
        <div style="margin-top:8px;font-size:11px;color:var(--psi-mut,#8f98a0)">${tr("Z tvojich vecí, podľa farieb avatara a pozadia. Klikni a potom ulož.", "From your items, by your avatar and background colours. Click, then save.")}</div>`;
      box.querySelectorAll("[data-i]").forEach(el => {
        const x = top[+el.dataset.i];
        el.onmouseenter = () => el.style.outlineColor = "var(--psi-accent,#1a9fff)";
        el.onmouseleave = () => el.style.outlineColor = "transparent";
        el.onclick = () => { x.t.scrollIntoView({block: "center", behavior: "smooth"}); x.t.click(); };
      });
      grid.before(box);
      shopRow(box, sec, target, tiles).catch(e => console.warn("PSI obchod:", e));
      top.forEach(x => {
        const b = document.createElement("div");
        b.className = "psi-sug-badge";
        b.textContent = "★ " + tr("Navrhované", "Suggested");
        b.style.cssText = "display:inline-block;margin-top:4px;padding:1px 8px;border-radius:99px;font-size:11px;font-style:normal;background:var(--psi-accent,#1a9fff);color:#fff;pointer-events:none";
        const label = [...x.t.querySelectorAll("div")].reverse().find(d => d.childElementCount === 0 && d.textContent.trim()) || x.t;
        label.after(b);
      });
    } finally { editBusy = false; }
  }

  // Z Points Shopu: veci, ktoré ešte nemáš, s tlačidlom Kúpiť
  async function shopRow(box, sec, target, tiles) {
    const kinds = {background: ["background"], minibackground: ["mini"], avatar: ["frame", "avatar"], miniprofile: ["mini"]}[sec];
    if (!kinds || !editSt) return;
    const owned = new Set(tiles.map(t => (t.innerText || "").split("\n")[0].trim().toLowerCase()));
    const cand = editSt.items.filter(i => kinds.includes(i.kind) && !owned.has(i.title.trim().toLowerCase()));
    if (!cand.length) return;
    const row = document.createElement("div");
    row.style.cssText = "margin-top:14px;padding-top:12px;border-top:1px solid rgba(255,255,255,.08)";
    row.innerHTML = `<div style="font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--psi-accent,#1a9fff);margin-bottom:10px">🛒 ${tr("Z Points Shopu – ešte ich nemáš", "From the Points Shop – you don't have these yet")}</div>
      <div class="psi-shop-st" style="color:var(--psi-mut,#8f98a0);font-size:12px">${tr("Hľadám podobné farby v obchode…", "Looking for matching colours in the shop…")}</div>`;
    box.appendChild(row);
    const st = row.querySelector(".psi-shop-st");
    const scored = [];
    let done = 0;
    await pool(cand, 6, async it => {
      const p = await palette(it.img).catch(() => null);
      if (p) scored.push({...it, sc: match(p, target)});
      if (++done % 10 === 0) st.textContent = tr(`Hľadám podobné farby v obchode… ${done}/${cand.length}`, `Looking for matching colours… ${done}/${cand.length}`);
    });
    savePal();
    const top = scored.sort((a, b) => b.sc - a.sc).slice(0, 3);
    if (!top.length) { row.remove(); return; }
    const sq = sec === "avatar";
    st.outerHTML = `<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px">${top.map(x => `
      <div style="border-radius:8px;overflow:hidden;background:rgba(0,0,0,.25);display:flex;flex-direction:column">
        <div style="aspect-ratio:${sq ? "1" : "252/160"};background:#0b0e13 center/${x.kind === "frame" ? "contain" : "cover"} no-repeat url('${esc(x.show)}')"></div>
        <div style="padding:6px 8px;display:flex;justify-content:space-between;gap:6px">
          <div style="min-width:0"><div style="color:#fff;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(x.title)}</div>
          <div style="color:var(--psi-mut,#8f98a0);font-size:11px">${x.cost.toLocaleString()} ${tr("bodov", "points")}</div></div>
          <div style="color:var(--psi-accent,#1a9fff);font-size:12px;white-space:nowrap">${x.sc} %</div></div>
        <a href="${esc(x.url)}" style="margin:0 8px 8px;padding:6px 0;border-radius:6px;text-align:center;font-size:13px;color:#fff;text-decoration:none;background:linear-gradient(90deg,#47bfff,#1a44c2)">${tr("Kúpiť", "Buy")}</a>
      </div>`).join("")}</div>`;
  }

  if (/\/edit(\/|$)/.test(location.pathname)) {
    let tm = 0;
    const kick = () => { clearTimeout(tm); tm = setTimeout(() => editSuggest().catch(e => console.warn("PSI navrhované:", e)), 400); };
    new MutationObserver(muts => { if (muts.some(m => ![...m.addedNodes, ...m.removedNodes].every(n => n.nodeType === 1 && (n.id === "psi-suggest" || n.classList?.contains("psi-sug-badge"))))) kick(); })
      .observe(document.documentElement, {childList: true, subtree: true});
    kick();
    return;
  }
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", mount) : mount();
})();
