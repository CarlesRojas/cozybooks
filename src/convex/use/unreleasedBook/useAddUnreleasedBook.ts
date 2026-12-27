import { pendingId } from "@/convex/shelves";
import { useOptimisticMutation } from "@/convex/use/useOptimisticMutation";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";

interface Props {
    name: string;
}

export const useAddUnreleasedBook = () =>
    useOptimisticMutation(
        api.unreleasedBooks.add,
        ({ name }: Props) => ({ name }),
        (store, { name }) => {
            const current = store.getQuery(api.unreleasedBooks.list, {});
            if (!current) return;

            const added = { id: pendingId<Id<"unreleasedBooks">>(name), userId: "", name };
            const others = current.filter(({ id }) => id !== added.id);
            // The order of the server's index: by code unit, not by language.
            store.setQuery(
                api.unreleasedBooks.list,
                {},
                [...others, added].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)),
            );
        },
    );
