const siteHost = /(^|\.)(facebook\.com|messenger\.com)$/i;
const mediaHost = /(^|\.)(facebook\.com|messenger\.com|fbcdn\.net|fbsbx\.com)$/i;

function directVideo(value, contentType) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password ||
        !mediaHost.test(url.hostname) || url.port ||
        url.searchParams.has("bytestart") || url.searchParams.has("byteend") ||
        /\.(m4s|m3u8|mpd|cmfv|cmfa|ts)$/i.test(url.pathname)) {
      return null;
    }
    const mime = contentType?.split(";")[0].trim().toLowerCase();
    const formats = { "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov" };
    if (mime && !Object.hasOwn(formats, mime) && mime !== "application/octet-stream") return null;
    const extension = (Object.hasOwn(formats, mime) ? formats[mime] : undefined) ??
      url.pathname.match(/\.(mp4|webm|mov)$/i)?.[1].toLowerCase();
    if (extension) return { url, extension };
  } catch {
    return null;
  }
  return null;
}

function videoFilename(site, extension) {
  const date = new Date().toISOString().replace(/[:.]/g, "-");
  return `${site}-${date}.${extension}`;
}
