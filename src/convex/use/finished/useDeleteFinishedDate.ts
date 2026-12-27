// Deleting the last date of a book also takes it off the finished shelf, in the same
// Convex transaction.

import { removeFinishedDate } from "@/convex/shelves";
import { useOptimisticMutation } from "@/convex/use/useOptimisticMutation";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";

interface Props {
    bookId: string;
    id: string;
}

export const useDeleteFinishedDate = () =>
    useOptimisticMutation(api.finished.remove, ({ id, bookId }: Props) => ({ id: id as Id<"finished">, bookId }), removeFinishedDate);
