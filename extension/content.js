/* ══════════════════════════════════════════════════════════════════════
   Rusty Chrome v7 — CDE/Motif Window Decorator
   ──────────────────────────────────────────────────────────────────────
   Architecture: INDIVIDUAL CHROME APPS
   • Each "tab" in the task bar = a separate popup window (Chrome app)
   • This script wraps every page in a CDE frame with a shared task bar
   • Switching tabs = focusing a different Chrome app window
   • Closing a tab = closing that Chrome app window
   • The page content IS the app running inside the Rusty Chrome frame
   ══════════════════════════════════════════════════════════════════════ */

(() => {
  if (window.__rustyShell) return;
  window.__rustyShell = true;
  if (location.protocol === "chrome-extension:" || location.protocol === "chrome:") return;

  /* ─── Theme System ─── */
  const ALL_THEMES = typeof CDE_ALL_THEMES !== "undefined" ? CDE_ALL_THEMES : {};
  const DEFAULT_THEME = typeof CDE_DEFAULT_THEME !== "undefined" ? CDE_DEFAULT_THEME : "Default";
  let themeName = DEFAULT_THEME;
  let T = typeof CDE_THEME !== "undefined" ? { ...CDE_THEME } : {};
  const applyTheme = (n) => { if (ALL_THEMES[n]) { T = ALL_THEMES[n]; themeName = n; } };

  /* ─── Helpers ─── */
  const ico = (n) => chrome.runtime.getURL("icons/" + n);
  const send = (action, data) => chrome.runtime.sendMessage({ action, ...data });
  const el = (tag, cls) => { const e = document.createElement(tag); if (cls) e.className = cls; return e; };
  const tx = (tag, cls, text) => { const e = el(tag, cls); e.textContent = text; return e; };

  /* ─── Layout Constants ─── */
  const MH = 24, TH = 34, NH = 36, FH = 28, SH = 22;

  /* ─── Toolbar Buttons ─── */
  const BTNS = {
    back:      { icon: "back-24.png",     tip: "Back (Alt+←)",       act: () => send("go-back") },
    forward:   { icon: "forward-24.png",  tip: "Forward (Alt+→)",    act: () => send("go-forward") },
    reload:    { icon: "reload-24.png",   tip: "Reload (F5)",        act: () => send("reload") },
    stop:      { icon: "stop-24.png",     tip: "Stop",               act: () => window.stop() },
    home:      { icon: "home-24.png",     tip: "Home",               act: () => send("go-home") },
    newTab:    { icon: "new-tab-24.png",  tip: "New App (Ctrl+T)",   act: () => send("new-tab") },
    search:    { icon: "search-24.png",   tip: "Search",             act: () => send("navigate", { url: "https://www.google.com" }) },
    bookmarks: { icon: "bookmark-24.png", tip: "Bookmarks",          act: () => send("navigate", { url: "chrome://bookmarks/" }) },
    history:   { icon: "history-24.png",  tip: "History (Ctrl+H)",   act: () => send("navigate", { url: "chrome://history/" }) },
    downloads: { icon: "download-24.png", tip: "Downloads (Ctrl+J)", act: () => send("navigate", { url: "chrome://downloads/" }) },
    print:     { icon: "print-24.png",    tip: "Print (Ctrl+P)",     act: () => window.print() },
    settings:  { icon: "settings-24.png", tip: "Settings",           act: () => send("navigate", { url: "chrome://settings/" }) },
    zoomIn:    { icon: "zoom-in-24.png",  tip: "Zoom In",            act: () => { document.body.style.zoom = (parseFloat(document.body.style.zoom || 1) + 0.1); } },
    zoomOut:   { icon: "zoom-out-24.png", tip: "Zoom Out",           act: () => { document.body.style.zoom = Math.max(0.3, parseFloat(document.body.style.zoom || 1) - 0.1); } },
  };

  /* ─── Config ─── */
  const DEF_CFG = {
    menuBar: true, toolbar: true, addressBar: true, tabBar: true, statusBar: true,
    btns: { back:1, forward:1, reload:1, stop:1, home:1, newTab:1, search:0, bookmarks:1, history:1, downloads:1, print:1, settings:1, zoomIn:0, zoomOut:0 },
    theme: DEFAULT_THEME,
  };
  let cfg = JSON.parse(JSON.stringify(DEF_CFG));

  /* ─── State ─── */
  let allApps = [];          // list of all Rusty Chrome app windows
  let myWindowId = null;     // this page's window ID
  let menuOpen = null, findVis = false, lastFind = "";
  let tabCtxMenu = null, custMenu = null;

  function topH() {
    let h = 0;
    if (cfg.menuBar)  h += MH;
    if (cfg.tabBar)   h += TH;
    if (cfg.toolbar)  h += NH;
    if (findVis)      h += FH;
    return h;
  }


  /* ══════════════════════════════════════════════════════════════════
     SHADOW DOM
     ══════════════════════════════════════════════════════════════════ */

  const host = el("div");
  host.id = "rusty-chrome-shell";
  host.style.cssText = "all:initial;position:fixed;top:0;left:0;width:100%;height:0;z-index:2147483647;pointer-events:none;";
  const shadow = host.attachShadow({ mode: "closed" });
  (document.documentElement || document.body).appendChild(host);
  const sty = el("style");
  shadow.appendChild(sty);


  /* ══════════════════════════════════════════════════════════════════
     CSS
     ══════════════════════════════════════════════════════════════════ */

  function buildCSS() {
    const { bg_gen:g, fg_gen:f, ts_gen:ts, bs_gen:bs, bg_text:tb, fg_text:tf, bs_text:tbs,
            bg_menu:mb, fg_menu:mf, ts_menu:mts, bs_menu:mbs,
            bg_hi:hi, fg_hi:hf, sel_gen:sl, bg_accent:ac, fg_accent:af } = T;
    const s = sl||g, a = ac||hi, af2 = af||hf;

    sty.textContent = `
:host{all:initial}
*{box-sizing:border-box;margin:0;padding:0;font-family:"Fira Sans","Helvetica Neue",Arial,sans-serif;-webkit-font-smoothing:antialiased}
.top{position:fixed;top:0;left:0;width:100%;z-index:2147483647;pointer-events:auto;user-select:none}
.bot{position:fixed;bottom:0;left:0;width:100%;z-index:2147483647;pointer-events:auto;user-select:none}

/* MENU BAR */
.mb{display:flex;align-items:center;background:${g};color:${f};height:${MH}px;padding:0 3px;font-size:11px;border-top:2px solid ${ts};border-bottom:1px solid ${bs}}
.brand{display:flex;align-items:center;gap:4px;padding:0 8px 0 3px;font-weight:700;font-size:10px;letter-spacing:.3px;opacity:.75;flex-shrink:0;cursor:default}
.brand img{width:16px;height:16px;image-rendering:pixelated}
.mi{padding:2px 9px;cursor:pointer;position:relative;white-space:nowrap;line-height:${MH-4}px;font-size:11px}
.mi:hover,.mi.on{background:${hi};color:${hf}}
.dd{display:none;position:absolute;top:100%;left:0;background:${mb};color:${mf};min-width:260px;max-height:78vh;overflow-y:auto;z-index:999999;font-size:11px;border:2px outset ${mts};box-shadow:3px 3px 0 rgba(0,0,0,.3);padding:2px 0}
.dd.show{display:block}
.di{padding:5px 20px 5px 12px;cursor:pointer;display:flex;align-items:center;justify-content:space-between;white-space:nowrap}
.di:hover{background:${hi};color:${hf}}
.ds{height:0;margin:4px 8px;border-top:1px solid ${mbs};border-bottom:1px solid ${mts}}
.dk{font-size:9px;opacity:.45;margin-left:16px;font-family:"Fira Code","Liberation Mono",monospace}
.dh{padding:5px 12px 2px;font-weight:700;font-size:8px;color:${bs};text-transform:uppercase;cursor:default;letter-spacing:.8px}
.pg-title{flex:1;text-align:right;font-size:9px;padding-right:6px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;opacity:.3;font-style:italic}

/* TAB BAR — each entry = a Chrome app window */
.tb{display:flex;align-items:flex-end;gap:0;background:${g};height:${TH}px;padding:3px 6px 0;border-bottom:2px solid ${bs};overflow-x:auto;overflow-y:hidden}
.tb::-webkit-scrollbar{height:6px}.tb::-webkit-scrollbar-thumb{background:${bs}}.tb::-webkit-scrollbar-track{background:${g}}
.tab{display:flex;align-items:center;gap:5px;max-width:220px;min-width:50px;height:27px;padding:3px 4px 3px 8px;background:${s};color:${f};cursor:pointer;border-top:2px solid ${ts};border-left:2px solid ${ts};border-right:2px solid ${bs};border-bottom:none;font-size:11px;white-space:nowrap;overflow:hidden;flex-shrink:0;margin-right:1px}
.tab.act{background:${g};height:30px;border-bottom:2px solid ${g};margin-bottom:-2px;z-index:1;font-weight:700}
.tab:hover:not(.act){background:${a};color:${af2}}
.tab-ico{width:16px;height:16px;flex-shrink:0}
.tab-tit{overflow:hidden;text-overflow:ellipsis;flex:1;font-size:11px;min-width:0}
.tab-x{width:16px;height:16px;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:bold;cursor:pointer;flex-shrink:0;border:2px outset ${ts};background:${g};color:${f};line-height:1;margin-left:2px}
.tab-x:hover{background:#c44;color:#fff;border-color:#e66 #922 #922 #e66}
.tab-x:active{border-style:inset;background:#a22}
.tab-new{width:26px;height:27px;display:flex;align-items:center;justify-content:center;cursor:pointer;font-size:16px;font-weight:bold;border:2px outset ${ts};background:${g};color:${f};flex-shrink:0;margin-left:3px}
.tab-new:hover{background:${a};color:${af2}}.tab-new:active{border-style:inset}

/* NAV TOOLBAR */
.nt{display:flex;align-items:center;gap:2px;background:${g};height:${NH}px;padding:2px 4px;border-bottom:2px solid ${bs}}
.nb{display:flex;align-items:center;justify-content:center;flex-shrink:0;width:30px;height:30px;cursor:pointer;background:${g};border:2px outset ${ts}}
.nb:hover{background:${s}}.nb:active{border-style:inset;border-color:${bs} ${ts} ${ts} ${bs}}
.nb img{width:20px;height:20px;image-rendering:pixelated}
.ns{width:2px;height:26px;margin:0 3px;border-left:1px solid ${bs};border-right:1px solid ${ts};flex-shrink:0}
.ab{display:flex;align-items:center;flex:1;gap:4px;min-width:0;background:${tb};padding:2px 4px;border:2px inset ${bs};height:26px;margin:0 4px}
.ab .lbl{font-size:9px;color:${f};font-weight:700;white-space:nowrap;flex-shrink:0;opacity:.55;text-transform:uppercase;letter-spacing:.6px;background:${g};padding:1px 5px;border:1px solid ${bs}}
.ab .loc{flex:1;height:22px;background:${tb};color:${tf};border:none;padding:0 6px;font-size:12px;outline:none;font-family:"Fira Code","Liberation Mono","Consolas",monospace;min-width:60px}
.ab .go{height:22px;padding:0 10px;cursor:pointer;background:${g};border:2px outset ${ts};font-size:11px;color:${f};flex-shrink:0;font-weight:700;letter-spacing:.3px}
.ab .go:active{border-style:inset}
.throb{margin-left:auto;width:30px;height:30px;display:flex;align-items:center;justify-content:center;border:2px outset ${ts};background:${g};cursor:pointer;flex-shrink:0}
.throb img{width:20px;height:20px;image-rendering:pixelated}
.throb.spin img{animation:sp .5s linear infinite}
@keyframes sp{from{transform:rotate(0)}to{transform:rotate(360deg)}}

/* FIND BAR */
.fb{display:none;align-items:center;gap:5px;background:${g};padding:3px 10px;height:${FH}px;border-bottom:1px solid ${bs};font-size:11px}
.fb.show{display:flex}
.fb .fl{font-size:11px;font-weight:700;flex-shrink:0}
.fb input{width:220px;height:20px;background:${tb};color:${tf};border:2px inset ${tbs};padding:0 5px;font-size:11px;outline:none;font-family:"Fira Code","Liberation Mono",monospace}
.fb button{height:20px;padding:0 8px;cursor:pointer;background:${g};border:2px outset ${ts};font-size:10px;color:${f};font-weight:600}
.fb button:active{border-style:inset}

/* STATUS BAR */
.sb{display:flex;align-items:center;background:${g};height:${SH}px;padding:0 4px;gap:3px;border-top:2px solid ${ts};font-size:10px;color:${f}}
.st{flex:1;padding:0 5px;border:2px inset ${bs};height:16px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;background:${g};font-family:"Fira Code","Liberation Mono",monospace;font-size:9px;line-height:16px}
.pt{height:14px;width:100px;border:2px inset ${bs};background:${g}}
.pf{height:100%;width:0;background:${hi};transition:width .3s}
.sz{padding:0 6px;border:2px inset ${bs};height:16px;font-size:9px;line-height:16px;min-width:40px;text-align:center}

/* CONTEXT MENUS */
.ctx,.tabctx{position:fixed;z-index:2147483648;background:${mb};color:${mf};border:2px outset ${mts};box-shadow:3px 3px 0 rgba(0,0,0,.3);font-size:11px;min-width:200px;max-height:80vh;overflow-y:auto;padding:2px 0;user-select:none}
.ctx .ch{padding:5px 14px;cursor:pointer;display:flex;align-items:center;gap:7px;white-space:nowrap}
.ctx .ch:hover{background:${hi};color:${hf}}
.ctx .ck{width:14px;height:14px;border:2px inset ${bs};background:${tb};display:flex;align-items:center;justify-content:center;font-size:11px;color:${tf};flex-shrink:0}
.ctx .ct{padding:5px 14px;font-weight:700;font-size:8px;color:${bs};cursor:default;text-transform:uppercase;letter-spacing:.8px}
.ctx .cs{height:0;margin:4px 8px;border-top:1px solid ${mbs};border-bottom:1px solid ${mts}}
.tabctx .di{padding:5px 16px}
.hidden{display:none!important}
`;
  }
  buildCSS();


  /* ══════════════════════════════════════════════════════════════════
     BUILD THE DECORATOR FRAME
     ══════════════════════════════════════════════════════════════════ */

  const top = el("div", "top"); shadow.appendChild(top);

  /* ─── 1. MENU BAR ─── */
  const menuBar = el("div", "mb"); top.appendChild(menuBar);
  const brand = el("div", "brand");
  const bImg = el("img"); bImg.src = ico("globe-24.png"); brand.appendChild(bImg);
  brand.appendChild(tx("span", null, "Rusty Chrome")); menuBar.appendChild(brand);

  const MENUS = {
    File: [
      { l:"New App",              k:"Ctrl+T",       a:()=>send("new-tab") },
      { l:"New Window",           k:"Ctrl+N",       a:()=>send("new-window") },
      { l:"New Incognito Window", k:"Ctrl+Shift+N", a:()=>send("new-incognito") },
      { s:1 },
      { l:"Open Location…",      k:"Ctrl+L",       a:()=>focusAddr() },
      { s:1 },
      { l:"Save Page As…",       k:"Ctrl+S",       a:()=>document.execCommand("SaveAs") },
      { l:"Print…",              k:"Ctrl+P",       a:()=>window.print() },
      { s:1 },
      { l:"Close App",           k:"Ctrl+W",       a:()=>send("close-tab") },
    ],
    Edit: [
      { l:"Undo", k:"Ctrl+Z",       a:()=>document.execCommand("undo") },
      { l:"Redo", k:"Ctrl+Shift+Z", a:()=>document.execCommand("redo") },
      { s:1 },
      { l:"Cut",   k:"Ctrl+X", a:()=>document.execCommand("cut") },
      { l:"Copy",  k:"Ctrl+C", a:()=>document.execCommand("copy") },
      { l:"Paste", k:"Ctrl+V", a:()=>document.execCommand("paste") },
      { s:1 },
      { l:"Find…",         k:"Ctrl+F",       a:()=>toggleFind(true) },
      { l:"Find Next",     k:"Ctrl+G",       a:()=>doFind(false) },
      { l:"Find Previous", k:"Ctrl+Shift+G", a:()=>doFind(true) },
      { s:1 },
      { l:"Select All", k:"Ctrl+A", a:()=>document.execCommand("selectAll") },
    ],
    View: [
      { l:"Customize Toolbar…", a:()=>showCust() },
      { s:1 },
      { l:"Zoom In",    k:"Ctrl++", a:BTNS.zoomIn.act },
      { l:"Zoom Out",   k:"Ctrl+-", a:BTNS.zoomOut.act },
      { l:"Reset Zoom", k:"Ctrl+0", a:()=>{document.body.style.zoom=1} },
      { s:1 },
      { l:"Full Screen", k:"F11", a:()=>{try{document.documentElement.requestFullscreen()}catch(_){}} },
      { s:1 },
      { l:"Page Source",       k:"Ctrl+U",       a:()=>send("new-tab",{url:"view-source:"+location.href}) },
      { l:"Developer Tools",   k:"F12",          a:()=>{} },
      { l:"JavaScript Console", k:"Ctrl+Shift+J", a:()=>{} },
    ],
    Go: [
      { l:"Back",    k:"Alt+←", a:()=>send("go-back") },
      { l:"Forward", k:"Alt+→", a:()=>send("go-forward") },
      { l:"Home",                a:()=>send("go-home") },
      { s:1 },
      { l:"History",   k:"Ctrl+H", a:()=>send("navigate",{url:"chrome://history/"}) },
      { l:"Downloads", k:"Ctrl+J", a:()=>send("navigate",{url:"chrome://downloads/"}) },
    ],
    Bookmarks: [
      { l:"Bookmark This Page", k:"Ctrl+D", a:()=>send("add-bookmark",{title:document.title,url:location.href}) },
      { s:1 },
      { l:"Bookmark Manager", a:()=>send("navigate",{url:"chrome://bookmarks/"}) },
      { l:"Reading List",     a:()=>send("navigate",{url:"chrome://read-later/"}) },
    ],
    Extensions: "EXT_MENU",
    Tools: [
      { l:"Task Manager",         k:"Shift+Esc",      a:()=>send("navigate",{url:"chrome://task-manager/"}) },
      { l:"Clear Browsing Data…", k:"Ctrl+Shift+Del", a:()=>send("navigate",{url:"chrome://settings/clearBrowserData"}) },
      { s:1 },
      { h:"PASSWORDS & AUTOFILL" },
      { l:"Password Manager", a:()=>send("navigate",{url:"chrome://password-manager/passwords"}) },
      { l:"Payment Methods",  a:()=>send("navigate",{url:"chrome://settings/payments"}) },
      { l:"Addresses",        a:()=>send("navigate",{url:"chrome://settings/addresses"}) },
      { s:1 },
      { h:"SECURITY" },
      { l:"Privacy & Security",  a:()=>send("navigate",{url:"chrome://settings/privacy"}) },
      { l:"Security",            a:()=>send("navigate",{url:"chrome://settings/security"}) },
      { l:"Site Settings",       a:()=>send("navigate",{url:"chrome://settings/content"}) },
    ],
    Settings: [
      { l:"General Settings", a:()=>send("navigate",{url:"chrome://settings/"}) },
      { s:1 },
      { h:"YOU & GOOGLE" },
      { l:"Sync & Google Services", a:()=>send("navigate",{url:"chrome://settings/syncSetup"}) },
      { l:"Google Account",         a:()=>send("navigate",{url:"https://myaccount.google.com"}) },
      { l:"Manage Profiles",        a:()=>send("navigate",{url:"chrome://settings/manageProfile"}) },
      { s:1 },
      { h:"APPEARANCE" },
      { l:"Appearance", a:()=>send("navigate",{url:"chrome://settings/appearance"}) },
      { l:"Fonts",      a:()=>send("navigate",{url:"chrome://settings/fonts"}) },
      { s:1 },
      { h:"ENGINE & STARTUP" },
      { l:"Search Engine",   a:()=>send("navigate",{url:"chrome://settings/search"}) },
      { l:"Default Browser", a:()=>send("navigate",{url:"chrome://settings/defaultBrowser"}) },
      { l:"On Startup",      a:()=>send("navigate",{url:"chrome://settings/onStartup"}) },
      { s:1 },
      { h:"ADVANCED" },
      { l:"Languages",     a:()=>send("navigate",{url:"chrome://settings/languages"}) },
      { l:"Downloads",     a:()=>send("navigate",{url:"chrome://settings/downloads"}) },
      { l:"Accessibility", a:()=>send("navigate",{url:"chrome://settings/accessibility"}) },
      { l:"System",        a:()=>send("navigate",{url:"chrome://settings/system"}) },
      { l:"Performance",   a:()=>send("navigate",{url:"chrome://settings/performance"}) },
      { s:1 },
      { h:"RESET & ABOUT" },
      { l:"Reset Settings", a:()=>send("navigate",{url:"chrome://settings/reset"}) },
      { l:"About Chrome",   a:()=>send("navigate",{url:"chrome://settings/help"}) },
      { s:1 },
      { h:"CHROME INTERNALS" },
      { l:"Chrome Flags",      a:()=>send("navigate",{url:"chrome://flags/"}) },
      { l:"Chrome Components", a:()=>send("navigate",{url:"chrome://components/"}) },
      { l:"Chrome GPU Info",   a:()=>send("navigate",{url:"chrome://gpu/"}) },
      { l:"Chrome Version",    a:()=>send("navigate",{url:"chrome://version/"}) },
      { l:"All Chrome Pages",  a:()=>send("navigate",{url:"chrome://about/"}) },
    ],
    Theme: "THEME_MENU",
  };

  Object.entries(MENUS).forEach(([name, items]) => {
    const mi = tx("div", "mi", name); menuBar.appendChild(mi);
    const dd = el("div", "dd"); mi.appendChild(dd);
    if (items === "THEME_MENU") buildThemeDD(dd);
    else if (items === "EXT_MENU") buildExtDD(dd);
    else buildItems(dd, items);
    mi.addEventListener("click", (e) => {
      e.stopPropagation();
      if (dd.classList.contains("show")) closeMenus();
      else { closeMenus(); dd.classList.add("show"); mi.classList.add("on"); menuOpen = name; }
    });
    mi.addEventListener("mouseenter", () => {
      if (menuOpen && menuOpen !== name) { closeMenus(); dd.classList.add("show"); mi.classList.add("on"); menuOpen = name; }
    });
  });

  const pgTitle = tx("div", "pg-title", document.title || location.hostname);
  menuBar.appendChild(pgTitle);

  function buildItems(dd, items) {
    items.forEach(it => {
      if (it.s) { dd.appendChild(el("div","ds")); return; }
      if (it.h) { dd.appendChild(tx("div","dh",it.h)); return; }
      const di = el("div","di");
      di.appendChild(tx("span",null,it.l));
      if (it.k) di.appendChild(tx("span","dk",it.k));
      di.addEventListener("click", e => { e.stopPropagation(); closeMenus(); it.a?.(); });
      dd.appendChild(di);
    });
  }

  function buildExtDD(dd) {
    dd.innerHTML = "";
    const m = tx("div","di","Manage Extensions…");
    m.addEventListener("click", e => { e.stopPropagation(); closeMenus(); send("navigate",{url:"chrome://extensions/"}); });
    dd.appendChild(m); dd.appendChild(el("div","ds"));
    const ld = tx("div","dh","Loading…"); dd.appendChild(ld);
    chrome.runtime.sendMessage({action:"get-extensions"}, r => {
      if (!r?.extensions) return; ld.remove();
      if (!r.extensions.length) { dd.appendChild(tx("div","dh","No extensions")); return; }
      r.extensions.forEach(ext => {
        const di = el("div","di");
        const dot = el("span");
        dot.style.cssText = "width:8px;height:8px;border-radius:50%;background:"+(ext.enabled?"#0a0":"#a00")+";flex-shrink:0;margin-right:5px;display:inline-block";
        di.appendChild(dot); di.appendChild(tx("span",null,ext.name));
        if (ext.optionsUrl) di.addEventListener("click", e => { e.stopPropagation(); closeMenus(); send("navigate",{url:ext.optionsUrl}); });
        dd.appendChild(di);
      });
    });
  }

  function buildThemeDD(dd) {
    dd.innerHTML = "";
    const names = Object.keys(ALL_THEMES).sort();
    const pop = ["Default","Solaris","HPVue","NorthernSky","Neptune","DarkBlue","Crimson","Broica","BroicaMod","Alpine","Charcoal","Golden","Desert","Chocolate","Ocean","Chicago95","Irix","DEC"];
    const cats = {Popular:[],Dark:[],Blue:[],Warm:[],Other:[]};
    names.forEach(n => {
      if (pop.includes(n)) cats.Popular.push(n);
      else if (/dark|black|charcoal|night/i.test(n)) cats.Dark.push(n);
      else if (/blue|sky|ocean|neptune|sea|polar|soft/i.test(n)) cats.Blue.push(n);
      else if (/brown|choc|cocoa|sand|wheat|walnut|cinnamon|terra|desert|gold|mustard|orange|crimson|red|wine|cabernet|autumn/i.test(n)) cats.Warm.push(n);
      else cats.Other.push(n);
    });
    Object.entries(cats).forEach(([cat,list]) => {
      if (!list.length) return;
      dd.appendChild(tx("div","dh",cat));
      list.forEach(n => {
        const di = el("div","di"), sw = el("span");
        sw.style.cssText = "display:inline-block;width:12px;height:12px;border:1px solid #000;margin-right:5px;background:"+ALL_THEMES[n].bg_gen+";flex-shrink:0";
        di.appendChild(sw);
        const lb = tx("span",null,n); if (n===themeName) lb.style.fontWeight="bold";
        di.appendChild(lb);
        di.addEventListener("click", e => { e.stopPropagation(); closeMenus(); switchTheme(n); });
        dd.appendChild(di);
      });
    });
  }


  /* ─── 2. TAB BAR (= app task bar) ─── */
  const tabBar = el("div", "tb"); top.appendChild(tabBar);


  /* ─── 3. NAV TOOLBAR ─── */
  const navBar = el("div", "nt"); top.appendChild(navBar);
  const btnEls = {};
  function mkBtn(k) {
    const d = BTNS[k], b = el("div","nb"); b.title = d.tip; b.dataset.btn = k;
    const img = el("img"); img.src = ico(d.icon); b.appendChild(img);
    b.addEventListener("click", d.act); btnEls[k] = b; return b;
  }
  ["back","forward","reload","stop","home"].forEach(k => navBar.appendChild(mkBtn(k)));
  navBar.appendChild(el("div","ns"));

  const addrBar = el("div","ab"); navBar.appendChild(addrBar);
  addrBar.appendChild(tx("span","lbl","URL"));
  const urlIn = el("input","loc"); urlIn.type="text"; urlIn.value=location.href; urlIn.spellcheck=false;
  urlIn.addEventListener("keydown", e => { if(e.key==="Enter"){e.preventDefault();goURL(urlIn.value.trim())} });
  urlIn.addEventListener("focus", () => urlIn.select());
  addrBar.appendChild(urlIn);
  const goBtn = tx("button","go","Go");
  goBtn.addEventListener("click", () => goURL(urlIn.value.trim()));
  addrBar.appendChild(goBtn);

  navBar.appendChild(el("div","ns"));
  ["newTab","bookmarks","history","downloads","print","settings","zoomIn","zoomOut"].forEach(k => navBar.appendChild(mkBtn(k)));

  const throb = el("div","throb"); throb.title = "Home";
  const tImg = el("img"); tImg.src = ico("globe-24.png"); throb.appendChild(tImg);
  throb.addEventListener("click", () => send("go-home"));
  navBar.appendChild(throb);


  /* ─── 4. FIND BAR ─── */
  const findBar = el("div","fb"); top.appendChild(findBar);
  findBar.appendChild(tx("span","fl","Find:"));
  const fIn = el("input"); fIn.type="text"; findBar.appendChild(fIn);
  ["Next","Prev","Close"].forEach((l,i) => {
    const b = tx("button",null,l);
    b.addEventListener("click", () => { if(i===2) toggleFind(false); else doFind(i===1); });
    findBar.appendChild(b);
  });
  fIn.addEventListener("keydown", e => { if(e.key==="Enter") doFind(e.shiftKey); if(e.key==="Escape") toggleFind(false); });


  /* ─── 5. STATUS BAR ─── */
  const bot = el("div","bot"); shadow.appendChild(bot);
  const sbar = el("div","sb"); bot.appendChild(sbar);
  const stxt = tx("div","st","Done"); sbar.appendChild(stxt);
  const pt = el("div","pt"); const pf = el("div","pf"); pt.appendChild(pf); sbar.appendChild(pt);
  const szR = tx("div","sz","Ready"); sbar.appendChild(szR);


  /* ══════════════════════════════════════════════════════════════════
     CORE FUNCTIONS
     ══════════════════════════════════════════════════════════════════ */

  function closeMenus() {
    shadow.querySelectorAll(".dd.show").forEach(d => d.classList.remove("show"));
    shadow.querySelectorAll(".mi.on").forEach(m => m.classList.remove("on"));
    menuOpen = null;
  }
  function focusAddr() { urlIn.focus(); urlIn.select(); }
  function goURL(url) {
    if (!url) return;
    if (!/^[\w-]+:/.test(url))
      url = /^[\w.-]+\.\w{2,}(\/|$)/.test(url) ? "https://"+url : "https://www.google.com/search?q="+encodeURIComponent(url);
    send("navigate-direct", { url });
  }
  function toggleFind(show) {
    findVis = show !== undefined ? show : !findVis;
    findBar.classList.toggle("show", findVis);
    if (findVis) { fIn.focus(); fIn.select(); }
    refreshLayout();
  }
  function doFind(back) { lastFind = fIn.value; if (lastFind) window.find(lastFind, false, back, true); }

  function setLoading(ld) {
    throb.classList.toggle("spin", ld);
    pf.style.width = ld ? "60%" : "0";
    stxt.textContent = ld ? "Loading…" : "Done";
    szR.textContent = ld ? "…" : "Ready";
    if (!ld) { pf.style.width = "100%"; setTimeout(() => { pf.style.width = "0"; }, 400); }
  }

  function applyVis() {
    menuBar.classList.toggle("hidden", !cfg.menuBar);
    tabBar.classList.toggle("hidden", !cfg.tabBar);
    navBar.classList.toggle("hidden", !cfg.toolbar);
    bot.classList.toggle("hidden", !cfg.statusBar);
    addrBar.style.display = cfg.addressBar ? "flex" : "none";
    Object.keys(BTNS).forEach(k => { if (btnEls[k]) btnEls[k].classList.toggle("hidden", !cfg.btns[k]); });
  }
  function refreshLayout() {
    const t = topH(), b = cfg.statusBar ? SH : 0;
    document.documentElement.style.setProperty("margin-top", t+"px", "important");
    document.documentElement.style.setProperty("padding-bottom", b+"px", "important");
  }
  function saveCfg() { try { chrome.storage.local.set({ rusty_cfg: cfg }); } catch(_){} }
  function loadCfg(cb) {
    try {
      chrome.storage.local.get("rusty_cfg", r => {
        if (r?.rusty_cfg) {
          cfg = { ...DEF_CFG, ...r.rusty_cfg, btns:{ ...DEF_CFG.btns, ...(r.rusty_cfg.btns||{}) } };
          if (cfg.theme && ALL_THEMES[cfg.theme]) applyTheme(cfg.theme);
        }
        cb();
      });
    } catch(_){ cb(); }
  }


  /* ─── Tab (App) Rendering ─── */

  let renderQ = false;
  function scheduleRender() {
    if (renderQ) return;
    renderQ = true;
    requestAnimationFrame(() => { renderQ = false; renderApps(); });
  }

  function renderApps() {
    const frag = document.createDocumentFragment();

    allApps.forEach(app => {
      const isMe = app.windowId === myWindowId;
      const t = el("div", "tab" + (isMe ? " act" : ""));
      t.title = (app.title || "New Tab") + "\n" + (app.url || "");

      const icon = el("img", "tab-ico");
      icon.src = app.favIconUrl || ico("globe-24.png");
      icon.onerror = () => { icon.src = ico("globe-24.png"); };
      t.appendChild(icon);

      t.appendChild(tx("span", "tab-tit", app.title || "New Tab"));

      const x = tx("div", "tab-x", "×");
      x.title = "Close app";
      x.addEventListener("click", e => { e.stopPropagation(); send("close-tab", { windowId: app.windowId }); });
      t.appendChild(x);

      t.addEventListener("click", () => {
        if (!isMe) send("switch-tab", { windowId: app.windowId });
      });
      t.addEventListener("contextmenu", e => { e.preventDefault(); e.stopPropagation(); showTabCtx(e.clientX, e.clientY, app); });

      frag.appendChild(t);
    });

    const newBtn = tx("div", "tab-new", "+");
    newBtn.title = "New App (Ctrl+T)";
    newBtn.addEventListener("click", () => send("new-tab"));
    frag.appendChild(newBtn);

    tabBar.innerHTML = "";
    tabBar.appendChild(frag);
  }


  /* ─── Tab Context Menu ─── */

  function showTabCtx(x, y, app) {
    hideTabCtx();
    const m = el("div", "tabctx"); tabCtxMenu = m;
    m.style.left = x+"px"; m.style.top = y+"px";
    const items = [
      { l:"New App",       a:()=>send("new-tab") },
      { l:"Duplicate App", a:()=>send("duplicate-tab",{url:app.url}) },
      { s:1 },
      { l:"Close App",       a:()=>send("close-tab",{windowId:app.windowId}) },
      { l:"Close Other Apps", a:()=>{ allApps.forEach(a => { if(a.windowId!==app.windowId) send("close-tab",{windowId:a.windowId}); }); } },
    ];
    items.forEach(it => {
      if (it.s) { m.appendChild(el("div","ds")); return; }
      const di = el("div","di"); di.appendChild(tx("span",null,it.l));
      di.addEventListener("click", e => { e.stopPropagation(); hideTabCtx(); it.a(); });
      m.appendChild(di);
    });
    shadow.appendChild(m);
  }
  function hideTabCtx() { if (tabCtxMenu) { tabCtxMenu.remove(); tabCtxMenu = null; } }


  /* ─── Customize Menu ─── */

  function showCust(x, y) {
    hideCust();
    const m = el("div","ctx"); custMenu = m;
    m.appendChild(tx("div","ct","Bars"));
    [{k:"menuBar",l:"Menu Bar"},{k:"tabBar",l:"App Bar"},{k:"toolbar",l:"Navigation"},{k:"addressBar",l:"Address Bar"},{k:"statusBar",l:"Status Bar"}].forEach(it => {
      const r = el("div","ch"), ck = tx("div","ck",cfg[it.k]?"✓":"");
      r.appendChild(ck); r.appendChild(tx("span",null,it.l));
      r.addEventListener("click", () => { cfg[it.k]=!cfg[it.k]; ck.textContent=cfg[it.k]?"✓":""; saveCfg(); applyVis(); refreshLayout(); });
      m.appendChild(r);
    });
    m.appendChild(el("div","cs")); m.appendChild(tx("div","ct","Buttons"));
    Object.entries(BTNS).forEach(([k,d]) => {
      const r = el("div","ch"), ck = tx("div","ck",cfg.btns[k]?"✓":"");
      r.appendChild(ck); r.appendChild(tx("span",null,d.tip));
      r.addEventListener("click", () => { cfg.btns[k]=cfg.btns[k]?0:1; ck.textContent=cfg.btns[k]?"✓":""; saveCfg(); applyVis(); });
      m.appendChild(r);
    });
    m.appendChild(el("div","cs"));
    const rst = el("div","ch"); const rl = tx("span",null,"↺ Reset to Defaults"); rl.style.fontWeight="bold";
    rst.appendChild(rl);
    rst.addEventListener("click", () => { cfg=JSON.parse(JSON.stringify(DEF_CFG)); cfg.theme=themeName; saveCfg(); applyVis(); refreshLayout(); hideCust(); });
    m.appendChild(rst);
    m.style.left=(x||40)+"px"; m.style.top=(y||MH+4)+"px";
    shadow.appendChild(m);
  }
  function hideCust() { if (custMenu) { custMenu.remove(); custMenu = null; } }


  /* ─── Theme Switching ─── */

  function switchTheme(name) {
    if (!ALL_THEMES[name]) return;
    applyTheme(name); cfg.theme=name; saveCfg(); buildCSS();
    shadow.querySelectorAll(".mi").forEach(mi => {
      if (mi.textContent.startsWith("Theme")) {
        const dd = mi.querySelector(".dd"); if (dd) buildThemeDD(dd);
      }
    });
  }


  /* ══════════════════════════════════════════════════════════════════
     EVENTS
     ══════════════════════════════════════════════════════════════════ */

  chrome.runtime.onMessage.addListener(m => {
    if (m.type === "apps-update") {
      allApps = m.apps || [];
      myWindowId = m.currentWindowId;
      scheduleRender();
      if (m.currentTab) {
        if (m.currentTab.url && document.activeElement !== urlIn) urlIn.value = m.currentTab.url;
        setLoading(m.currentTab.status === "loading");
      }
    }
  });

  setTimeout(() => send("get-state"), 200);

  /* Link hover → status */
  document.addEventListener("mouseover", e => { const a=e.target.closest?.("a[href]"); if(a) stxt.textContent=a.href; }, true);
  document.addEventListener("mouseout",  e => { const a=e.target.closest?.("a[href]"); if(a) stxt.textContent="Done"; }, true);

  /* Title observer */
  try {
    new MutationObserver(() => { pgTitle.textContent = document.title || location.hostname; })
      .observe(document.querySelector("title")||document.head||document.documentElement, {childList:true,subtree:true,characterData:true});
  } catch(_){}

  /* URL change (SPA) */
  let lastHref = location.href;
  const chkURL = () => { if(location.href!==lastHref){lastHref=location.href;urlIn.value=location.href} };
  new MutationObserver(chkURL).observe(document.body||document.documentElement,{childList:true,subtree:true});
  window.addEventListener("popstate", chkURL);
  window.addEventListener("hashchange", chkURL);

  /* Page lifecycle */
  setLoading(document.readyState !== "complete");
  window.addEventListener("load", () => setLoading(false));

  /* Keyboard shortcuts */
  document.addEventListener("keydown", e => {
    const c = e.ctrlKey||e.metaKey;
    if (c && e.key==="l") { e.preventDefault(); focusAddr(); }
    if (c && e.key==="f") { e.preventDefault(); toggleFind(true); }
    if (c && e.key==="t") { e.preventDefault(); send("new-tab"); }
    if (c && e.key==="w") { e.preventDefault(); send("close-tab"); }
    if (c && e.key==="n") { e.preventDefault(); send("new-window"); }
    if (c && e.shiftKey && e.key==="N") { e.preventDefault(); send("new-incognito"); }
    if (c && e.key==="d") { e.preventDefault(); send("add-bookmark",{title:document.title,url:location.href}); }
    if (c && e.key==="h") { e.preventDefault(); send("navigate",{url:"chrome://history/"}); }
    if (c && e.key==="j") { e.preventDefault(); send("navigate",{url:"chrome://downloads/"}); }
    if (e.key==="F5") { e.preventDefault(); send(e.shiftKey?"hard-reload":"reload"); }
    if (e.key==="Escape") { closeMenus(); hideCust(); hideTabCtx(); if(findVis) toggleFind(false); }
    if (e.altKey && e.key==="ArrowLeft") { e.preventDefault(); send("go-back"); }
    if (e.altKey && e.key==="ArrowRight") { e.preventDefault(); send("go-forward"); }
  }, true);

  /* Click-away */
  shadow.addEventListener("click", e => {
    if (!e.target.closest(".mi")) closeMenus();
    if (!e.target.closest(".ctx")) hideCust();
    if (!e.target.closest(".tabctx")) hideTabCtx();
  });

  /* Right-click → customize */
  top.addEventListener("contextmenu", e => {
    if (!e.target.closest(".tab") && !e.target.closest(".tabctx")) {
      e.preventDefault(); e.stopPropagation(); showCust(e.clientX, e.clientY);
    }
  });


  /* ══════════════════════════════════════════════════════════════════
     INIT
     ══════════════════════════════════════════════════════════════════ */

  loadCfg(() => { buildCSS(); applyVis(); refreshLayout(); renderApps(); });
})();
