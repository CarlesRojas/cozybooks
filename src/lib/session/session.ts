// Whether this visitor is signed in, and who they are, for everything outside Convex.
//
// None of it is trusted: Convex reads the user off a verified token (`convex/lib/auth.ts`).
// This only decides what to paint, and it is meant to be answered at once:
//
// - The server looks at whether the request carries a session cookie, without checking it.
//   That keeps the html fast and free of anything personal, so the service worker can keep
//   it (`public/service-worker.js`). Two requests do check the session for real: `/`, because
//   it is where a dead one ends up and believing the cookie there would send it back in,
//   forever, and the service worker's, which nobody is waiting for.
// - The browser reads what the server wrote on <html>. The answer cannot change without a
//   document load, since signing in and signing out both leave the page.
//
// A cookie whose session is over is found out by the first token request, which brings the
// visitor to `/` — see `connect.ts`.

import { createIsomorphicFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { getSessionCookie } from "better-auth/cookies";

// The service worker asks for the pages it keeps with this header.
export const isAppShellRequest = (headers: Headers) => headers.has("x-app-shell");

// The service worker looks for this attribute too, in the pages it saves.
export const isSignedIn = () => "signedIn" in document.documentElement.dataset;

export const hasSession = createIsomorphicFn()
    .server(async (pathname: string) => {
        const { headers } = getRequest();
        if (!getSessionCookie(headers)) return false;
        if (pathname !== "/" && !isAppShellRequest(headers)) return true;

        const { auth } = await import("@/lib/auth");
        return !!(await auth.api.getSession({ headers }).catch(() => null));
    })
    .client((_pathname: string) => isSignedIn());

export interface User {
    id: string;
    name: string;
    image?: string;
}

// The last user seen on this device: whose saved data it is, and the name for the menu
// before the first token arrives.
const USER_STORAGE_KEY = "COZYBOOKS-user";

let user: User | null | undefined;
const listeners = new Set<() => void>();

const readUser = (): User | null => {
    try {
        return JSON.parse(window.localStorage.getItem(USER_STORAGE_KEY) ?? "null") as User | null;
    } catch {
        return null;
    }
};

export const getUser = () => (user === undefined ? (user = readUser()) : user);

export const setUser = (newUser: User | null) => {
    if (JSON.stringify(newUser) === JSON.stringify(getUser())) return;
    user = newUser;

    try {
        if (newUser) window.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(newUser));
        else window.localStorage.removeItem(USER_STORAGE_KEY);
    } catch {
        // Storage can be refused. The app then works without saved data.
    }

    for (const listener of listeners) listener();
};

// Whether the device still belongs to this user, which another tab can have changed.
export const isUserOnDevice = (userId: string) => readUser()?.id === userId;

export const subscribeToUser = (listener: () => void) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
};

export const onOtherTabSignOut = (callback: () => void) => {
    window.addEventListener("storage", (event) => {
        if (event.key !== USER_STORAGE_KEY && event.key !== null) return;
        if (user && !isUserOnDevice(user.id)) callback();
    });
};
