// The books this user wrote themselves, newest first. Reactive, so creating or
// deleting one updates the Custom books page without a refetch.

import { fromWireBook } from "@/convex/map";
import { useSavedQuery } from "@/convex/use/useSavedQuery";
import type { Book } from "@/type/Book";
import { api } from "@convex/_generated/api";
import { useMemo } from "react";

export const useCustomBooks = (): { data: Array<Book> | undefined; isLoading: boolean } => {
    const books = useSavedQuery(api.customBooks.list, {});
    const data = useMemo(() => books?.map(fromWireBook), [books]);

    return { data, isLoading: books === undefined };
};
