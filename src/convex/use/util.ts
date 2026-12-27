// Small helpers shared by the Convex hooks.

import { onClear } from "@/convex/savedQueries";
import { useAction } from "convex/react";
import type { FunctionArgs, FunctionReference, FunctionReturnType } from "convex/server";
import { useCallback, useEffect, useRef, useState } from "react";

export interface TrackedMutation<TVars> {
    mutate: (vars: TVars) => Promise<boolean>;
    isPending: boolean;
    isError: boolean;
}

// Wraps a mutation (or any async function) with pending/error state, the same role
// TanStack Query's useMutation played in the old hooks.
export const useTrackedMutation = <TVars>(run: (vars: TVars) => Promise<unknown>): TrackedMutation<TVars> => {
    const [pendingCount, setPendingCount] = useState(0);
    const [isError, setIsError] = useState(false);

    const mutate = useCallback(
        async (vars: TVars) => {
            setIsError(false);
            setPendingCount((count) => count + 1);

            try {
                await run(vars);
                return true;
            } catch {
                setIsError(true);
                return false;
            } finally {
                setPendingCount((count) => count - 1);
            }
        },
        [run],
    );

    return { mutate, isPending: pendingCount > 0, isError };
};

export interface InfiniteActionQueryResult<TPage> {
    pages: Array<TPage>;
    isLoading: boolean;
    isError: boolean;
    hasNextPage: boolean;
    isFetchingNextPage: boolean;
    fetchNextPage: () => void;
}

interface PagedWire {
    totalItems: number;
    items: Array<unknown>;
}

const pageInfo = (pages: Array<PagedWire>): { loadedCount: number; lastPage: PagedWire | undefined } => ({
    loadedCount: pages.reduce((count, page) => count + page.items.length, 0),
    lastPage: pages.length > 0 ? pages[pages.length - 1] : undefined,
});

// Offset-based infinite pagination over a Convex action returning `{ totalItems,
// items }`. The Google Books API calls run as actions, so they can't use Convex's
// `usePaginatedQuery` (which only works for reactive database queries); this
// accumulates pages instead. `fetchNextPage` appends the next `pageSize` items, and
// the list resets when the args change — nothing is reported while the first page of
// the new args loads, so a new search never shows the previous one's results.
//
// The pages of the last searches stay in memory for a while, so coming back from a book
// finds the list as it was instead of searching again.
const KEEP_PAGES_MS = 10 * 60 * 1000;
const keptPages = new Map<string, { pages: Array<unknown>; keptAt: number }>();

const readKeptPages = (key: string | null) => {
    const kept = key === null ? undefined : keptPages.get(key);
    return kept && Date.now() - kept.keptAt < KEEP_PAGES_MS ? kept.pages : undefined;
};

// The reader's own books are among the results, so changing one makes the old searches wrong.
export const forgetSearches = () => keptPages.clear();

onClear(forgetSearches);

export const useInfiniteActionQuery = <TAction extends FunctionReference<"action", "public">>(
    action: TAction,
    baseArgs: Omit<FunctionArgs<TAction>, "maxResults" | "startIndex"> | "skip",
    pageSize: number,
): InfiniteActionQueryResult<FunctionReturnType<TAction>> => {
    const run = useAction(action);
    const key = baseArgs === "skip" ? null : JSON.stringify(baseArgs);

    const [state, setState] = useState<{
        key: string | null;
        pages: Array<FunctionReturnType<TAction>>;
        isError: boolean;
        isFetchingNextPage: boolean;
    }>(() => {
        const kept = readKeptPages(key) as Array<FunctionReturnType<TAction>> | undefined;
        return { key: kept ? key : null, pages: kept ?? [], isError: false, isFetchingNextPage: false };
    });

    useEffect(() => {
        if (state.key !== null && state.pages.length > 0) keptPages.set(state.key, { pages: state.pages, keptAt: Date.now() });
    }, [state.key, state.pages]);

    const baseArgsRef = useRef(baseArgs);
    baseArgsRef.current = baseArgs;
    const stateRef = useRef(state);
    stateRef.current = state;
    const fetchingNextRef = useRef(false);

    useEffect(() => {
        const args = baseArgsRef.current;
        if (key === null || args === "skip" || stateRef.current.key === key) return;

        const kept = readKeptPages(key) as Array<FunctionReturnType<TAction>> | undefined;
        if (kept) return setState({ key, pages: kept, isError: false, isFetchingNextPage: false });

        let cancelled = false;

        const firstPageArgs = { ...args, maxResults: pageSize, startIndex: 0 } as unknown as FunctionArgs<TAction>;

        run(firstPageArgs)
            .then((page) => {
                if (!cancelled) setState({ key, pages: [page], isError: false, isFetchingNextPage: false });
            })
            .catch(() => {
                if (!cancelled) setState({ key, pages: [], isError: true, isFetchingNextPage: false });
            });

        return () => {
            cancelled = true;
        };
    }, [key, pageSize, run]);

    const fetchNextPage = useCallback(async () => {
        const args = baseArgsRef.current;
        const current = stateRef.current;
        if (key === null || args === "skip" || current.key !== key || fetchingNextRef.current) return;

        const { loadedCount, lastPage } = pageInfo(current.pages);
        if (!lastPage || lastPage.items.length === 0 || loadedCount >= lastPage.totalItems) return;

        fetchingNextRef.current = true;
        setState((prev) => ({ ...prev, isFetchingNextPage: true }));

        try {
            const nextPageArgs = { ...args, maxResults: pageSize, startIndex: loadedCount } as unknown as FunctionArgs<TAction>;
            const page = await run(nextPageArgs);
            setState((prev) => (prev.key === key ? { ...prev, pages: [...prev.pages, page], isFetchingNextPage: false } : prev));
        } catch {
            setState((prev) => (prev.key === key ? { ...prev, isError: true, isFetchingNextPage: false } : prev));
        } finally {
            fetchingNextRef.current = false;
        }
    }, [key, pageSize, run]);

    const { loadedCount, lastPage } = pageInfo(state.pages);
    const hasNextPage = state.key === key && !!lastPage && lastPage.items.length > 0 && loadedCount < lastPage.totalItems;

    // Pages belonging to a previous set of args are never handed back: a new search
    // reports no items while it loads, so callers show a loading state instead of
    // the last search's results.
    const pages = state.key === key ? state.pages : [];

    return {
        pages,
        isLoading: key !== null && state.key !== key,
        isError: state.isError,
        hasNextPage,
        isFetchingNextPage: state.isFetchingNextPage,
        fetchNextPage: () => void fetchNextPage(),
    };
};
