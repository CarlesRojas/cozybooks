import { toShelvedWireBook, toWireBook } from "@/convex/map";
import { startReading } from "@/convex/shelves";
import { useOptimisticMutation } from "@/convex/use/useOptimisticMutation";
import type { Book } from "@/type/Book";
import { api } from "@convex/_generated/api";

interface Props {
    book: Book;
}

export const useStartReading = () =>
    useOptimisticMutation(
        api.status.startReading,
        ({ book }: Props) => ({ book: toWireBook(book) }),
        (store, { book }) => startReading(store, toShelvedWireBook(book)),
    );
