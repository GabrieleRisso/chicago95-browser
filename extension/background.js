/* ══════════════════════════════════════════════════════════════════════
   Rusty Chrome v7 — Background Service Worker
   ──────────────────────────────────────────────────────────────────────
   Architecture: INDIVIDUAL CHROME APPS
   • Every "tab" is its own popup window — a standalone Chrome app
   • The CDE content script on each page shows a unified task bar
   • Normal Chrome windows are absorbed: each tab → its own popup
   • If a site opens a new tab inside a popup, it's extracted to its own popup
   ══════════════════════════════════════════════════════════════════════ */

/* ─── Debounced broadcast ─── */
let _bcTimer = 0;
const scheduleBroadcast = (ms) => { clearTimeout(_bcTimer); _bcTimer = setTimeout(broadcastApps, ms || 80); };

/**
 * Broadcast the list of all Rusty Chrome app windows to every content script.
 * Each popup window = one "app" in the task bar.
 */
async function broadcastApps() {
  try {
    const wins = await chrome.windows.getAll({ populate: true });
    const appWins = wins.filter(w => w.type === "popup" || w.type === "app");
    if (!appWins.length) return;

    const apps = appWins.map(w => {
      const tab = (w.tabs || []).find(t => t.active) || (w.tabs || [])[0];
      return {
        windowId: w.id,
        tabId: tab?.id || 0,
        title: tab?.title || "New Tab",
        url: tab?.url || "",
        favIconUrl: tab?.favIconUrl || "",
        status: tab?.status || "complete",
        focused: w.focused,
      };
    });

    for (const win of appWins) {
      for (const tab of (win.tabs || [])) {
        try {
          chrome.tabs.sendMessage(tab.id, {
            type: "apps-update",
            apps,
            currentWindowId: win.id,
            currentTab: { id: tab.id, url: tab.url, title: tab.title, status: tab.status },
          });
        } catch (_) {}
      }
    }
  } catch (_) {}
}


/* ══════════════════════════════════════════════════════════════════════
   TAB EXTRACTION — one page per popup, always
   ══════════════════════════════════════════════════════════════════════ */

let extracting = false;

chrome.tabs.onCreated.addListener(async (newTab) => {
  if (extracting) { scheduleBroadcast(100); return; }

  await new Promise(r => setTimeout(r, 200));

  try {
    const win = await chrome.windows.get(newTab.windowId);
    if (win.type !== "popup" && win.type !== "app") return;

    const tabs = await chrome.tabs.query({ windowId: newTab.windowId });
    if (tabs.length <= 1) { scheduleBroadcast(60); return; }

    extracting = true;
    const fresh = await chrome.tabs.get(newTab.id);
    const url = fresh.pendingUrl || fresh.url || "chrome://newtab/";

    await chrome.windows.create({
      type: "popup", url,
      width: win.width || 1200, height: win.height || 800,
      left: (win.left || 50) + 30, top: (win.top || 50) + 30,
    });
    await chrome.tabs.remove(newTab.id);
  } catch (_) {}

  extracting = false;
  scheduleBroadcast(100);
});


/* ══════════════════════════════════════════════════════════════════════
   WINDOW ENFORCER — absorb normal windows into individual popups
   ══════════════════════════════════════════════════════════════════════ */

async function absorbNormals() {
  try {
    const wins = await chrome.windows.getAll({ populate: true });
    const normals = wins.filter(w => w.type === "normal");
    if (!normals.length) return;

    extracting = true;
    for (const win of normals) {
      for (const tab of (win.tabs || [])) {
        const url = tab.pendingUrl || tab.url;
        if (url && url !== "about:blank" && !url.startsWith("chrome-extension://")) {
          try {
            await chrome.windows.create({ type: "popup", url, width: 1200, height: 800 });
          } catch (_) {}
        }
      }
      try { await chrome.windows.remove(win.id); } catch (_) {}
    }
    extracting = false;
    scheduleBroadcast(200);
  } catch (_) { extracting = false; }
}

chrome.windows.onCreated.addListener(async (win) => {
  if (win.type === "popup" || win.type === "app") {
    scheduleBroadcast(120);
    return;
  }
  if (win.type === "normal") {
    await new Promise(r => setTimeout(r, 300));
    await absorbNormals();
  }
});

chrome.windows.onRemoved.addListener(() => scheduleBroadcast(150));
chrome.windows.onFocusChanged.addListener((winId) => {
  if (winId !== chrome.windows.WINDOW_ID_NONE) scheduleBroadcast(50);
});


/* ── Lifecycle events → broadcast ── */
chrome.tabs.onUpdated.addListener((_id, info) => {
  if (info.status || info.title || info.url || info.favIconUrl) scheduleBroadcast(60);
});
chrome.tabs.onActivated.addListener(() => scheduleBroadcast(30));
chrome.tabs.onRemoved.addListener(() => scheduleBroadcast(120));

