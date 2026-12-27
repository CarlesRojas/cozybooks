import type { QueryStore } from "@/convex/savedQueries";
import { updateSaved } from "@/convex/savedQueries";
import type { TrackedMutation } from "@/convex/use/util";
import { useTrackedMutation } from "@/convex/use/util";
import { useConvex } from "convex/react";
import type { FunctionArgs, FunctionReference } from "convex/server";
import { useCallback, useRef } from "react";

// A mutation whose result is on screen before the server answers. The change is made twice:
// on what is saved, for the screens Convex is not watching (or not yet, right after opening
// the app), and on Convex's own store, which keeps it over any answer that arrives before
// the mutation lands. If the mutation fails both go back.
export const useOptimisticMutation = <TMutation extends FunctionReference<"mutation">, TVars>(
    mutation: TMutation,
    toArgs: (vars: TVars) => FunctionArgs<TMutation>,
    change: (store: QueryStore, vars: TVars) => void,
): TrackedMutation<TVars> => {
    const client = useConvex();

    const latest = useRef({ mutation, toArgs, change });
    latest.current = { mutation, toArgs, change };

    const run = useCallback(
        async (vars: TVars) => {
            const { current } = latest;
            const undo = updateSaved((store) => current.change(store, vars));

            try {
                await client.mutation(current.mutation, current.toArgs(vars), {
                    optimisticUpdate: (store) => current.change(store, vars),
                });
            } catch (error) {
                undo();
                throw error;
            }
        },
        [client],
    );

    return useTrackedMutation(run);
};
