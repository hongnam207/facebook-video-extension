function reelVideoId(path) {
  return path.match(/^\/reels?\/(\d+)\/?$/)?.[1];
}

function reelFile(data, reelId) {
  const stack = [[data, false]];
  while (stack.length) {
    const [node, parentMatches] = stack.pop();
    if (!node || typeof node !== "object") continue;
    const id = node.video_id ?? node.id;
    const matches = id == null ? parentMatches : String(id) === reelId;
    if (matches) {
      const progressive = Array.isArray(node.progressive_urls) ? node.progressive_urls : [];
      const sources = [
        ...progressive.filter((entry) => entry?.metadata?.quality === "HD"),
        ...progressive.filter((entry) => entry?.metadata?.quality !== "HD")
      ];
      for (const entry of sources) {
        if (entry?.failure_reason) continue;
        const file = directVideo(entry?.progressive_url, "video/mp4");
        if (file) return file;
      }
      for (const field of [
        "browser_native_hd_url", "playable_url_quality_hd",
        "browser_native_sd_url", "playable_url"
      ]) {
        const file = directVideo(node[field], "video/mp4");
        if (file) return file;
      }
    }
    for (const child of Object.values(node)) {
      if (child && typeof child === "object") stack.push([child, matches]);
    }
  }
  return null;
}
