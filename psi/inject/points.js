/* PSI – Points Shop: v bočnom menu „Pre teba“ – veci, ktoré farbou ladia s tvojím avatarom a pozadím. */
(function () {
  "use strict";
  if (location.hostname !== "store.steampowered.com" || !/^\/points\//.test(location.pathname)) return;
  if (window.__psiPoints || !window.__psiCall || !window.__psiColors) return;
  window.__psiPoints = true;
  const LANG = ((window.__PSI_BOOT || {}).features || {}).lang || (/^(sk|cs)/.test(document.documentElement.lang || "") ? "sk" : "en");
  const tr = (sk, en) => LANG === "en" ? en : sk;
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
  const {palette, match, merge, pool, savePal} = window.__psiColors;
  const LABEL = tr("Pre teba", "For You");
  let view = null, hidden = null, data = null;

  // bočné menu: odkaz hneď pod „Featured Home“ (triedy Steamu sú hashované, preto podľa href)
  function addLink() {
    const home = document.querySelector('a[href="/points/shop"]');
    if (!home || !home.parentElement || home.parentElement.querySelector(".psi-foryou")) return;
    const a = home.cloneNode(true);
    a.classList.add("psi-foryou");
    a.removeAttribute("aria-current");
    a.href = "/points/shop#psi-foryou";
    (a.querySelector("div") || a).textContent = "★ " + LABEL;
    a.addEventListener("click", e => { e.preventDefault(); e.stopPropagation(); open(a); }, true);
    home.after(a);
    if (location.hash === "#psi-foryou") open(a);
  }

  function setActive(a) {
    const act = [...a.parentElement.parentElement.querySelectorAll("a[aria-current]")];
    const cls = act[0] ? [...act[0].classList].filter(c => !home0.classList.contains(c)) : [];
    act.forEach(x => { x.dataset.psiAct = [...x.classList].join(" "); cls.forEach(c => x.classList.remove(c)); x.removeAttribute("aria-current"); });
    cls.forEach(c => a.classList.add(c));
    a.setAttribute("aria-current", "page");
  }
  let home0 = document.createElement("a");

  function close() {
    if (!view) return;
    view.remove(); view = null;
    if (hidden) hidden.style.display = "";
    hidden = null;
    const a = document.querySelector(".psi-foryou");
    if (a) { a.removeAttribute("aria-current"); a.className = home0.className + " psi-foryou"; }
    document.querySelectorAll("a[data-psi-act]").forEach(x => { x.className = x.dataset.psiAct; delete x.dataset.psiAct; });
    if (location.hash === "#psi-foryou") history.replaceState(history.state, "", location.pathname + location.search);
  }

  async function open(a) {
    // obsah obchodu = súrodenec bočného panelu
    let side = a;
    while (side.parentElement && !(side.nextElementSibling && side.nextElementSibling.getBoundingClientRect().width > side.getBoundingClientRect().width * 2)) side = side.parentElement;
    const content = side.nextElementSibling;
    if (!content) return;
    home0 = document.querySelector('a[href="/points/shop/c/games"]') || home0;   // vzor neaktívneho odkazu
    close();
    setActive(a);
    if (location.hash !== "#psi-foryou") history.pushState(history.state, "", "/points/shop#psi-foryou");
    hidden = content; content.style.display = "none";
    view = document.createElement("div");
    view.className = content.className;
    view.style.cssText = "padding:24px 28px 48px;min-width:0;flex:1";
    view.innerHTML = `<div style="font-size:28px;color:#fff;font-weight:300;letter-spacing:.02em">★ ${LABEL}</div>
      <div style="color:#8f98a0;margin:6px 0 18px">${tr("Veci, ktoré farbou ladia s tvojím avatarom a pozadím profilu.", "Items whose colours fit your avatar and profile background.")}</div>
      <div class="psi-fy-body" style="color:#8f98a0">${tr("Porovnávam farby…", "Comparing colours…")}</div>`;
    content.after(view);
    const body = view.querySelector(".psi-fy-body");
    try {
      data = data || await window.__psiCall("profile_style");
      const eq = data.equipped || {};
      const [av, bg, fr] = await Promise.all([data.avatar, eq.background && eq.background.img, eq.frame && eq.frame.img].map(u => u ? palette(u).catch(() => null) : null));
      const look = merge(av, bg);
      if (!look.length) { body.textContent = tr("Nepodarilo sa načítať tvoj avatar.", "Couldn't load your avatar."); return; }
      const scored = [];
      let done = 0;
      await pool(data.items, 6, async it => {
        const p = await palette(it.img).catch(() => null);
        if (p) scored.push({...it, sc: match(p, it.kind === "background" ? merge(av, fr) : look)});
        if (++done % 15 === 0 && body.isConnected) body.textContent = tr(`Porovnávam farby… ${done}/${data.items.length}`, `Comparing colours… ${done}/${data.items.length}`);
      });
      savePal();
      if (!view) return;
      const sw = p => (p || []).slice(0, 4).map(c => `<span style="display:inline-block;width:16px;height:16px;border-radius:4px;background:${c.hex};margin-right:3px;vertical-align:middle;box-shadow:0 0 0 1px rgba(255,255,255,.15)"></span>`).join("");
      const kinds = [["background", tr("Pozadia profilu", "Profile backgrounds")], ["mini", tr("Pozadia mini-profilu", "Mini-profile backgrounds")],
        ["avatar", tr("Animované avatary", "Animated avatars")], ["frame", tr("Rámiky avatara", "Avatar frames")]];
      const card = x => `<a href="${esc(x.url)}" style="display:flex;flex-direction:column;text-decoration:none;color:inherit;border-radius:8px;overflow:hidden;background:#1d2738;transition:transform .15s" onmouseenter="this.style.transform='translateY(-2px)'" onmouseleave="this.style.transform=''">
          <div style="aspect-ratio:${x.kind === "frame" || x.kind === "avatar" ? "1" : "252/160"};background:#0b0e13 center/${x.kind === "frame" ? "contain" : "cover"} no-repeat url('${esc(x.show)}')"></div>
          <div style="padding:10px 12px"><div style="color:#fff;font-size:13px;text-transform:uppercase;letter-spacing:.06em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(x.title)}</div>
            <div style="display:flex;justify-content:space-between;margin-top:6px;font-size:13px"><span style="color:var(--psi-accent,#1a9fff)">${x.sc} % ${tr("zhoda", "match")}</span>
            <span style="color:#fff">${x.cost.toLocaleString()}</span></div></div></a>`;
      body.innerHTML = `<div style="display:flex;gap:18px;flex-wrap:wrap;font-size:13px;margin-bottom:6px">${av ? `<span>${tr("Tvoj avatar", "Your avatar")} ${sw(av)}</span>` : ""}${bg ? `<span>${tr("Tvoje pozadie", "Your background")} ${sw(bg)}</span>` : ""}</div>` +
        kinds.map(([k, name]) => {
          const top = scored.filter(i => i.kind === k).sort((p, q) => q.sc - p.sc).slice(0, 6);
          return top.length ? `<div style="margin-top:26px"><div style="font-size:14px;letter-spacing:.12em;text-transform:uppercase;color:#fff;margin-bottom:12px">${name}</div>
            <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px">${top.map(card).join("")}</div></div>` : "";
        }).join("");
    } catch (e) {
      body.textContent = tr("Nepodarilo sa načítať návrhy.", "Couldn't load suggestions.");
      console.warn("PSI Pre teba:", e);
    }
  }

  // iný odkaz v menu / späť v histórii → vrátiť pôvodný obsah
  document.addEventListener("click", e => {
    const a = e.target.closest && e.target.closest("a");
    if (view && a && !a.classList.contains("psi-foryou")) close();
  }, true);
  window.addEventListener("popstate", () => { if (location.hash !== "#psi-foryou") close(); });
  new MutationObserver(() => addLink()).observe(document.documentElement, {childList: true, subtree: true});
  addLink();
})();