/* ── Startup & Install ── */
chrome.runtime.onStartup.addListener(() => {
  setTimeout(absorbNormals, 500);
  setTimeout(absorbNormals, 1500);
  setTimeout(absorbNormals, 4000);
});
chrome.runtime.onInstalled.addListener(() => {
  setTimeout(absorbNormals, 500);
  setTimeout(absorbNormals, 2000);
  setTimeout(() => scheduleBroadcast(100), 1500);
});


/* ══════════════════════════════════════════════════════════════════════
   MESSAGE HANDLER — Chrome API proxy for CDE content scripts
   ══════════════════════════════════════════════════════════════════════ */

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  const tabId = sender.tab?.id;
  const winId = sender.tab?.windowId;

  (async () => {
    try {
      switch (msg.action) {

        /* ── Navigation (operates on current page in current window) ── */
        case "go-back":
          if (tabId) await chrome.tabs.goBack(tabId);
          break;
        case "go-forward":
          if (tabId) await chrome.tabs.goForward(tabId);
          break;
        case "reload":
          if (tabId) await chrome.tabs.reload(tabId);
          break;
        case "hard-reload":
          if (tabId) await chrome.tabs.reload(tabId, { bypassCache: true });
          break;
        case "go-home":
          if (tabId) await chrome.tabs.update(tabId, { url: "chrome://newtab/" });
          break;
        case "stop":
          if (tabId) try { chrome.tabs.sendMessage(tabId, { type: "stop-loading" }); } catch(_){}
          break;
        case "navigate":
        case "navigate-direct":
          if (tabId && msg.url) await chrome.tabs.update(tabId, { url: msg.url });
          break;

        /* ── App management (each "tab" = its own popup window) ── */
        case "new-tab": {
          extracting = true;
          const w = await chrome.windows.create({
            type: "popup",
            url: msg.url || "chrome://newtab/",
            width: 1200, height: 800,
          });
          extracting = false;
          sendResponse({ windowId: w.id });
          scheduleBroadcast(150);
        } break;

        case "new-window": {
          extracting = true;
          const w = await chrome.windows.create({
            type: "popup",
            url: msg.url || "chrome://newtab/",
            width: 1200, height: 800,
          });
          extracting = false;
          sendResponse({ windowId: w.id });
          scheduleBroadcast(150);
        } break;

        case "new-incognito":
          await chrome.windows.create({
            url: msg.url || undefined,
            incognito: true, type: "popup", width: 1200, height: 800,
          });
          break;

        case "close-tab":
        case "close-window": {
          const targetWin = msg.windowId || winId;
          if (targetWin) {
            try { await chrome.windows.remove(targetWin); } catch (_) {}
          }
        } break;

        case "switch-tab": {
          const targetWin = msg.windowId;
          if (targetWin) {
            await chrome.windows.update(targetWin, { focused: true });
          }
        } break;

        case "duplicate-tab": {
          if (msg.url || sender.tab?.url) {
            extracting = true;
            await chrome.windows.create({
              type: "popup",
              url: msg.url || sender.tab.url,
              width: 1200, height: 800,
            });
            extracting = false;
            scheduleBroadcast(150);
          }
        } break;

        case "mute-tab":
          if (msg.tabId != null) {
            const t = await chrome.tabs.get(msg.tabId);
            await chrome.tabs.update(msg.tabId, { muted: !t.mutedInfo?.muted });
          }
          break;

        /* ── Data ── */
        case "get-state":
          broadcastApps();
          break;

        case "get-bookmarks": {
          const tree = await chrome.bookmarks.getTree();
          sendResponse({ bookmarks: tree });
        } break;

        case "get-history": {
          const h = await chrome.history.search({
            text: msg.query || "", maxResults: msg.max || 50,
            startTime: Date.now() - 30 * 86400000,
          });
          sendResponse({ history: h });
        } break;

        case "get-top-sites": {
          const sites = await chrome.topSites.get();
          sendResponse({ sites });
        } break;

        case "get-downloads": {
          const dl = await chrome.downloads.search({ limit: 20, orderBy: ["-startTime"] });
          sendResponse({ downloads: dl });
        } break;

        case "get-extensions": {
          const exts = await chrome.management.getAll();
          sendResponse({ extensions: exts.filter(e => e.type === "extension") });
        } break;

        case "add-bookmark": {
          const bm = await chrome.bookmarks.create({
            title: msg.title || "Untitled",
            url: msg.url || sender.tab?.url || "",
          });
          sendResponse({ bookmark: bm });
        } break;
      }
    } catch (e) {
      console.warn("[Rusty Chrome bg]", msg.action, e.message);
    }
  })();
  return true;
});
