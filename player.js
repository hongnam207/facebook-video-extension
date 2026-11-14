let enabled = false;
let status = "";
let recording;
let lastPlayed;
const attempted = new WeakMap();
const detected = new WeakMap();
let scanTimer;
const checkedReelScripts = new WeakMap();
let reelSource;

function findReelSource() {
  const id = reelVideoId(location.pathname);
  if (!id) {
    reelSource = undefined;
    return;
  }
  if (reelSource?.id === id) return reelSource.media;
  reelSource = undefined;
  for (const script of document.querySelectorAll('script[type="application/json"]')) {
    const raw = script.textContent;
    if (!raw.includes(id) || !/progressive_urls|playable_url|browser_native_(hd|sd)_url/.test(raw)) continue;
    if (checkedReelScripts.get(script) === id) continue;
    checkedReelScripts.set(script, id);
    let data;
    try {
      data = JSON.parse(raw);
    } catch {
      continue;
    }
    const media = reelFile(data, id);
    if (media) {
      reelSource = { id, media };
      return media;
    }
  }
}

let reportedReel;

async function reportReel(force = false) {
  const media = findReelSource();
  if (!media || (!force && reportedReel === reelSource)) return;
  const reel = reelSource;
  reportedReel = reel;
  try {
    const result = await chrome.runtime.sendMessage({
      type: "found-reel", url: media.url.href, reelId: reel.id
    });
    if (result?.found) return;
  } catch {
    // A reload can disconnect the content script before this report reaches Chrome.
  }
  if (reportedReel === reel) reportedReel = undefined;
}

function scanPlayers() {
  scanTimer = undefined;
  reportReel();
  for (const video of document.querySelectorAll("video")) {
    if (video.mediaKeys) continue;
    const source = video.currentSrc || video.src || video.querySelector("source[src]")?.src;
    const media = directVideo(source);
    if (!media || detected.get(video) === source) continue;
    detected.set(video, source);
    chrome.runtime.sendMessage({ type: "found-video", url: media.url.href }).catch(() => {
      if (detected.get(video) === source) detected.delete(video);
    });
  }
}

function scheduleScan() {
  if (scanTimer === undefined) scanTimer = setTimeout(scanPlayers, 100);
}

new MutationObserver((records) => {
  if (records.some(({ type, target, addedNodes }) => type === "attributes" ?
    target.matches("video, video source") :
    [...addedNodes].some((node) => node instanceof Element &&
      (node.matches('video, video source, script[type="application/json"]') ||
        node.querySelector('video, script[type="application/json"]'))))) scheduleScan();
}).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ["src"] });
document.addEventListener("loadedmetadata", scheduleScan, true);
window.addEventListener("popstate", () => {
  document.querySelectorAll("video").forEach((video) => detected.delete(video));
  scheduleScan();
});
scheduleScan();

chrome.storage.local.get({ enabled: false }).then((settings) => {
  enabled = settings.enabled;
  if (enabled) handlePlayback();
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local" || !changes.enabled) return;
  enabled = changes.enabled.newValue === true;
  if (enabled) handlePlayback();
});

document.addEventListener("playing", (event) => {
  if (!(event.target instanceof HTMLVideoElement)) return;
  lastPlayed = event.target;
  if (enabled && document.visibilityState === "visible") saveVideo(event.target, true);
}, true);

document.addEventListener("visibilitychange", () => {
  if (enabled) handlePlayback();
});

function visiblePlayer() {
  const visible = [...document.querySelectorAll("video")].filter((video) => {
    const rect = video.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 && rect.bottom > 0 &&
      rect.right > 0 && rect.top < innerHeight && rect.left < innerWidth;
  });
  return visible.find((video) => video === lastPlayed && !video.paused && !video.ended) ??
    visible.find((video) => !video.paused && !video.ended) ??
    visible.find((video) => video === lastPlayed) ?? visible[0];
}

