const automatic = document.querySelector("#automatic");
const save = document.querySelector("#save");
const stop = document.querySelector("#stop");
const statusLine = document.querySelector("#status");
const detectedLine = document.querySelector("#detected");
const links = document.querySelector("#links");
let listSignature;
let tabId;
let refreshing = false;

automatic.addEventListener("change", async () => {
  try {
    await chrome.storage.local.set({ enabled: automatic.checked });
  } catch {
    automatic.checked = !automatic.checked;
    statusLine.textContent = "Không lưu được cài đặt.";
  }
});
save.addEventListener("click", () => update("save-video"));
stop.addEventListener("click", () => update("stop-video"));

async function update(type = "video-status") {
  if (refreshing || tabId === undefined) return;
  if (type !== "video-status") delete statusLine.dataset.download;
  refreshing = true;
  try {
    if (type === "video-status") await refreshLinks();
    const result = await chrome.tabs.sendMessage(tabId, { type });
    save.disabled = result.recording === true;
    stop.hidden = !result.recording;
    statusLine.textContent = (type === "video-status" && statusLine.dataset.download ?
      statusLine.textContent : result.status) || statusLine.textContent ||
      "Phát video trên Facebook hoặc Messenger để bắt đầu.";
  } catch {
    save.disabled = true;
    stop.hidden = true;
    statusLine.textContent = "Mở hoặc tải lại tab Facebook hoặc Messenger.";
  } finally {
    refreshing = false;
  }
}

async function refreshLinks() {
  const { items = [] } = await chrome.runtime.sendMessage({ type: "list-videos", tabId });
  const signature = JSON.stringify(items.map(({ id, extension }) => [id, extension]));
  if (signature === listSignature) return;
  listSignature = signature;
  detectedLine.textContent = items.length ? `${items.length} link video đã tìm thấy` :
    "Chưa thấy link. Hãy mở video để Facebook hoặc Messenger nạp nguồn.";
  links.replaceChildren(...items.map(({ id, extension }, index) => {
    const button = document.createElement("button");
    button.textContent = `Tải video ${index + 1} · ${extension.toUpperCase()}`;
    button.addEventListener("click", async () => {
      button.disabled = true;
      statusLine.dataset.download = "true";
      try {
        const result = await chrome.runtime.sendMessage({ type: "download-found", tabId, id });
        statusLine.textContent = result.status;
      } catch {
        statusLine.textContent = "Không gửi được video vào danh sách tải.";
      } finally {
        button.disabled = false;
      }
    });
    return button;
  }));
}

async function init() {
  const [settings, [tab]] = await Promise.all([
    chrome.storage.local.get({ enabled: false }),
    chrome.tabs.query({ active: true, currentWindow: true })
  ]);
  automatic.checked = settings.enabled;
  tabId = tab?.id;
  if (tabId !== undefined) {
    await chrome.tabs.sendMessage(tabId, { type: "rescan-reel" }).catch(() => {});
  }
  await update();
  setInterval(update, 1000);
}

init().catch(() => {
  statusLine.textContent = "Không đọc được trạng thái tiện ích.";
});
