// Data the server puts in the html, for a first visit with nothing on the device yet.

import { saveSeeds } from "@/convex/savedQueries";
import type { ReactNode } from "react";
import { createContext, useState } from "react";

export type Seeds = Array<[key: string, data: unknown]>;

export const SeedsContext = createContext<Map<string, unknown> | null>(null);

export const SeedsProvider = ({ seeds, children }: { seeds: Seeds | undefined; children: ReactNode }) => {
    const [value] = useState(() => {
        if (!seeds) return null;
        if (typeof window !== "undefined") saveSeeds(seeds);
        return new Map(seeds);
    });

    return <SeedsContext value={value}>{children}</SeedsContext>;
};