function handlePlayback() {
  const video = visiblePlayer();
  if (video && !video.paused && !video.ended && document.visibilityState === "visible") {
    saveVideo(video, true);
  }
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message?.type === "video-status") {
    scheduleScan();
    respond({ status, recording: Boolean(recording) });
  } else if (message?.type === "rescan-reel") {
    reportReel(true).then(() => respond({ ready: true }));
    return true;
  } else if (message?.type === "stop-video") {
    recording?.stop();
    respond({ status, recording: Boolean(recording) });
  } else if (message?.type === "save-video") {
    const video = visiblePlayer();
    if (!video) {
      respond({ status: "Hãy mở video trong tab này." });
      return;
    }
    saveVideo(video, false).then(() => respond({ status, recording: Boolean(recording) }));
    return true;
  }
});

async function saveVideo(video, automatic) {
  const source = video.currentSrc || video.src;
  if (automatic && attempted.get(video) === source) return;
  const reel = video === visiblePlayer() && findReelSource();
  const media = directVideo(source) || reel;
  if (!media && recording) return;
  if (video.mediaKeys) {
    status = "Trình phát đang dùng nội dung được bảo vệ.";
    return;
  }

  try {
    if (media) {
      attempted.set(video, source);
      const result = await chrome.runtime.sendMessage({
        type: reel === media ? "download-reel" : "download-video",
        url: media.url.href, automatic, reelId: reel === media ? reelSource.id : undefined
      });
      status = result.status;
      if (result.id === undefined && attempted.get(video) === source) attempted.delete(video);
      return;
    }
    if (video.paused || video.ended || video.readyState < 2) {
      status = "Hãy phát video trước khi lưu bản ghi.";
      return;
    }
    if (video.srcObject || (!Number.isFinite(video.duration) && !reelVideoId(location.pathname))) {
      status = "Trình phát chưa cung cấp tệp hoặc luồng video có thể lưu.";
      return;
    }
    startRecording(video);
    attempted.set(video, source);
  } catch {
    if (attempted.get(video) === source) attempted.delete(video);
    status = "Chrome không đọc được luồng video từ trình phát này.";
  }
}

function startRecording(video) {
  const stream = video.captureStream();
  const tracks = stream.getTracks();
  const [picture] = stream.getVideoTracks();
  if (!picture || picture.muted || picture.readyState !== "live") {
    tracks.forEach((track) => track.stop());
    throw new Error("Video track is unavailable");
  }

  let recorder;
  try {
    recorder = new MediaRecorder(stream, { mimeType: "video/webm" });
    recorder.start(1000);
  } catch (error) {
    tracks.forEach((track) => track.stop());
    throw error;
  }

  const chunks = [];
  let size = 0;
  let failed = false;
  const stop = () => {
    if (recorder.state !== "inactive") recorder.stop();
  };
  recording = { stop };
  status = "Đang ghi WebM từ thời điểm hiện tại. Giữ tab mở.";

  recorder.addEventListener("dataavailable", ({ data }) => {
    if (!data.size) return;
    chunks.push(data);
    size += data.size;
    if (size >= 256 * 1024 * 1024) stop();
  });
  recorder.addEventListener("error", () => {
    failed = true;
    stop();
  });
  recorder.addEventListener("stop", () => {
    observer.disconnect();
    listeners.abort();
    tracks.forEach((track) => track.stop());
    recording = undefined;
    if (failed || !size) {
      attempted.delete(video);
      status = "Không tạo được bản ghi từ trình phát.";
      return;
    }
    const url = URL.createObjectURL(new Blob(chunks, { type: recorder.mimeType }));
    const link = document.createElement("a");
    link.href = url;
    const site = /(^|\.)messenger\.com$/i.test(location.hostname) ||
      location.pathname.startsWith("/messages") ? "messenger" : "facebook";
    link.download = videoFilename(site, "webm");
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    status = size >= 256 * 1024 * 1024 ?
      "Đã lưu phần ghi được khi chạm giới hạn 256 MiB." :
      "Đã gửi bản ghi WebM đến Chrome.";
  });

  const listeners = new AbortController();
  for (const event of ["ended", "emptied", "seeking", "pause"]) {
    video.addEventListener(event, stop, { signal: listeners.signal });
  }
  picture.addEventListener("ended", stop, { signal: listeners.signal });
  picture.addEventListener("mute", stop, { signal: listeners.signal });
  const observer = new MutationObserver(() => {
    if (!video.isConnected) stop();
  });
  observer.observe(document, { childList: true, subtree: true });
}
