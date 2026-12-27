import { DefaultCatchBoundary } from "@/component/error/DefaultCatchBoundary";
import { NotFound } from "@/component/error/NotFound";
import { routeTree } from "@/routeTree.gen";
import { createRouter as createTanstackRouter } from "@tanstack/react-router";

export const getRouter = () =>
    createTanstackRouter({
        routeTree,
        scrollRestoration: true,
        defaultPreloadStaleTime: 0,
        defaultPreload: "intent",
        defaultStructuralSharing: true,
        defaultErrorComponent: DefaultCatchBoundary,
        defaultNotFoundComponent: NotFound,
    });

declare module "@tanstack/react-router" {
    interface Register {
        router: ReturnType<typeof getRouter>;
    }
}
