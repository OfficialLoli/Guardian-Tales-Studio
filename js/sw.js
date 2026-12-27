// GTStudio. Each Pages project owns only the cache under its own scope.
const root = self.registration.scope;
const name = "gtstudio-v1:" + root;
const metadata = root + "cache-manifest.json";
const openCache = () => caches.open(name);
const urlFor = (path, hash) => root + path + "?gt=" + hash;
const hex = async bytes => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
  b => b.toString(16).padStart(2, "0")).join("");

self.addEventListener("install", event => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));

let state, checking;
async function sync() {
  const cache = await openCache();
  if (!state) state = await (await cache.match(metadata))?.json();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), state ? 2500 : 6000);
  try {
    const options = {cache:"no-cache", signal:controller.signal};
    const check = await fetch(root + "cache-version.json", options);
    if (!check.ok) return;
    const version = await check.json();
    if (version === state?.version || !/^[a-f0-9]{64}$/.test(version)) return;
    const response = await fetch(metadata + "?v=" + version, options);
    if (!response.ok) return;
    const data = await response.arrayBuffer();
    if (await hex(data) !== version) return;
    const files = JSON.parse(new TextDecoder().decode(data));
    if (!files["index.html"] || !files["js/start.js"]) return;
    state = {version, files};
    await cache.put(metadata, new Response(JSON.stringify(state)));
    // Keep unchanged files, including those from infrequently visited sections.
    const keep = new Set([metadata]);
    for (const [path, hash] of Object.entries(files)) keep.add(urlFor(path, hash));
    const keys = await cache.keys();
    await Promise.all(keys.filter(key => !keep.has(key.url)).map(key => cache.delete(key)));
  } finally {
    clearTimeout(timer);
  }
}

async function versions(navigation) {
  if (!checking && (navigation || !state)) {
    checking = sync().catch(() => {}).finally(() => { checking = null; });
  }
  await checking;
  return state?.files;
}

// Audio players often request a byte range even for a short voice line.
async function mediaRange(response, start, end) {
  // Start playback while the full file is being saved in the background.
  const length = Number(response.headers.get("Content-Length"));
  if (start === 0 && !end && length > 0 && !response.headers.has("Content-Encoding")) {
    const headers = new Headers(response.headers);
    headers.set("Content-Range", "bytes 0-" + (length-1) + "/" + length);
    headers.set("Accept-Ranges", "bytes");
    return new Response(response.body, {status:206, headers});
  }
  const blob = await response.blob();
  const last = end ? Math.min(Number(end), blob.size - 1) : blob.size - 1;
  if (start > last) return new Response(null, {status:416, headers:{"Content-Range":"bytes */"+blob.size}});
  return new Response(blob.slice(start, last + 1), {status:206, headers:{
    "Content-Type":blob.type, "Accept-Ranges":"bytes",
    "Content-Range":`bytes ${start}-${last}/${blob.size}`, "Content-Length":last-start+1
  }});
}

async function serve(event, path) {
  const req = event.request;
  const files = await versions(req.mode === "navigate" && req.destination === "document");
  const hash = files?.[path];
  if (typeof hash !== "string") return fetch(req);
  const key = urlFor(path, hash);
  const cache = await openCache();
  let response = await cache.match(key);
  const range = req.headers.get("Range")?.match(/^bytes=(\d+)-(\d*)$/i);
  if (!response) {
    if (req.method === "HEAD") return fetch(req);
    response = await fetch(key, {cache:"no-store", credentials:"same-origin"});
    if (response.status !== 200 || response.redirected) return fetch(req);
    // Never persist an error page or a file from a partially propagated release.
    const copy = response.clone();
    event.waitUntil((async () => {
      if (await hex(await copy.clone().arrayBuffer()) === hash && state.files[path] === hash)
        await cache.put(key, copy);
    })().catch(() => {}));
  }
  if (req.method === "HEAD") return new Response(null, {headers:response.headers});
  return range ? mediaRange(response, Number(range[1]), range[2]) : response;
}

// Only pictures actually requested by the news and comic viewers. Revalidate
// after a short interval, and bound storage separately from core assets.
const external = name + ":images";
async function picture(event) {
  const url = event.request.url;
  const cache = await caches.open(external);
  const saved = await cache.match(url);
  if (saved && Date.now() - Number(saved.headers.get("X-GT-Time")) < 3600000) return saved;
  try {
    const r = await fetch(url, {credentials:"omit", cache:"no-cache"});
    if (r.status === 404) { await cache.delete(url); return r; }
    if (!r.ok) return saved || r;
    if (r.headers.get("Content-Type")?.startsWith("image/")) {
      const headers = new Headers(r.headers);
      headers.set("X-GT-Time", String(Date.now()));
      const copy = new Response(r.clone().body, {headers});
      event.waitUntil((async () => {
        await cache.put(url, copy);
        const keys = await cache.keys();
        await Promise.all(keys.slice(0, Math.max(0, keys.length - 48)).map(k => cache.delete(k)));
      })().catch(() => {}));
    }
    return r;
  } catch {
    return saved || fetch(event.request);
  }
}

self.addEventListener("fetch", event => {
  const req = event.request;
  const url = new URL(req.url);
  if (!["GET","HEAD"].includes(req.method) || req.headers.has("Authorization")) return;
  if (!url.href.startsWith(root)) {
    if (req.destination === "image" && url.origin === "https://raw.githubusercontent.com" &&
        /^\/OfficialLoli\/(ComicsGT_RUS|NewsGT_RU)\/main\//.test(url.pathname))
      event.respondWith(picture(event).catch(() => fetch(req)));
    return;
  }
  const range = req.headers.get("Range");
  const movie = url.pathname.startsWith(new URL("lore/video/",root).pathname);
  if (range && ((!movie && req.destination !== "audio") || !/^bytes=\d+-\d*$/i.test(range))) return;
  const relative = url.pathname.slice(new URL(root).pathname.length);
  const path = relative.split("/").map(part => encodeURIComponent(decodeURIComponent(part))
    .replace(/[!'()*]/g, c => "%" + c.charCodeAt(0).toString(16).toUpperCase())).join("/") || "index.html";
  if (["sw.js","cache-version.json","cache-manifest.json"].includes(path)) return;
  event.respondWith(serve(event, path).catch(() => fetch(req)));
});
