import { fromWireFinished } from "@/convex/map";
import { queryKey } from "@/convex/savedQueries";
import { readFinishedDates } from "@/convex/shelves";
import { useSaved, useWatchQuery } from "@/convex/use/useSavedQuery";
import type { Finished } from "@/type/Finished";
import { api } from "@convex/_generated/api";
import { useMemo } from "react";

interface Props {
    bookId: string;
}

export const useFinishedDates = ({ bookId }: Props): { data: Array<Finished> | undefined; isLoading: boolean } => {
    useWatchQuery(api.finished.getForBook, { bookId });

    const finished = useSaved(() => readFinishedDates(bookId), queryKey(api.finished.getForBook, { bookId }));
    const data = useMemo(() => finished?.map(fromWireFinished), [finished]);

    return { data, isLoading: finished === undefined };
};
