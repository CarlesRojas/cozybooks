// Books to show under the one being viewed. The Google Books API has no notion of a
// series, so the action behind this ranks the author's other books by how much of
// this one's title they repeat — see `convex/googleBooks.ts`.
//
// They hardly ever change and Google is slow to answer, so they stay on the device.

import type { WireBook } from "@/convex/map";
import { fromWireBook } from "@/convex/map";
import { readEntry, writeEntries } from "@/convex/savedDatabase";
import { onClear } from "@/convex/savedQueries";
import { getUser, isUserOnDevice } from "@/lib/session/session";
import type { Book } from "@/type/Book";
import { api } from "@convex/_generated/api";
import { useConvex } from "convex/react";
import { useEffect, useMemo, useState } from "react";

interface Props {
    bookId: string;
    title: string;
    author?: string;
    maxResults?: number;
}

const inMemory = new Map<string, Array<WireBook>>();

onClear(() => inMemory.clear());

const readSaved = async (bookId: string) => {
    const user = getUser();
    return user ? ((await readEntry("related", bookId, user.id))?.data as Array<WireBook> | undefined) : undefined;
};

export const useRelatedBooks = ({ bookId, title, author, maxResults }: Props): Array<Book> | undefined => {
    const client = useConvex();
    const [, setLoadedBookId] = useState<string>();
    const related = inMemory.get(bookId);

    useEffect(() => {
        if (inMemory.has(bookId)) return;

        let cancelled = false;

        const load = async () => {
            let books = await readSaved(bookId);

            if (!books) {
                const { items } = await client.action(api.googleBooks.related, { bookId, title, author, maxResults });
                // Their own page loads the description, by far the biggest part.
                books = items.map(({ description: _description, ...book }) => book);

                const user = getUser();
                if (user && isUserOnDevice(user.id))
                    void writeEntries("related", [[bookId, { data: books, updatedAt: Date.now(), userId: user.id }]]);
            }

            inMemory.set(bookId, books);
            if (!cancelled) setLoadedBookId(bookId);
        };

        // Without them the section stays out of the page, and the next visit tries again.
        load().catch((error: unknown) => console.error(error));

        return () => {
            cancelled = true;
        };
    }, [client, bookId, title, author, maxResults]);

    return useMemo(() => related?.map(fromWireBook), [related]);
};
