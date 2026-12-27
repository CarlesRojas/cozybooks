import { SeedsContext } from "@/convex/seeds";
import { getSaved, queryKey, subscribeToSaved, watchQuery } from "@/convex/savedQueries";
import { useConvex } from "convex/react";
import type { FunctionArgs, FunctionReference, FunctionReturnType } from "convex/server";
import { useContext, useEffect, useRef, useSyncExternalStore } from "react";

// Keeps a query subscribed while the component is mounted, without reading it.
export const useWatchQuery = <TQuery extends FunctionReference<"query">>(query: TQuery, args: FunctionArgs<TQuery> | "skip") => {
    const client = useConvex();
    const key = args === "skip" ? null : queryKey(query, args);

    const latest = useRef({ query, args });
    latest.current = { query, args };

    useEffect(() => {
        if (key === null || latest.current.args === "skip") return;
        return watchQuery(client, latest.current.query, latest.current.args);
    }, [client, key]);
};

// Reads something out of the saved queries. In the server's html, and while React matches
// it, it is what came with the html instead.
export const useSaved = <T>(read: () => T | undefined, seedKey?: string) => {
    const seeds = useContext(SeedsContext);

    return useSyncExternalStore(subscribeToSaved, read, () => (seedKey === undefined ? undefined : (seeds?.get(seedKey) as T | undefined)));
};

// A Convex query: what was last known at once, and live from then on. Undefined only when
// nothing is known yet.
export const useSavedQuery = <TQuery extends FunctionReference<"query">>(
    query: TQuery,
    args: FunctionArgs<TQuery> | "skip",
): FunctionReturnType<TQuery> | undefined => {
    useWatchQuery(query, args);

    return useSaved(() => (args === "skip" ? undefined : getSaved(query, args)), args === "skip" ? undefined : queryKey(query, args));
};
