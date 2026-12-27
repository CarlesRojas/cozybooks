// Signs the Convex socket in, and cleans the device when the session ends.

import { convexClient } from "@/convex/client";
import { clearSavedData, setConnected } from "@/convex/savedQueries";
import type { User } from "@/lib/session/session";
import { getUser, onOtherTabSignOut, setUser } from "@/lib/session/session";

const TOKEN_URL = "/api/auth/token";
const RETRY_MS = [500, 1000, 2000, 5000, 10000];

declare global {
    interface Window {
        // The first token request, made by `EARLY_TOKEN_SCRIPT` while the JavaScript is
        // still downloading.
        __earlyToken?: Promise<Response>;
    }
}

export const EARLY_TOKEN_SCRIPT = `window.__earlyToken=fetch("${TOKEN_URL}");window.__earlyToken.catch(function(){})`;

const wait = (ms: number) =>
    new Promise<void>((resolve) => {
        setTimeout(resolve, ms);
        window.addEventListener("online", () => resolve(), { once: true });
    });

// better-auth writes the user into the token, so nothing has to ask for the session as well.
const readTokenUser = (token: string): User => {
    const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const bytes = Uint8Array.from(atob(payload), (character) => character.charCodeAt(0));
    const { sub, name, image } = JSON.parse(new TextDecoder().decode(bytes)) as { sub: string; name?: string; image?: string | null };

    return { id: sub, name: name ?? "", image: image ?? undefined };
};

let isSessionOver = false;

// Null only when the server says there is no session. Without network, or with the server
// failing, it keeps trying: a null would sign the reader out of what they have on screen.
const fetchToken = async () => {
    for (let attempt = 0; ; attempt++) {
        const early = window.__earlyToken;
        window.__earlyToken = undefined;

        try {
            const response = await (early ?? fetch(TOKEN_URL));

            if (response.status === 401) {
                isSessionOver = true;
                return null;
            }

            if (response.ok) {
                const { token } = (await response.json()) as { token: string };
                const user = readTokenUser(token);

                // Somebody else signed in on this device since the last time
                if (getUser() && getUser()?.id !== user.id) await clearSavedData();
                setUser(user);

                return token;
            }
        } catch {
            // Offline. Tried again below.
        }

        await wait(RETRY_MS[Math.min(attempt, RETRY_MS.length - 1)]);
    }
};

// Everything of the user leaves the device: what they read, who they are, and the pages the
// service worker opens for somebody signed in.
export const forgetUser = async () => {
    setConnected(false);
    setUser(null);

    await clearSavedData();
    if ("caches" in window) for (const name of await window.caches.keys()) await window.caches.delete(name);
};

let hasLeft = false;

const leave = async () => {
    hasLeft = true;
    await forgetUser();
    window.location.replace("/");
};

export const connectConvex = () => {
    onOtherTabSignOut(() => void leave());

    // Going back from the welcome page can bring this page back as it was left.
    window.addEventListener("pageshow", () => {
        if (hasLeft) window.location.replace("/");
    });

    convexClient?.setAuth(fetchToken, (isAuthenticated) => {
        setConnected(isAuthenticated);
        if (!isAuthenticated && isSessionOver) void leave();
    });
};

// Plain requests rather than better-auth's client: these two are all the app needs of it.
const postAuth = (path: string, body: unknown = {}) =>
    fetch(`/api/auth/${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

export const signOut = async () => {
    const response = await postAuth("sign-out");
    if (!response.ok) throw new Error(`Sign out failed with status ${response.status}`);

    await leave();
};

export const signInWithGoogle = async () => {
    const response = await postAuth("sign-in/social", { provider: "google", callbackURL: "/reading" });
    if (!response.ok) throw new Error(`Sign in failed with status ${response.status}`);

    const { url } = (await response.json()) as { url: string };
    window.location.href = url;
};
