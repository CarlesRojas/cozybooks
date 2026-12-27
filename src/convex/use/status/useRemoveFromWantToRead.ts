import { stopWantingToRead } from "@/convex/shelves";
import { useOptimisticMutation } from "@/convex/use/useOptimisticMutation";
import type { Book } from "@/type/Book";
import { api } from "@convex/_generated/api";

interface Props {
    book: Book;
}

export const useRemoveFromWantToRead = () =>
    useOptimisticMutation(
        api.status.removeFromWantToRead,
        ({ book }: Props) => ({ bookId: book.id }),
        (store, { book }) => stopWantingToRead(store, book.id),
    );
