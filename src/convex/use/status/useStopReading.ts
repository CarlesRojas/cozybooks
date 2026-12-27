import { toShelvedWireBook, toWireBook } from "@/convex/map";
import { stopReading } from "@/convex/shelves";
import { useOptimisticMutation } from "@/convex/use/useOptimisticMutation";
import type { Book } from "@/type/Book";
import { api } from "@convex/_generated/api";

interface Props {
    book: Book;
}

export const useStopReading = () =>
    useOptimisticMutation(
        api.status.stopReading,
        ({ book }: Props) => ({ book: toWireBook(book) }),
        (store, { book }) => stopReading(store, toShelvedWireBook(book)),
    );
