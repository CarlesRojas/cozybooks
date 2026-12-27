// Deleting a user's own book, together with everything hanging off it: its shelves,
// its rating and its finished dates go in the same Convex transaction, and its cover
// blob follows once the row is gone.

import { updateSaved } from "@/convex/savedQueries";
import { removeOwnBook } from "@/convex/shelves";
import { forgetSearches, useTrackedMutation } from "@/convex/use/util";
import { deleteCover } from "@/lib/blob";
import { api } from "@convex/_generated/api";
import { useConvex } from "convex/react";
import { useCallback } from "react";

interface Props {
    bookId: string;
}

export const useDeleteCustomBook = () => {
    const client = useConvex();

    const run = useCallback(
        async ({ bookId }: Props) => {
            const undo = updateSaved((store) => removeOwnBook(store, bookId));
            forgetSearches();

            try {
                const { discardedCoverUrl } = await client.mutation(
                    api.customBooks.remove,
                    { bookId },
                    { optimisticUpdate: (store) => removeOwnBook(store, bookId) },
                );
                if (discardedCoverUrl) void deleteCover(discardedCoverUrl);
            } catch (error) {
                undo();
                throw error;
            }
        },
        [client],
    );

    return useTrackedMutation(run);
};
