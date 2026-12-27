import Navigation from "@/component/Navigation";
import { Sort } from "@/component/SortMenu";
import { ConvexClientProvider } from "@/convex/provider";
import "@/lib/fontAwesome";
import { seo } from "@/lib/seo";
import { EARLY_TOKEN_SCRIPT } from "@/lib/session/connect";
import { hasSession } from "@/lib/session/session";
import { THEME_COLOR, ThemeProvider } from "@/lib/theme";
import appCss from "@/style.css?url";
import { HeadContent, Scripts, createRootRoute } from "@tanstack/react-router";
import type { ReactNode } from "react";

// The finished page's view options. No defaults: a default would be written into
// the url of every route the moment anything navigated, and "sort=DATE" in the url
// would be indistinguishable from having asked for nothing — which is what tells
// the finished page whether to fall back to the last view kept in storage.
interface FinishedSearch {
    sort?: Sort;
    repeats?: boolean;
}

const isSort = (value: unknown): value is Sort => Object.values(Sort).includes(value as Sort);

const validateFinishedSearch = ({ sort, repeats }: Record<string, unknown>): FinishedSearch => ({
    ...(isSort(sort) && { sort }),
    ...(repeats !== undefined && { repeats: !!repeats }),
});

export const Route = createRootRoute({
    head: () => ({
        meta: [
            { charSet: "utf-8" },
            {
                name: "viewport",
                // The minimum keeps a phone from zooming out, for a moment, over content wider
                // than the screen, which moves everything fixed to it.
                content:
                    "width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=1, user-scalable=no, interactive-widget=resizes-content",
            },
            // The colour of the status bar above the Android app. Light because that is
            // what a document with no `dark` class on it renders as; `ThemeProvider`
            // replaces it with the chosen theme's colour before the first paint, and on
            // every change after — see `applyThemeColor`.
            { name: "theme-color", content: THEME_COLOR.light },
            { name: "apple-mobile-web-app-capable", content: "yes" },
            { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
            ...seo({
                title: "CozyBooks",
                description: `The best way to keep track of all the books you have and enjoy all the ones you want to read.`,
            }),
        ],
        links: [
            { rel: "stylesheet", href: appCss },
            { rel: "preconnect", href: import.meta.env.VITE_CONVEX_URL as string },
            { rel: "preconnect", href: "https://books.google.com" },
            { rel: "apple-touch-icon", sizes: "180x180", href: "/appleIcon180.png" },
            { rel: "icon", href: "/favicon.ico" },
            { rel: "manifest", href: "/manifest.json" },
        ],
    }),

    // Runs on every navigation and on every link hovered, so it has to answer without asking
    // the server. What "signed in" means here, and why that is enough: `session.ts`.
    beforeLoad: async ({ location }) => ({ isAuthenticated: await hasSession(location.pathname) }),

    shellComponent: RootDocument,

    validateSearch: validateFinishedSearch,
});

function RootDocument({ children }: { children: ReactNode }) {
    const { isAuthenticated } = Route.useRouteContext();
    const { sort, repeats } = Route.useSearch();

    return (
        // The FOUC script in ThemeProvider toggles `dark` on <html> before React
        // hydrates, so this element is expected to differ from the SSR output.
        <html lang="en" data-signed-in={isAuthenticated ? "" : undefined} suppressHydrationWarning>
            <head>
                {isAuthenticated && <script dangerouslySetInnerHTML={{ __html: EARLY_TOKEN_SCRIPT }} />}
                <HeadContent />
            </head>

            <body className="font-montserrat relative overflow-y-auto bg-neutral-50 text-neutral-950 dark:bg-neutral-950 dark:text-neutral-50">
                <ConvexClientProvider>
                    <ThemeProvider>
                        {children}
                        <Navigation isAuthenticated={isAuthenticated} sort={sort} repeats={repeats} />
                    </ThemeProvider>
                </ConvexClientProvider>

                <Scripts />
            </body>
        </html>
    );
}
