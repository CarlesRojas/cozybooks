// A shelf, with each book's finished dates and rating joined in.

import { fromWireVolumesResult } from "@/convex/map";
import { useSavedQuery } from "@/convex/use/useSavedQuery";
import type { VolumesResult } from "@/type/Book";
import type { LibraryType } from "@/type/Library";
import { api } from "@convex/_generated/api";
import { useMemo } from "react";

interface Props {
    type: LibraryType;
}

export const useLibraryBooks = ({ type }: Props): { data: VolumesResult | undefined; isLoading: boolean } => {
    const result = useSavedQuery(api.library.getBooks, { type });
    const data = useMemo(() => (result ? fromWireVolumesResult(result) : undefined), [result]);

    return { data, isLoading: result === undefined };
};
