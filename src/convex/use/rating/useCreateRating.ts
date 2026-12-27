import { rateBook } from "@/convex/shelves";
import { useOptimisticMutation } from "@/convex/use/useOptimisticMutation";
import { api } from "@convex/_generated/api";

interface Props {
    bookId: string;
    rating: number;
}

export const useCreateRating = () =>
    useOptimisticMutation(
        api.ratings.set,
        ({ bookId, rating }: Props) => ({ bookId, rating }),
        (store, { bookId, rating }) => rateBook(store, bookId, rating),
    );
