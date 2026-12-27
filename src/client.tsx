import { connectConvex, forgetUser } from "@/lib/session/connect";
import { prewarmShelves } from "@/convex/preload";
import { restoreSavedQueries } from "@/convex/savedQueries";
import { getUser, isSignedIn } from "@/lib/session/session";
import { Route as BookRoute } from "@/routes/_protected/book/$bookId";
import { Route as CustomRoute } from "@/routes/_protected/custom";
import { Route as FinishedRoute } from "@/routes/_protected/finished";
import { Route as ReadingRoute } from "@/routes/_protected/reading";
import { Route as SearchRoute } from "@/routes/_protected/search";
import type { AsyncRouteComponent } from "@tanstack/react-router";
import { StartClient } from "@tanstack/react-start/client";
import { StrictMode, startTransition } from "react";
import { hydrateRoot } from "react-dom/client";

// The device answers in a few milliseconds. If it ever hangs, the app opens without what is
// saved rather than not opening.
const MAX_RESTORE_MS = 300;

// Pages with nothing to lose in a reload that nobody sees, unlike a half written book.
const RELOADABLE_PAGES = ["/reading", "/finished"];

// The pages the service worker opens do not name the JavaScript of their screen, and the router
// only asks for it once React has started. Asked for here, it is ready by then.
const SCREENS: Partial<Record<string, { options: { component?: unknown } }>> = {
    reading: ReadingRoute,
    finished: FinishedRoute,
    search: SearchRoute,
    custom: CustomRoute,
    book: BookRoute,
};

const preloadScreen = () => {
    const component = SCREENS[window.location.pathname.split("/")[1]]?.options.component as AsyncRouteComponent<unknown> | undefined;
    void component?.preload?.();
};

const registerServiceWorker = () => {
    const register = () => void navigator.serviceWorker.register("/service-worker.js");

    if (document.readyState === "complete") register();
    else window.addEventListener("load", register);

    // It has downloaded a new version of the app, which opens the next time this one goes to
    // the background.
    navigator.serviceWorker.addEventListener("message", (event) => {
        if (event.data !== "new-version") return;

        document.addEventListener("visibilitychange", () => {
            if (document.visibilityState !== "hidden" || !RELOADABLE_PAGES.includes(window.location.pathname)) return;
            if (!document.querySelector('[role="dialog"], [role="menu"]')) window.location.reload();
        });
    });
};

if ("serviceWorker" in navigator && import.meta.env.PROD) registerServiceWorker();

const start = async () => {
    if (isSignedIn()) {
        // The service worker opens `/` with this page, without a redirect.
        if (window.location.pathname === "/") window.history.replaceState(null, "", "/reading");

        preloadScreen();
        connectConvex();
        await Promise.race([restoreSavedQueries(), new Promise((resolve) => setTimeout(resolve, MAX_RESTORE_MS))]);
        prewarmShelves();
    } else if (getUser()) {
        // The session ended without this device hearing about it.
        void forgetUser();
    }

    startTransition(() => {
        hydrateRoot(
            document,
            <StrictMode>
                <StartClient />
            </StrictMode>,
        );
    });
};

void start();
