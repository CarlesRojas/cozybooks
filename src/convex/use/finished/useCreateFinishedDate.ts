import { addFinishedDate } from "@/convex/shelves";
import { useOptimisticMutation } from "@/convex/use/useOptimisticMutation";
import { api } from "@convex/_generated/api";

interface Props {
    bookId: string;
    timestamp: Date;
}

export const useCreateFinishedDate = () =>
    useOptimisticMutation(
        api.finished.add,
        ({ bookId, timestamp }: Props) => ({ bookId, timestamp: timestamp.getTime() }),
        (store, { bookId, timestamp }) => addFinishedDate(store, { bookId, timestamp: timestamp.getTime() }),
    );
