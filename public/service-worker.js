// Opens the app from the device, without waiting for the network, and updates it in the
// background.
//
// Every version of the app is saved whole (its pages and all its JavaScript and CSS) in its
// own cache, and only becomes the current one once nothing is missing, so versions never mix.
// After a deployment the app opens one more time with the previous version while it downloads
// the new one. For that reason Convex functions have to keep working for the previous version
// of the app.
//
// The pages are saved without any content (`src/routes/_protected/route.tsx`) and only for
// somebody signed in. Signing out deletes every cache — see `src/lib/session/connect.ts`.
const CACHE_PREFIX = "cozybooks-version-";
const STATE_CACHE = "cozybooks-state";
const CURRENT_VERSION_KEY = "/current-version";

// One saved page per tab, since the html says which tab is active. The last one has none
// active, so it also opens every other page of somebody signed in.
const PAGES = ["/reading", "/finished", "/search", "/custom"];
const OTHER_PAGES = /^\/(custom|book|widget)(\/|$)/;

//
// Somebody signed in never sees the welcome page, so its address opens the app too, which
// then corrects the address (`src/client.tsx`).
const getSavedPage = (pathname) => {
    if (pathname === "/") return "/reading";

    const path = pathname.replace(/(.)\/$/, "$1");
    if (PAGES.includes(path)) return path;
    return OTHER_PAGES.test(path) ? "/custom" : undefined;
};

const getCurrentVersion = async () => {
    const response = await caches.match(CURRENT_VERSION_KEY, { cacheName: STATE_CACHE });
    return response?.text();
};

const savePage = async (cache, page, version) => {
    const response = await fetch(page, { cache: "no-store", headers: { "x-app-shell": "1" } });
    const html = await response.text();

    // A deployment can land between the manifest and the page.
    if (!response.ok || !html.includes(version)) throw new Error(`${page} is not from version ${version}`);
    if (!html.includes("data-signed-in")) throw new Error("Nobody is signed in");

    // A new response, because one that was redirected (`/search` adds its empty query) can't open
    // a page.
    await cache.put(page, new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } }));
};

const downloadNewVersion = async () => {
    const { version, assets } = await (await fetch("/asset-manifest.json", { cache: "no-store" })).json();
    const currentVersion = await getCurrentVersion();
    if (version === currentVersion) return;

    const name = CACHE_PREFIX + version;
    const cache = await caches.open(name);

    try {
        // The pages first: signed out they fail, and then there is nothing else to download.
        await Promise.all(PAGES.map((page) => savePage(cache, page, version)));
        await cache.addAll(assets);
    } catch (error) {
        await caches.delete(name);
        throw error;
    }

    // Signing out while it downloaded has deleted it.
    if (!(await caches.has(name))) return;

    const state = await caches.open(STATE_CACHE);
    await state.put(CURRENT_VERSION_KEY, new Response(version));

    // The previous version stays for the windows that are still using it.
    const usedCaches = [STATE_CACHE, name, CACHE_PREFIX + currentVersion];
    for (const other of await caches.keys()) if (!usedCaches.includes(other)) await caches.delete(other);

    if (!currentVersion) return;
    for (const client of await self.clients.matchAll()) client.postMessage("new-version");
};

let download;

// If it fails (no network, half way through a deployment) the next opening tries again.
const updateInBackground = () => {
    download ??= downloadNewVersion()
        .catch(() => {})
        .finally(() => {
            download = undefined;
        });

    return download;
};

const openPage = async (request, page) => {
    const currentVersion = await getCurrentVersion();
    const saved = currentVersion && (await caches.match(page, { cacheName: CACHE_PREFIX + currentVersion }));

    return saved || fetch(request);
};

self.addEventListener("install", (event) => {
    self.skipWaiting();
    event.waitUntil(updateInBackground());
});

self.addEventListener("activate", (event) => {
    event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
    const { request } = event;
    const { origin, pathname } = new URL(request.url);

    if (request.method !== "GET" || origin !== self.location.origin) return;

    if (request.mode === "navigate") {
        const page = getSavedPage(pathname);
        if (!page) return;

        event.respondWith(openPage(request, page));
        event.waitUntil(updateInBackground());
    } else if (pathname.startsWith("/assets/")) {
        event.respondWith(caches.match(request).then((asset) => asset || fetch(request)));
    }
});
