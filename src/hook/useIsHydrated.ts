import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

// False in the server's html and while React matches it, for what only the browser knows.
export const useIsHydrated = () =>
    useSyncExternalStore(
        subscribe,
        () => true,
        () => false,
    );
