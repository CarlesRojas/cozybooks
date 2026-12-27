// What a route loader does with the queries its screen reads.
//
// On the server it answers them, so the first visit of a device arrives with its content.
// The service worker's copy of each page has none (`src/routes/_protected/route.tsx`), and from then on
// the data comes from the device.
//
// In the browser it only subscribes, without waiting: the router never holds a screen back
// for data, and hovering or pressing a link gives it a head start.

import { convexClient } from "@/convex/client";
import { getSaved, prewarmQuery, queryKey } from "@/convex/savedQueries";
import { SHELVES, findSavedBook } from "@/convex/shelves";
import type { Seeds } from "@/convex/seeds";
import { api } from "@convex/_generated/api";
import { redirect } from "@tanstack/react-router";
import { createIsomorphicFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { ConvexHttpClient } from "convex/browser";
import type { FunctionReference } from "convex/server";

type QueryToLoad = [query: FunctionReference<"query">, args: Record<string, unknown>];

const connectAsVisitor = createIsomorphicFn()
    .server(async () => {
        const { auth } = await import("@/lib/auth");

        const result = await auth.api.getToken({ headers: getRequest().headers }).catch(() => null);
        // The cookie was there, or the route would have redirected already, but the session
        // behind it is over.
        if (!result?.token) throw redirect({ to: "/" });

        // A client per request. One shared by the module would carry one visitor's identity
        // to the next.
        const client = new ConvexHttpClient(import.meta.env.VITE_CONVEX_URL as string);
        client.setAuth(result.token);
        return client;
    })
    .client(() => undefined);

const orNothing = <T>(result: Promise<T>) =>
    result.catch((error: unknown) => {
        // The browser asks for it again on its own.
        console.error(error);
        return undefined;
    });

const answer = async (client: ConvexHttpClient, queries: Array<QueryToLoad>): Promise<Seeds> => {
    const results = await Promise.all(queries.map(([query, args]) => orNothing(client.query(query, args))));
    return queries.flatMap(([query, args], index): Seeds =>
        results[index] === undefined ? [] : [[queryKey(query, args), results[index]]],
    );
};

const prewarm = (queries: Array<QueryToLoad>) => {
    if (convexClient) for (const [query, args] of queries) prewarmQuery(convexClient, query, args);
    return undefined;
};

export const preloadQueries = async (queries: Array<QueryToLoad>): Promise<Seeds | undefined> => {
    const client = await connectAsVisitor();
    return client ? await answer(client, queries) : prewarm(queries);
};

// The three shelves say the status, dates and rating of any book. The first time on a device
// they are asked for as soon as there is nothing better to do, and from then on they are saved.
const SHELVES_DELAY_MS = 1500;

export const prewarmShelves = () =>
    void setTimeout(() => {
        const missing = SHELVES.filter((type) => !getSaved(api.library.getBooks, { type }));
        prewarm(missing.map((type) => [api.library.getBooks, { type }]));
    }, SHELVES_DELAY_MS);

export const preloadBook = async (bookId: string): Promise<Seeds | undefined> => {
    const bookQuery: QueryToLoad = [api.books.get, { bookId }];
    const stateQueries: Array<QueryToLoad> = [
        [api.status.getBookStatus, { bookId }],
        [api.finished.getForBook, { bookId }],
        [api.ratings.get, { bookId }],
    ];

    const client = await connectAsVisitor();
    // A book already on the device opens complete, and its screen subscribes by itself.
    if (!client) return findSavedBook(bookId) ? undefined : prewarm([bookQuery, ...stateQueries]);

    const [book, state] = await Promise.all([
        orNothing(client.action(api.books.getWithGoogleFallback, { bookId })),
        answer(client, stateQueries),
    ]);

    return book ? [[queryKey(...bookQuery), book], ...state] : state;
};
