// Creating and editing a user's own book. Both do the same two things in the same
// order — put the cover in the Blob store, then write the book — so they share one
// hook and one piece of pending/error state.
//
// The cover goes first on purpose. If the upload fails there is no book yet (or the
// old one is untouched), which is a state the user can simply retry; the other order
// would leave a saved book pointing at a cover that never arrived.
//
// Saving waits for the server, unlike every other action: the form is the only copy of what
// was written, so it stays on screen until the book is safe. The book's page then opens
// with what the form knows.

import { saveQuery, updateSaved } from "@/convex/savedQueries";
import { changeOwnBook } from "@/convex/shelves";
import { forgetSearches } from "@/convex/use/util";
import { deleteCover, uploadCover } from "@/lib/blob";
import type { CustomBookInput } from "@/type/CustomBook";
import { api } from "@convex/_generated/api";
import { useMutation } from "convex/react";
import { useCallback, useState } from "react";

interface Props extends CustomBookInput {
    // Only to name the cover's path in the blob store, which is checked against the
    // session server-side (`src/routes/api/blob/upload.ts`). The book itself is written
    // against the identity Convex verified.
    userId: string;
    // Absent when creating.
    bookId?: string;
}

export const useSaveCustomBook = () => {
    const create = useMutation(api.customBooks.create);
    const update = useMutation(api.customBooks.update);

    const [isPending, setIsPending] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const save = useCallback(
        async ({ userId, bookId, coverFile, coverUrl, ...fields }: Props): Promise<string | null> => {
            setIsPending(true);
            setError(null);

            try {
                const cover = coverFile ? await uploadCover(coverFile, userId) : coverUrl;

                const saved = { ...fields, thumbnail: cover, large: cover };

                if (!bookId) {
                    const id = await create({ coverUrl: cover, ...fields });
                    saveQuery(api.books.get, { bookId: id }, { id, ownerId: userId, ...saved });
                    forgetSearches();

                    return id;
                }

                const { discardedCoverUrl } = await update({ bookId, coverUrl: cover, ...fields });
                updateSaved((store) => changeOwnBook(store, bookId, saved));
                forgetSearches();
                if (discardedCoverUrl) void deleteCover(discardedCoverUrl);

                return bookId;
            } catch (caught) {
                setError(caught instanceof Error ? caught.message : "Saving the book failed");
                return null;
            } finally {
                setIsPending(false);
            }
        },
        [create, update],
    );

    return { save, isPending, error };
};
