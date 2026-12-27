import { rateBook } from "@/convex/shelves";
import { useOptimisticMutation } from "@/convex/use/useOptimisticMutation";
import { api } from "@convex/_generated/api";

interface Props {
    bookId: string;
}

export const useDeleteRating = () =>
    useOptimisticMutation(
        api.ratings.remove,
        ({ bookId }: Props) => ({ bookId }),
        (store, { bookId }) => rateBook(store, bookId, null),
    );
