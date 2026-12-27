import { getUser, subscribeToUser } from "@/lib/session/session";
import { useSyncExternalStore } from "react";

// The signed-in user, for the parts of the ui that show who that is. Null in the server's
// html, which knows nothing about them.
export const useUser = () => useSyncExternalStore(subscribeToUser, getUser, () => null);
