import { useOptimisticMutation } from "@/convex/use/useOptimisticMutation";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";

interface Props {
    unreleasedBookId: string;
}

export const useDeleteUnreleasedBook = () =>
    useOptimisticMutation(
        api.unreleasedBooks.remove,
        ({ unreleasedBookId }: Props) => ({ id: unreleasedBookId as Id<"unreleasedBooks"> }),
        (store, { unreleasedBookId }) => {
            const current = store.getQuery(api.unreleasedBooks.list, {});
            if (current)
                store.setQuery(
                    api.unreleasedBooks.list,
                    {},
                    current.filter(({ id }) => id !== unreleasedBookId),
                );
        },
    );
