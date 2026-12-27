import { ConvexReactClient } from "convex/react";

const convexUrl = import.meta.env.VITE_CONVEX_URL as string | undefined;

// Undefined until a Convex deployment is configured (run `npx convex dev` and set
// VITE_CONVEX_URL). `provider.tsx` says so instead of rendering an app without data.
//
// `initialAuthTokenReuse`: the first token was made for this page a moment ago, so Convex
// keeps it for its whole hour instead of asking for another one as soon as it is accepted.
export const convexClient = convexUrl ? new ConvexReactClient(convexUrl, { initialAuthTokenReuse: true }) : undefined;
