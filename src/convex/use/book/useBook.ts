// The book itself, from the best source there is: what is saved of it or of the shelf it
// is on, else what the cover that was pressed already knew.
//
// A book nobody has opened yet is not in Convex. Then `getWithGoogleFallback` brings it
// from the Google Books API and stores it.

import { fromWireBook } from "@/convex/map";
import { getPreview } from "@/convex/previews";
import { queryKey, saveQuery } from "@/convex/savedQueries";
import { findSavedBook } from "@/convex/shelves";
import { useSaved, useWatchQuery } from "@/convex/use/useSavedQuery";
import type { Book } from "@/type/Book";
import { api } from "@convex/_generated/api";
import { useConvex } from "convex/react";
import { useEffect, useMemo, useState } from "react";

interface Props {
    bookId: string;
}

interface Result {
    // Undefined while nothing is known, null when there is no such book.
    data: Book | null | undefined;
    // Search results carry a shorter description and fewer categories than the book itself.
    isComplete: boolean;
}

export const useBook = ({ bookId }: Props): Result => {
    const client = useConvex();
    useWatchQuery(api.books.get, { bookId });

    const saved = useSaved(() => findSavedBook(bookId), queryKey(api.books.get, { bookId }));
    const preview = getPreview(bookId);
    const [missingBookId, setMissingBookId] = useState<string | null>(null);

    // A book coming from the catalogue is most likely not stored, so it is asked for right
    // away instead of after hearing that it is not there.
    const isUnknown = saved === null || (saved === undefined && !!preview);

    useEffect(() => {
        if (!isUnknown) return;

        let cancelled = false;

        client
            .action(api.books.getWithGoogleFallback, { bookId })
            .then((book) => {
                if (book) saveQuery(api.books.get, { bookId }, book);
                else if (!cancelled) setMissingBookId(bookId);
            })
            .catch(() => {
                if (!cancelled) setMissingBookId(bookId);
            });

        return () => {
            cancelled = true;
        };
    }, [client, isUnknown, bookId]);

    return useMemo(() => {
        if (saved) return { data: fromWireBook(saved), isComplete: true };
        if (preview) return { data: preview, isComplete: !!preview.ownerId || missingBookId === bookId };
        return { data: missingBookId === bookId ? null : undefined, isComplete: false };
    }, [saved, preview, missingBookId, bookId]);
};
