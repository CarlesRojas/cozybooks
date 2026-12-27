import { useSavedQuery } from "@/convex/use/useSavedQuery";
import type { UnreleasedBook } from "@/type/UnreleasedBook";
import { api } from "@convex/_generated/api";

export const useUnreleasedBooks = (): { data: Array<UnreleasedBook> | undefined; isLoading: boolean } => {
    const unreleasedBooks = useSavedQuery(api.unreleasedBooks.list, {});

    return { data: unreleasedBooks, isLoading: unreleasedBooks === undefined };
};
