import { queryKey } from "@/convex/savedQueries";
import { readRating } from "@/convex/shelves";
import { useSaved, useWatchQuery } from "@/convex/use/useSavedQuery";
import { api } from "@convex/_generated/api";

interface Props {
    bookId: string;
}

export const useRating = ({ bookId }: Props): { data: number | null | undefined; isLoading: boolean } => {
    useWatchQuery(api.ratings.get, { bookId });

    const rating = useSaved(() => readRating(bookId), queryKey(api.ratings.get, { bookId }));

    return { data: rating, isLoading: rating === undefined };
};
