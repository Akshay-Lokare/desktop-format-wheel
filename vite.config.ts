import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const watchBuild = process.env.WHEEL_WATCH === "1";

export default defineConfig({
  plugins: [react()],
  build: {
    outDir: "dist",
    // Watch rebuilds must not wipe dist while Neutralino is serving it.
    emptyOutDir: !watchBuild,
  },
});