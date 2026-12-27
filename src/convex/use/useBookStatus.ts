import { queryKey } from "@/convex/savedQueries";
import { readShelfStatus, readStatus } from "@/convex/shelves";
import { useSaved, useWatchQuery } from "@/convex/use/useSavedQuery";
import { BookStatus } from "@/type/Book";
import { api } from "@convex/_generated/api";

interface Props {
    bookId: string;
}

export const useBookStatus = ({ bookId }: Props): { data: BookStatus | undefined; isLoading: boolean } => {
    useWatchQuery(api.status.getBookStatus, { bookId });

    const status = useSaved(() => readStatus(bookId), queryKey(api.status.getBookStatus, { bookId }));

    return { data: status && BookStatus[status], isLoading: status === undefined };
};

// The same for the covers of a list, out of the two shelves that decide it instead of one
// query per cover.
export const useShelfStatus = ({ bookId }: Props): BookStatus | undefined => {
    useWatchQuery(api.library.getBooks, { type: "READING" });
    useWatchQuery(api.library.getBooks, { type: "TO_READ" });

    const status = useSaved(() => readShelfStatus(bookId)?.data);

    return status && BookStatus[status];
};
