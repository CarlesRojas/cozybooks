import { defineConfig } from "vitest/config";

// Apart from the app's own config, whose plugins build a server.
export default defineConfig({
    resolve: { tsconfigPaths: true },
    test: { include: ["src/**/*.test.ts"] },
});
