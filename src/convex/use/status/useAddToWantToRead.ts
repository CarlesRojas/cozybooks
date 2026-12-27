import { toShelvedWireBook, toWireBook } from "@/convex/map";
import { wantToRead } from "@/convex/shelves";
import { useOptimisticMutation } from "@/convex/use/useOptimisticMutation";
import type { Book } from "@/type/Book";
import { api } from "@convex/_generated/api";

interface Props {
    book: Book;
}

export const useAddToWantToRead = () =>
    useOptimisticMutation(
        api.status.addToWantToRead,
        ({ book }: Props) => ({ book: toWireBook(book) }),
        (store, { book }) => wantToRead(store, toShelvedWireBook(book)),
    );
