importScripts("background-shared.js", "reel.js");

const pending = new Set();
const recent = new Map();
const tabUpdates = new Map();
const captureLifetime = 15 * 60 * 1000;

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.url === chrome.runtime.getURL("popup.html") && Number.isInteger(message?.tabId)) {
    popupRequest(message).then(respond, () => respond({ status: "Không đọc hoặc tải được link video." }));
    return true;
  }
  if (!["download-video", "found-video", "download-reel", "found-reel"].includes(message?.type) ||
      !sender.tab || !sender.url ||
      !siteHost.test(new URL(sender.url).hostname)) return;

  const fromReel = message.type.endsWith("-reel");
  const page = new URL(sender.url);
  if (fromReel && (sender.frameId !== 0 || !/(^|\.)facebook\.com$/i.test(page.hostname) ||
      !/^\d+$/.test(message.reelId ?? ""))) return;
  if (fromReel) page.pathname = `/reel/${message.reelId}`;
  const media = directVideo(message.url, fromReel ? "video/mp4" : undefined);
  if (!media) {
    respond({ status: "Không nhận diện được tệp video." });
    return;
  }
  const task = message.type.startsWith("found-") ?
    remember(sender.tab.id, media, page.href, Date.now()) :
    downloadVideo(media, page.href, message.automatic);
  task.then((result) => respond(result ?? { found: true }), () => {
    respond({ status: "Chrome không thể bắt đầu tải tệp." });
  });
  return true;
});

const filters = ["facebook.com", "messenger.com", "fbcdn.net", "fbsbx.com"]
  .map((host) => `https://*.${host}/*`);

chrome.webRequest.onHeadersReceived.addListener((request) => {
  if (request.tabId < 0 || request.method !== "GET" || ![200, 206].includes(request.statusCode) ||
      !request.initiator || request.initiator === "null" ||
      !siteHost.test(new URL(request.initiator).hostname)) return;
  const contentType = request.responseHeaders?.find(({ name }) => name.toLowerCase() === "content-type");
  const media = directVideo(request.url, contentType?.value);
  if (media) {
    remember(request.tabId, media, request.initiator, request.timeStamp).catch(() => {});
  }
}, { urls: filters, types: ["media", "xmlhttprequest", "other"] }, ["responseHeaders"]);

function updateTab(tabId, update) {
  const previous = tabUpdates.get(tabId) ?? Promise.resolve();
  const next = previous.catch(() => {}).then(update);
  tabUpdates.set(tabId, next);
  const clear = () => {
    if (tabUpdates.get(tabId) === next) tabUpdates.delete(tabId);
  };
  next.then(clear, clear);
  return next;
}

function resetTab(tabId, timeStamp) {
  const key = `videos:${tabId}`;
  updateTab(tabId, async () => {
    if (timeStamp === undefined) await chrome.storage.session.remove(key);
    else await chrome.storage.session.set({ [key]: { timeStamp, items: [] } });
    await chrome.action.setBadgeText({ tabId, text: "" });
  }).catch(() => {});
}

chrome.tabs.onRemoved.addListener((tabId) => resetTab(tabId));
function clearOnNavigation(details) {
  if (details.frameId === 0) {
    const activeSite = siteHost.test(new URL(details.url).hostname);
    resetTab(details.tabId, activeSite ? details.timeStamp : undefined);
  }
}
const navigationFilter = { url: ["facebook.com", "messenger.com"].map((hostSuffix) => ({ hostSuffix })) };
chrome.webNavigation.onCommitted.addListener(clearOnNavigation);
chrome.webNavigation.onHistoryStateUpdated.addListener(clearOnNavigation, navigationFilter);

function remember(tabId, media, source, timeStamp) {
  const key = `videos:${tabId}`;
  return updateTab(tabId, async () => {
    const { [key]: state = { timeStamp: 0, items: [] } } = await chrome.storage.session.get(key);
    if (timeStamp < state.timeStamp) return;
    const id = media.url.origin + media.url.pathname;
    const items = state.items.filter((item) => item.id !== id && timeStamp - item.timeStamp < captureLifetime);
    items.unshift({ id, url: media.url.href, extension: media.extension, source, timeStamp });
    const kept = items.slice(0, 20);
    await chrome.storage.session.set({ [key]: { timeStamp: state.timeStamp, items: kept } });
    await chrome.action.setBadgeText({ tabId, text: String(kept.length) });
  });
}

async function popupRequest(message) {
  const key = `videos:${message.tabId}`;
  await tabUpdates.get(message.tabId);
  const { [key]: state } = await chrome.storage.session.get(key);
  const items = (state?.items ?? []).filter((item) => Date.now() - item.timeStamp < captureLifetime);
  if (message.type === "list-videos") {
    return { items: items.map(({ id, extension, timeStamp }) => ({ id, extension, timeStamp })) };
  }
  const item = items.find(({ id }) => id === message.id);
  if (message.type === "download-found" && item) {
    return downloadVideo({ url: new URL(item.url), extension: item.extension }, item.source, false);
  }
  return { status: "Link đã hết hạn hoặc trang đã thay đổi." };
}

async function downloadVideo(media, source, automatic) {
  const key = media.url.origin + media.url.pathname;
  if (pending.has(key)) return { status: "Video đang được gửi đến Chrome." };

  pending.add(key);
  try {
    const previousId = recent.get(key);
    if (automatic && previousId !== undefined) {
      const [previous] = await chrome.downloads.search({ id: previousId });
      if (previous && previous.state !== "interrupted" && previous.exists) {
        return { status: "Video đã có trong danh sách tải.", id: previousId };
      }
    }
    const page = new URL(source);
    const site = /(^|\.)messenger\.com$/i.test(page.hostname) ||
      page.pathname.startsWith("/messages") ? "messenger" : "facebook";
    const id = await chrome.downloads.download({
      url: media.url.href,
      filename: `Video-FB-Messenger/${videoFilename(site, media.extension)}`,
      conflictAction: "uniquify",
      saveAs: false
    });
    recent.delete(key);
    recent.set(key, id);
    if (recent.size > 200) recent.delete(recent.keys().next().value);
    return { status: "Đã gửi video vào danh sách tải của Chrome.", id };
  } finally {
    pending.delete(key);
  }
}
