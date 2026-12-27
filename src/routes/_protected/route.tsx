import { isAppShellRequest } from "@/lib/session/session";
import { Outlet, createFileRoute, redirect } from "@tanstack/react-router";
import { createIsomorphicFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";

const wantsContent = createIsomorphicFn()
    .server(() => !isAppShellRequest(getRequest().headers))
    .client(() => true);

export const Route = createFileRoute("/_protected")({
    // The service worker saves the pages empty, to fill them with what is on the device.
    ssr: () => wantsContent(),
    headers: () => ({ "cache-control": "private, no-cache" }),
    beforeLoad: ({ context }) => {
        if (!context.isAuthenticated) throw redirect({ to: `/` });
    },
    component: Outlet,
});
