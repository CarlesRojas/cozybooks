import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig } from "vite";
import { assetManifest } from "./scripts/assetManifest";

const config = defineConfig({
    resolve: { tsconfigPaths: true },
    plugins: [tailwindcss(), tanstackStart(), nitro(), viteReact(), assetManifest()],
});

export default config;
