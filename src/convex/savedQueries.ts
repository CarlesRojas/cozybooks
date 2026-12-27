// The last answer of every Convex query, in memory while the app is open and on the device
// between sessions. Screens read from here and only from here: they open at once with what
// was last known, and the subscription behind each query keeps it current.

import { clearEntries, pruneEntries, readEntries, writeEntries } from "@/convex/savedDatabase";
import { getUser, isUserOnDevice } from "@/lib/session/session";
import { replaceEqualDeep } from "@tanstack/react-router";
import type { ConvexReactClient } from "convex/react";
import type { OptimisticLocalStore } from "convex/browser";
import type { FunctionArgs, FunctionReference, FunctionReturnType } from "convex/server";
import { getFunctionName } from "convex/server";

type Query = FunctionReference<"query">;

interface Entry<T = unknown> {
    data: T;
    updatedAt: number;
}

// How long a query stays subscribed after the last screen using it is left, so coming back
// finds it current rather than merely saved.
const KEEP_SUBSCRIBED_MS = 10 * 60 * 1000;

const WRITE_DELAY_MS = 500;
const PRUNE_DELAY_MS = 10 * 1000;

const entries = new Map<string, Entry>();
const listeners = new Set<() => void>();
const unwritten = new Set<string>();
let writeTimeout: ReturnType<typeof setTimeout> | undefined;

// Sorted, so the order the arguments were written in does not matter. The list also filters
// nested objects, which no query here takes.
export const queryKey = <TQuery extends Query>(query: TQuery, args: FunctionArgs<TQuery>) =>
    `${getFunctionName(query)}:${JSON.stringify(args, Object.keys(args).sort())}`;

export const subscribeToSaved = (listener: () => void) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
};

const notify = () => {
    for (const listener of listeners) listener();
};

export const getEntry = <TQuery extends Query>(query: TQuery, args: FunctionArgs<TQuery>) =>
    entries.get(queryKey(query, args)) as Entry<FunctionReturnType<TQuery>> | undefined;

export const getSaved = <TQuery extends Query>(query: TQuery, args: FunctionArgs<TQuery>) => getEntry(query, args)?.data;

const writeToDevice = () => {
    clearTimeout(writeTimeout);
    writeTimeout = undefined;

    // Another tab may have signed out, or be somebody else by now.
    const user = getUser();
    if (!user || !isUserOnDevice(user.id)) return;

    const toWrite = [...unwritten].flatMap((key) => {
        const entry = entries.get(key);
        return entry ? [[key, { ...entry, userId: user.id }] as [string, typeof entry & { userId: string }]] : [];
    });
    unwritten.clear();

    if (toWrite.length > 0) void writeEntries("queries", toWrite);
};

// What did not change keeps its identity, so nothing renders again because the server
// confirmed what was already on screen.
const save = (key: string, data: unknown) => {
    const previous = entries.get(key);
    const shared = replaceEqualDeep(previous?.data, data);

    entries.set(key, { data: shared, updatedAt: Date.now() });
    unwritten.add(key);
    writeTimeout ??= setTimeout(writeToDevice, WRITE_DELAY_MS);

    if (!previous || previous.data !== shared) notify();
};

export const saveQuery = <TQuery extends Query>(query: TQuery, args: FunctionArgs<TQuery>, data: FunctionReturnType<TQuery>) =>
    save(queryKey(query, args), data);

// Data that came inside the html, newer than anything on the device.
export const saveSeeds = (seeds: Iterable<[string, unknown]>) => {
    for (const [key, data] of seeds) save(key, data);
};

export const restoreSavedQueries = async () => {
    const user = getUser();
    if (!user) return;

    for (const [key, { data, updatedAt }] of await readEntries("queries", user.id))
        if (!entries.has(key)) entries.set(key, { data, updatedAt });
    notify();

    document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "hidden") writeToDevice();
    });
    setTimeout(() => void pruneEntries(), PRUNE_DELAY_MS);
};

const clearListeners = new Set<() => void>();

// For the other things kept in memory about the user's books.
export const onClear = (listener: () => void) => void clearListeners.add(listener);

export const clearSavedData = async () => {
    clearTimeout(writeTimeout);
    writeTimeout = undefined;
    unwritten.clear();
    entries.clear();
    for (const listener of clearListeners) listener();
    notify();

    await clearEntries();
};

// ─── Subscriptions ───────────────────────────────────────────────────────────────

interface Subscription {
    uses: number;
    update: () => void;
    unsubscribe: () => void;
    timeout?: ReturnType<typeof setTimeout>;
}

const subscriptions = new Map<string, Subscription>();

// Until Convex has verified the token it answers as to a stranger, with empty shelves.
let isConnected = false;

export const setConnected = (connected: boolean) => {
    isConnected = connected;
    if (connected) for (const { update } of subscriptions.values()) update();
};

export const watchQuery = <TQuery extends Query>(client: ConvexReactClient, query: TQuery, args: FunctionArgs<TQuery>) => {
    const key = queryKey(query, args);
    let subscription = subscriptions.get(key);

    if (!subscription) {
        const watch = client.watchQuery(query, args);

        const update = () => {
            if (!isConnected) return;

            try {
                const data = watch.localQueryResult();
                if (data !== undefined) save(key, data);
            } catch (error) {
                // The query failed on the server. What was saved stays on screen.
                console.error(error);
            }
        };

        subscription = { uses: 0, update, unsubscribe: watch.onUpdate(update) };
        subscriptions.set(key, subscription);
        update();
    }

    const current = subscription;
    clearTimeout(current.timeout);
    current.uses++;

    return () => {
        current.uses--;
        if (current.uses > 0) return;

        current.timeout = setTimeout(() => {
            current.unsubscribe();
            subscriptions.delete(key);
        }, KEEP_SUBSCRIBED_MS);
    };
};

// Subscribes ahead of a screen that is about to open.
export const prewarmQuery = <TQuery extends Query>(client: ConvexReactClient, query: TQuery, args: FunctionArgs<TQuery>) =>
    watchQuery(client, query, args)();

// ─── Optimistic changes ──────────────────────────────────────────────────────────

export type QueryStore = Pick<OptimisticLocalStore, "getQuery" | "setQuery">;

// Applies a change to everything saved, including the queries Convex is not watching now,
// and returns how to take it back.
export const updateSaved = (update: (store: QueryStore) => void) => {
    const changes = new Map<string, { before: Entry; after: unknown }>();

    update({
        getQuery: (query, ...[args]) => getSaved(query, args ?? {}),

        setQuery: (query, args, value) => {
            const key = queryKey(query, args);
            const before = changes.get(key)?.before ?? entries.get(key);
            if (!before) return;

            save(key, value);
            changes.set(key, { before, after: entries.get(key)?.data });
        },
    });

    return () => {
        for (const [key, { before, after }] of changes) if (entries.get(key)?.data === after) save(key, before.data);
    };
};
