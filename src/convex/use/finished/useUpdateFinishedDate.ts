import { changeFinishedDate } from "@/convex/shelves";
import { useOptimisticMutation } from "@/convex/use/useOptimisticMutation";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";

interface Props {
    id: string;
    bookId: string;
    timestamp: Date;
}

export const useUpdateFinishedDate = () =>
    useOptimisticMutation(
        api.finished.update,
        ({ id, bookId, timestamp }: Props) => ({ id: id as Id<"finished">, bookId, timestamp: timestamp.getTime() }),
        (store, { id, bookId, timestamp }) => changeFinishedDate(store, { id, bookId, timestamp: timestamp.getTime() }),
    );
