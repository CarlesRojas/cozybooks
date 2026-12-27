import { ConvexHttpClient } from "convex/browser";

const convexUrl = import.meta.env.VITE_CONVEX_URL as string | undefined;

// Only for better-auth's own storage adapter, which runs in the app server and
// authenticates with BETTER_AUTH_SECRET rather than a user's token, so sharing one client
// between requests leaks nobody's identity. Reads on behalf of a visitor make their own
// client per request — see `src/convex/preload.ts`.
export const convexHttpClient = convexUrl ? new ConvexHttpClient(convexUrl) : undefined;
