/* CDE Web Navigator — New Tab Page */
(() => {
  const ALL = typeof CDE_ALL_THEMES !== "undefined" ? CDE_ALL_THEMES : {};
  let T = typeof CDE_THEME !== "undefined" ? CDE_THEME : {};

  function applyColors(palette) {
    const r = document.documentElement;
    r.style.setProperty("--bg", palette.bg_gen || "#c0c0c0");
    r.style.setProperty("--fg", palette.fg_gen || "#000000");
    r.style.setProperty("--ts", palette.ts_gen || "#e0e0e0");
    r.style.setProperty("--bs", palette.bs_gen || "#606060");
    r.style.setProperty("--bg-text", palette.bg_text || "#ffffff");
    r.style.setProperty("--fg-text", palette.fg_text || "#000000");
    r.style.setProperty("--bs-text", palette.bs_text || "#808080");
    r.style.setProperty("--bg-hi", palette.bg_hi || "#000080");
    r.style.setProperty("--fg-hi", palette.fg_hi || "#ffffff");
    r.style.setProperty("--bs-hi", palette.bs_hi || "#000040");
    document.body.style.background = palette.sel_gen || palette.bg_secondary || "#808080";
    document.body.style.color = palette.fg_gen || "#000000";
  }

  /* Load saved theme */
  chrome.storage.local.get("cde_cfg", r => {
    if (r?.cde_cfg?.theme && ALL[r.cde_cfg.theme]) T = ALL[r.cde_cfg.theme];
    applyColors(T);
  });
  applyColors(T);

  /* Search */
  const searchInput = document.getElementById("search-input");
  const searchBtn = document.getElementById("search-btn");
  function doSearch() {
    const q = searchInput.value.trim();
    if (!q) return;
    if (/^[\w.-]+\.\w{2,}(\/|$)/.test(q)) location.href = "https://" + q;
    else if (/^https?:\/\//.test(q)) location.href = q;
    else location.href = "https://www.google.com/search?q=" + encodeURIComponent(q);
  }
  searchBtn.addEventListener("click", doSearch);
  searchInput.addEventListener("keydown", e => { if (e.key === "Enter") doSearch(); });

  /* Top Sites */
  chrome.runtime.sendMessage({ action: "get-top-sites" }, resp => {
    if (!resp?.sites) return;
    const c = document.getElementById("top-sites");
    resp.sites.slice(0, 12).forEach(site => {
      const a = document.createElement("a");
      a.className = "link-item"; a.href = site.url;
      a.appendChild(Object.assign(document.createElement("img"), { src: `chrome-extension://${chrome.runtime.id}/icons/globe-24.png` }));
      a.appendChild(Object.assign(document.createElement("span"), { textContent: site.title || new URL(site.url).hostname }));
      c.appendChild(a);
    });
  });

  /* Bookmarks */
  chrome.runtime.sendMessage({ action: "get-bookmarks" }, resp => {
    if (!resp?.bookmarks) return;
    const ul = document.getElementById("bookmarks");
    let count = 0;
    function add(nodes, depth) {
      if (depth > 2 || count >= 15) return;
      for (const n of nodes) {
        if (count >= 15) return;
        if (n.url) {
          const li = document.createElement("li");
          const a = document.createElement("a"); a.href = n.url; a.textContent = n.title || n.url;
          li.appendChild(a); ul.appendChild(li); count++;
        }
        if (n.children) add(n.children, depth + 1);
      }
    }
    add(resp.bookmarks, 0);
  });

  /* History */
  chrome.runtime.sendMessage({ action: "get-history" }, resp => {
    if (!resp?.history) return;
    const ul = document.getElementById("history");
    resp.history.slice(0, 15).forEach(item => {
      const li = document.createElement("li");
      const a = document.createElement("a"); a.href = item.url; a.textContent = item.title || item.url;
      li.appendChild(a); ul.appendChild(li);
    });
  });
})();
