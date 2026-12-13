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
    const lib = await libraryBox(box).catch(e => { console.warn("PSI knižnica:", e); return null; });
    styleMatch(lib || box).catch(e => console.warn("PSI profil:", e));
  }

  /* ---------- Moja knižnica: cena všetkých hier a odohrané hodiny spolu ---------- */
  async function libraryBox(after) {
    const st = await window.__psiCall("library_stats");
    if (!st || !st.games) return null;
    const money = c => (c / 100).toLocaleString(LANG === "en" ? "en-US" : "sk-SK", {style: "currency", currency: st.currency || "EUR", maximumFractionDigits: 0});
    const hours = Math.round(st.minutes / 60);
    const maxTop = Math.max(1, ...st.top.map(t => t.minutes));
    const big = (v, label, sub) => `<div style="flex:1;min-width:150px"><div style="font-size:30px;font-weight:600;line-height:1.1;color:var(--psi-text,#fff)">${v}</div>
      <div style="color:var(--psi-text,#fff);font-size:13px;margin-top:2px">${label}</div><div style="color:var(--psi-mut,#8f98a0);font-size:12px">${sub}</div></div>`;
    const box = document.createElement("div");
    box.className = "profile_customization";
    box.innerHTML = `<div class="profile_customization_header">${tr("Moja knižnica", "My library")}</div>
      <div style="padding:14px;border-radius:var(--psi-radius,12px);background:color-mix(in srgb,var(--psi-accent,#1a9fff) 6%,transparent);border:1px solid color-mix(in srgb,var(--psi-accent,#1a9fff) 18%,transparent)">
        <div style="display:flex;gap:18px;flex-wrap:wrap">
          ${big(money(st.value_full), tr("stoja všetky tvoje hry", "is what all your games cost"),
            st.value_now < st.value_full ? tr(`dnes v zľavách ${money(st.value_now)}`, `${money(st.value_now)} with today's discounts`) : tr("plné ceny v obchode", "full store prices"))}
          ${big(hours.toLocaleString("sk-SK") + " h", tr("nahrané na všetkých hrách", "played across all games"),
            tr(`to je ${(st.minutes / 1440).toFixed(1).replace(".", ",")} dní · ${st.played} z ${st.games} hier hraných`, `that's ${(st.minutes / 1440).toFixed(1)} days · ${st.played} of ${st.games} games played`))}
          ${big(String(st.games), tr("hier v knižnici", "games in library"), tr(`${st.paid} platených · ${st.free} zadarmo`, `${st.paid} paid · ${st.free} free`))}
        </div>
        ${st.top.length ? `<div style="margin-top:14px;display:grid;gap:6px">${st.top.map(t => `
          <div style="display:flex;align-items:center;gap:10px;font-size:12px">
            <div style="width:150px;color:var(--psi-text,#fff);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(t.name)}</div>
            <div style="flex:1;height:8px;border-radius:99px;background:rgba(255,255,255,.08)"><div style="height:100%;border-radius:99px;width:${Math.max(3, t.minutes / maxTop * 100)}%;background:var(--psi-accent,#1a9fff)"></div></div>
            <div style="width:110px;text-align:right;color:var(--psi-mut,#8f98a0)">${Math.round(t.minutes / 60).toLocaleString("sk-SK")} h · ${Math.round(t.minutes / st.minutes * 100)} %</div>
          </div>`).join("")}</div>` : ""}
      </div>`;
    after.after(box);
    return box;
  }

  /* ---------- Hodí sa k tvojmu profilu: farby avatara a pozadia vs. položky z Points Shopu ---------- */
  const {palette, match, merge, pool, savePal} = window.__psiColors || {};
  if (!palette) return;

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
