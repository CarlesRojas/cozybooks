import { toShelvedWireBook, toWireBook } from "@/convex/map";
import { finishBook } from "@/convex/shelves";
import { useOptimisticMutation } from "@/convex/use/useOptimisticMutation";
import type { Book } from "@/type/Book";
import { api } from "@convex/_generated/api";

interface Props {
    book: Book;
    // When it was pressed, for the date shown until the server sends its own.
    now: number;
}

export const useFinishBook = () =>
    useOptimisticMutation(
        api.status.finishBook,
        ({ book }: Props) => ({ book: toWireBook(book) }),
        (store, { book, now }) => finishBook(store, toShelvedWireBook(book), now),
    );
